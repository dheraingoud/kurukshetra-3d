# Swaps Arjuna's old head for the sculpted one built by shared/head_build.py and binds it to his skeleton.
# Run inside Blender after rig.py, animate.py and head_build.py, with ROOT and SHARED set.
import bmesh
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

rig, body, head = (bpy.data.objects[n] for n in ("arjuna_rig", "arjuna", "arjuna_head"))
edge = ([0, 0.07, 0.1, 0.12, 0.14], [1.495, 1.503, 1.540, 1.580, 1.605])
image = bpy.data.images.load(ROOT + r"\ref\body_color.png")
wide, high = image.size
pixels = np.array(image.pixels[:]).reshape(high, wide, -1)[..., :3].mean(-1)
shade = np.ones(len(body.data.vertices))
for loop, uv in zip(body.data.loops, body.data.uv_layers[0].data):
    shade[loop.vertex_index] = pixels[int(uv.uv.y % 1 * (high - 1)), int(uv.uv.x % 1 * (wide - 1))]
bpy.data.images.remove(image)
bm = bmesh.new()
bm.from_mesh(body.data)
bm.verts.ensure_lookup_table()
hair = [v for v in bm.verts if shade[v.index] < 0.22]


def unwanted(v):
    x, y, z = abs(v.co.x), v.co.y, v.co.z
    dark = shade[v.index] < 0.22
    if v.co.x < -0.11 and y > 0.1:
        return False
    return z > 1.61 or (y <= 0.08 and z > np.interp(x, *edge)) or (dark and z > (1.575 if x < 0.1 else 1.55 if v.co.x > 0 else 1.572) and x < 0.15)


old = [v for v in bm.verts if unwanted(v)]
gone = set(old)
hair = [v for v in hair if v not in gone]
bmesh.ops.delete(bm, geom=old, context="VERTS")
skin = BVHTree.FromPolygons([v.co for v in head.data.vertices], [p.vertices for p in head.data.polygons])
for v in hair:
    if v.co.z > 1.49 and v.co.y > 0.08 and abs(v.co.x) < 0.13:
        spot, normal, _, gap = skin.find_nearest(v.co, 0.07)
        if spot:
            v.co = v.co.lerp(spot - normal * 0.004, min(1, (v.co.z - 1.49) / 0.055))
bm.to_mesh(body.data)
bm.free()

ramp = lambda z, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((z - a) / (b - a), 0, 1))
z = np.array([v.co.z for v in head.data.vertices])
neck, skull = ramp(z, 1.465, 1.515), ramp(z, 1.525, 1.6)
head.vertex_groups.clear()
head.modifiers.clear()
for name, share in (("chest", 1 - neck), ("neck", neck * (1 - skull)), ("head", neck * skull)):
    group = head.vertex_groups.new(name=name)
    for i in np.nonzero(share > 0.002)[0]:
        group.add([int(i)], float(share[i]), "REPLACE")
head.parent = rig
head.modifiers.new("Armature", "ARMATURE").object = rig

m = body.data.materials[0].copy()
m.name = "arjuna_head"
for n in m.node_tree.nodes:
    if n.type == "TEX_IMAGE":
        kind = next(k for k in ("color", "normal", "orm") if k in n.image.filepath + n.image.name)
        space = n.image.colorspace_settings.name
        n.image = bpy.data.images.load(ROOT + rf"\textures\arjuna_head_{kind}.png", check_existing=True)
        n.image.reload()
        n.image.colorspace_settings.name = space
head.data.materials.clear()
head.data.materials.append(m)
rig.data.pose_position = "POSE"
print("old head verts removed:", len(old))
