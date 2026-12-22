# Cuts Krishna's peacock feather out of the crown panel of his sheet and sets it behind the crown as a curved card.
# Run inside Blender after human_rig.py with ROOT set. The cut-out itself is made by feather_cut.py.
import bpy

old = bpy.data.objects.get("feather")
if old:
    bpy.data.objects.remove(old)
rig = bpy.data.objects["krishna_rig"]
path = ROOT + r"\textures\feather_color.png"
image = bpy.data.images.load(path, check_existing=True)
image.reload()
NX, NY, WIDE, HIGH = 8, 8, 0.118, 0.100
verts, uvs = [], []
for j in range(NY + 1):
    for i in range(NX + 1):
        a, b = i / NX, j / NY
        verts.append((-0.036 + (a - 0.62) * WIDE, -0.062 + 0.014 * b * b + 0.05 * (a - 0.62) ** 2, 1.812 + (b - 0.02) * HIGH))
        uvs.append((a, b))
faces = [(j * (NX + 1) + i, j * (NX + 1) + i + 1, (j + 1) * (NX + 1) + i + 1, (j + 1) * (NX + 1) + i) for j in range(NY) for i in range(NX)]
me = bpy.data.meshes.new("feather")
me.from_pydata(verts, [], faces)
me.uv_layers.new(name="UVMap").data.foreach_set("uv", [c for f in faces for k in f for c in uvs[k]])
me.shade_smooth()
m = bpy.data.materials.get("feather") or bpy.data.materials.new("feather")
m.use_nodes = True
m.use_backface_culling = False
tree = m.node_tree
shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
for n in [n for n in tree.nodes if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL")]:
    tree.nodes.remove(n)
tex, cut = tree.nodes.new("ShaderNodeTexImage"), tree.nodes.new("ShaderNodeMath")
tex.image, cut.operation = image, "GREATER_THAN"
cut.inputs[1].default_value = 0.4
tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
tree.links.new(tex.outputs["Alpha"], cut.inputs[0])
tree.links.new(cut.outputs[0], shader.inputs["Alpha"])
shader.inputs["Roughness"].default_value = 0.75
me.materials.append(m)
o = bpy.data.objects.new("feather", me)
bpy.context.scene.collection.objects.link(o)
o.vertex_groups.new(name="head").add(range(len(verts)), 1, "REPLACE")
o.parent = rig
o.modifiers.new("rig", "ARMATURE").object = rig
