# Lays a pleated shawl, textured from the concept art, over Krishna's right forearm in his standing pose and skins it.
# Run inside Blender after animate.py with ROOT set; textures/shawl_color.png comes from armless.py.
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

rig = bpy.data.objects["krishna_rig"]
if bpy.data.objects.get("shawl"):
    bpy.data.objects.remove(bpy.data.objects["shawl"])
rig.data.pose_position = "POSE"
rig.animation_data.action = bpy.data.actions["hold"]
bpy.context.scene.frame_set(0)
bpy.context.view_layer.update()
pose = {n: rig.pose.bones[n].matrix @ rig.data.bones[n].matrix_local.inverted() for n in ("forearm_R", "drape1", "drape2", "drape3")}
elbow, wrist = rig.pose.bones["forearm_R"].head.copy(), rig.pose.bones["forearm_R"].tail.copy()
along = Vector((wrist.x - elbow.x, wrist.y - elbow.y, 0)).normalized()
out = Vector((along.y, -along.x, 0))
if out.x > 0:
    out = -out
middle = elbow.lerp(wrist, 0.42)
slope = (wrist.z - elbow.z) / (Vector((wrist.x - elbow.x, wrist.y - elbow.y)).length)
NX, RADIUS = 44, 0.073
OUTER, INNER = 0.56, 0.46
arc = math.pi * RADIUS
stops = list(np.linspace(-OUTER, 0, 30)) + list(np.linspace(0, arc, 13)[1:-1]) + list(np.linspace(arc, arc + INNER, 26))
verts, uvs, skins = [], [], []
for t in stops:
    fall = max(0.0, -t, t - arc)
    side = 1 if t < arc / 2 else -1
    spread = min(1.0, fall / 0.3)
    for i in range(NX + 1):
        u = i / NX - 0.5
        width = 0.115 + 0.095 * spread
        fold = math.sin(u * math.tau * 3.0 + 0.7 * side) + 0.45 * math.sin(u * math.tau * 5.0 + 1.9 + side)
        ripple = (0.004 + 0.024 * spread) * fold
        if fall > 0:
            away = RADIUS * (1 - 0.3 * min(1, fall / 0.35)) + ripple
            base = middle + along * (u * width) + out * side * away
            base.z += slope * u * width * (1 - spread) - fall - 0.03 * spread * math.sin((u + 0.5) * math.pi * 1.5)
        else:
            a = t / RADIUS
            reach = RADIUS + ripple * 0.8 + 0.002
            base = middle + along * (u * width) + out * math.cos(a) * reach
            base.z += slope * u * width + math.sin(a) * reach
        verts.append(base)
        length = OUTER if side > 0 else INNER
        uvs.append((i / NX if side > 0 else 1 - i / NX, max(0.0, (length - fall) / 0.66)))
        place = min(2.999, fall / 0.2)
        hold = max(0.0, 1 - fall / 0.09)
        share = {"forearm_R": hold}
        k = int(place)
        share[f"drape{k + 1}"] = (1 - hold) * (1 - max(0, place - k - 0.5)) if k < 2 else 1 - hold
        if k < 2:
            share[f"drape{k + 2}"] = (1 - hold) * max(0, place - k - 0.5)
        skins.append({n: w for n, w in share.items() if w > 0.001})
rest = []
for p, share in zip(verts, skins):
    total = sum(share.values())
    m = sum((pose[n] * (w / total) for n, w in share.items()), Matrix(((0,) * 4,) * 4))
    rest.append(m.inverted() @ p)
row = NX + 1
faces = [(j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i) for j in range(len(stops) - 1) for i in range(NX)]
me = bpy.data.meshes.new("shawl")
me.from_pydata(rest, [], faces)
me.uv_layers.new(name="UVMap").data.foreach_set("uv", [c for f in faces for k in f for c in uvs[k]])
me.shade_smooth()
m = bpy.data.materials.get("shawl") or bpy.data.materials.new("shawl")
m.use_nodes = True
m.use_backface_culling = False
tree = m.node_tree
shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
for n in [n for n in tree.nodes if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL")]:
    tree.nodes.remove(n)
tex = tree.nodes.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(ROOT + r"\textures\shawl_color.png", check_existing=True)
tex.image.reload()
tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
shader.inputs["Roughness"].default_value = 0.6
me.materials.append(m)
o = bpy.data.objects.new("shawl", me)
bpy.context.scene.collection.objects.link(o)
for n in pose:
    g = o.vertex_groups.new(name=n)
    for i, share in enumerate(skins):
        if n in share:
            g.add([i], share[n] / sum(share.values()), "REPLACE")
o.parent = rig
o.modifiers.new("rig", "ARMATURE").object = rig
bpy.ops.wm.save_as_mainfile(filepath=ROOT + r"\krishna.blend")
print("shawl", len(rest), "verts")
