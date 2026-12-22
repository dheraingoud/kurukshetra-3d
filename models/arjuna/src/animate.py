# Poses an archer with exact two-bone limb solving and jointed hands, and bakes clips: stand, ride, aim, shoot.
# Run inside Blender after rig.py, or human_rig.py with PROPS. Expects ROOT (models/<name>); ARCHER in its config.py refits Arjuna's poses.
import math
import runpy
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

FPS = 30
TAU = 2 * math.pi
NAME = Path(ROOT).name
FIT = runpy.run_path(ROOT + r"\config.py").get("ARCHER", {})
rig = bpy.data.objects[NAME + "_rig"]
REST = {b.name: b.matrix_local.copy() for b in rig.data.bones}
HEAD = {b.name: b.head_local.copy() for b in rig.data.bones}
TAIL = {b.name: b.tail_local.copy() for b in rig.data.bones}
PARENT = {b.name: b.parent.name if b.parent else None for b in rig.data.bones}
ORDER = [b.name for b in rig.data.bones]
STRING_BACK, NOCK_UP = 0.15, 0.05
UP = Vector((0, 0, 1))
DIGITS = ("index", "middle", "ring", "pinky", "thumb")

REST_HAND = {}
for n, s in (("L", 1), ("R", -1)):
    x = (TAIL[f"hand_{n}"] - HEAD[f"hand_{n}"]).normalized()
    y = Vector((0, -1, 0))
    y = (y - x * y.dot(x)).normalized()
    REST_HAND[n] = Matrix((x, y, x.cross(y) * s)).transposed()

SHAPES = {
    "relax": ((10, 16, 8), (14, 20, 10), (18, 24, 12), (22, 26, 14), (12, 4, 6, 10)),
    "grip": ((49, 43, 13), (59, 37, 27), (47, 45, 16), (20, 60, 0), (82, -34, -8, 51)),
    "pinch": ((38, 44, 18), (42, 46, 20), (56, 60, 30), (62, 62, 34), (48, 6, 14, 12)),
    "hook": ((6, 62, 40), (8, 64, 42), (10, 64, 42), (58, 72, 40), (46, 18, 24, 20)),
    "open": ((-6, 6, 2), (-4, 8, 3), (0, 10, 4), (4, 14, 6), (4, 0, 2, 4)),
}
GRIP_AT = Vector((0.078, 0.0, 0.0415))
HOOK_AT = Vector((0.1285, 0.021, 0.026))
PINCH_AT = Vector((0.136, 0.022, 0.046))


def ease(t):
    t = min(max(t, 0), 1)
    return t * t * (3 - 2 * t)


def span(t, a, b):
    return ease((t - a) / (b - a))


def mix(a, b, t):
    return a + (b - a) * t


def frame(x, n):
    x = x.normalized()
    n = (n - x * n.dot(x)).normalized()
    return Matrix((x, n, x.cross(n))).transposed()


def turn(e):
    return Euler(e, "XYZ").to_matrix()


def spin_about(axis, degrees):
    return Quaternion(axis, math.radians(degrees)).to_matrix()


def palm(n, reach, thumb):
    y = Vector(thumb).normalized()
    x = Vector(reach)
    x = (x - y * x.dot(y)).normalized()
    s = 1 if n == "L" else -1
    return Matrix((x, y, x.cross(y) * s)).transposed() @ REST_HAND[n].transposed()


def blend(a, b, t):
    return a.to_quaternion().slerp(b.to_quaternion(), t).to_matrix()


