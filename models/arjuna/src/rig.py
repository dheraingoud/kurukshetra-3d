# Builds Arjuna's skeleton, skin weights, bow, string and arrow. Run inside Blender after prepare.py and texture.py.
# Expects ROOT (models/arjuna).
import math
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, ROOT + r"\src")
import hand_shape

WRIST = Vector((0.336, -0.004, 0.915))
REACH = Vector((0.03, -0.22, -0.975)).normalized()
THUMB_SIDE = (Vector((0, -1, 0)) - REACH * -REACH.y).normalized()
HAND = Matrix((REACH, THUMB_SIDE, REACH.cross(THUMB_SIDE))).transposed()


def from_hand(point, s):
    q = WRIST + HAND @ Vector(point)
    return Vector((q.x * s, q.y, q.z))


BONES = [
    ("root", (0, 0.04, 0), (0, 0.04, 0.2), None),
    ("hips", (0, 0.045, 0.94), (0, 0.045, 1.05), "root"),
    ("spine", (0, 0.045, 1.05), (0, 0.05, 1.22), "hips"),
    ("chest", (0, 0.05, 1.22), (0, 0.06, 1.46), "spine"),
    ("neck", (0, 0.06, 1.47), (0, 0.045, 1.57), "chest"),
    ("head", (0, 0.045, 1.57), (0, 0.045, 1.84), "neck"),
]
for s, n in ((1, "L"), (-1, "R")):
    BONES += [
        (f"clavicle_{n}", (s * 0.04, 0.06, 1.44), (s * 0.195, 0.075, 1.44), "chest"),
        (f"upperarm_{n}", (s * 0.2, 0.075, 1.43), (s * 0.283, 0.085, 1.175), f"clavicle_{n}"),
        (f"forearm_{n}", (s * 0.283, 0.085, 1.175), from_hand((0, 0, 0), s), f"upperarm_{n}"),
        (f"hand_{n}", from_hand((0, 0, 0), s), from_hand((0.09, 0, 0), s), f"forearm_{n}"),
        (f"thigh_{n}", (s * 0.1, 0.045, 0.92), (s * 0.118, 0.045, 0.5), "hips"),
        (f"shin_{n}", (s * 0.118, 0.045, 0.5), (s * 0.132, 0.08, 0.09), f"thigh_{n}"),
        (f"foot_{n}", (s * 0.132, 0.08, 0.09), (s * 0.155, -0.1, 0.03), f"shin_{n}"),
    ]
    for finger, (points, _) in hand_shape.chains().items():
        for i in range(3):
            BONES.append((f"{finger}{i + 1}_{n}", from_hand(points[i], s), from_hand(points[i + 1], s), f"{finger}{i}_{n}" if i else f"hand_{n}"))
BONES += [
    ("bow", (0.7, 0, 1), (0.7, 0, 1.2), "root"),
    ("string", (0.7, 0.15, 1), (0.7, 0.15, 1.1), "bow"),
    ("arrow", (0.7, 0.2, 1), (0.7, -0.6, 1), "root"),
]
PROPS = {"bow", "string", "arrow", "root"}
body = bpy.data.objects["arjuna"]

for o in list(bpy.data.objects):
    if o.name not in ("arjuna", "arjuna_high", "hand_source"):
        bpy.data.objects.remove(o)
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
for m in list(bpy.data.meshes):
    if not m.users:
        bpy.data.meshes.remove(m)

arm = bpy.data.armatures.new("arjuna_rig")
rig = bpy.data.objects.new("arjuna_rig", arm)
scene = bpy.context.scene.collection
scene.objects.link(rig)
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
for name, head, tail, parent in BONES:
    b = arm.edit_bones.new(name)
    b.head, b.tail = head, tail
    b.parent = arm.edit_bones[parent] if parent else None
    b.use_deform = name not in PROPS and not name[:-2].endswith(("1", "2", "3"))
bpy.ops.object.mode_set(mode="OBJECT")

