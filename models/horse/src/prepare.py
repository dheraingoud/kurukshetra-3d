# Cleans the generated horse, turns it to face -Y at war-horse size, reduces and unwraps it for painting.
# Run in a blank Blender scene with ROOT (models/horse) and WORK (temp folder) set.
import bmesh
import bpy
import numpy as np

BACK_HEIGHT = 1.5
NARROW = 0.88
TARGET_TRIS = 22000

bpy.ops.import_scene.gltf(filepath=ROOT + r"\horse_shape.glb")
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
bmesh.ops.delete(bm, geom=[v for i in islands[1:] if len(i) < 2000 for v in i], context="VERTS")
co = np.array([v.co for v in bm.verts])
floor = co[:, 2].min()
back = co[(co[:, 0] > 0.05) & (co[:, 0] < 0.2), 2].max()
scale = BACK_HEIGHT / (back - floor)
middle = (co[:, 1].min() + co[:, 1].max()) / 2
withers = -0.17
for v in bm.verts:
    x, y, z = v.co
    v.co = (-(y - middle) * scale * NARROW * -1, (x - withers) * scale, (z - floor) * scale)
for v in bm.verts:
    v.co.x = -v.co.x
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(high.data)
bm.free()
high.name = "horse_high"
high.data.shade_smooth()
low = high.copy()
low.data = high.data.copy()
low.name = "horse"
bpy.context.scene.collection.objects.link(low)
bpy.ops.object.select_all(action="DESELECT")
low.select_set(True)
bpy.context.view_layer.objects.active = low
mod = low.modifiers.new("reduce", "DECIMATE")
mod.ratio = TARGET_TRIS / len(low.data.polygons)
bpy.ops.object.modifier_apply(modifier="reduce")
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


def grab(items, key, width):
    a = np.empty(len(items) * width)
    items.foreach_get(key, a)
    return a.reshape(-1, width)


hc = grab(high.data.vertices, "co", 3)
np.savez(
    WORK + r"\horse_bake.npz",
    co=grab(me.vertices, "co", 3), no=grab(me.vertices, "normal", 3), uv=grab(me.uv_layers[0].data, "uv", 2),
    tri=np.array([t.vertices[:] for t in me.loop_triangles]), loops=np.array([t.loops[:] for t in me.loop_triangles]), high_co=hc,
)
high.hide_set(True)
print("low", len(me.vertices), len(me.polygons), "bounds", hc.min(0).round(2), hc.max(0).round(2))
bpy.ops.wm.save_as_mainfile(filepath=ROOT + r"\horse.blend")