class Pose:
    def __init__(self):
        self.rot, self.pos, self.scale = {}, {}, {}
        self.hands = {"L": [("grip", 1)], "R": [("relax", 1)]}
        self.late = lambda: None

    def spin(self, bone, m, shift=(0, 0, 0)):
        p = PARENT[bone]
        if p:
            pr, pp = self.rot[p], self.pos[p]
            at = pp + pr @ (HEAD[bone] - HEAD[p])
            r = pr @ m
        else:
            at, r = HEAD[bone].copy(), m
        self.rot[bone], self.pos[bone] = r, at + Vector(shift)

    def world(self, bone, m, at):
        self.rot[bone], self.pos[bone] = m, Vector(at)

    def tip(self, bone, point=None):
        point = TAIL[bone] if point is None else point
        return self.pos[bone] + self.rot[bone] @ (point - HEAD[bone])

    def in_hand(self, n, local):
        return self.pos[f"hand_{n}"] + self.rot[f"hand_{n}"] @ REST_HAND[n] @ local

    def limb(self, a, b, target, hint):
        s = self.pos[a]
        la, lb = (TAIL[a] - HEAD[a]).length, (TAIL[b] - HEAD[b]).length
        d = Vector(target) - s
        dist = min(max(d.length, abs(la - lb) + 0.01), (la + lb) * 0.9985)
        d.normalize()
        bend = Vector(hint)
        bend = (bend - d * bend.dot(d)).normalized()
        c = (la * la + dist * dist - lb * lb) / (2 * la * dist)
        elbow = s + d * la * c + bend * la * math.sqrt(max(0, 1 - c * c))
        wrist = s + d * dist
        u0, f0 = TAIL[a] - HEAD[a], TAIL[b] - HEAD[b]
        n0 = u0.cross(f0)
        u, f = elbow - s, wrist - elbow
        n = u.cross(f)
        self.rot[a] = frame(u, n) @ frame(u0, n0).transposed()
        self.rot[b] = frame(f, n) @ frame(f0, n0).transposed()
        self.pos[b] = elbow
        return wrist

    def curl_fingers(self):
        for n, parts in self.hands.items():
            total = sum(w for _, w in parts)
            axes = REST_HAND[n]
            toward = axes.col[2]
            for k, digit in enumerate(DIGITS):
                angles = [sum(SHAPES[shape][k][j] * w for shape, w in parts) / total for j in range(4 if digit == "thumb" else 3)]
                for i in range(3):
                    bone = f"{digit}{i + 1}_{n}"
                    along = (TAIL[bone] - HEAD[bone]).normalized()
                    if digit == "thumb":
                        side = 1 if n == "L" else -1
                        m = spin_about(along.cross((toward * 0.35 - axes.col[1] * 0.94)).normalized(), angles[i + 1])
                        if i == 0:
                            m = spin_about(axes.col[0], angles[0] * side) @ m
                    else:
                        m = spin_about(along.cross(toward).normalized(), angles[i])
                    self.spin(bone, m)

    def basis(self):
        out, done = {}, {}
        for b in ORDER:
            m = Matrix.Translation(self.pos[b]) @ (self.rot[b] @ REST[b].to_3x3()).to_4x4()
            done[b] = m
            p = PARENT[b]
            base = done[p] @ REST[p].inverted() @ REST[b] if p else REST[b]
            out[b] = base.inverted() @ m
        return out


def torso(p, yaw, twist, lean, bob, sway=0.0, breath=0.0, head_yaw=0.0, head_pitch=0.0):
    p.spin("root", turn((0, 0, yaw)))
    p.spin("hips", turn((lean * 0.3, sway * 0.5, 0)), (0, 0, bob))
    p.spin("spine", turn((lean * 0.4, -sway * 0.4, twist * 0.45)))
    p.spin("chest", turn((lean * 0.3 - breath, -sway * 0.3, twist * 0.55)))
    p.spin("neck", turn((head_pitch * 0.4 + breath * 0.6 - lean * 0.5, 0, head_yaw * 0.42)))
    p.spin("head", turn((head_pitch * 0.6 - lean * 0.4, 0, head_yaw * 0.58)))


def legs(p, wide):
    r = p.rot["root"]
    for s, n in ((1, "L"), (-1, "R")):
        p.spin(f"thigh_{n}", Matrix.Identity(3))
        ankle = p.pos["root"] + r @ (HEAD[f"foot_{n}"] + Vector((s * wide, 0, 0)) - HEAD["root"])
        p.limb(f"thigh_{n}", f"shin_{n}", ankle, r @ Vector((s * 0.25, -1, 0)))
        p.world(f"foot_{n}", r @ turn((0, 0, s * 0.12)), ankle)


def share_twist(p, n):
    bone, hand = f"forearm_{n}", f"hand_{n}"
    along = (p.rot[bone] @ (TAIL[bone] - HEAD[bone])).normalized()
    q = (p.rot[hand] @ p.rot[bone].transposed()).to_quaternion()
    if q.w < 0:
        q = -q
    angle = 2 * math.atan2(Vector((q.x, q.y, q.z)).dot(along), q.w)
    p.rot[bone] = Quaternion(along, angle * 0.6).to_matrix() @ p.rot[bone]


