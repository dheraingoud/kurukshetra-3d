# Builds the horse skeleton and skin weights. Run inside Blender after prepare.py with ROOT (models/horse) set.
# Forward is -Y; the horse's left is +X.
import bpy
import numpy as np

BONES = [
    ("root", (0, 0, 0), (0, -0.3, 0), None),
    ("barrel", (0, 0.35, 1.25), (0, 0.0, 1.25), "root"),
    ("croup", (0, 0.45, 1.33), (0, 0.98, 1.38), "barrel"),
    ("chest", (0, 0.05, 1.28), (0, -0.35, 1.25), "barrel"),
    ("neck1", (0, -0.27, 1.36), (0, -0.43, 1.52), "chest"),
    ("neck2", (0, -0.43, 1.52), (0, -0.56, 1.67), "neck1"),
    ("neck3", (0, -0.56, 1.67), (0, -0.67, 1.77), "neck2"),
    ("head", (0, -0.67, 1.77), (0, -0.98, 1.42), "neck3"),
    ("tail1", (0, 1.07, 1.43), (0, 1.2, 1.36), "croup"),
    ("tail2", (0, 1.2, 1.36), (0, 1.27, 1.12), "tail1"),
    ("tail3", (0, 1.27, 1.12), (0, 1.27, 0.84), "tail2"),
    ("tail4", (0, 1.27, 0.84), (0, 1.29, 0.56), "tail3"),
    ("tail5", (0, 1.29, 0.56), (0, 1.35, 0.28), "tail4"),
]
LEGS = {
    "fore": (("scapula", "humerus", "forearm", "cannon", "pastern", "hoof"), ((0.09, -0.1, 1.42), (0.15, -0.4, 1.09), (0.16, -0.18, 0.88), (0.16, -0.222, 0.5), (0.172, -0.21, 0.19), (0.186, -0.255, 0.085), (0.187, -0.36, 0.015)), "chest"),
    "hind": (("femur", "tibia", "hock", "ankle", "toe"), ((0.14, 0.76, 1.24), (0.175, 0.66, 0.95), (0.176, 0.985, 0.56), (0.185, 0.965, 0.2), (0.195, 0.915, 0.085), (0.195, 0.81, 0.015)), "croup"),
}
for s, n in ((1, "L"), (-1, "R")):
    for names, points, base in LEGS.values():
        for i, name in enumerate(names):
            a, b = [(s * p[0], p[1], p[2]) for p in points[i : i + 2]]
            BONES.append((f"{name}_{n}", a, b, f"{names[i - 1]}_{n}" if i else base))

body = bpy.data.objects["horse"]
for o in list(bpy.data.objects):
    if o.name not in ("horse", "horse_high"):
        bpy.data.objects.remove(o)
for m in list(bpy.data.meshes):
    if not m.users:
        bpy.data.meshes.remove(m)
body.hide_set(False)
arm = bpy.data.armatures.new("horse_rig")
rig = bpy.data.objects.new("horse_rig", arm)
bpy.context.scene.collection.objects.link(rig)
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
for name, head, tail, parent in BONES:
    b = arm.edit_bones.new(name)
    b.head, b.tail = head, tail
    b.parent = arm.edit_bones[parent] if parent else None
    b.use_deform = name != "root"
bpy.ops.object.mode_set(mode="OBJECT")
body.modifiers.clear()
body.vertex_groups.clear()
body.parent = None
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
names = [g.name for g in body.vertex_groups]
col = {n: i for i, n in enumerate(names)}
P = np.array([v.co for v in body.data.vertices])
W = np.zeros((len(P), len(names)))
for v in body.data.vertices:
    for g in v.groups:
        W[v.index, g.group] = g.weight
print("unweighted", int((W.sum(1) < 1e-4).sum()), "of", len(P))


def ramp(t, a, b):
    return np.clip((t - a) / (b - a), 0, 1)


x, y, z = P.T
for a, sign in (("L", 1), ("R", -1)):
    for names_, _, _ in LEGS.values():
        for part in names_:
            W[:, col[f"{part}_{a}"]] *= ramp(x * sign, -0.03, 0.03)
fore, hind = [[f"{p}_{s}" for s in "LR" for p in LEGS[k][0]] for k in ("fore", "hind")]
for bone in fore:
    W[:, col[bone]] *= 1 - ramp(y, 0.0, 0.3)
for bone in hind:
    W[:, col[bone]] *= ramp(y, 0.3, 0.62)
