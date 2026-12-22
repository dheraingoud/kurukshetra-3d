# Gives a sculpted head real eyes: smooths the generated sockets, then adds eyeballs, eyelids and lash lines.
# Run inside Blender after head_build.py and before painting, with ROOT and SHARED set. Uses FACE from config.py.
import importlib
import math
import os
import runpy
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

if SHARED not in sys.path:
    sys.path.insert(0, SHARED)
import meshkit

importlib.reload(meshkit)
from meshkit import Bag, plain, surface

cfg = runpy.run_path(ROOT + r"\config.py")
NAME, F = cfg["NAME"], cfg["FACE"]
head = bpy.data.objects[NAME + "_head"]
MID, EYE_Z, GAP = F["middle"], F["eye_z"], F["eye_gap"] / 2
step = lambda t: (lambda q: q * q * (3 - 2 * q))(min(max(t, 0), 1))

bm = bmesh.new()
bm.from_mesh(head.data)
face = [f for f in bm.faces if f.calc_center_median().y < F["front"] and F["chin"] - 0.01 < f.calc_center_median().z < F["hairline"] and abs(f.calc_center_median().x - MID) < F["half_width"]]
bmesh.ops.subdivide_edges(bm, edges=list({e for f in face for e in f.edges}), cuts=1, use_grid_fill=True)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
near = [v for v in bm.verts if v.co.y < F["front"] + 0.01 and F["chin"] - 0.015 < v.co.z < F["hairline"] + 0.004 and abs(v.co.x - MID) < F["half_width"] + 0.005]
spots = [(Vector(c), r, k) for c, r, k in F["smooth"]]
strength = {}
for v in near:
    strength[v] = max([0.25] + [k * step((1 - (v.co - c).length / r) * 2.2) for c, r, k in spots])
for turn in range(60):
    moved = {v: v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges), 0.6 * k) for v, k in strength.items() if k > 0.3 or turn < 3}
    for v, p in moved.items():
        v.co = p
if "squash" in F:
    floor, keep = F["squash"]
    for v in bm.verts:
        if v.co.z > floor:
            v.co.z = floor + (v.co.z - floor) * keep
bm.to_mesh(head.data)
bm.free()
skin = surface(head.name)


def skin_y(x, z):
    hit = skin.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
    return hit.y


