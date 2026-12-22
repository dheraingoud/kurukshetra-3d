# Turns a generated character shape into a game mesh: scale, split fused arms, remove hands, reduce, unwrap, save bake data.
# Run in a blank Blender scene with ROOT (models/<name>), SHARED and WORK (temp folder) set.
import importlib
import runpy
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

if SHARED not in sys.path:
    sys.path.insert(0, SHARED)
import cutting

importlib.reload(cutting)
from cutting import bake_data, carve, prism, reduce_to, soften, solid, tidy, unwrap

cfg = runpy.run_path(ROOT + r"\config.py")
NAME = cfg["NAME"]
bpy.ops.import_scene.gltf(filepath=ROOT + rf"\{NAME}_shape.glb")
high = next(o for o in bpy.data.objects if o.type == "MESH")
world = high.matrix_world.copy()
high.parent = None
high.data.transform(world)
high.matrix_world.identity()
for o in list(bpy.data.objects):
    if o != high:
        bpy.data.objects.remove(o)

bm = bmesh.new()
bm.from_mesh(high.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
seen, islands = set(), []
for v in bm.verts:
    if v in seen:
        continue
    stack, island = [v], []
    seen.add(v)
    while stack:
        a = stack.pop()
        island.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b not in seen:
                seen.add(b)
                stack.append(b)
    islands.append(island)
islands.sort(key=len, reverse=True)
print("islands", [len(i) for i in islands[:6]])
bmesh.ops.delete(bm, geom=[v for i in islands if len(i) < 0.01 * len(islands[0]) for v in i], context="VERTS")
z = [v.co.z for v in bm.verts]
low_z, scale = min(z), cfg["HEIGHT"] / (max(z) - min(z))
px, py = cfg.get("PROPORTION", (1, 1))
for v in bm.verts:
    v.co = Vector((v.co.x * px, v.co.y * py, v.co.z - low_z)) * scale
bm.to_mesh(high.data)
bm.free()
high.name = NAME + "_high"
high.data.shade_smooth()


def ribbon(points, depth, thick=0.004):
    pts = [Vector((x, 0, z)) for x, z in points]
    rows = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = Vector((d.z, 0, -d.x)) * thick / 2
        rows += [(q.x, y, q.z) for q in (p - side, p + side) for y in depth]
    faces = [(0, 1, 3, 2), tuple(4 * (len(pts) - 1) + k for k in (0, 1, 3, 2))]
    for i in range(len(pts) - 1):
        a, b = 4 * i, 4 * i + 4
        faces += [(a + j, a + k, b + k, b + j) for j, k in ((0, 1), (1, 3), (3, 2), (2, 0))]
    return solid(rows, faces)


def block(lo, hi):
    v = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
    return solid(v, [(0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5)])


body = high.copy()
body.data = high.data.copy()
body.name = NAME
bpy.context.scene.collection.objects.link(body)
reduce_to(body, cfg["TRIS"] * 4)
cutters = [ribbon(p, cfg["SEAM_DEPTH"]) for p in cfg["SEAMS"].values()] + [block(*b) for b in cfg["HAND_BOXES"]] + [prism(*p) for p in cfg.get("BODY_CUTS", [])]
for cutter in cutters:
    carve(body, cutter)
reduce_to(body, cfg["TRIS"])
tidy(body)
soften(body, cfg.get("BODY_SOFT", []))
if "NECK_SINK" in cfg:
    (cx, cy), (inner, outer), floor, depth = cfg["NECK_SINK"]
    body.data.shade_smooth()
    moves = []
    for v in body.data.vertices:
        r = ((v.co.x - cx) ** 2 + (v.co.y - cy) ** 2) ** 0.5
        k = min(max((outer - r) / (outer - inner), 0), 1) * min(max((v.co.z - floor) / 0.03, 0), 1)
        moves.append(v.co - v.normal * depth * k)
    for v, p in zip(body.data.vertices, moves):
        v.co = p
unwrap(body)
np.savez(WORK + rf"\{NAME}_bake.npz", **bake_data(body, high))
high.hide_set(True)
high.hide_render = True
bpy.ops.wm.save_as_mainfile(filepath=ROOT + rf"\{NAME}.blend")
print(NAME, len(body.data.vertices), "verts", len(body.data.polygons), "tris")
