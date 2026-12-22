# Builds a character's skeleton, skin weights, jointed hands and materials from the measurements in config.py.
# Run inside Blender after painting, with ROOT (models/<name>) and SHARED set. Bone names match Arjuna's.
import runpy
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

ARJUNA = SHARED + r"\..\arjuna"
if ARJUNA + r"\src" not in sys.path:
    sys.path.insert(0, ARJUNA + r"\src")
import hand_shape

cfg = runpy.run_path(ROOT + r"\config.py")
NAME = cfg["NAME"]
J = {k: Vector(v) for k, v in cfg["JOINTS"].items()}
SIDES = (("L", 1), ("R", -1))
CHAINS = hand_shape.chains()
DIGITS = list(CHAINS)
flip = lambda v, s: Vector((v.x * s, v.y, v.z))


def hand_frame(n, s):
    reach = flip(J[f"wrist_{n}"] - J[f"elbow_{n}"], s).normalized()
    thumb = Vector((0, -1, 0))
    thumb = (thumb - reach * thumb.dot(reach)).normalized()
    return Matrix((reach, thumb, reach.cross(thumb))).transposed()


def from_hand(point, n, s):
    q = flip(J[f"wrist_{n}"], s) + hand_frame(n, s) @ (Vector(point) * cfg.get("HAND_SCALE", 1))
    return flip(q, s)


BONES = [("root", (0, 0, 0), (0, 0, 0.2), None)]
for a, b, parent in (("hips", "spine", "root"), ("spine", "chest", "hips"), ("chest", "neck", "spine"), ("neck", "head", "chest"), ("head", "top", "neck")):
    BONES.append((a, J[a], J[b], parent))
for n, s in SIDES:
    BONES += [
        (f"clavicle_{n}", J["neck"] + Vector((s * 0.04, -0.01, -0.02)), J[f"shoulder_{n}"] + Vector((0, 0, 0.01)), "chest"),
        (f"upperarm_{n}", J[f"shoulder_{n}"], J[f"elbow_{n}"], f"clavicle_{n}"),
        (f"forearm_{n}", J[f"elbow_{n}"], J[f"wrist_{n}"], f"upperarm_{n}"),
        (f"hand_{n}", J[f"wrist_{n}"], from_hand((0.09, 0, 0), n, s), f"forearm_{n}"),
        (f"grip_{n}", from_hand((0.078, 0, 0.0415), n, s), from_hand((0.078, 0.05, 0.0415), n, s), f"hand_{n}"),
        (f"thigh_{n}", J[f"hip_{n}"], J[f"knee_{n}"], "hips"),
        (f"shin_{n}", J[f"knee_{n}"], J[f"ankle_{n}"], f"thigh_{n}"),
        (f"foot_{n}", J[f"ankle_{n}"], J[f"toe_{n}"], f"shin_{n}"),
    ]
    for digit, (points, _) in CHAINS.items():
        for i in range(3):
            BONES.append((f"{digit}{i + 1}_{n}", from_hand(points[i], n, s), from_hand(points[i + 1], n, s), f"{digit}{i}_{n}" if i else f"hand_{n}"))
for name, d in cfg.get("DRAPES", {}).items():
    for i, (a, b) in enumerate(zip(d["points"], d["points"][1:])):
        BONES.append((f"{name}{i + 1}", a, b, f"{name}{i}" if i else f"forearm_{d['side']}"))
PROPS = {"bow": ((0.7, 0, 1), (0.7, 0, 1.2), "root"), "string": ((0.7, 0.15, 1), (0.7, 0.15, 1.1), "bow"), "arrow": ((0.7, 0.2, 1), (0.7, -0.6, 1), "root")} if cfg.get("ARCHER") else {}
BONES += [(name, *b) for name, b in PROPS.items()]

for o in list(bpy.data.objects):
    if o.name in ("hands", "hand_source", "bow", "bowstring", "arrow") or o.type == "ARMATURE":
        bpy.data.objects.remove(o)
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
arm = bpy.data.armatures.new(NAME + "_rig")
rig = bpy.data.objects.new(NAME + "_rig", arm)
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
    b.use_deform = name != "root" and not name.startswith("grip") and name != "arrow"
