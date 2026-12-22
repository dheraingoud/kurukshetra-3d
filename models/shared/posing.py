# Shared posing tools for Blender rigs: forward placement, exact two-bone limbs, and baking clips to NLA tracks.
# Poses hold each bone's world turn from rest (3x3) and joint position; basis() converts them to keyable transforms.
import math

import bpy
from mathutils import Euler, Matrix, Vector

TAU = 2 * math.pi


def ease(t):
    t = min(max(t, 0), 1)
    return t * t * (3 - 2 * t)


def span(t, a, b):
    return ease((t - a) / (b - a))


def mix(a, b, t):
    return a + (b - a) * t


def turn(x=0.0, y=0.0, z=0.0):
    return Euler((x, y, z), "XYZ").to_matrix()


def blend(a, b, t):
    return a.to_quaternion().slerp(b.to_quaternion(), t).to_matrix()


def frame(x, n):
    x = x.normalized()
    n = (n - x * n.dot(x)).normalized()
    return Matrix((x, n, x.cross(n))).transposed()


class Rig:
    def __init__(self, obj):
        self.obj = obj
        bones = obj.data.bones
        self.rest = {b.name: b.matrix_local.copy() for b in bones}
        self.head = {b.name: b.head_local.copy() for b in bones}
        self.tail = {b.name: b.tail_local.copy() for b in bones}
        self.parent = {b.name: b.parent.name if b.parent else None for b in bones}
        self.order = [b.name for b in bones]


class Pose:
    def __init__(self, rig):
        self.rig, self.rot, self.pos, self.scale = rig, {}, {}, {}

    def spin(self, bone, m, shift=(0, 0, 0)):
        p, head = self.rig.parent[bone], self.rig.head
        if p:
            self.rot[bone] = self.rot[p] @ m
            self.pos[bone] = self.pos[p] + self.rot[p] @ (head[bone] - head[p]) + Vector(shift)
        else:
            self.rot[bone], self.pos[bone] = m, head[bone] + Vector(shift)

    def world(self, bone, m, at=None):
        if at is None:
            p = self.rig.parent[bone]
            at = self.pos[p] + self.rot[p] @ (self.rig.head[bone] - self.rig.head[p])
        self.rot[bone], self.pos[bone] = m, Vector(at)

    def tip(self, bone, point=None):
        point = self.rig.tail[bone] if point is None else Vector(point)
        return self.pos[bone] + self.rot[bone] @ (point - self.rig.head[bone])

    def limb(self, a, b, target, hint, stretch=0.9985):
        head, tail = self.rig.head, self.rig.tail
        s = self.pos[a]
        la, lb = (tail[a] - head[a]).length, (tail[b] - head[b]).length
        d = Vector(target) - s
        dist = min(max(d.length, abs(la - lb) + 0.01), (la + lb) * stretch)
        d.normalize()
        bend = Vector(hint)
        bend = (bend - d * bend.dot(d)).normalized()
        c = (la * la + dist * dist - lb * lb) / (2 * la * dist)
        joint = s + d * la * c + bend * la * math.sqrt(max(0, 1 - c * c))
        end = s + d * dist
        u0, f0 = tail[a] - head[a], tail[b] - head[b]
        n0 = u0.cross(f0)
        u, f = joint - s, end - joint
        n = u.cross(f)
        if n0.length < 1e-5 or n0.normalized().dot(n.normalized()) < -0.2 and n0.length < 0.03:
            n0 = n
        self.rot[a] = frame(u, n) @ frame(u0, n0).transposed()
        self.rot[b] = frame(f, n) @ frame(f0, n0).transposed()
        self.pos[b] = joint
        return end

    def basis(self):
        out, done, rest = {}, {}, self.rig.rest
        for b in self.rig.order:
            m = Matrix.Translation(self.pos[b]) @ (self.rot[b] @ rest[b].to_3x3()).to_4x4()
            done[b] = m
            p = self.rig.parent[b]
            base = done[p] @ rest[p].inverted() @ rest[b] if p else rest[b]
            out[b] = base.inverted() @ m
        return out


def clear(obj):
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    if obj.animation_data:
        obj.animation_data_clear()
    obj.data.pose_position = "POSE"
    for b in obj.pose.bones:
        b.rotation_mode = "QUATERNION"


def bake(rig, name, poses, moving):
    obj = rig.obj
    data = obj.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    data.action = act
    last = {}
    for i, p in enumerate(poses):
        for b, m in p.basis().items():
            loc, q, _ = m.decompose()
            if b in last and last[b].dot(q) < 0:
                q = -q
            last[b] = q
            pb = obj.pose.bones[b]
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=i)
            if b in moving:
                pb.location = loc
                pb.keyframe_insert("location", frame=i)
            if b in p.scale:
                pb.scale = (p.scale[b],) * 3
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
