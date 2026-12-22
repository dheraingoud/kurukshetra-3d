# Turns a finished hero into a new one: keeps body, weights, hands, bow and clips; tucks away the old sash and arrows, adds a crown.
# Run in Blender with the base hero's .blend open (separate call) and ROOT, SHARED, WORK set. Paint next, then dress.py.
import importlib
import math
import runpy
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

if SHARED not in sys.path:
    sys.path.insert(0, SHARED)
import cutting

importlib.reload(cutting)
from cutting import bake_data, carve, grab, prism, soften, unwrap

cfg = runpy.run_path(ROOT + r"\config.py")
NAME, HEAD, BASE = Path(ROOT).name, cfg["HEAD"], cfg["BASE"]
for kind in (bpy.data.objects, bpy.data.armatures, bpy.data.meshes):
    for o in kind:
        o.name = o.name.replace(BASE, NAME)
body, head, high, rig = (bpy.data.objects[NAME + end] for end in ("", "_head", "_high", "_rig"))
rig.data.pose_position = "REST"


def ramp(t, a, b):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def put(o, P):
    o.data.vertices.foreach_set("co", P.ravel())
    o.data.update()


def tuck(o, twin, box, under):
    P = grab(o.data.vertices, "co", 3)
    for i in np.nonzero(((P > box[0]) & (P < box[1])).all(1))[0]:
        spot, normal, _, gap = twin.find_nearest(Vector(P[i]))
        if spot and (Vector(P[i]) - spot).dot(normal) > -under:
            P[i] = spot - normal * under
    put(o, P)


if cfg.get("TUCK"):
    P = grab(high.data.vertices, "co", 3) * (-1, 1, 1)
    twin = BVHTree.FromPolygons([Vector(p) for p in P], [list(p.vertices)[::-1] for p in high.data.polygons])
    tuck(high, twin, cfg["TUCK"], 0.0)
    cover = body.copy()
    cover.data = body.data.copy()
    bpy.context.scene.collection.objects.link(cover)
    inside = lambda v: all(a < c < b for a, c, b in zip(cfg["TUCK"][0], v.co, cfg["TUCK"][1]))
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if any(inside(v) for v in f.verts)], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(body.data)
    bm.free()
    lo, hi = Vector(cfg["TUCK"][0]) - Vector((0.04, 0.022, 0.022)), Vector(cfg["TUCK"][1]) + Vector((0.0, 0.025, 0.022))
    bm = bmesh.new()
    bm.from_mesh(cover.data)
    outside = [f for f in bm.faces if not (lo.x < -f.calc_center_median().x < hi.x and lo.y < f.calc_center_median().y < hi.y and lo.z < f.calc_center_median().z < hi.z)]
    bmesh.ops.delete(bm, geom=outside, context="FACES")
    for v in bm.verts:
        v.co.x *= -1
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(cover.data)
    bm.free()
    for a, b in (("_L", "_swap"), ("_R", "_L"), ("_swap", "_R")):
        for group in cover.vertex_groups:
            if group.name.endswith(a):
                group.name = group.name[: -len(a)] + b
    bpy.ops.object.select_all(action="DESELECT")
    for o in (cover, body):
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
for cut in cfg.get("BODY_CUTS", []):
    carve(body, prism(*cut))



def share_weights(part, source):
    tree = KDTree(len(source.data.vertices))
    for i, v in enumerate(source.data.vertices):
        tree.insert(v.co, i)
    tree.balance()
    names = [g.name for g in source.vertex_groups]
    for name in names:
        part.vertex_groups.new(name=name)
    for v in part.data.vertices:
        for g in source.data.vertices[tree.find(v.co)[1]].groups:
            part.vertex_groups[names[g.group]].add([v.index], g.weight, "REPLACE")


def merge(part, whole):
    bpy.ops.object.select_all(action="DESELECT")
    for o in (part, whole):
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = whole
    bpy.ops.object.join()