bpy.ops.object.mode_set(mode="OBJECT")
NAMES = [b[0] for b in BONES]
COL = {n: i for i, n in enumerate(NAMES)}


def ramp(t, a, b):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def segment(P, a, b):
    a, b = np.array(a), np.array(b)
    t = np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * (b - a), axis=1)


def put(W, bone, amount):
    W[:, COL[bone]] += amount


def trunk(P):
    W = np.zeros((len(P), len(NAMES)))
    z = P[:, 2]
    up = [ramp(z, J[b].z - w, J[b].z + w) for b, w in (("spine", 0.06), ("chest", 0.07), ("neck", 0.03), ("head", 0.03))]
    chain = ["hips", "spine", "chest", "neck", "head"]
    for i, bone in enumerate(chain):
        put(W, bone, (up[i - 1] if i else 1) * (1 - up[i] if i < 4 else 1))
    return W


def lower(P):
    W = trunk(P)
    x, y, z = P.T
    knee, ankle = (J["knee_L"].z + J["knee_R"].z) / 2, (J["ankle_L"].z + J["ankle_R"].z) / 2
    loose = np.maximum(ramp(-y, 0.12, 0.16), ramp(y, 0.115, 0.15)) * ramp(z, 0.25, 0.4)
    share = (0.5 * (1 - ramp(z, 0.6, 0.95)) + 0.5 * (1 - ramp(z, knee - 0.12, knee + 0.12))) * (1 - 0.6 * loose)
    left = ramp(x, -0.05, 0.05)
    W *= (1 - share)[:, None]
    shin, foot = 1 - ramp(z, knee - 0.09, knee + 0.09), 1 - ramp(z, ankle - 0.04, ankle + 0.035)
    for n, side in (("L", left), ("R", 1 - left)):
        put(W, f"thigh_{n}", share * side * (1 - shin))
        put(W, f"shin_{n}", share * side * shin * (1 - foot))
        put(W, f"foot_{n}", share * side * shin * foot)
    return W


def body_weights(P, edges):
    W = lower(P)
    x, y, z = P.T
    if "NECK_REACH" in cfg:
        cx, cy, rx, ry = cfg["NECK_REACH"]
        far = ramp(np.hypot((x - cx) / rx, (y - cy) / ry), 0.8, 1.15)
        for bone in ("neck", "head"):
            put(W, "chest", W[:, COL[bone]] * far)
            put(W, bone, -W[:, COL[bone]] * far)
    for n, s in SIDES:
        sx, sz = np.array(cfg["SEAMS"][n]).T
        order = np.argsort(sz)
        seam = np.interp(z, sz[order], sx[order] * s)
        top = sz.max()
        beyond = x * s - seam
        a, b, c = J[f"shoulder_{n}"], J[f"elbow_{n}"], J[f"wrist_{n}"]
        gap = np.minimum(segment(P, a, b), segment(P, b, c))
        near = gap < cfg.get("RIG_RADIUS", cfg["ARM_RADIUS"])
        if cfg.get("RIG_DEPTH"):
            near &= (np.abs(y - np.interp(z, (c.z, b.z, a.z), (c.y, b.y, a.y))) < cfg["RIG_DEPTH"]) | (z < b.z)
        low = z < top + 0.01
        width = 0.003 + 0.05 * ramp(z, top - 0.09, top + 0.05)
        over = np.where(low & ~near & (n not in [d["side"] for d in cfg.get("DRAPES", {}).values()]), 0, ramp(beyond / width, -1, 1))
        over = over * (z > cfg["HAND_BOXES"][0][0][2] - 0.4) * (1 - 0.6 * ramp(z, top + 0.1, top + 0.18)) * (z < J["head"].z)
        lean = ramp(x * s, 0.08, 0.18) * ramp(z, top - 0.02, top + 0.08) * (z < J["head"].z - 0.03) * 0.6
        chest = W[:, COL["chest"]].copy()
        put(W, "chest", -chest * lean)
        put(W, f"clavicle_{n}", chest * lean)
        limb = np.zeros_like(W)
        axis = np.array((c - b).normalized() + (b - a).normalized())
        bend = ramp((P - np.array(b)) @ (axis / np.linalg.norm(axis)), -0.06, 0.06)
        put(limb, f"upperarm_{n}", 1 - bend)
        put(limb, f"forearm_{n}", bend)
        for name, d in cfg.get("DRAPES", {}).items():
            if d["side"] != n or cfg.get("LOOSE_SHAWL"):
                continue
            pts = [Vector(p) for p in d["points"]]
            hang = np.maximum(ramp(gap, 0.05, 0.085) * (1 - ramp(z, pts[0].z - 0.04, pts[0].z + 0.08)), 1 - ramp(z, c.z - 0.05, c.z - 0.005))
            limb *= (1 - hang)[:, None]
            place = np.interp(-z, [-p.z for p in pts], np.arange(len(pts)))
            for i in range(len(pts) - 1):
                k = np.clip(1 - np.abs(np.clip(place, 0.5, len(pts) - 1.5) - 0.5 - i), 0, 1)
                put(limb, f"{name}{i + 1}", hang * k)
        W = W * (1 - over)[:, None] + limb * over[:, None]
    W = smooth(W, edges, 5)
    for a, b, inner, outer, behind in cfg.get("RIGID", []):
        firm = (1 - ramp(segment(P, a, b), inner, outer)) * ramp(y, behind - 0.02, behind)
        W *= (1 - firm)[:, None]
        put(W, "chest", firm)
    return W


