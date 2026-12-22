# Bakes the horse's gaits: idle, trot, gallop. Hooves on the ground move exactly at ground speed.
# Run inside Blender after rig.py with ROOT (models/horse) and SHARED (models/shared) set.
import importlib
import math
import sys

import bpy
from mathutils import Vector

if SHARED not in sys.path:
    sys.path.insert(0, SHARED)
import posing

importlib.reload(posing)
from posing import TAU, Pose, Rig, bake, blend, clear, ease, mix, span, turn

FPS = 60
rig = Rig(bpy.data.objects["horse_rig"])
PARTS = {"fore": ("humerus", "forearm", "cannon", "pastern", "hoof"), "hind": ("femur", "tibia", "hock", "ankle", "toe")}
TOE = {k: {n: Vector((*rig.tail[f"{PARTS[k][4]}_{n}"].xy, 0)) for n in "LR"} for k in PARTS}
ANGLES, RAW, SLIP = {}, {}, {}
GAITS = {
    "trot": dict(speed=4.0, frames=34, duty=0.36, fore={"L": 0.0, "R": 0.5}, hind={"L": 0.5, "R": 0.0}, lift=(0.24, 0.17), centre=(-0.05, 0.02), fold=(55, 40), roll=(0.5, 0.55)),
    "gallop": dict(speed=11.0, frames=30, duty=0.2, fore={"L": 0.5, "R": 0.66}, hind={"L": 0.0, "R": 0.13}, lift=(0.42, 0.3), centre=(0.07, -0.02), fold=(82, 58), roll=(0.8, 0.85)),
}


def hoof_path(phase, duty, half, lift):
    phase %= 1
    if phase < duty:
        return half * (1 - 2 * phase / duty), 0.0, 0.0, phase / duty
    s = (phase - duty) / (1 - duty)
    slope = -2 * half / duty * (1 - duty) * 0.35
    h00, h10, h01, h11 = 2 * s**3 - 3 * s**2 + 1, s**3 - 2 * s**2 + s, -2 * s**3 + 3 * s**2, s**3 - s**2
    u = -half * h00 + slope * h10 + half * h01 + slope * h11
    q = s**0.85
    return u, lift * 16 * q * q * (1 - q) ** 2, math.sin(math.pi * s) ** 0.7, s


def fold_curve(s):
    return math.sin(math.pi * min(1, s / 0.86)) if s < 0.86 else -0.12 * math.sin(math.pi * (s - 0.86) / 0.14)


def roll_of(phase, duty, most):
    phase %= 1
    if phase < duty:
        return most * ease((phase / duty - 0.45) / 0.55)
    return most * (1 - ease((phase - duty) / (1 - duty) / 0.3))


def leg(p, n, kind, u, h, swing, s, fold, reach, roll, key):
    upper, middle, lower, pastern, hoof = PARTS[kind]
    ankle, toe = rig.head[f"{pastern}_{n}"], TOE[kind][n]
    foot = turn(roll)
    target = toe + foot @ (ankle - toe) + Vector((0, -u, h))
    k = u / max(reach, 0.2)
    if kind == "fore":
        p.spin(f"scapula_{n}", turn(-0.2 * k * min(1, reach / 0.5)))
        base = -0.42 * k * min(1, reach / 0.6) - 0.35 * swing * h / 0.4
    else:
        base = -0.5 * k * min(1, reach / 0.6) - 0.3 * swing * h / 0.3
    length = sum((rig.tail[f"{b}_{n}"] - rig.head[f"{b}_{n}"]).length for b in (middle, lower))
    if key in ANGLES:
        p.spin(f"{upper}_{n}", turn(ANGLES[key]))
    else:
        p.spin(f"{upper}_{n}", turn(base))
        start = p.pos[f"{upper}_{n}"]
        way = 1 if (p.tip(f"{upper}_{n}") - start).cross(target - start).x > 0 else -1
        gap = lambda angle: (p.spin(f"{upper}_{n}", turn(angle)), (target - p.tip(f"{upper}_{n}")).length / length)[1]
        i = 0
        while gap(base + way * i * 0.01) > 0.985 and i < 120:
            i += 1
        if kind == "fore" and i == 0:
            while gap(base + way * i * 0.01) < 0.975 and i > -18:
                i -= 1
            i *= 1 - swing
        RAW[key] = base + way * i * 0.01
    p.spin(f"{middle}_{n}", turn())
    end = p.limb(f"{middle}_{n}", f"{lower}_{n}", target, (0, -1, 0.15) if kind == "fore" else (0, 1, 0.1), 0.998)
    SLIP[key] = (end - target).length
    folded = p.rot[f"{lower}_{n}"] @ turn(math.radians(fold) * fold_curve(s))
    p.world(f"{pastern}_{n}", blend(foot, folded, swing), end)
    p.spin(f"{hoof}_{n}", turn(0.25 * swing * max(0, fold_curve(s))))