W, UPPER, LOWER, DEPTH = F["eye"]
RX, RZ = W * 1.36, W * 0.92
OUT_A, OUT_U, OUT_L = W * 1.55, UPPER * 2.25, LOWER * 2.7
lids, balls, lashes = Bag(), Bag(), Bag()
SEG = 44
centres = {}
for side in (1, -1):
    ex = MID + side * GAP
    ys = skin_y(ex, EYE_Z)
    centre = Vector((ex, ys + DEPTH - F.get("proud", 0.0006), EYE_Z))
    centres[side] = centre
    bulge = lambda a, b: DEPTH * math.sqrt(max(0.12, 1 - (a / RX) ** 2 - (b / RZ) ** 2))
    tilt = lambda a: 0.0018 * a / W

    def opening(q, grow=0.0):
        c, s = math.cos(q), math.sin(q)
        a = W * c
        b = (UPPER * abs(s) ** 0.8 * (1 - 0.18 * c) if s > 0 else -LOWER * abs(s) ** 1.1) + tilt(a)
        return a * (1 + grow), b * (1 + grow)

    rows = []
    levels = [None, 0, 0.07, 0.16, 0.28, 0.38, 0.46, 0.56, 0.7, 0.85, 1.0]
    for s in levels:
        row = []
        for k in range(SEG):
            q = math.tau * k / SEG
            a0, b0 = opening(q)
            a1, b1 = OUT_A * math.cos(q), (OUT_U if math.sin(q) > 0 else OUT_L) * math.sin(q)
            t = s or 0
            a, b = a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
            x, z = ex + side * a, EYE_Z + b
            on_ball = centre.y - bulge(a, b)
            if s is None:
                row.append((x, on_ball + 0.0004, z))
                continue
            up = max(math.sin(q), 0) ** 0.6
            lid = on_ball - 0.0012 - 0.0005 * up
            k2 = step((t - 0.2) / 0.7)
            crease = 0.0013 * up * math.exp(-(((t - 0.44) / 0.085) ** 2))
            row.append((x, lid + (skin_y(x, z) - 0.0004 - lid) * k2 + crease, z))
        rows.append(row)
    lids.grid(rows, "skin", closed=True, flip=side > 0, uv=lambda i, j, r=rows, c=ex, d=side: (0.25 + 0.5 * (d < 0) + (r[i][j % SEG][0] - c) / (4.4 * OUT_A), 0.5 + (r[i][j % SEG][2] - EYE_Z) / (2.2 * OUT_A)))
    ball = [[(ex + side * a, centre.y - bulge(a, b) + 0.0004, EYE_Z + b) for a in np.linspace(-W * 0.90, W * 0.90, 17)] for b in np.linspace(-LOWER * 1.2, UPPER * 1.15, 11)]
    balls.grid(ball, "eye", flip=side < 0, uv=lambda i, j, r=ball, c=ex: (0.5 + (r[i][j][0] - c) / (2.4 * W), 0.5 + (r[i][j][2] - EYE_Z) / (2.4 * W)))
    edge = lambda q, f: (lambda ab: Vector((ex + side * ab[0], centre.y - bulge(*ab) - f, EYE_Z + ab[1])))(opening(q))
    top = [edge(math.pi * k / 22, 0.0016) for k in range(23)][::-1]
    wing = top[-1] + Vector((side * 0.0036, 0.0022, 0.0022))
    lashes.tube(top + [wing], [0.00035] + [0.0008] * 6 + [0.00095] * 15 + [0.0008, 0.00015], "lash", 5)
    lashes.tube([edge(-math.pi * k / 22, 0.0013) for k in range(1, 22)], [0.0002] + [0.00042] * 19 + [0.0002], "lash", 4)

for v in head.data.vertices:
    for side, c in centres.items():
        a, b = (v.co.x - c.x) * side / OUT_A, v.co.z - EYE_Z
        d = math.hypot(a, b / (OUT_U if b > 0 else OUT_L))
        if d < 0.93 and v.co.y < c.y + 0.02:
            v.co.y += 0.011 * step((0.93 - d) / 0.35)


def painted(name, file, rough):
    m = plain(name, (1, 1, 1), rough)
    tree = m.node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    for n in [n for n in tree.nodes if n.type == "TEX_IMAGE"]:
        tree.nodes.remove(n)
    n = tree.nodes.new("ShaderNodeTexImage")
    path = ROOT + rf"\textures\{file}.png"
    if not os.path.exists(path):
        return m
    n.image = bpy.data.images.load(path, check_existing=True)
    n.image.reload()
    tree.links.new(n.outputs["Color"], shader.inputs["Base Color"])
    return m


materials = {"skin": painted(NAME + "_lids", NAME + "_lids_color", 0.55), "eye": painted(NAME + "_eye", NAME + "_eye_color", 0.08), "lash": plain(NAME + "_lash", (0.008, 0.007, 0.008), 0.7)}
for part, bag in (("lids", lids), ("eyes", balls), ("lashes", lashes)):
    o = bag.build(f"{NAME}_{part}", materials)
    print(o.name, len(o.data.polygons), "faces")


np.savez(WORK + rf"\{NAME}_lids.npz", span=2.2 * OUT_A, centres=np.array([centres[1], centres[-1]]))
from cutting import bake_data

place = np.load(WORK + rf"\{NAME}_head_bake.npz")["place"]
np.savez(WORK + rf"\{NAME}_head_bake.npz", place=place, **bake_data(head, bpy.data.objects[NAME + "_headraw"]))
bpy.ops.wm.save_as_mainfile(filepath=ROOT + rf"\{NAME}.blend")
