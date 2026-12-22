# Cleans the generated Arjuna shape, scales it to 1.85 m and makes the unwrapped game mesh plus texture-bake data.
# Run in a blank Blender scene with ROOT (models/arjuna) and WORK (temp folder) set.
import bmesh
import bpy
import numpy as np
from mathutils import Vector

HEIGHT = 1.85
PROPORTION = (0.952, 0.893)
TARGET_TRIS = 32000

bpy.ops.import_scene.gltf(filepath=ROOT + r"\arjuna_shape.glb")
high = next(o for o in bpy.data.objects if o.type == "MESH")
high.parent = None
bpy.context.view_layer.objects.active = high
high.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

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
print("islands", [len(i) for i in islands[:8]])
bmesh.ops.delete(bm, geom=[v for i in islands[1:] for v in i], context="VERTS")
z = [v.co.z for v in bm.verts]
low_z = min(z)
scale = HEIGHT / (max(z) - low_z)
feet = [v.co.copy() for v in bm.verts if v.co.z < low_z + 0.12]
cx = (min(c.x for c in feet) + max(c.x for c in feet)) / 2
cy = (min(c.y for c in feet) + max(c.y for c in feet)) / 2
for v in bm.verts:
    v.co.x, v.co.y, v.co.z = (v.co.x - cx) * scale * PROPORTION[0], (v.co.y - cy) * scale * PROPORTION[1], (v.co.z - low_z) * scale
bm.to_mesh(high.data)
bm.free()
high.name = "arjuna_high"
high.data.shade_smooth()

low = high.copy()
low.data = high.data.copy()
low.name = "arjuna"
bpy.context.scene.collection.objects.link(low)
bpy.ops.object.select_all(action="DESELECT")
low.select_set(True)
bpy.context.view_layer.objects.active = low
mod = low.modifiers.new("reduce", "DECIMATE")
mod.ratio = TARGET_TRIS / len(low.data.polygons)
bpy.ops.object.modifier_apply(modifier="reduce")


def open_armpit(bm, side):
    point, up = Vector((side * 0.192, 0, 1.25)), Vector((side * -0.02, 0, 0.15)).normalized()
    normal = Vector((up.z * side, 0, -up.x * side)).normalized()
    near = [f for f in bm.faces if 1.15 < f.calc_center_median().z < 1.43 and 0.1 < f.calc_center_median().x * side < 0.3 and f.calc_center_median().y < 0.17]
    geom = list({v for f in near for v in f.verts} | {e for f in near for e in f.edges}) + near
    cut = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=point, plane_no=normal, dist=1e-5)["geom_cut"]
    seam = [e for e in cut if isinstance(e, bmesh.types.BMEdge) and max(v.co.z for v in e.verts) < 1.385 and len(e.link_faces) == 2]
    islands = []
    left = set(seam)
    while left:
        stack, group = [left.pop()], []
        while stack:
            e = stack.pop()
            group.append(e)
            for v in e.verts:
                for o in v.link_edges:
                    if o in left:
                        left.remove(o)
                        stack.append(o)
        islands.append(group)
    seam = max(islands, key=len)
    before = {e for e in bm.edges if len(e.link_faces) == 1}
    bmesh.ops.split_edges(bm, edges=seam)
    rim = [e for e in bm.edges if len(e.link_faces) == 1 and e not in before]
    outward = lambda e: (e.link_faces[0].calc_center_median() - point).dot(normal) > 0
    made = []
    for arm_side in (True, False):
        edges = [e for e in rim if outward(e) == arm_side]
        count = {}
        for e in edges:
            for v in e.verts:
                count.setdefault(v, []).append(e)
        ends = [v for v, es in count.items() if len(es) == 1]
        path, used = [ends[0]], set()
        while True:
            nxt = next((e for e in count[path[-1]] if e not in used), None)
            if not nxt:
                break
            used.add(nxt)
            path.append(nxt.other_vert(path[-1]))
        made.append(bm.faces.new(path))
        print("armpit", side, "arm" if arm_side else "torso", len(path), "rim verts, open ends", len(ends))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])


bm = bmesh.new()
bm.from_mesh(low.data)
for side in (1, -1):
    open_armpit(bm, side)
print("open edges left:", sum(len(e.link_faces) != 2 for e in bm.edges))
bm.to_mesh(low.data)
bm.free()
while low.data.uv_layers:
    low.data.uv_layers.remove(low.data.uv_layers[0])
low.data.materials.clear()
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.quads_convert_to_tris()
bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=0.002, area_weight=0.3)
bpy.ops.object.mode_set(mode="OBJECT")
low.data.shade_smooth()

me = low.data
me.calc_loop_triangles()
co = np.empty(len(me.vertices) * 3)
me.vertices.foreach_get("co", co)
no = np.empty(len(me.vertices) * 3)
me.vertices.foreach_get("normal", no)
uv = np.empty(len(me.loops) * 2)
me.uv_layers[0].data.foreach_get("uv", uv)
hc = np.empty(len(high.data.vertices) * 3)
high.data.vertices.foreach_get("co", hc)
hn = np.empty(len(high.data.vertices) * 3)
high.data.vertices.foreach_get("normal", hn)
np.savez(
    WORK + r"\arjuna_bake.npz",
    co=co.reshape(-1, 3), no=no.reshape(-1, 3), uv=uv.reshape(-1, 2),
    tri=np.array([t.vertices[:] for t in me.loop_triangles]), loops=np.array([t.loops[:] for t in me.loop_triangles]),
    high_co=hc.reshape(-1, 3), high_no=hn.reshape(-1, 3),
)
high.hide_set(True)
high.hide_render = True
print("low", len(me.vertices), len(me.polygons), "height", max(v.co.z for v in me.vertices))
bpy.ops.wm.save_as_mainfile(filepath=ROOT + r"\arjuna.blend")