skin = bpy.data.materials.get("arjuna") or bpy.data.materials.new("arjuna")
skin.use_nodes = True
tree = skin.node_tree
shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
for n in [n for n in tree.nodes if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL")]:
    tree.nodes.remove(n)


def texture(kind, is_data):
    n = tree.nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(ROOT + rf"\textures\arjuna_{kind}.png", check_existing=True)
    n.image.reload()
    n.image.colorspace_settings.name = "Non-Color" if is_data else "sRGB"
    return n.outputs["Color"]


bump = tree.nodes.new("ShaderNodeNormalMap")
split = tree.nodes.new("ShaderNodeSeparateColor")
tree.links.new(texture("color", False), shader.inputs["Base Color"])
tree.links.new(texture("normal", True), bump.inputs["Color"])
tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
tree.links.new(texture("orm", True), split.inputs["Color"])
tree.links.new(split.outputs["Green"], shader.inputs["Roughness"])
tree.links.new(split.outputs["Blue"], shader.inputs["Metallic"])
skin.use_backface_culling = True
body.data.materials.clear()
body.data.materials.append(skin)

cut = bmesh.new()
cut.from_mesh(body.data)
sheet = cut.loops.layers.uv.active
for s in (1, -1):
    at = Vector((s * 0.336, -0.0045, 0.913))
    away = Vector((s * 0.095, -0.315, -0.945)).normalized()
    faces = [f for f in cut.faces if f.calc_center_median().x * s > 0.24 and f.calc_center_median().z < 1.05]
    geom = list({v for f in faces for v in f.verts} | {e for f in faces for e in f.edges}) + faces
    bmesh.ops.bisect_plane(cut, geom=geom, plane_co=at, plane_no=away, clear_outer=True, dist=1e-6)
    rim = [e for e in cut.edges if len(e.link_faces) == 1 and e.verts[0].co.x * s > 0.24]
    if not rim:
        continue
    inner = max((l for e in rim for l in e.link_loops), key=lambda l: l.vert.co.y)[sheet].uv.copy()
    for f in bmesh.ops.holes_fill(cut, edges=rim, sides=0)["faces"]:
        for l in f.loops:
            l[sheet].uv = inner
bmesh.ops.recalc_face_normals(cut, faces=cut.faces)
bmesh.ops.triangulate(cut, faces=[f for f in cut.faces if len(f.verts) > 3])
cut.to_mesh(body.data)
cut.free()

body.modifiers.clear()
body.vertex_groups.clear()
body.parent = None
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")

names = [g.name for g in body.vertex_groups]
W = np.zeros((len(body.data.vertices), len(names)))
for v in body.data.vertices:
    for g in v.groups:
        W[v.index, g.group] = g.weight
P = np.array([v.co for v in body.data.vertices])
print("unweighted vertices:", int((W.sum(1) < 1e-4).sum()), "of", len(P))
col = {n: i for i, n in enumerate(names)}


def only(mask, bone, amount=1.0):
    a = (amount * mask)[:, None]
    target = np.zeros((1, len(names)))
    target[0, col[bone]] = 1
    W[:] = W * (1 - a) + target * a


def ramp(t, a, b):
    return np.clip((t - a) / (b - a), 0, 1)


top, bottom = np.array([-0.2, 0.24, 1.72]), np.array([0.1, 0.225, 1.08])
axis = (bottom - top) / np.linalg.norm(bottom - top)
rel = P - top
along = np.clip(rel @ axis, 0, np.linalg.norm(bottom - top))
radial = np.linalg.norm(rel - along[:, None] * axis, axis=1)
quiver = (1 - ramp(radial, 0.085, 0.1)) * ramp(P[:, 1], 0.14, 0.17) * (np.abs(P[:, 0]) < 0.3)
only(quiver, "chest")
only(ramp(P[:, 2], 1.6, 1.64) * (radial > 0.1), "head")
arm_side = np.abs(P[:, 0])
seam = np.interp(P[:, 2], (0.72, 0.87, 1.02, 1.12, 1.25, 1.4), (0.25, 0.245, 0.228, 0.208, 0.192, 0.172))
links = np.array([e.vertices[:] for e in body.data.edges])
offset = arm_side - seam
rim = np.abs(offset) < 4e-4
pull = np.zeros(len(P))
np.add.at(pull, links[:, 0], np.where(rim[links[:, 1]], 0, offset[links[:, 1]]))
np.add.at(pull, links[:, 1], np.where(rim[links[:, 0]], 0, offset[links[:, 0]]))
beyond = np.where(rim, pull, offset) > 0
low_arm = (P[:, 2] < 1.385) & (P[:, 2] > 0.7)
limb = beyond & low_arm
inner = ~beyond & low_arm
for side in "LR":
    for part in ("upperarm", "forearm", "hand"):
        W[inner, col[f"{part}_{side}"]] = 0
for bone in ("hips", "spine", "chest", "thigh_L", "thigh_R", "shin_L", "shin_R", "clavicle_L", "clavicle_R"):
    W[limb, col[bone]] = 0
for a, b, sign in (("L", "R", 1), ("R", "L", -1)):
    wrong = P[:, 0] * sign < -0.02
    for part in ("thigh", "shin", "foot", "upperarm", "forearm", "hand", "clavicle"):
        W[wrong, col[f"{part}_{a}"]] = 0
skirt = ramp(P[:, 2], 0.45, 0.95) * (~limb)
for side in "LR":
    c = col[f"thigh_{side}"]
    move = W[:, c] * skirt * 0.55
    W[:, c] -= move
    W[:, col["hips"]] += move

cuff = beyond & (P[:, 2] < 1.1) & (P[:, 2] > 0.7)
for side, sign in (("L", 1), ("R", -1)):
    here = (cuff & (P[:, 0] * sign > 0)).astype(float)
    only(here, f"forearm_{side}")
empty = W.sum(1) < 1e-4
W[empty & (P[:, 2] >= 1.2) & ~beyond, col["chest"]] = 1
W[empty & (P[:, 2] < 1.2) & beyond & (P[:, 2] > 0.95) & (P[:, 0] > 0), col["forearm_L"]] = 1
W[empty & (P[:, 2] < 1.2) & beyond & (P[:, 2] > 0.95) & (P[:, 0] < 0), col["forearm_R"]] = 1
for side, sign in (("L", 1), ("R", -1)):
    W[empty & beyond & (P[:, 2] >= 1.18) & (P[:, 0] * sign > 0), col[f"upperarm_{side}"]] = 1
W[W.sum(1) < 1e-4, col["hips"]] = 1
W /= W.sum(1, keepdims=True)

height = P[:, 2]
width = 0.003 + 0.052 * ramp(height, 1.27, 1.41)
signed = np.where(rim & (height < 1.385), np.sign(pull) * 0.003, offset)
share = np.clip(signed / width * 0.5 + 0.5, 0, 1)
share = share * share * (3 - 2 * share) * (1 - 0.65 * ramp(height, 1.45, 1.5))
joint = (height > 1.2) & (height < 1.56) & (arm_side > 0.1) & (quiver < 0.5)
for side, sign in (("L", 1), ("R", -1)):
    here = joint & (P[:, 0] * sign > 0)
    lower = W[here][:, col[f"forearm_{side}"]]
    trunk = np.zeros((here.sum(), len(names)))
    lean = ramp(arm_side[here], 0.1, 0.19) * ramp(height[here], 1.36, 1.46)
    trunk[:, col["chest"]] = 1 - 0.75 * lean
    trunk[:, col[f"clavicle_{side}"]] = 0.75 * lean
    limb_part = np.zeros_like(trunk)
    limb_part[:, col[f"upperarm_{side}"]] = 1 - lower
    limb_part[:, col[f"forearm_{side}"]] = lower
    W[here] = trunk * (1 - share[here])[:, None] + limb_part * share[here][:, None]
W /= W.sum(1, keepdims=True)
edges = np.array([e.vertices[:] for e in body.data.edges])
for _ in range(4):
    acc = np.zeros_like(W)
    cnt = np.zeros(len(W))
    np.add.at(acc, edges[:, 0], W[edges[:, 1]])
    np.add.at(acc, edges[:, 1], W[edges[:, 0]])
    np.add.at(cnt, edges[:, 0], 1)
    np.add.at(cnt, edges[:, 1], 1)
    W = 0.5 * W + 0.5 * acc / np.maximum(cnt, 1)[:, None]
only(quiver, "chest")
order = np.argsort(-W, 1)[:, 4:]
np.put_along_axis(W, order, 0, 1)
W /= W.sum(1, keepdims=True)
for g in list(body.vertex_groups):
    body.vertex_groups.remove(g)
groups = [body.vertex_groups.new(name=n) for n in names]
for i, row in enumerate(W):
    for j in np.nonzero(row > 0.002)[0]:
        groups[j].add([i], float(row[j]), "REPLACE")


def smooth_step(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def finger_weights(p):
    chains = hand_shape.chains()
    table = {"forearm": np.zeros(len(p)), "hand": np.zeros(len(p))}
    gap, where = {}, {}
    for name, (pts, radii) in chains.items():
        d = []
        for a, b in zip(pts, pts[1:]):
            t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
            d.append(np.linalg.norm(p - a - t[:, None] * (b - a), axis=1))
        gap[name] = np.min(d, 0)
        where[name] = d
    nearest = np.array(list(gap))[np.argmin(np.array(list(gap.values())), 0)]
    for name, (pts, radii) in chains.items():
        mine = nearest == name
        bends = []
        for i in range(3):
            before = pts[i] - pts[i - 1] if i else (pts[1] - pts[0])
            axis = before / np.linalg.norm(before) + (pts[i + 1] - pts[i]) / np.linalg.norm(pts[i + 1] - pts[i])
            along = (p - pts[i]) @ (axis / np.linalg.norm(axis))
            soft = radii[i] * (1.0 if i else 1.25)
            bends.append(smooth_step(-soft, soft, along + (0.004 if i == 0 and name != "thumb" else 0)))
        reach = 1 - smooth_step(radii[0] * 1.25, radii[0] * 1.9, gap[name])
        one = bends[0] * reach
        table[f"{name}1"] = mine * one * (1 - bends[1])
        table[f"{name}2"] = mine * one * bends[1] * (1 - bends[2])
        table[f"{name}3"] = mine * one * bends[1] * bends[2]
        table["hand"] += mine * (1 - one)
    arm = 1 - smooth_step(-0.03, 0.012, p[:, 0])
    table["forearm"] = arm
    return {k: v if k == "forearm" else v * (1 - arm) for k, v in table.items()}


def add_hands():
    source = bpy.data.objects["hand_source"]
    shape = source.data
    local = np.array([v.co for v in shape.vertices])
    weights = finger_weights(local)
    layer = shape.uv_layers[0].data
    verts, faces, uvs, share = [], [], [], {}
    for s, n in ((1, "L"), (-1, "R")):
        base = len(verts)
        verts += [tuple(from_hand(v, s)) for v in local]
        for f in shape.polygons:
            ids, tex = [base + i for i in f.vertices], [tuple(layer[i].uv) for i in f.loop_indices]
            faces.append(ids if s > 0 else ids[::-1])
            uvs += tex if s > 0 else tex[::-1]
        for k, w in weights.items():
            share[f"{k}_{n}"] = [(int(base + i), float(w[i])) for i in np.nonzero(w > 0.004)[0]]
    me = bpy.data.meshes.new("hands")
    me.from_pydata(verts, [], faces)
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", [c for uv in uvs for c in uv])
    me.materials.append(bpy.data.materials["hands"])
    me.shade_smooth()
    o = bpy.data.objects.new("hands", me)
    scene.objects.link(o)
    for name, items in share.items():
        g = o.vertex_groups.new(name=name)
        for i, w in items:
            g.add([i], w, "REPLACE")
        arm.bones[name].use_deform = True
    o.parent = rig
    o.modifiers.new("rig", "ARMATURE").object = rig
    source.hide_set(True)


add_hands()


def plain(name, color, rough, metal):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


MATS = [plain("bow_wood", (0.09, 0.032, 0.014), 0.45, 0), plain("bow_gold", (0.78, 0.5, 0.17), 0.32, 1), plain("bow_string", (0.8, 0.72, 0.55), 0.8, 0), plain("fletching", (0.75, 0.6, 0.4), 0.85, 0)]


def tube(verts, faces, mats, path, radii, mat, seg=8, flat=1.0):
    base = len(verts)
    for i, p in enumerate(path):
        p = Vector(p)
        t = (Vector(path[min(i + 1, len(path) - 1)]) - Vector(path[max(i - 1, 0)])).normalized()
        side = Vector((1, 0, 0))
        up = side.cross(t).normalized()
        for k in range(seg):
            a = 2 * math.pi * k / seg
            verts.append(p + side * math.cos(a) * radii[i] * flat + up * math.sin(a) * radii[i])
    for i in range(len(path) - 1):
        for k in range(seg):
            q = [base + i * seg + k, base + i * seg + (k + 1) % seg, base + (i + 1) * seg + (k + 1) % seg, base + (i + 1) * seg + k]
            faces.append(q)
            mats.append(mat)
    faces.append([base + k for k in range(seg)][::-1])
    faces.append([base + (len(path) - 1) * seg + k for k in range(seg)])
    mats += [mat, mat]


def build(name, verts, faces, mats):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in MATS:
        me.materials.append(m)
    me.polygons.foreach_set("material_index", mats)
    me.validate()
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    scene.objects.link(o)
    return o


def follow(o, bone):
    o.parent = rig
    o.parent_type = "BONE"
    o.parent_bone = bone
    bpy.context.view_layer.update()
    o.matrix_world = Matrix.Identity(4)


C = Vector((0.7, 0, 1))
TIP_Z = 0.72


def limb_y(z):
    u = abs(z) / TIP_Z
    return 0.27 * u**1.7 - 0.12 * max(0, (u - 0.72) / 0.28) ** 1.6


v, f, m = [], [], []
zs = np.linspace(-TIP_Z, TIP_Z, 49)
tube(v, f, m, [C + Vector((0, limb_y(z), z)) for z in zs], [0.006 + 0.0125 * (1 - (abs(z) / TIP_Z) ** 1.5) for z in zs], 0, 10, 1.25)
for z, r, h in ((0, 0.0205, 0.075), (0.2, 0.0205, 0.018), (-0.2, 0.0205, 0.018), (0.46, 0.016, 0.03), (-0.46, 0.016, 0.03), (0.69, 0.0105, 0.03), (-0.69, 0.0105, 0.03)):
    ring = np.linspace(z - h, z + h, 5)
    tube(v, f, m, [C + Vector((0, limb_y(q), q)) for q in ring], [r, r * 1.12, r * 1.16, r * 1.12, r], 0 if z == 0 else 1, 10, 1.2)
follow(build("bow", v, f, m), "bow")

v, f, m = [], [], []
ends = limb_y(TIP_Z)
tube(v, f, m, [C + Vector((0, ends, z)) for z in (-TIP_Z, 0, TIP_Z)], [0.0022] * 3, 2, 5)
string = build("bowstring", v, f, m)
for name, picks in (("bow", [0, 1, 2, 3, 4, 10, 11, 12, 13, 14]), ("string", [5, 6, 7, 8, 9])):
    string.vertex_groups.new(name=name).add(picks, 1, "REPLACE")
string.parent = rig
string.modifiers.new("rig", "ARMATURE").object = rig
for b in ("bow", "string"):
    arm.bones[b].use_deform = True

v, f, m = [], [], []
tail = C + Vector((0, 0.2, 0))
tube(v, f, m, [tail + Vector((0, -y, 0)) for y in (0, 0.78)], [0.0042, 0.0042], 0, 6)
tube(v, f, m, [tail + Vector((0, -y, 0)) for y in (0.76, 0.785, 0.8, 0.86)], [0.005, 0.0065, 0.013, 0.0005], 1, 6, 0.5)
for k in range(3):
    a = 2 * math.pi * k / 3
    d = Vector((math.cos(a), 0, math.sin(a)))
    base = len(v)
    for y, h in ((0.03, 0.004), (0.045, 0.026), (0.13, 0.022), (0.17, 0.004)):
        for s in (-1, 1):
            v.append(tail + Vector((0, -y, 0)) + d * h + d.cross(Vector((0, 1, 0))) * 0.0008 * s)
    f += [[base, base + 2, base + 4, base + 6], [base + 7, base + 5, base + 3, base + 1]]
    m += [3, 3]
follow(build("arrow", v, f, m), "arrow")
for b in rig.pose.bones:
    b.rotation_mode = "QUATERNION"
bpy.ops.wm.save_as_mainfile(filepath=ROOT + r"\arjuna.blend")
print("bones", len(arm.bones), "string rest y", round(ends, 3))
