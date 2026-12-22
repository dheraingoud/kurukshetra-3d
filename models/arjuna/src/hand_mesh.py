# Reduces and unwraps the sculpted hand in Blender and saves data for painting.
# Run inside Blender with ROOT and WORK set, after hand_shape.py.
import bpy
import numpy as np

raw = np.load(WORK + r"\hand_shape.npz")
for name in ("hand_source",):
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old)
me = bpy.data.meshes.new("hand_source")
me.from_pydata(raw["v"].tolist(), [], raw["f"].tolist())
hand = bpy.data.objects.new("hand_source", me)
bpy.context.scene.collection.objects.link(hand)
bpy.ops.object.select_all(action="DESELECT")
hand.select_set(True)
bpy.context.view_layer.objects.active = hand
smooth = hand.modifiers.new("smooth", "SMOOTH")
smooth.factor, smooth.iterations = 0.5, 3
reduce = hand.modifiers.new("reduce", "DECIMATE")
reduce.ratio = 6000 / len(me.polygons)
for m in ("smooth", "reduce"):
    bpy.ops.object.modifier_apply(modifier=m)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.uv.smart_project(angle_limit=1.3, island_margin=0.006)
bpy.ops.object.mode_set(mode="OBJECT")
me.shade_smooth()
me.calc_loop_triangles()


def grab(items, key, width):
    a = np.empty(len(items) * width)
    items.foreach_get(key, a)
    return a.reshape(-1, width)


np.savez(
    WORK + r"\hand_bake.npz",
    co=grab(me.vertices, "co", 3), no=grab(me.vertices, "normal", 3), uv=grab(me.uv_layers[0].data, "uv", 2),
    tri=np.array([t.vertices[:] for t in me.loop_triangles]), loops=np.array([t.loops[:] for t in me.loop_triangles]),
)
hand.hide_set(True)
print("hand", len(me.vertices), "verts", len(me.polygons), "faces")