def smooth(W, edges, rounds):
    for _ in range(rounds):
        total, count = np.zeros_like(W), np.zeros(len(W))
        for a, b in ((0, 1), (1, 0)):
            np.add.at(total, edges[:, a], W[edges[:, b]])
            np.add.at(count, edges[:, a], 1)
        W = 0.5 * W + 0.5 * total / np.maximum(count, 1)[:, None]
    return W


def bind(o, W):
    np.put_along_axis(W, np.argsort(-W, 1)[:, 4:], 0, 1)
    W /= W.sum(1, keepdims=True)
    o.vertex_groups.clear()
    o.modifiers.clear()
    for j in np.nonzero(W.max(0) > 0.002)[0]:
        g = o.vertex_groups.new(name=NAMES[j])
        for i in np.nonzero(W[:, j] > 0.002)[0]:
            g.add([int(i)], float(W[i, j]), "REPLACE")
    o.parent = rig
    o.modifiers.new("rig", "ARMATURE").object = rig


def material(name, folder):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = True
    tree = m.node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    for n in [n for n in tree.nodes if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL")]:
        tree.nodes.remove(n)

    def texture(kind, is_data):
        n = tree.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(folder + rf"\{name}_{kind}.png", check_existing=True)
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


def finger_weights(p):
    table = {}
    gap = {d: np.min([segment(p, a, b) for a, b in zip(pts, pts[1:])], 0) for d, (pts, _) in CHAINS.items()}
    nearest = np.array(DIGITS)[np.argmin(np.array(list(gap.values())), 0)]
    table["hand"] = np.zeros(len(p))
    for d, (pts, radii) in CHAINS.items():
        mine = nearest == d
        bends = []
        for i in range(3):
            before = pts[i] - pts[i - 1] if i else pts[1] - pts[0]
            axis = before / np.linalg.norm(before) + (pts[i + 1] - pts[i]) / np.linalg.norm(pts[i + 1] - pts[i])
            along = (p - pts[i]) @ (axis / np.linalg.norm(axis)) + (0.004 if i == 0 and d != "thumb" else 0)
            soft = radii[i] * (1.0 if i else 1.25)
            bends.append(ramp(along, -soft, soft))
        one = bends[0] * (1 - ramp(gap[d], radii[0] * 1.25, radii[0] * 1.9))
        table[f"{d}1"] = mine * one * (1 - bends[1])
        table[f"{d}2"] = mine * one * bends[1] * (1 - bends[2])
        table[f"{d}3"] = mine * one * bends[1] * bends[2]
        table["hand"] += mine * (1 - one)
    wrist = 1 - ramp(p[:, 0], -0.03, 0.012)
    return {**{k: v * (1 - wrist) for k, v in table.items()}, "forearm": wrist}


def add_hands():
    with bpy.data.libraries.load(ARJUNA + r"\arjuna.blend") as (there, here):
        here.objects = ["hand_source"]
    shape = here.objects[0].data
    local = np.array([v.co for v in shape.vertices])
    share = finger_weights(local)
    layer = shape.uv_layers[0].data
    verts, faces, uvs, W = [], [], [], np.zeros((2 * len(local), len(NAMES)))
    for n, s in SIDES:
        base = len(verts)
        verts += [tuple(from_hand(v, n, s)) for v in local]
        for f in shape.polygons:
            ids, tex = [base + i for i in f.vertices], [tuple(layer[i].uv) for i in f.loop_indices]
            faces.append(ids if s > 0 else ids[::-1])
            uvs += tex if s > 0 else tex[::-1]
        for k, w in share.items():
            W[base : base + len(local), COL[f"{k}_{n}"]] = w
    me = bpy.data.meshes.new("hands")
    me.from_pydata(verts, [], faces)
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", [c for uv in uvs for c in uv])
    me.materials.append(material("hands", ROOT + r"\textures"))
    me.shade_smooth()
    o = bpy.data.objects.new("hands", me)
    scene.objects.link(o)
    bind(o, W)
    bpy.data.objects.remove(here.objects[0])


def add_props():
    with bpy.data.libraries.load(ARJUNA + r"\arjuna.blend") as (there, here):
        here.objects = ["bow", "bowstring", "arrow"]
    for o in here.objects:
        old = o.parent
        scene.objects.link(o)
        o.parent = rig
        for m in o.modifiers:
            m.object = rig
        if o.name != "bowstring":
            o.parent_type, o.parent_bone = "BONE", o.name
            bpy.context.view_layer.update()
            o.matrix_world = Matrix.Identity(4)
        if old and old != rig and not old.users_scene:
            bpy.data.objects.remove(old)


def beard(P, W):
    front, top, low, hold = cfg["BEARD"]
    share = ramp(-P[:, 1], -front, -front + 0.03) * (P[:, 2] < top + 0.03) * (P[:, 2] > low - 0.03)
    head = hold + (1 - hold) * ramp(P[:, 2], low, top)
    goal = np.zeros_like(W)
    put(goal, "head", head)
    put(goal, "chest", 1 - head)
    return W * (1 - share)[:, None] + goal * share[:, None]


grab = lambda me: np.array([v.co for v in me.vertices])
for part in (NAME, NAME + "_head"):
    o = bpy.data.objects.get(part)
    if not o:
        continue
    o.hide_set(False)
    o.data.materials.clear()
    o.data.materials.append(material(part, ROOT + r"\textures"))
    edges = np.array([e.vertices[:] for e in o.data.edges])
    spots = grab(o.data)
    W = body_weights(spots, edges) if part == NAME else trunk(spots)
    bind(o, beard(spots, W) if "BEARD" in cfg and part != NAME else W)
for part in ("lids", "eyes", "lashes"):
    o = bpy.data.objects.get(f"{NAME}_{part}")
    if o:
        o.vertex_groups.clear()
        o.modifiers.clear()
        o.vertex_groups.new(name="head").add(range(len(o.data.vertices)), 1, "REPLACE")
        o.parent = rig
        o.modifiers.new("rig", "ARMATURE").object = rig
add_hands()
if PROPS:
    add_props()
for b in rig.pose.bones:
    b.rotation_mode = "QUATERNION"
bpy.ops.wm.save_as_mainfile(filepath=ROOT + rf"\{NAME}.blend")
print(NAME, "bones", len(arm.bones))