def arm(p, n, target, hint, lift=0.0, hand=None, set_hand=1.0):
    s = 1 if n == "L" else -1
    p.spin(f"clavicle_{n}", turn((0, -s * lift, 0)))
    p.spin(f"upperarm_{n}", Matrix.Identity(3))
    wrist = p.limb(f"upperarm_{n}", f"forearm_{n}", target, hint)
    follow = p.rot[f"forearm_{n}"]
    p.world(f"hand_{n}", follow if hand is None else blend(follow, hand, set_hand), wrist)
    share_twist(p, n)


def string_home(p):
    return p.tip("bow", HEAD["bow"] + Vector((0, STRING_BACK, NOCK_UP)))


def place_bow(p, rot):
    p.world("bow", rot, Vector())
    p.pos["bow"] = p.in_hand("L", GRIP_AT)
    p.world("string", rot, p.tip("bow", HEAD["bow"] + Vector((0, STRING_BACK, 0))))


def place_arrow(p, tail, direction, shown):
    d = Vector(direction).normalized()
    p.world("arrow", Vector((0, -1, 0)).rotation_difference(d).to_matrix(), tail)
    p.scale["arrow"] = 1.0 if shown else 0.001


def rest_point(p):
    return p.tip("bow", HEAD["bow"] + Vector((0.031, 0, NOCK_UP)))


SHIFT = Vector(FIT.get("shift", (0, 0, 0)))
fit = lambda *v: Vector(v) + SHIFT
YAW, TWIST = -0.98, -0.3
LOOK = -(YAW + TWIST)
LOW_L, LOW_R = fit(0.13, -0.42, 1.12), fit(-0.2, -0.02, 1.07)
NOCK_L, AIM_L = fit(0.06, -0.4, 1.36), Vector(FIT.get("aim", (0.02, -0.71, 1.475)))
ANCHOR = Vector(FIT.get("anchor", (-0.06, -0.125, 1.525)))
HINT_L, HINT_R = Vector((0.5, 0.3, -0.8)), Vector((-0.55, 0.9, 0.25))
LOW_HINT_R = Vector((-0.7, 0.6, -0.5))
CARRY = Vector((0.05, -0.95, -0.2))
FORWARD = Vector((0, -1, 0))


def bow_rot(up):
    return turn((mix(-0.08, 0.0, up), 0, 0)) @ turn((0, mix(0.3, 0.05, up), 0))


def bow_arm(p, target, up, lift):
    rot = bow_rot(up)
    arm(p, "L", target, HINT_L, lift, palm("L", CARRY.lerp(FORWARD, up), rot @ UP))
    place_bow(p, rot)


def string_hand(d=FORWARD):
    return palm("R", d + Vector((0.12, 0, 0)), UP + Vector((-0.25, 0, 0)))


def wrist_for(string_at, hand):
    return string_at - hand @ REST_HAND["R"] @ HOOK_AT


def stand(t):
    a = TAU * t
    p = Pose()
    b = 0.012 * math.sin(a)
    torso(p, 0, 0, 0.0, -0.004 + 0.002 * math.sin(a), 0.006 * math.sin(a), b, 0.05 * math.sin(a + 0.6), 0.01 * math.sin(a))
    legs(p, 0.0)
    rot = turn((0.62, 0, 0)) @ turn((0, 0.1, 0))
    arm(p, "L", fit(0.33, -0.2 + 0.004 * math.sin(a), 1.0 + 0.003 * math.sin(a)), (0.4, 1, 0), 0.02 * math.sin(a), palm("L", (0, -0.6, -0.7), rot @ UP))
    place_bow(p, rot)
    arm(p, "R", fit(*FIT.get("rest", (-0.335, -0.012, 0.925))) + Vector((0, 0.004 * math.sin(a), 0)), (-0.4, 1, 0), 0.02 * math.sin(a))
    place_arrow(p, (0, 0, 1), FORWARD, False)
    return p


