# Fills a hero's quiver with white-feathered arrows fanned from its base, locked to the chest bone.
# Run inside Blender after human_rig.py or dress.py with ROOT set.
import runpy
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

NAME = Path(ROOT).name
low, high = (Vector(p) for p in runpy.run_path(ROOT + r"\config.py")["QUIVER"])
rig, arrow = bpy.data.objects[NAME + "_rig"], bpy.data.objects["arrow"].data
if "quiver_arrows" in bpy.data.objects:
    bpy.data.objects.remove(bpy.data.objects["quiver_arrows"])
paint = next(m for m in arrow.materials if m.name.startswith("fletching")).node_tree.nodes
next(n for n in paint if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (0.74, 0.7, 0.62, 1)
axis = (high - low).normalized()
side = axis.cross(Vector((0, 1, 0))).normalized()
front = side.cross(axis)
verts, faces, mats = [], [], []
chance = np.random.default_rng(4)
for i, (u, v) in enumerate(((0, 0), (0.04, 0.012), (-0.038, 0.018), (0.014, -0.042), (-0.02, -0.036), (0.022, 0.046), (-0.012, 0.05), (0.046, -0.026))):
    mouth = high + side * u + front * v
    along = (mouth - low).normalized()
    tail = mouth + along * (0.2 + 0.05 * chance.random())
    place = Matrix.Translation(tail) @ Vector((0, -1, 0)).rotation_difference(-along).to_matrix().to_4x4() @ Matrix.Rotation(chance.random() * 6, 4, "Y") @ Matrix.Translation((-0.7, -0.2, -1))
    base = len(verts)
    verts += [place @ Vector((p.co.x, max(p.co.y, 0.02 - (high - low).length), p.co.z)) for p in arrow.vertices]
    faces += [[base + k for k in f.vertices] for f in arrow.polygons]
    mats += [f.material_index for f in arrow.polygons]
me = bpy.data.meshes.new("quiver_arrows")
me.from_pydata(verts, [], faces)
for m in arrow.materials:
    me.materials.append(m)
me.polygons.foreach_set("material_index", mats)
me.shade_smooth()
o = bpy.data.objects.new("quiver_arrows", me)
bpy.context.scene.collection.objects.link(o)
o.vertex_groups.new(name="chest").add(range(len(verts)), 1, "REPLACE")
o.parent = rig
o.modifiers.new("rig", "ARMATURE").object = rig
bpy.ops.wm.save_as_mainfile(filepath=ROOT + rf"\{NAME}.blend")
