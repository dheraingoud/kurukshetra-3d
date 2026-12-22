# Bakes Krishna's charioteer clips: hold (standing still), drive (moving), urge (rein snap), pull (halting).
# Run inside Blender after human_rig.py and feather.py with ROOT and SHARED set.
import importlib
import math
import sys

import bpy
from mathutils import Vector

if SHARED not in sys.path:
    sys.path.insert(0, SHARED)
import posing

importlib.reload(posing)
import human_pose

importlib.reload(human_pose)
from human_pose import Human
from posing import TAU, Rig, bake, clear, mix, span, turn

FPS = 30
rig = Rig(bpy.data.objects["krishna_rig"])
STANCE = {"L": (0.05, 0.03, 0), "R": (-0.05, -0.05, 0)}
REIN_L, REIN_R = Vector((0.23, -0.36, 1.05)), Vector((-0.2, -0.38, 1.03))
HINT = {"L": Vector((0.25, 0.8, -1)), "R": Vector((-0.3, 0.8, -1))}


def reins(p, left, right, tilt=0.12):
    for n, s, at in (("L", 1, left), ("R", -1, right)):
        p.arm(n, at, HINT[n], 0.03, p.palm(n, Vector((-0.28 * s, -1, tilt)), Vector((-0.3 * s, 0.1, 1))))
    p.hands = {"L": [("rein", 1)], "R": [("rein", 1)]}


def finish(p, back=0.0, wave=lambda i: (0, 0)):
    p.hang("drape", 3, lambda i: turn(back * (0.6 + 0.4 * i) + wave(i)[0], wave(i)[1], 0))
    p.curl_fingers()
    return p


def hold(t):
    a = TAU * t
    p = Human(rig)
    glance = 0.34 * (span(t, 0.42, 0.5) - span(t, 0.7, 0.8))
    p.torso(bob=-0.022 + 0.0025 * math.sin(2 * a), sway=0.012 * math.sin(a), breath=0.012 * math.sin(2 * a), look=glance + 0.03 * math.sin(a), nod=0.34 + 0.015 * math.sin(a + 1), twist=glance * 0.15, shift=(0.008 * math.sin(a), 0))
    p.legs(STANCE)
    d = Vector((0, 0.003 * math.sin(a), 0.006 * math.sin(2 * a - 0.4)))
    reins(p, REIN_L + d, REIN_R + d)
    return finish(p, 0, lambda i: (0.015 * math.sin(2 * a - i), 0.012 * math.sin(a - i)))


def drive(t):
    a = TAU * t
    p = Human(rig)
    beat = math.sin(4 * a)
    p.torso(bob=-0.05 + 0.011 * beat, sway=0.022 * math.sin(a) + 0.01 * math.sin(3 * a + 1), lean=0.11 + 0.018 * math.sin(4 * a - 0.7), nod=0.26 - 0.015 * math.sin(4 * a - 1), look=0.05 * math.sin(a + 0.5), twist=0.02 * math.sin(2 * a))
    p.legs({"L": (0.07, 0.05, 0), "R": (-0.07, -0.09, 0)})
    give = lambda k: Vector((0, -0.03 * math.sin(4 * a - 1.0 + k), 0.018 * math.sin(4 * a - 0.6 + k)))
    reins(p, REIN_L + Vector((0, -0.05, 0.02)) + give(0), REIN_R + Vector((0, -0.05, 0.02)) + give(0.5))
    return finish(p, 0.34, lambda i: (0.1 * math.sin(4 * a - 0.9 * i), 0.07 * math.sin(2 * a - 0.8 * i)))


def urge(t):
    up, snap = span(t, 0, 0.35) * (1 - span(t, 0.42, 0.58)), span(t, 0.42, 0.56) * (1 - span(t, 0.7, 1))
    a = TAU * t
    p = Human(rig)
    p.torso(bob=-0.05 - 0.02 * snap, lean=mix(0.11, 0.2, snap) - 0.07 * up, nod=0.26)
    p.legs({"L": (0.07, 0.05, 0), "R": (-0.07, -0.09, 0)})
    d = Vector((0, 0.05 * up - 0.09 * snap, 0.2 * up - 0.05 * snap))
    reins(p, REIN_L + Vector((0, -0.05, 0.02)) + d, REIN_R + Vector((0, -0.05, 0.02)) + d, 0.12 + 0.6 * up - 0.3 * snap)
    return finish(p, 0.34 + 0.2 * snap, lambda i: (0.12 * math.sin(a - 0.8 * i) * math.sin(math.pi * t), 0))


def pull(t):
    k = span(t, 0, 0.3) * (1 - span(t, 0.68, 1))
    settle = span(t, 0.45, 1)
    p = Human(rig)
    shake = 0.006 * math.sin(TAU * 7 * t) * k
    p.torso(bob=mix(-0.05, -0.022, settle) - 0.045 * k, lean=mix(0.11, 0, settle) - 0.3 * k, nod=mix(0.26, 0.34, settle) + 0.05 * k, shift=(0, 0.07 * k))
    p.legs({n: tuple(mix(a, b, settle) for a, b in zip(w, STANCE[n])) for n, w in (("L", (0.07, 0.05, 0)), ("R", (-0.07, -0.09, 0)))})
    start = Vector((0, -0.05, 0.02)) * (1 - settle)
    d = start + Vector((0, 0.17 * k + shake, 0.11 * k))
    reins(p, REIN_L + d, REIN_R + d, 0.12 + 0.35 * k)
    return finish(p, mix(0.34, 0, settle) - 0.45 * k)


clear(rig.obj)
bpy.context.scene.render.fps = FPS
for name, frames, pose in (("hold", 240, hold), ("drive", 60, drive), ("urge", 27, urge), ("pull", 48, pull)):
    bake(rig, name, [pose(i / frames) for i in range(frames + 1)], {"root", "hips"})
bpy.ops.wm.save_as_mainfile(filepath=ROOT + r"\krishna.blend")
print({a.name: tuple(a.frame_range) for a in bpy.data.actions})