def heal(reach):
    a, b = (np.array(p) for p in cfg["QUIVER"])
    along = (b - a) / np.linalg.norm(b - a)
    a, b = a - along * 0.04, b + along * 0.05
    gap = lambda P: np.linalg.norm(P - a - np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a), axis=1)
    step, x0, z0 = 0.008, -0.24, 0.96
    size = (61, 82)
    cell = lambda P: tuple(np.clip(((P[:, axis] - low) / step).round().astype(int), 0, n - 1) for axis, low, n in ((0, x0, size[0]), (2, z0, size[1])))
    P = grab(high.data.vertices, "co", 3)
    known = (P[:, 1] > 0.06) & (gap(P) > reach) & (np.abs(P[:, 0]) < 0.2) & (P[:, 2] > z0) & (P[:, 2] < z0 + step * (size[1] - 1))
    field = np.full(size, -1.0)
    np.maximum.at(field, cell(P[known]), P[known, 1])
    fixed = field > 0
    field[~fixed] = field[fixed].mean()
    for _ in range(4000):
        edge = np.pad(field, 1, mode="edge")
        field = np.where(fixed, field, (edge[2:, 1:-1] + edge[:-2, 1:-1] + edge[1:-1, 2:] + edge[1:-1, :-2]) / 4)
    for o in (high, body):
        P = grab(o.data.vertices, "co", 3)
        out = (gap(P) < reach) & (P[:, 1] > field[cell(P)] + 0.004)
        if o is high:
            P[out, 1] = field[cell(P)][out]
            put(o, P)
        else:
            bm = bmesh.new()
            bm.from_mesh(o.data)
            bm.verts.ensure_lookup_table()
            bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(out)[0]], context="VERTS")
            bm.to_mesh(o.data)
            bm.free()
    i, k = np.meshgrid(range(size[0]), range(size[1]), indexing="ij")
    Q = np.stack([x0 + i * step, field + 0.001, z0 + k * step], -1)
    flat = np.array([1, 0, 1])
    line = np.linalg.norm((Q - a) * flat - np.clip(((Q - a) * flat) @ ((b - a) * flat) / (((b - a) * flat) @ ((b - a) * flat)), 0, 1)[..., None] * (b - a) * flat, axis=-1)
    use = (line < reach + 0.012) & (Q[..., 2] < 1.525) & (np.abs(Q[..., 0]) < np.interp(Q[..., 2], (1.0, 1.25, 1.4, 1.5), (0.165, 0.17, 0.195, 0.2)))
    ids = lambda r, c: r * size[1] + c
    part = add_part(Q.reshape(-1, 3), [[ids(r, c), ids(r, c + 1), ids(r + 1, c + 1), ids(r + 1, c)] for r in range(size[0] - 1) for c in range(size[1] - 1) if use[r : r + 2, c : c + 2].all()])
    finish_sheet(part)