def tail(p, lift, wave, side, phase):
    for i in range(1, 6):
        k = i / 5
        up = lift * (1.0 if i == 1 else 0.55 if i == 2 else -0.12)
        p.spin(f"tail{i}", turn(-up * -1 + wave * k * math.sin(phase - 1.1 * i), side * 0.3 * math.sin(phase * 1 + 0.5 - 0.9 * i), side * math.sin(phase - 0.9 * i)))


def moving(name, t):
    g = GAITS[name]
    a = TAU * t
    half = g["speed"] * (g["frames"] / FPS) * g["duty"] / 2
    p = Pose(rig)
    p.spin("root", turn())
    if name == "gallop":
        rock, heave = -0.085 * math.cos(a - TAU * 0.16), 0.05 * math.cos(a - TAU * 0.93) - 0.05
        tuck, dive = -0.15 * math.cos(a - TAU * 0.03), 0.05 * math.cos(a - TAU * 0.6)
        necks, nod = 0.2 + 0.1 * math.cos(a - TAU * 0.62), -0.12 - 0.05 * math.cos(a - TAU * 0.7)
        roll = 0.015 * math.sin(a)
    else:
        rock, heave = 0.012 * math.sin(2 * a), 0.028 * math.cos(2 * a - TAU * 0.45) - 0.045
        tuck, dive = 0.03 * math.sin(2 * a + 1), 0.0
        necks, nod = 0.05 + 0.022 * math.sin(2 * a + 0.4), -0.03 * math.sin(2 * a + 0.9)
        roll = 0.014 * math.sin(a)
    p.spin("barrel", turn(rock, roll, 0), (0, 0, heave))
    p.spin("croup", turn(tuck, 0, 0.02 * math.sin(a)))
    p.spin("chest", turn(dive, 0, -0.015 * math.sin(a)))
    p.spin("neck1", turn(necks * 0.5 - rock * 0.5))
    p.spin("neck2", turn(necks * 0.3 - rock * 0.3))
    p.spin("neck3", turn(necks * 0.2))
    p.spin("head", turn(nod - necks * 0.35))
    for n in "LR":
        for i, kind in enumerate(PARTS):
            phase = t - g[kind][n]
            u, h, swing, s = hoof_path(phase, g["duty"], half, g["lift"][i])
            leg(p, n, kind, u + g["centre"][i], h, swing, s, g["fold"][i], half, roll_of(phase, g["duty"], g["roll"][i]), (name, kind, n, round(t * g["frames"]) % g["frames"]))
    tail(p, 0.34 if name == "gallop" else 0.2, 0.1, 0.05, a)
    return p


def idle(t):
    a = TAU * t
    p = Pose(rig)
    p.spin("root", turn())
    p.spin("barrel", turn(0.003 * math.sin(2 * a), 0.006 * math.sin(a), 0), (0.006 * math.sin(a), 0, 0.003 * math.sin(2 * a)))
    p.spin("croup", turn(0, 0.004 * math.sin(a), 0))
    p.spin("chest", turn(0.004 * math.sin(2 * a), 0, 0))
    dip = 0.05 * math.sin(a) + 0.03 * math.sin(2 * a + 1) + 0.07 * math.exp(-((t - 0.62) / 0.05) ** 2) - 0.05 * math.exp(-((t - 0.7) / 0.04) ** 2)
    look = 0.05 * math.sin(a + 0.7)
    p.spin("neck1", turn(dip * 0.5, 0, look * 0.4))
    p.spin("neck2", turn(dip * 0.3, 0, look * 0.4))
    p.spin("neck3", turn(dip * 0.2, 0, look * 0.3))
    p.spin("head", turn(-dip * 0.4 + 0.02 * math.sin(3 * a), 0, look * 0.5))
    for n in "LR":
        for kind in PARTS:
            leg(p, n, kind, 0, 0, 0, 0, 0, 0.2, 0, None)
    swish = math.exp(-((t - 0.3) / 0.12) ** 2) + 0.7 * math.exp(-((t - 0.8) / 0.1) ** 2)
    tail(p, 0.04, 0.02, 0.05 + 0.2 * swish, 4 * a)
    return p


def smooth_hips(name):
    count = GAITS[name]["frames"]
    for i in range(count):
        moving(name, i / count)
    for kind in PARTS:
        for n in "LR":
            raw = [RAW[name, kind, n, i] for i in range(count)]
            for _ in range(6):
                raw = [(raw[i - 1] + 2 * raw[i] + raw[(i + 1) % count]) / 4 for i in range(count)]
            for i in range(count):
                ANGLES[name, kind, n, i] = raw[i]


clear(rig.obj)
bpy.context.scene.render.fps = FPS
for name in GAITS:
    count = GAITS[name]["frames"]
    smooth_hips(name)
    bake(rig, name, [moving(name, i / count) for i in range(count + 1)], {"root", "barrel"})
bake(rig, "idle", [idle(i / 300) for i in range(301)], {"root", "barrel"})
bpy.ops.wm.save_as_mainfile(filepath=ROOT + r"\horse.blend")
print({a.name: tuple(a.frame_range) for a in bpy.data.actions})
