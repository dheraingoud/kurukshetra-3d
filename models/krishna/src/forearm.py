# Cuts the fused shawl and forearm off Krishna's right arm and replaces them with a mirrored copy of his clean left forearm.
# Run inside Blender after head_build.py and before human_rig.py; does nothing if already done.
import bmesh
import bpy
from mathutils import Vector

body = bpy.data.objects["krishna"]
if not body.get("clean_forearm"):
    cut, lap = 1.135, 1.165
    bm = bmesh.new()
    bm.from_mesh(body.data)
    uv = bm.loops.layers.uv.active
    source = [f for f in bm.faces if all(v.co.x > 0.2 and 0.88 < v.co.z < lap and abs(v.co.y) < 0.135 and v.co.x > 0.215 + 0.25 * max(0, 1.13 - v.co.z) for v in f.verts)]
    seeds = {f for f in source if f.calc_center_median().z < 0.96}
    group, todo, allowed = set(seeds), list(seeds), set(source)
    while todo:
        for e in todo.pop().edges:
            for f in e.link_faces:
                if f in allowed and f not in group:
                    group.add(f)
                    todo.append(f)
    shapes = [([v.co.copy() for v in f.verts], [l[uv].uv.copy() for l in f.loops], f.material_index) for f in group]
    edge = lambda z: -0.225 if z < 0.86 else -0.165 - 0.19 * max(0, 1.12 - z)
    gone = [v for v in bm.verts if 0.3 < v.co.z < cut and v.co.x < edge(v.co.z)]
    bmesh.ops.delete(bm, geom=gone, context="VERTS")
    made = {}

    def place(p):
        key = tuple(round(c, 6) for c in p)
        if key not in made:
            rise = max(0.0, min(1.0, (p.z - 0.888) / 0.24))
            made[key] = bm.verts.new(Vector((0.05 - p.x, p.y + 0.014 * rise, p.z)))
        return made[key]

    for points, coords, slot in shapes:
        f = bm.faces.new([place(p) for p in reversed(points)])
        f.smooth, f.material_index = True, slot
        for loop, c in zip(f.loops, reversed(coords)):
            loop[uv].uv = c
    bm.to_mesh(body.data)
    bm.free()
    body.data.validate()
    body["clean_forearm"] = True
    print("forearm faces", len(shapes), "removed verts", len(gone))