def ride(t):
    a = TAU * t
    p = Pose()
    bob = -0.035 + 0.011 * math.sin(4 * a) + 0.005 * math.sin(9 * a + 1)
    nod = math.sin(4 * a - 0.8)
    torso(p, YAW, TWIST * 0.4, 0.05 + 0.02 * nod, bob, 0.03 * math.sin(a) + 0.014 * math.sin(3 * a + 1.7), 0.008 * math.sin(a), LOOK * 0.72, 0.03 - 0.015 * nod)
    legs(p, 0.05)
    jog = Vector((0.004 * math.sin(a), 0.006 * math.sin(4 * a + 0.5), 0.012 * math.sin(4 * a - 0.5)))
    bow_arm(p, LOW_L + jog, 0, 0.05)
    arm(p, "R", LOW_R + jog, LOW_HINT_R)
    place_arrow(p, (0, 0, 1), FORWARD, False)
    return p


def body_aim(up, breath, recoil=0.0):
    p = Pose()
    torso(p, YAW, mix(TWIST * 0.4, TWIST, up), mix(0.05, -0.02, up), mix(-0.035, -0.025, up) - 0.01 * recoil, 0.0, breath, mix(LOOK * 0.72, LOOK * 0.86, up), mix(0.03, 0.0, up))
    legs(p, 0.05)
    return p


def on_string(p, at, up):
    hand = string_hand()
    arm(p, "R", wrist_for(at, hand), HINT_R, 0.05 + 0.2 * up, hand)
    p.pos["string"] = at.copy()
    place_arrow(p, at, rest_point(p) - at, True)


def aim(t):
    a = TAU * t
    p = body_aim(1, 0.006 * math.sin(a))
    w = 0.003 * math.sin(a) + 0.0015 * math.sin(3 * a)
    bow_arm(p, AIM_L + Vector((0, 0, w)), 1, 0.3)
    on_string(p, ANCHOR + Vector((0, 0.002 * math.sin(a), w)), 1)
    p.hands["R"] = [("hook", 1)]
    return p


LOOSE = 70.5


def along(keys, x):
    for (a, u), (b, v) in zip(keys, keys[1:]):
        if x <= b:
            return u.lerp(v, ease((x - a) / (b - a)))
    return keys[-1][1]


def shoot(t):
    f = t * 100
    up = span(f, 26, 46) * (1 - span(f, 80, 100))
    draw = span(f, 47, 63) if f < LOOSE else 1.0
    kick = math.exp(-(f - LOOSE) / 4) * math.sin((f - LOOSE) * 1.1) if f >= LOOSE else 0.0
    p = body_aim(up, 0.0, abs(kick))
    bow_arm(p, LOW_L.lerp(NOCK_L.lerp(AIM_L, draw), up) + Vector((0, 0, 0.012 * kick)), up, 0.05 + 0.25 * up)
    chest = p.rot["chest"]
    quiver = p.tip("chest", Vector(FIT.get("quiver", (-0.17, 0.2, 1.7))))
    hand = string_hand()
    home = string_home(p)
    nock = wrist_for(home, hand)
    reach = quiver + chest @ Vector((-0.03, 0.02, 0.09))
    path = [(0, LOW_R), (9, fit(-0.42, 0.0, 1.45)), (17, reach), (21, reach), (29, reach + chest @ Vector((-0.04, -0.02, 0.16))), (37, fit(-0.28, -0.22, 1.5)), (45, nock)]
    hints = [(0, LOW_HINT_R), (17, Vector((-0.8, -0.2, 0.9))), (28, Vector((-0.8, 0.0, 0.8))), (45, Vector((-0.7, 0.7, 0.1))), (60, HINT_R), (100, HINT_R)]
    away = span(f, 80, 100)
    if f <= 45:
        target = along(path, f)
    elif f < LOOSE:
        target = wrist_for(home.lerp(ANCHOR, draw), hand)
    else:
        target = (wrist_for(ANCHOR, hand) + Vector((-0.06, 0.12, 0.02)) * (1 - math.exp(-(f - LOOSE) / 2.0))).lerp(LOW_R, away)
    arm(p, "R", target, along(hints, f).lerp(LOW_HINT_R, away), 0.05 + 0.2 * max(up, span(f, 4, 16) * (1 - span(f, 30, 44))), hand, span(f, 30, 43) * (1 - span(f, 76, 94)))
    take, hook, loose = span(f, 14, 20), span(f, 39, 46), span(f, LOOSE - 0.5, LOOSE + 1.5)
    back = span(f, 78, 92)
    p.hands["R"] = [("relax", 1 - take + back + 1e-6), ("pinch", take * (1 - hook)), ("hook", hook * (1 - loose)), ("open", loose * (1 - back))]
    p.late = lambda: shoot_props(p, f, up, draw, kick)
    return p