def finish_sheet(part):
    bm = bmesh.new()
    bm.from_mesh(part.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    if sum(f.normal.y for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(part.data)
    bm.free()
    share_weights(part, body)
    merge(part, body)


def cape(spec):
    (a0, a1, az, ay), (b0, b1, bz, by) = spec["top"], spec["bottom"]
    wide, tall, verts, faces = 40, 60, [], []
    for layer in (0, 1):
        for r in range(tall + 1):
            v = r / tall
            for c in range(wide + 1):
                u = c / wide
                fold = (0.003 + 0.02 * v) * (0.6 * math.sin(u * 19 + 0.9 * math.sin(v * 4)) + 0.4 * math.sin(u * 41 + 2 * v)) + 0.012 * math.sin(v * 4 + u * 3) * v
                verts.append((a0 + (a1 - a0) * u + (b0 - a0 + (b1 - b0 - a1 + a0) * u) * v**0.7, ay + (by - ay) * (1 - (1 - v) ** 2.2) + fold - layer * 0.004, az + (bz - az) * v + 0.012 * math.sin(u * 9) * v))
        base = layer * (wide + 1) * (tall + 1)
        for r in range(tall):
            for c in range(wide):
                q = [base + r * (wide + 1) + c, base + (r + 1) * (wide + 1) + c, base + (r + 1) * (wide + 1) + c + 1, base + r * (wide + 1) + c + 1]
                faces.append(q if layer else q[::-1])
    me = bpy.data.meshes.new("cape")
    me.from_pydata(verts, [], faces)
    part = bpy.data.objects.new("cape", me)
    bpy.context.scene.collection.objects.link(part)
    if me.polygons[0].normal.y < 0:
        me.flip_normals()
    for name in ("chest", "spine", "hips"):
        part.vertex_groups.new(name=name)
    for i, p in enumerate(verts):
        high_share, low_share = float(ramp(p[2], 1.1, 1.4)), float(1 - ramp(p[2], 0.95, 1.2))
        for name, share in (("chest", high_share), ("hips", low_share * (1 - high_share)), ("spine", (1 - low_share) * (1 - high_share))):
            part.vertex_groups[name].add([i], share, "REPLACE")
    global cloth
    cloth = np.array(verts)
    merge(part, body)


def add_part(verts, faces):
    me = bpy.data.meshes.new("part")
    me.from_pydata([tuple(v) for v in verts], [], faces)
    o = bpy.data.objects.new("part", me)
    bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return o


def halo(spec):
    (cx, cy), unit, (x0, z0), y, inner, drop = spec["centre"], spec["unit"], spec["world"], spec["y"], spec["inner"], spec["drop"]
    image = bpy.data.images.load(ROOT + r"\ref\face.png")
    art = np.array(image.pixels[:]).reshape(image.size[1], image.size[0], -1)[::-1, :, :3] * 255
    bpy.data.images.remove(image)
    gold = (art[..., 0] - art[..., 2] > 34) & (art[..., 0] > 70)
    turns = np.radians(np.linspace(-drop, drop, 361))
    reach = np.arange(int(inner / unit), int(spec["outer"] / unit))
    rim = np.array([max([r for r in reach if gold[int(cy - r * math.cos(a)), int(cx + r * math.sin(a))]] or [reach[0] + 6]) for a in turns])
    rim = np.maximum(rim, rim[::-1]) * unit
    verts, faces = [], []
    for a, r in zip(turns, rim):
        for radius, depth in ((inner, 0.003), (inner + 0.004, 0.0055), (min(r, inner + 0.017), 0.0055), (r, 0.0012)):
            for s in (-1, 1):
                verts.append((x0 + radius * math.sin(a), y + s * depth, z0 + radius * math.cos(a)))
    ring = [0, 2, 4, 6, 7, 5, 3, 1]
    for i in range(len(turns) - 1):
        faces += [[i * 8 + a, i * 8 + b, i * 8 + 8 + b, i * 8 + 8 + a] for a, b in zip(ring, ring[1:] + ring[:1])]
    faces += [ring, [8 * (len(turns) - 1) + k for k in ring[::-1]]]
    return add_part(verts, faces)


def lathe(spec):
    x, y = spec["at"]
    verts = [(x + r * math.cos(k * math.pi / 14), y + r * math.sin(k * math.pi / 14), z) for r, z in spec["profile"] for k in range(28)]
    faces = [[i * 28 + k, i * 28 + (k + 1) % 28, i * 28 + 28 + (k + 1) % 28, i * 28 + 28 + k] for i in range(len(spec["profile"]) - 1) for k in range(28)]
    return add_part(verts, faces + [list(range(28))])


cloth = np.empty((0, 3))
if cfg.get("HEAL"):
    heal(cfg["HEAL"])
if cfg.get("CAPE"):
    cape(cfg["CAPE"])
if HEAD.get("dome"):
    line, puff = np.array(HEAD["dome"][0]).T, HEAD["dome"][1]
    for _ in range(2):
        soften(head, [((-0.2, -0.05, 1.72), (0.2, 0.25, 2.0), 18)], 0.03)
    P, N = grab(head.data.vertices, "co", 3), grab(head.data.vertices, "normal", 3)
    put(head, P + N * (puff * ramp(P[:, 2] - np.interp(P[:, 1], *line), -0.001, 0.005))[:, None])
soften(head, HEAD.get("smooth", []), 0.02)
if HEAD.get("beard"):
    depth, drop, (low, high_line), (mx, mz, mw, mh) = HEAD["beard"]
    P, N = grab(head.data.vertices, "co", 3), grab(head.data.vertices, "normal", 3)
    lips = 1 - ramp(np.hypot((P[:, 0] - mx) / mw, (P[:, 2] - mz) / mh), 0.75, 1.2)
    share = ramp(high_line - P[:, 2], 0, 0.014) * ramp(P[:, 2], low - 0.02, low) * ramp(-P[:, 1], -0.012, 0.02) * (1 - lips)
    tip = np.exp(-(((P[:, 0] - mx) / 0.028) ** 2) - ((P[:, 2] - low) / 0.016) ** 2) * ramp(-P[:, 1], 0.03, 0.06)
    P += N * (depth * share)[:, None]
    P[:, 2] -= drop * tip
    put(head, P)
    soften(head, [((mx - 0.06, -0.3, 1.585), (mx + 0.06, -0.03, mz - 0.006), 8), ((mx - 0.06, -0.3, mz + 0.008), (mx + 0.06, -0.03, 1.651), 6)], 0.008)
parts = [make(HEAD[key]) for key, make in (("halo", halo), ("knob", lathe)) if HEAD.get(key)]
bpy.ops.object.select_all(action="DESELECT")
for o in [*parts, head]:
    o.hide_set(False)
    o.select_set(True)
bpy.context.view_layer.objects.active = head
if parts:
    count = len(head.data.vertices)
    bpy.ops.object.join()
    head.vertex_groups["head"].add(range(count, len(head.data.vertices)), 1, "REPLACE")
for o in (body, head):
    o.data.validate()
    o.data.polygons.foreach_set("hide", [False] * len(o.data.polygons))
    unwrap(o, 0.8)

P = grab(head.data.vertices, "co", 3)
front = np.nonzero((P[:, 1] < 0) & (grab(head.data.vertices, "normal", 3)[:, 1] < 0))[0]
pins, pixels = (np.array(v, float) for v in zip(*cfg["FACE_POINTS"]))
spots = np.array([P[front[np.argmin(np.hypot(*(P[front][:, (0, 2)] - p).T))]] for p in pins])
middle, target = spots.mean(0), pixels * [1, -1]
u, s, v = np.linalg.svd(np.linalg.lstsq(spots - middle, target - target.mean(0), rcond=None)[0].T, full_matrices=False)
rows, size = u @ v, s.mean()
turn = np.array([rows[0], np.cross(rows[1], rows[0]), rows[1]])
miss = (spots - middle) @ rows.T * size + target.mean(0) - target
print("camera stretch", s.round(0), "turn", np.degrees(np.arctan2(turn[1, 0], turn[1, 1])).round(1), "tilt", np.degrees(np.arcsin(turn[1, 2])).round(1), "pin miss", np.hypot(*miss.T).round(0))
np.savez(WORK + rf"\{NAME}_headfit.npz", rotation=turn.T, scale=1.0, move=middle, camera=[size, size, *(target.mean(0) * [1, -1])])
place = np.eye(4)
place[:3, :3], place[:3, 3] = turn.T, middle
data = bake_data(head, head)
data["high_co"], data["high_no"] = (data["high_co"] - middle) @ turn.T, data["high_no"] @ turn.T
np.savez(WORK + rf"\{NAME}_head_bake.npz", place=place, **data)
data = bake_data(body, high)
Q = data["high_co"]
stays = (Q[:, 2] < 1.5) | ((Q[:, 0] < -0.1) & (Q[:, 1] > 0.15))
data["high_co"] = np.r_[Q[stays], P, cloth]
data["high_no"] = np.r_[data["high_no"][stays], grab(head.data.vertices, "normal", 3), np.tile([0.0, 1.0, 0.0], (len(cloth), 1))]
np.savez(WORK + rf"\{NAME}_bake.npz", **data)
bpy.ops.wm.save_as_mainfile(filepath=ROOT + rf"\{NAME}.blend")
print(NAME, len(body.data.polygons), "body tris", len(head.data.polygons), "head tris")
