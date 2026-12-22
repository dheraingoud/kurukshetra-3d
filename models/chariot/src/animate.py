# Rigs the chariot and bakes seamless clips: idle, trot, gallop, halt, wheel_spin.
# Run inside Blender through run.py after build.py.
import math

import bpy
import numpy as np
from mathutils import Euler, Quaternion, Vector

FPS = 30
FLAG_BONES = 7
FLAG_LEN = 1.32
LIFT = 0.34
FLAG_Z = 5.91 + LIFT
TAU = 2 * math.pi


def clear():
    for o in list(bpy.data.objects):
        if o.get("rig"):
            bpy.data.objects.remove(o)
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)


def armature():
    data = bpy.data.armatures.new("chariot_rig")
    rig = bpy.data.objects.new("chariot_rig", data)
    rig["rig"] = True
    bpy.data.collections["Chariot"].objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")

    def bone(name, head, tail, parent=None, deform=False):
        b = data.edit_bones.new(name)
        b.head, b.tail, b.use_deform = head, tail, deform
        b.parent = data.edit_bones[parent] if parent else None
        return b

    bone("root", (0, 0, 0), (0, 0, 0.3))
    bone("body", (0, 0, 0.85), (0, 0, 1.35), "root")
    bone("wheel_L", (1.12, 0, 0.85), (1.12, 0, 1.15), "root")
    bone("wheel_R", (-1.12, 0, 0.85), (-1.12, 0, 1.15), "root")
    for i, (x, y) in enumerate(((1.04, -1.04), (-1.04, -1.04), (1.04, 1.04), (-1.04, 1.04)), 1):
        bone(f"bell_{i}", (x, y, 3.47 + LIFT), (x, y, 3.27 + LIFT), "body")
    step = FLAG_LEN / FLAG_BONES
    for i in range(FLAG_BONES):
        y = 0.022 + i * step
        bone(f"flag_{i + 1}", (0, y, FLAG_Z), (0, y + step, FLAG_Z), f"flag_{i}" if i else "body", True)
    bpy.ops.object.mode_set(mode="OBJECT")
    for b in rig.pose.bones:
        b.rotation_mode = "QUATERNION"
    return rig


def attach(rig):
    for o in [o for o in bpy.data.objects if o.get("chariot")]:
        node = o["chariot"]
        if node == "flag":
            o.vertex_groups.clear()
            o.modifiers.clear()
            groups = [o.vertex_groups.new(name=f"flag_{i + 1}") for i in range(FLAG_BONES)]
            for v in o.data.vertices:
                t = np.clip((v.co.y - 0.022) / FLAG_LEN * FLAG_BONES - 0.5, 0, FLAG_BONES - 1)
                i = min(int(t), FLAG_BONES - 2)
                groups[i].add([v.index], 1 - (t - i), "REPLACE")
                groups[i + 1].add([v.index], t - i, "REPLACE")
            o.modifiers.new("rig", "ARMATURE").object = rig
            o.parent = rig
            continue
        hold(o, rig, node if node in rig.data.bones else "body")


def hold(o, rig, bone):
    world = o.matrix_world.copy()
    o.parent = rig
    o.parent_type = "BONE"
    o.parent_bone = bone
    bpy.context.view_layer.update()
    o.matrix_world = world


def sockets(rig):
    points = {
        "socket_archer": ((0, -0.2, 1.507), "body"),
        "socket_driver": ((0, -1.42, 1.02), "body"),
        "socket_rein_L": ((0.3, -2.0, 1.79), "body"),
        "socket_rein_R": ((-0.3, -2.0, 1.79), "body"),
        "socket_horse_1": ((1.06, -3.95, 0), "root"),
        "socket_horse_2": ((0.4, -3.95, 0), "root"),
        "socket_horse_3": ((-0.4, -3.95, 0), "root"),
        "socket_horse_4": ((-1.06, -3.95, 0), "root"),
    }
    for name, (at, bone) in points.items():
        o = bpy.data.objects.new(name, None)
        o.empty_display_size = 0.15
        o.location = at
        o["rig"] = True
        bpy.data.collections["Chariot"].objects.link(o)
        bpy.context.view_layer.update()
        hold(o, rig, bone)


def local(rig, bone, turn):
    rest = rig.data.bones[bone].matrix_local.to_quaternion()
    return rest.inverted() @ turn @ rest


def shift(rig, bone, move):
    return rig.data.bones[bone].matrix_local.to_quaternion().inverted() @ Vector(move)