for side in "LR":
    W[:, col[f"femur_{side}"]] *= 1 - 0.85 * ramp(z, 0.95, 1.4)
    W[:, col[f"scapula_{side}"]] *= 1 - 0.7 * ramp(z, 1.15, 1.45)
    W[:, col[f"humerus_{side}"]] *= 1 - 0.8 * ramp(z, 0.95, 1.25)
W[:, col["croup"]] += 0.6 * ramp(y, 0.35, 0.7) * ramp(z, 0.95, 1.2)
W[:, col["chest"]] += 0.6 * (1 - ramp(y, -0.05, 0.2)) * ramp(z, 0.95, 1.2) * ramp(y, -0.5, -0.3)
low = 1 - ramp(z, 0.8, 0.95)
for bone in ("barrel", "chest", "croup"):
    W[:, col[bone]] *= 1 - low * (np.abs(x) > 0.08)
tails = [f"tail{i}" for i in range(1, 6)]
in_tail = ramp(y, 1.07, 1.13) * np.maximum(ramp(z, 0, 0.01), 0)
in_tail = np.where((y > 1.04) & (z < 1.25) & (np.abs(x) < 0.17), np.maximum(in_tail, ramp(y, 1.05, 1.1)), in_tail)
for i in range(len(names)):
    if names[i] in tails:
        W[:, i] = 0
    else:
        W[:, i] *= 1 - in_tail
marks = np.array([1.43, 1.36, 1.12, 0.84, 0.56, 0.28])
place = np.interp(-z, -marks, np.arange(6.0))
place = np.where(z > 1.3, np.clip((y - 1.07) / 0.13, 0, 1), place)
for i, bone in enumerate(tails):
    share = np.clip(1 - np.abs(np.clip(place, 0.5, 4.5) - 0.5 - i), 0, 1)
    W[:, col[bone]] = share * in_tail
centre = np.interp(y, (-1.0, -0.67, -0.4, -0.2), (1.45, 1.55, 1.3, 1.25))
strap = (np.abs(x) > np.interp(y, (-0.95, -0.8, -0.5, -0.3), (0.075, 0.1, 0.15, 0.24))) & (z < 1.56) & (z > 1.2) & (y < -0.42) & (y > -0.86)
W[strap] = 0
t = ramp(y[strap], -0.84, -0.42)
W[strap, col["head"]] = 1 - t
W[strap, col["chest"]] = t
print("rein points", int(strap.sum()))
empty = W.sum(1) < 1e-4
W[empty, col["barrel"]] = 1
W /= W.sum(1, keepdims=True)
edges = np.array([e.vertices[:] for e in body.data.edges])
for _ in range(14):
    acc, cnt = np.zeros_like(W), np.zeros(len(W))
    np.add.at(acc, edges[:, 0], W[edges[:, 1]])
    np.add.at(acc, edges[:, 1], W[edges[:, 0]])
    np.add.at(cnt, edges.ravel(), 1)
    W = 0.5 * W + 0.5 * acc / np.maximum(cnt, 1)[:, None]
order = np.argsort(-W, 1)[:, 4:]
np.put_along_axis(W, order, 0, 1)
W /= W.sum(1, keepdims=True)
for g in list(body.vertex_groups):
    body.vertex_groups.remove(g)
groups = [body.vertex_groups.new(name=n) for n in names]
for i, row in enumerate(W):
    for j in np.nonzero(row > 0.002)[0]:
        groups[j].add([i], float(row[j]), "REPLACE")


def coat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = True
    tree = m.node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    for n in [n for n in tree.nodes if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL")]:
        tree.nodes.remove(n)

    def texture(kind, is_data):
        n = tree.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(ROOT + rf"\textures\{name}_{kind}.png", check_existing=True)
        n.image.reload()
        n.image.colorspace_settings.name = "Non-Color" if is_data else "sRGB"
        return n.outputs["Color"]

    bump, split = tree.nodes.new("ShaderNodeNormalMap"), tree.nodes.new("ShaderNodeSeparateColor")
    link = tree.links.new
    link(texture("color", False), shader.inputs["Base Color"])
    link(texture("normal", True), bump.inputs["Color"])
    link(bump.outputs["Normal"], shader.inputs["Normal"])
    link(texture("orm", True), split.inputs["Color"])
    link(split.outputs["Green"], shader.inputs["Roughness"])
    link(split.outputs["Blue"], shader.inputs["Metallic"])
    return m


body.data.materials.clear()
for name in ("shaibya", "sugriva", "meghapushpa", "balahaka"):
    coat(name).use_fake_user = True
body.data.materials.append(bpy.data.materials["shaibya"])
bpy.ops.wm.save_as_mainfile(filepath=ROOT + r"\horse.blend")
print("bones", len(arm.bones))