def shoot_props(p, f, up, draw, kick):
    place_bow(p, bow_rot(up))
    home = string_home(p)
    if 45 < f < LOOSE:
        at = home.lerp(ANCHOR, draw)
        p.pos["string"] = at.copy()
        place_arrow(p, at, rest_point(p) - at, True)
    elif f >= LOOSE:
        p.pos["string"] += Vector((0, 0.05 * kick, 0))
        place_arrow(p, home + Vector((0, -(f - LOOSE) * 1.6, 0)), FORWARD, f < 80)
    else:
        held = p.in_hand("R", PINCH_AT)
        into = p.rot["chest"] @ Vector((0.42, -0.02, -0.9))
        ahead = rest_point(p) - held
        k = span(f, 28, 44)
        place_arrow(p, held.lerp(home, span(f, 41, 45)), into.normalized().lerp(ahead.normalized(), k) + Vector((-0.6, -0.4, 0.5)) * math.sin(math.pi * k), f >= 19)


ARMS = [f"{part}_{n}" for n in "LR" for part in ("upperarm", "forearm", "hand")]


def soften(poses, exact, reach=9, sigma=3.2):
    raw = {b: [p.rot[b].to_quaternion() for p in poses] for b in ARMS}
    for i, p in enumerate(poses):
        keep = 1 if exact[0] <= i <= exact[1] else max(0, 1 - max(exact[0] - i, i - exact[1]) / 7)
        for b in ARMS:
            total = Quaternion((0, 0, 0, 0))
            for k in range(-reach, reach + 1):
                q = raw[b][min(max(i + k, 0), len(poses) - 1)]
                if q.dot(raw[b][i]) < 0:
                    q = -q
                w = math.exp(-0.5 * (k / sigma) ** 2)
                total = Quaternion([a + c * w for a, c in zip(total, q)])
            p.rot[b] = total.normalized().slerp(raw[b][i], ease(keep) if b.endswith("R") else 0).to_matrix()
        for n in "LR":
            for bone, parent in ((f"forearm_{n}", f"upperarm_{n}"), (f"hand_{n}", f"forearm_{n}")):
                p.pos[bone] = p.pos[parent] + p.rot[parent] @ (HEAD[bone] - HEAD[parent])
        p.late()


def bake(name, frames, pose):
    data = rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    data.action = act
    last = {}
    poses = [pose(i / frames) for i in range(frames + 1)]
    if pose is shoot:
        soften(poses, (45, 74))
    for i, p in enumerate(poses):
        p.curl_fingers()
        for b in ORDER:
            if b not in p.rot:
                p.spin(b, Matrix.Identity(3))
        for b, m in p.basis().items():
            loc, q, _ = m.decompose()
            if b in last and last[b].dot(q) < 0:
                q = -q
            last[b] = q
            pb = rig.pose.bones[b]
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=i)
            if b in ("root", "hips", "bow", "string", "arrow"):
                pb.location = loc
                pb.keyframe_insert("location", frame=i)
            if b == "arrow":
                pb.scale = (p.scale["arrow"],) * 3
                pb.keyframe_insert("scale", frame=i)
    slot = data.action_slot
    for layer in act.layers:
        for strip in layer.strips:
            for curve in strip.channelbag(slot).fcurves:
                for key in curve.keyframe_points:
                    key.interpolation = "CONSTANT" if curve.data_path.endswith("scale") else "LINEAR"
    data.action = None
    track = data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, act)
    track.mute = True


rig.data.pose_position = "POSE"
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
if rig.animation_data:
    rig.animation_data_clear()
bpy.context.scene.render.fps = FPS
for name, frames, pose in (("stand", 120, stand), ("ride", 60, ride), ("aim", 60, aim), ("shoot", 100, shoot)):
    bake(name, frames, pose)
bpy.ops.wm.save_as_mainfile(filepath=ROOT + rf"\{NAME}.blend")
print({a.name: tuple(a.frame_range) for a in bpy.data.actions})