def flag_pose(rig, t, power, waves, droop):
    out = {}
    for i in range(FLAG_BONES):
        k = i / (FLAG_BONES - 1)
        reach = 0.35 + 0.65 * k
        phase = TAU * (waves * t - 1.15 * k)
        yaw = power * reach * (math.sin(phase) + 0.28 * math.sin(2 * phase + 0.9))
        sag = droop * (1 - 0.75 * k) + 0.16 * power * math.sin(phase - 1.1)
        twist = 0.3 * power * k * math.sin(phase + 0.7)
        out[f"flag_{i + 1}"] = local(rig, f"flag_{i + 1}", Euler((-sag, twist, yaw)).to_quaternion())
    return out


def bell_pose(rig, t, power, waves):
    out = {}
    for i in range(1, 5):
        p = TAU * waves * t + i * 1.3
        out[f"bell_{i}"] = local(rig, f"bell_{i}", Euler((power * math.sin(p), 0.6 * power * math.sin(p + 1.1), 0)).to_quaternion())
    return out


def ride(rig, t, heave, pitch, roll, beats):
    a = TAU * t
    z = heave * (math.sin(beats * a) + 0.4 * math.sin((2 * beats + 1) * a + 1.0) + 0.3 * math.sin(a + 2.0))
    p = pitch * (math.sin(beats * a - 0.8) + 0.35 * math.sin((beats + 1) * a + 0.4))
    r = roll * (math.sin(a) + 0.5 * math.sin((beats - 1) * a + 1.7))
    return {"body": (local(rig, "body", Euler((p, r, 0)).to_quaternion()), shift(rig, "body", (0, 0, z)))}


def idle(rig, t):
    calm = {"body": (local(rig, "body", Euler((0.0012 * math.sin(TAU * t), 0.001 * math.sin(TAU * t + 1), 0)).to_quaternion()), Vector())}
    return calm | flag_pose(rig, t, 0.19, 2, 0.1) | bell_pose(rig, t, 0.05, 2)


def trot(rig, t):
    return ride(rig, t, 0.007, 0.0045, 0.004, 4) | flag_pose(rig, t, 0.32, 3, 0.05) | bell_pose(rig, t, 0.2, 3)


def gallop(rig, t):
    return ride(rig, t, 0.014, 0.0095, 0.008, 4) | flag_pose(rig, t, 0.42, 4, 0.015) | bell_pose(rig, t, 0.38, 4)


def halt(rig, t):
    s = t * 2.0
    fade = 1 - (3 * t**2 - 2 * t**3)
    dip = 0.05 * math.exp(-2.6 * s) * math.sin(TAU * 1.1 * s) * min(1, s * 6)
    settle = fade * math.exp(-1.2 * s)
    out = {"body": (local(rig, "body", Euler((dip, 0, 0)).to_quaternion()), shift(rig, "body", (0, 0, -0.35 * abs(dip) * fade)))}
    start, end = flag_pose(rig, t, 0.34, 3, 0.03), flag_pose(rig, 0, 0.19, 2, 0.1)
    mix = 3 * t**2 - 2 * t**3
    out |= {k: start[k].slerp(end[k], mix) for k in start}
    swing, rest = bell_pose(rig, t, 0.55 * settle, 3), bell_pose(rig, 0, 0.05, 2)
    out |= {k: swing[k].slerp(rest[k], mix) for k in swing}
    return out


def wheel_spin(rig, t):
    turn = Quaternion((1, 0, 0), TAU * t)
    return {w: local(rig, w, turn) for w in ("wheel_L", "wheel_R")}


def bake(rig, name, frames, pose):
    for b in rig.pose.bones:
        b.rotation_quaternion = (1, 0, 0, 0)
        b.location = (0, 0, 0)
    data = rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    data.action = act
    last = {}
    for f in range(frames + 1):
        for bone, value in pose(rig, f / frames).items():
            q, loc = value if isinstance(value, tuple) else (value, None)
            if bone in last and last[bone].dot(q) < 0:
                q = -q
            last[bone] = q
            pb = rig.pose.bones[bone]
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=f)
            if loc is not None:
                pb.location = loc
                pb.keyframe_insert("location", frame=f)
    slot = data.action_slot
    for layer in act.layers:
        for strip in layer.strips:
            for curve in strip.channelbag(slot).fcurves:
                for key in curve.keyframe_points:
                    key.interpolation = "LINEAR"
    data.action = None
    track = data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, act)
    track.mute = True


clear()
bpy.context.scene.render.fps = FPS
rig = armature()
attach(rig)
sockets(rig)
for name, frames, pose in (("idle", 120, idle), ("trot", 90, trot), ("gallop", 60, gallop), ("halt", 60, halt), ("wheel_spin", 30, wheel_spin)):
    bake(rig, name, frames, pose)
for b in rig.pose.bones:
    b.rotation_quaternion = (1, 0, 0, 0)
    b.location = (0, 0, 0)
bpy.context.scene.frame_set(0)
print({a.name: tuple(a.frame_range) for a in bpy.data.actions})
