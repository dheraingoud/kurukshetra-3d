# Builds the chariot geometry in Blender (metres, forward is -Y, ground at Z=0) from chariot.png proportions.
# Run inside Blender through run.py, which sets ROOT.
import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

PX = 0.00486
LIFT = 0.34
YOKE_F, YOKE_Z = 3.95, 1.46
ROWS = {"scroll": (1024, 640, 2048 / 384, 4), "lotus": (640, 448, 2048 / 192, 16), "bead": (448, 320, 16, 32), "plain": (316, 4, 1, 0)}
AXES = {
    "z": Matrix(((1, 0, 0), (0, 1, 0), (0, 0, 1))),
    "x": Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))),
    "f": Matrix(((1, 0, 0), (0, 0, 1), (0, 1, 0))),
}
buckets = {}


def px(x, y):
    return ((x - 402) * PX, (962 - y) * PX)


def row_v(row, t):
    top, bottom = ROWS[row][:2]
    return (bottom + 3 + (top - bottom - 6) * t) / 1024


def commit(bm, node, mat, recalc=True):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    for v in bm.verts:
        v.co.y = -v.co.y
        if v.co.z > 2.8:
            v.co.z += LIFT
    bm.normal_update()
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    tmp = bpy.data.meshes.new("tmp")
    bm.to_mesh(tmp)
    bm.free()
    key = (node, mat)
    if key not in buckets:
        buckets[key] = bmesh.new()
        buckets[key].loops.layers.uv.new("UVMap")
    buckets[key].from_mesh(tmp)
    bpy.data.meshes.remove(tmp)


def new_bm():
    bm = bmesh.new()
    return bm, bm.loops.layers.uv.new("UVMap")


def project(bm, uv, mat, row, skip=()):
    bm.normal_update()
    co = np.array([v.co for v in bm.verts])
    lo, size = co.min(0), np.ptp(co, 0)
    for f in bm.faces:
        if f in skip:
            continue
        n = [abs(c) for c in f.normal]
        a, b = [i for i in range(3) if i != n.index(max(n))]
        if size[b] > size[a]:
            a, b = b, a
        for l in f.loops:
            c = l.vert.co
            if mat == "gold_trim":
                aspect = ROWS[row][2]
                u = (c[a] - lo[a]) / (size[b] * aspect if row != "plain" else 1.2)
                l[uv].uv = (u, row_v(row, (c[b] - lo[b]) / max(size[b], 1e-6)))
            else:
                k = {"gold_carved": 1.75, "wood": 1.1, "silk": 1.6}.get(mat, 1)
                l[uv].uv = (c[a] * k, c[b] * k)


def box(node, mat, center, size, row="plain", bevel=0.008, rot=None):
    bm, uv = new_bm()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector(v.co[i] * size[i] for i in range(3))
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.3), segments=1, affect="EDGES")
    project(bm, uv, mat, row)
    m = Matrix.Translation(center)
    if rot:
        m = m @ Matrix.Rotation(rot[1], 4, rot[0])
    bm.transform(m)
    commit(bm, node, mat)


def beam(node, mat, x, f0, f1, z0, z1, **k):
    box(node, mat, ((x[0] + x[1]) / 2, (f0 + f1) / 2, (z0 + z1) / 2), (x[1] - x[0], f1 - f0, z1 - z0), **k)


def prism(node, mat, outline, axis, d0, d1):
    bm, uv = new_bm()
    place = (lambda a, z, d: (d, a, z)) if axis == "x" else (lambda a, z, d: (a, d, z))
    rings = [[bm.verts.new(place(a, z, d)) for a, z in outline] for d in (d0, d1)]
    n = len(outline)
    caps = [bm.faces.new(r) for r in rings]
    k = {"gold_carved": 1.75, "wood": 1.1}.get(mat, 1)
    for f in caps:
        for l, (a, z) in zip(f.loops, outline):
            l[uv].uv = (a * k, z * k)
    for i in range(n):
        f = bm.faces.new((rings[0][i], rings[0][(i + 1) % n], rings[1][(i + 1) % n], rings[1][i]))
        for l, t in zip(f.loops, ((0, 0), (0.05, 0), (0.05, 0.05), (0, 0.05))):
            l[uv].uv = t
    commit(bm, node, mat)


def smooth_path(pts, per=6):
    p = np.asarray(pts, float)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(q) - 2):
        for t in np.linspace(0, 1, per, endpoint=False):
            a, b, c, d = q[i - 1 : i + 3]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.array(out + [p[-1]])


def sweep(node, mat, path, section, side, row="plain", taper=None, closed=False):
    bm, uv = new_bm()
    p = [Vector(q) for q in path]
    b = Vector(side).normalized()
    n = len(p)
    taper = np.ones(n) if taper is None else np.asarray(taper)
    length = np.r_[0, np.cumsum([(p[i + 1] - p[i]).length for i in range(n - 1)])]
    around = np.r_[0, np.cumsum([math.dist(section[i], section[(i + 1) % len(section)]) for i in range(len(section))])]
    rings = []
    for i in range(n):
        if closed:
            t = p[(i + 1) % n] - p[i - 1]
        else:
            t = p[min(i + 1, n - 1)] - p[max(i - 1, 0)]
        t.normalize()
        w = (b - t * b.dot(t)).normalized()
        u = w.cross(t)
        rings.append([bm.verts.new(p[i] + (u * s[0] + w * s[1]) * taper[i]) for s in section])
    m = len(section)
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        l1 = length[j] if j else length[-1] + (p[0] - p[-1]).length
        for k in range(m):
            f = bm.faces.new((rings[i][k], rings[j][k], rings[j][(k + 1) % m], rings[i][(k + 1) % m]))
            for l, (s, a) in zip(f.loops, ((length[i], k), (l1, k), (l1, k + 1), (length[i], k + 1))):
                t = around[a] / around[-1]
                l[uv].uv = (s / 1.2, row_v("plain", t)) if mat == "gold_trim" else (s * 1.1, t * 0.25)
    if not closed:
        for ring in (rings[0], rings[-1]):
            for l, (a, c) in zip(bm.faces.new(ring).loops, section):
                l[uv].uv = (0.5 + a, row_v("plain", 0.5 + c * 2)) if mat == "gold_trim" else (a, c)
    commit(bm, node, mat)


def oval(a, b, n=8):
    return [(a * math.cos(2 * math.pi * k / n), b * math.sin(2 * math.pi * k / n)) for k in range(n)]


def slab(a, b, c=0.25):
    e = min(a, b) * c
    return [(a, b - e), (a - e, b), (e - a, b), (-a, b - e), (-a, e - b), (e - a, -b), (a - e, -b), (a, e - b)]


def lathe(node, mat, origin, profile, seg=16, axis="z", rows=None, ribs=None, tilt=None, flip=False):
    bm, uv = new_bm()
    rows = rows or {}
    m = AXES[axis].to_4x4()
    if flip:
        m = m @ Matrix.Diagonal((1, 1, -1, 1))
    if tilt:
        m = Matrix.Rotation(tilt[1], 4, tilt[0]) @ m
    m = Matrix.Translation(origin) @ m
    rib = [1 + ribs[1] * (abs(math.sin(math.pi * ribs[0] * s / seg)) - 0.5) if ribs else 1 for s in range(seg)]
    rings = []
    for i, (r, h) in enumerate(profile):
        mod = rib if ribs and ribs[2] <= i <= ribs[3] else [1] * seg
        rings.append([bm.verts.new((r * mod[s] * math.cos(2 * math.pi * s / seg), r * mod[s] * math.sin(2 * math.pi * s / seg), h)) for s in range(seg)])
    arc = np.r_[0, np.cumsum([math.dist(profile[i], profile[i + 1]) for i in range(len(profile) - 1)])]
    for i in range(len(profile) - 1):
        row = rows.get(i, "plain")
        r = (profile[i][0] + profile[i + 1][0]) / 2
        step = arc[i + 1] - arc[i]
        if row == "plain":
            rep = max(1, round(2 * math.pi * r / 1.2 * 4)) / 4
        else:
            q = ROWS[row][3]
            rep = max(1, round(2 * math.pi * r / (step * ROWS[row][2]) * q)) / q
        for s in range(seg):
            quad = (rings[i][s], rings[i][(s + 1) % seg], rings[i + 1][(s + 1) % seg], rings[i + 1][s])
            f = bm.faces.new(quad)
            for l, (a, b) in zip(f.loops, ((s, 0), (s + 1, 0), (s + 1, 1), (s, 1))):
                if mat == "gold_trim":
                    t = b if row != "plain" else arc[i + b] / arc[-1]
                    l[uv].uv = (a / seg * rep, row_v(row, t))
                else:
                    l[uv].uv = (arc[i + b] * 1.1, a / seg * max(r * 4, 0.12))
    for r, p in ((rings[0], profile[0]), (rings[-1], profile[-1])):
        if p[0] > 1e-4 and tuple(profile[0]) != tuple(profile[-1]):
            f = bm.faces.new(r)
            for s, l in enumerate(f.loops):
                a, c = p[0] * math.cos(2 * math.pi * s / seg), p[0] * math.sin(2 * math.pi * s / seg)
                l[uv].uv = (0.5 + a, row_v("plain", 0.5 + c * 0.6)) if mat == "gold_trim" else (a, c)
    bm.transform(m)
    bad = [f for f in bm.faces if f.calc_area() < 1e-10]
    if bad:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    commit(bm, node, mat)


def sheet(node, mat, grid, uvs, outward):
    bm, uv = new_bm()
    vs = [[bm.verts.new(p) for p in r] for r in grid]
    for i in range(len(vs) - 1):
        for j in range(len(vs[0]) - 1):
            ids = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
            f = bm.faces.new([vs[a][b] for a, b in ids])
            for l, (a, b) in zip(f.loops, ids):
                l[uv].uv = uvs[a][b]
    bm.normal_update()
    total = sum((f.normal * f.calc_area() for f in bm.faces), Vector())
    if total.dot(Vector(outward)) > 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    commit(bm, node, mat, recalc=False)


def volute(node, x, center, radius, start, turns, spin, width, thick):
    t = np.linspace(0, 1, int(26 * turns))
    r = radius * (1 - 0.86 * t**0.8)
    a = start + spin * turns * 2 * math.pi * t
    path = [(x, center[0] + r[i] * math.cos(a[i]), center[1] + r[i] * math.sin(a[i])) for i in range(len(t))]
    sweep(node, "gold_trim", path, slab(width, thick, 0.45), (1, 0, 0), taper=1 - 0.5 * t)
    lathe(node, "gold_trim", (x - thick * 1.05, *center), [(0, 0), (radius * 0.26, 0.004), (radius * 0.26, thick * 2.1 - 0.004), (0, thick * 2.1)], 12, "x")


def finial(node, at, s, seg=12):
    prof = [(0, 0), (0.5, 0), (0.5, 0.12), (0.25, 0.2), (0.3, 0.3), (0.62, 0.55), (0.66, 0.75), (0.5, 1.0), (0.2, 1.15), (0.3, 1.25), (0.3, 1.35), (0.14, 1.45), (0.17, 1.6), (0, 2.3)]
    lathe(node, "gold_trim", at, [(r * s, h * s) for r, h in prof], seg)


def medallion(node, at, axis, sign, r, rays, pointed):
    lathe(node, "gold_trim", at, [(0, -0.02), (r, -0.02), (r, 0.015), (r * 0.8, 0.03), (r * 0.76, 0.02), (r * 0.46, 0.028), (r * 0.4, 0.05), (r * 0.2, 0.07), (0, 0.075)], 32, axis, rows={3: "bead", 4: "lotus"}, flip=sign < 0)
    if not rays:
        return
    bm, uv = new_bm()
    for k in range(rays):
        a = 2 * math.pi * k / rays
        long = 1.75 if k % 2 == 0 else 1.45
        if not pointed:
            long = 1.4
        half = math.pi / rays * 0.8
        tip = (long * r, a)
        ring = [(r * 0.97, a - half), (r * (1.15 if pointed else 1.3), a - half * (0.62 if pointed else 0.8)), tip, (r * (1.15 if pointed else 1.3), a + half * (0.62 if pointed else 0.8)), (r * 0.97, a + half)]
        base = [bm.verts.new((q * math.cos(b), q * math.sin(b), -0.012)) for q, b in ring]
        ridge = bm.verts.new((r * 1.1 * math.cos(a), r * 1.1 * math.sin(a), 0.024))
        faces = [bm.faces.new(base)] + [bm.faces.new((base[i], base[(i + 1) % 5], ridge)) for i in range(5)]
        for f in faces:
            for l in f.loops:
                l[uv].uv = (l.vert.co.x * 0.8, row_v("plain", 0.5 + l.vert.co.y * 0.8))
    m = AXES[axis].to_4x4()
    if sign < 0:
        m = m @ Matrix.Diagonal((1, 1, -1, 1))
    bm.transform(Matrix.Translation(at) @ m)
    commit(bm, node, "gold_trim")


def wheel(side):
    node = "wheel_L" if side > 0 else "wheel_R"
    c = (side * 1.12, 0, 0.85)
    lathe(node, "iron", (c[0] - 0.062, 0, 0.85), [(0.815, 0), (0.842, 0), (0.85, 0.01), (0.85, 0.114), (0.842, 0.124), (0.815, 0.124), (0.815, 0)], 72, "x")
    ring = [(0.665, 0.0), (0.665, 0.11), (0.68, 0.118), (0.69, 0.112), (0.805, 0.112), (0.816, 0.118), (0.82, 0.0), (0.816, -0.004), (0.805, 0.002), (0.69, 0.002), (0.68, -0.004), (0.665, 0.0)]
    lathe(node, "gold_trim", (c[0] - 0.057, 0, 0.85), ring, 72, "x", rows={3: "scroll", 8: "scroll"})
    lathe(node, "wood", (c[0] - 0.05, 0, 0.85), [(0.64, 0), (0.64, 0.1), (0.668, 0.1), (0.668, 0), (0.64, 0)], 60, "x")
    spoke_wood = [(0.02, 0.17), (0.036, 0.22), (0.024, 0.32), (0.034, 0.47), (0.028, 0.56), (0.03, 0.655)]
    collar = lambda h, r: [(0, h - 0.026), (r * 0.85, h - 0.026), (r, h - 0.014), (r * 0.88, h), (r, h + 0.014), (r * 0.85, h + 0.026), (0, h + 0.026)]
    for k in range(12):
        a = 2 * math.pi * k / 12
        lathe(node, "wood", c, spoke_wood, 8, tilt=("X", a))
        for h, r in ((0.25, 0.046), (0.54, 0.042), (0.63, 0.048)):
            lathe(node, "gold_trim", c, collar(h, r), 8, tilt=("X", a))
    hub = [(0, -0.09), (0.12, -0.09), (0.15, -0.07), (0.205, -0.06), (0.21, 0.04), (0.2, 0.06), (0.15, 0.075), (0.145, 0.1), (0.11, 0.11), (0.105, 0.145), (0.085, 0.15), (0.08, 0.185), (0.055, 0.195), (0.05, 0.225), (0.02, 0.25), (0, 0.285)]
    lathe(node, "gold_trim", c, hub, 36, "x", rows={3: "bead", 5: "lotus"}, flip=side < 0)


def body():
    n = "body"
    rear = smooth_path([px(*p) for p in ((225, 576), (205, 588), (186, 625), (160, 665), (125, 695), (90, 705), (62, 695))], 5)
    front = smooth_path([px(*p) for p in ((835, 655), (815, 676), (775, 700), (735, 707), (690, 695), (650, 664), (628, 625), (625, 590), (612, 576))], 5)
    lower = [px(*p) for p in ((48, 712), (48, 740), (70, 765), (100, 770), (800, 770), (832, 735), (840, 690))]
    top = np.vstack([front, rear])
    outline = [tuple(p) for p in np.vstack([lower, top])]
    for s in (-1, 1):
        prism(n, "wood", outline, "x", s * 0.81, s * 0.865)
        prism(n, "gold_carved", outline, "x", s * 0.865, s * 0.9)
        x = s * 0.868
        sweep(n, "gold_trim", [(x, *p) for p in top], slab(0.034, 0.074, 0.5), (1, 0, 0))
        sweep(n, "gold_trim", [(s * 0.905, p[0], p[1]) for p in top - (0, 0.075)], oval(0.012, 0.014, 6), (1, 0, 0))
        f0, f1 = px(95, 0)[0], px(808, 0)[0]
        box(n, "gold_trim", (s * 0.895, (f0 + f1) / 2, 1.01), (0.06, f1 - f0, 0.15), row="scroll")
        for z in (0.925, 1.097):
            box(n, "gold_trim", (s * 0.898, (f0 + f1) / 2, z), (0.085, f1 - f0 + 0.03, 0.028))
        f0, f1 = px(232, 0)[0], px(608, 0)[0]
        box(n, "gold_trim", (s * 0.898, (f0 + f1) / 2, 1.775), (0.045, f1 - f0, 0.1), row="scroll")
        for a in (258, 540):
            f = px(a, 0)[0]
            box(n, "gold_trim", (s * 0.905, f, 1.41), (0.03, 0.055, 0.6), row="bead")
        volute(n, x, px(74, 668), 0.128, -1.9, 1.5, -1, 0.034, 0.07)
        volute(n, x, px(50, 752), 0.088, 1.5, 1.4, 1, 0.026, 0.06)
        volute(n, x, px(818, 632), 0.1, -1.1, 1.4, 1, 0.028, 0.07)
        curl = smooth_path([px(*p) for p in ((600, 600), (612, 614), (630, 604), (626, 580), (600, 566), (574, 556), (556, 536), (560, 512), (580, 508), (588, 524), (574, 532))], 5)
        sweep(n, "gold_trim", [(s * 0.86, *p) for p in curl], slab(0.032, 0.055, 0.5), (1, 0, 0), taper=np.interp(np.linspace(0, 1, len(curl)), [0, 0.3, 0.6, 1], [0.6, 1.1, 1.1, 0.5]))
        beam(n, "gold_trim", sorted((s * 0.62, s * 0.935)), -0.86, 1.0, 1.86, 1.905)
        beam(n, "wood", sorted((s * 0.62, s * 0.66)), -0.66, 0.62, 1.02, 1.87)
        beam(n, "wood", sorted((s * 0.62, s * 0.81)), 0.58, 0.62, 1.02, 1.87, bevel=0.004)
        beam(n, "wood", sorted((s * 0.49, s * 0.61)), -1.62, 1.95, 0.8, 0.93)
    beam(n, "wood", (-1.03, 1.03), -0.075, 0.075, 0.775, 0.925)
    for f in (-1.5, 0.95, 1.9):
        beam(n, "wood", (-0.82, 0.82), f - 0.05, f + 0.05, 0.84, 0.94)

    def planks(x, f0, f1, z, count):
        w = 2 * x / count
        for k in range(count):
            a = -x + k * w
            beam(n, "wood", (a + 0.002, a + w - 0.002), f0, f1, z - 0.035, z, bevel=0.004)

    planks(0.81, -1.6, -0.62, 1.05, 9)
    planks(0.62, -0.66, 0.64, 1.5, 7)
    planks(0.81, 0.9, 2.0, 1.02, 9)
    beam(n, "wood", (-0.81, 0.81), 0.6, 0.94, 1.225, 1.26)
    beam(n, "gold_carved", (-0.62, 0.62), 0.6, 0.63, 1.26, 1.465, bevel=0)
    beam(n, "gold_carved", (-0.81, 0.81), 0.9, 0.925, 1.02, 1.225, bevel=0)
    for z, f, w in ((1.485, 0.645, 0.62), (1.243, 0.945, 0.81)):
        beam(n, "gold_trim", (-w, w), f - 0.012, f + 0.012, z - 0.02, z + 0.02)
    beam(n, "wood", (-0.81, 0.81), -0.69, -0.655, 1.05, 1.87)
    beam(n, "gold_trim", (-0.62, 0.62), -0.715, -0.68, 1.5, 1.62, row="scroll")
    beam(n, "gold_trim", (-0.82, 0.82), -1.655, -1.6, 0.93, 1.09, row="scroll")
    beam(n, "silk", (-0.5, 0.5), -0.24, 0.6, 1.5, 1.507, bevel=0)
    beam(n, "gold_carved", (-0.6, 0.6), -0.285, -0.265, 1.5, 1.77, bevel=0)
    beam(n, "wood", (-0.61, 0.61), -0.62, -0.255, 1.76, 1.8)
    beam(n, "silk", (-0.585, 0.585), -0.6, -0.27, 1.8, 1.9, bevel=0.03)

    for s in (-1, 1):
        box(n, "wood", (s * 0.4, -0.9, 1.4), (0.045, 0.045, 0.86), rot=("X", -0.55))
        box(n, "wood", (s * 0.46, -1.8, 0.72), (0.05, 0.045, 0.8), rot=("X", -0.3))
    for t in (0.2, 0.5, 0.8):
        box(n, "wood", (0, -1.12 + 0.44 * t, 1.04 + 0.72 * t), (0.8, 0.1, 0.03))
        box(n, "wood", (0, -1.92 + 0.24 * t, 0.33 + 0.77 * t), (0.92, 0.09, 0.03))

    arch = [(0.8 * math.cos(a), 1.36 + 0.0 + 0.4 * max(0, math.sin(a)) ** 0.8) for a in np.linspace(0, math.pi, 25)]
    dash = [(-0.8, 0.93), (0.8, 0.93)] + arch
    prism(n, "wood", dash, "f", 1.975, 2.01)
    prism(n, "gold_carved", dash, "f", 2.01, 2.035)
    sweep(n, "gold_trim", [(a, 2.01, z) for a, z in arch], slab(0.024, 0.045, 0.5), (0, 1, 0))
    beam(n, "gold_trim", (-0.86, 0.86), 1.99, 2.07, 0.93, 1.07, row="scroll")
    medallion(n, (0, 2.04, 1.4), "f", 1, 0.13, 20, False)
    for s in (-1, 1):
        box(n, "gold_trim", (s * 0.86, 2.03, 1.24), (0.1, 0.1, 0.62), row="bead")
        finial(n, (s * 0.86, 2.02, 1.695), 0.07)

    half = [(0.6, 1.5), (0.6, 2.2), (0.565, 2.27), (0.5, 2.265), (0.46, 2.34), (0.37, 2.36), (0.32, 2.45), (0.22, 2.48), (0.16, 2.57), (0.07, 2.62), (0, 2.74)]
    crest = half + [(-a, z) for a, z in half[-2::-1]]
    prism(n, "wood", crest, "f", -0.66, -0.625)
    prism(n, "gold_carved", crest, "f", -0.625, -0.605)
    sweep(n, "gold_trim", [(a, -0.632, z) for a, z in crest[1:-1]], slab(0.02, 0.045, 0.5), (0, 1, 0))
    medallion(n, (0, -0.6, 2.2), "f", 1, 0.17, 24, False)

    pole = smooth_path([(0.9, 0.84), (1.95, 0.86), (2.8, 0.97), (3.6, 1.24), (4.35, 1.37)], 4)
    sweep(n, "wood", [(0, *p) for p in pole], slab(0.062, 0.058, 0.2), (1, 0, 0))
    for f in (2.17, 2.9, 3.5):
        z = float(np.interp(f, pole[:, 0], pole[:, 1]))
        box(n, "gold_trim", (0, f, z), (0.15, 0.24, 0.155), row="scroll", rot=("X", float(np.interp(f, [2.1, 2.9, 3.5], [0.08, 0.27, 0.3]))))
    lathe(n, "gold_trim", (0, 4.31, 1.365), [(0.075, 0), (0.085, 0.015), (0.085, 0.07), (0.06, 0.085), (0.05, 0.12), (0, 0.14)], 16, "f", rows={1: "bead"})
    lathe(n, "wood", (-1.4, YOKE_F, YOKE_Z), [(0.042, 0), (0.054, 0.35), (0.062, 1.4), (0.054, 2.45), (0.042, 2.8)], 14, "x")
    for s in (-1, 1):
        lathe(n, "gold_trim", (s * 1.34, YOKE_F, YOKE_Z), [(0.056, 0), (0.062, 0.01), (0.062, 0.06), (0.05, 0.075), (0.062, 0.1), (0.05, 0.14), (0, 0.155)], 16, "x", rows={1: "bead"}, flip=s < 0)
        for a in (0.4, 1.06):
            x = s * a
            lathe(n, "gold_trim", (x - 0.045, YOKE_F, YOKE_Z), [(0.058, 0), (0.072, 0.008), (0.066, 0.03), (0.074, 0.045), (0.066, 0.06), (0.072, 0.082), (0.058, 0.09)], 14, "x")
            th = np.linspace(0, 2 * math.pi, 20, endpoint=False)
            sweep(n, "gold_trim", [(x, YOKE_F + 0.07 * math.cos(t), YOKE_Z - 0.135 + 0.07 * math.sin(t)) for t in th], oval(0.011, 0.011, 6), (1, 0, 0), closed=True)
    box(n, "gold_trim", (0, YOKE_F, YOKE_Z - 0.07), (0.17, 0.17, 0.24), row="lotus")

    for s in (-1, 1):
        at = (s * 0.66, -0.93, 1.32)
        tilt = ("Y", s * 0.17)
        lathe(n, "wood", at, [(0.07, 0), (0.1, 0.62)], 14, tilt=tilt)
        for h, r in ((-0.01, 0.075), (0.3, 0.09), (0.56, 0.102)):
            lathe(n, "gold_trim", at, [(r - 0.004, h), (r + 0.008, h + 0.012), (r + 0.008, h + 0.075), (r - 0.002, h + 0.087)], 14, tilt=tilt, rows={1: "bead"})
        for k in range(8):
            a = k * 2.4
            r = 0.02 + 0.045 * (k % 3) / 2
            base = Vector((r * math.cos(a), r * math.sin(a), 0.6))
            base.rotate(Matrix.Rotation(tilt[1], 3, "Y"))
            lean = ("Y", tilt[1] + 0.1 * math.cos(a))
            o = tuple(Vector(at) + base)
            top_h = 0.16 + 0.03 * (k % 4)
            lathe(n, "wood", o, [(0.006, -0.1), (0.006, top_h)], 5, tilt=lean)
            lathe(n, "iron", o, [(0.006, top_h), (0.018, top_h + 0.025), (0, top_h + 0.1)], 4, tilt=lean)


def canopy():
    n = "body"
    for x in (-0.76, 0.76):
        for f in (-0.62, 0.62):
            box(n, "gold_trim", (x, f, 2.05), (0.17, 0.17, 0.29), row="lotus")
            box(n, "gold_trim", (x, f, 2.205), (0.2, 0.2, 0.03))
            lathe(n, "gold_trim", (x, f, 2.22), [(0.075, 0), (0.085, 0.02), (0.06, 0.05), (0.088, 0.1), (0.09, 0.14), (0.06, 0.19), (0.075, 0.21), (0.062, 0.235)], 16, rows={3: "lotus"})
            lathe(n, "wood", (x, f, 2.45), [(0.058, 0), (0.066, 0.08), (0.058, 0.42)], 32, ribs=(8, 0.1, 0, 2))
            lathe(n, "gold_trim", (x, f, 2.86), [(0.062, 0), (0.078, 0.02), (0.062, 0.045), (0.07, 0.1), (0.095, 0.17), (0.085, 0.2), (0.07, 0.215), (0.1, 0.27), (0.1, 0.3)], 16, rows={3: "lotus"})
            box(n, "gold_trim", (x, f, 3.415), (0.165, 0.165, 0.53), row="scroll")
    for s in (-1, 1):
        beam(n, "gold_trim", sorted((s * 0.72, s * 0.8)), -0.54, 0.54, 2.16, 2.215)
        beam(n, "gold_trim", sorted((s * 0.73, s * 0.79)), -0.54, 0.54, 1.905, 1.935)
        for f in np.linspace(-0.46, 0.46, 8):
            lathe(n, "gold_trim", (s * 0.76, f, 1.93), [(0.024, 0), (0.024, 0.02), (0.012, 0.035), (0.027, 0.08), (0.02, 0.12), (0.011, 0.16), (0.022, 0.185), (0.014, 0.2), (0.024, 0.235)], 8)

    def frame(k):
        c, s = ((0, 1), (1, 0), (0, -1), (-1, 0))[k]
        return lambda a, out, z: (a * abs(s) + out * c, out * s + a * abs(c), z), (c, s, 0)

    bump = lambda u: math.cos(math.pi / 2 * min(abs(u) / 0.74, 1)) ** 2
    eave = lambda u: 3.6 + 0.19 * bump(u)
    for k in range(4):
        at, out = frame(k)
        us = np.linspace(-1, 1, 33)
        vs = np.linspace(0, 1, 10)

        def roof(u, v, drop=0):
            r = 1.06 + (0.62 - 1.06) * v
            return at(u * r, r, 3.6 + 0.34 * v**1.25 + 0.19 * bump(u) * (1 - v**3) - drop)

        plain = [[(u * 0.8, row_v("plain", 0.05 + 0.9 * v)) for v in vs] for u in us]
        sheet(n, "gold_trim", [[roof(u, v) for v in vs] for u in us], plain, (out[0], out[1], 3))
        sheet(n, "wood", [[roof(u, v, 0.05) for v in vs] for u in us], [[(u * 1.1, v * 0.5) for v in vs] for u in us], (0, 0, -1))
        sheet(n, "gold_trim", [[at(u * 1.075, 1.075, eave(u) + z) for z in (-0.115, 0.0)] for u in us], [[(u * 1.075 / (0.115 * 5.333), row_v("scroll", t)) for t in (0, 1)] for u in us], out)
        inside = [[at(u * 1.055, 1.055, eave(u) + z) for z in (-0.115, 0.0)] for u in us]
        sheet(n, "wood", inside, [[(u * 1.1, t * 0.12) for t in (0, 1)] for u in us], (-out[0], -out[1], 0))
        for z, r in ((0.004, 0.02), (-0.118, 0.014)):
            sweep(n, "gold_trim", [at(u * 1.072, 1.072, eave(u) + z) for u in us], oval(r, r * 1.3, 8), out)
        ridge = [roof(1, v, -0.004) for v in np.linspace(0, 1, 9)]
        sweep(n, "gold_trim", ridge, oval(0.02, 0.026, 8), (0, 0, 1))
        reach = 0.76 if k % 2 == 0 else 0.62
        plane = 0.62 if k % 2 == 0 else 0.76
        ss = np.linspace(-1, 1, 85)

        def cusp(s):
            q = abs(s) / 0.9
            if q >= 1:
                return 3.17
            return 3.17 + 0.42 * (1 - q**2.3) ** 0.62 - 0.045 * (1 - abs(math.sin(math.pi * 3.5 * (s / 0.9 + 1)))) * (1 - q**6)

        for d, sign in ((plane + 0.03, 1), (plane - 0.03, -1)):
            sheet(n, "gold_carved", [[at(s * reach, d, z) for z in (cusp(s), 3.74)] for s in ss], [[(s * reach * 1.75, z * 1.75) for z in (cusp(s), 3.74)] for s in ss], (out[0] * sign, out[1] * sign, 0))
        sweep(n, "gold_trim", [at(s * reach, plane, cusp(s)) for s in ss], slab(0.013, 0.042, 0.4), out)
        if k == 0:
            medallion(n, at(0, 1.1, 3.86), "f", 1, 0.15, 16, True)
        elif k == 2:
            medallion(n, at(0, 1.09, 3.86), "f", -1, 0.1, 12, False)
        else:
            medallion(n, at(0, 1.09, 3.86), "x", out[0], 0.11, 12, False)
        for u in (-0.68, 0.68):
            finial(n, at(u * 0.98, 0.98, eave(u) + 0.035), 0.075)
    for x in (-1.04, 1.04):
        for f in (-1.04, 1.04):
            finial(n, (x, f, 3.59), 0.085)
    box(n, "gold_trim", (0, 0, 3.95), (1.3, 1.3, 0.05), row="plain")
    lathe(n, "gold_trim", (0, 0, 3.97), [(0.6, 0), (0.6, 0.02), (0.575, 0.03), (0.575, 0.1), (0.6, 0.11), (0.6, 0.13), (0.54, 0.14)], 64, rows={2: "bead"})
    dome = [(0.54, 4.1), (0.585, 4.16), (0.6, 4.23), (0.585, 4.31), (0.535, 4.39), (0.46, 4.46), (0.37, 4.51), (0.34, 4.525)]
    lathe(n, "gold_trim", (0, 0, 0), dome, 120, ribs=(20, 0.07, 1, 6))
    lathe(n, "gold_trim", (0, 0, 4.51), [(0.35, 0), (0.37, 0.02), (0.35, 0.04), (0.23, 0.15), (0.25, 0.165), (0.23, 0.185), (0.12, 0.27), (0.07, 0.3), (0.075, 0.32), (0.13, 0.37), (0.135, 0.41), (0.1, 0.45), (0.05, 0.47), (0.065, 0.5), (0.05, 0.53), (0.026, 0.58), (0.022, 0.62), (0.02, 1.86)], 32, rows={2: "lotus", 5: "lotus"})
    for z in (5.32, 5.55, 6.22):
        lathe(n, "gold_trim", (0, 0, z), [(0.02, 0), (0.034, 0.01), (0.026, 0.025), (0.034, 0.04), (0.02, 0.05)], 12)
    lathe(n, "gold_trim", (0, 0, 6.35), [(0.02, 0), (0.045, 0.02), (0.045, 0.045), (0.022, 0.06), (0.05, 0.1), (0.045, 0.13), (0, 0.33)], 14)


def extras():
    for i, (x, f) in enumerate(((1.04, 1.04), (-1.04, 1.04), (1.04, -1.04), (-1.04, -1.04)), 1):
        node = f"bell_{i}"
        lathe(node, "gold_trim", (x, f, 3.3), [(0, 0.185), (0.007, 0.18), (0.007, 0.13), (0.03, 0.125), (0.045, 0.1), (0.05, 0.04), (0.075, 0), (0.066, 0.002), (0.04, 0.05), (0, 0.11)][::-1], 14)
        lathe(node, "iron", (x, f, 3.27), [(0, 0), (0.016, 0.014), (0.012, 0.03), (0.004, 0.04), (0.004, 0.14)], 6)
        lathe("body", "gold_trim", (x, f, 3.475), [(0.012, 0), (0.02, 0.02), (0.012, 0.13)], 8)
    n = "stand"
    beam(n, "wood", (-0.045, 0.045), 2.4, 2.49, 0.12, 0.86)
    lathe(n, "gold_trim", (-0.06, 2.45, 0.085), [(0, 0), (0.085, 0), (0.085, 0.12), (0, 0.12)], 20, "x")
    box(n, "gold_trim", (0, 2.445, 0.2), (0.12, 0.12, 0.13), row="lotus")
    for s in (-1, 1):
        sweep(n, "iron", [(0, 2.445 + s * 0.03, 0.5), (0, 2.445 + s * 0.24, 0.87)], oval(0.01, 0.01, 6), (1, 0, 0))
    for s in (-1, 1):
        rim = smooth_path([(1.93, 1.5), (1.94, 1.7), (1.975, 1.775), (2.02, 1.785), (2.075, 1.745)], 4)
        t = np.linspace(0, 1, 20)[1:]
        sag = [(s * (0.3 - 0.12 * k), 2.075 + (YOKE_F - 2.115) * k, 1.745 + (YOKE_Z - 1.7) * k - 0.75 * k * (1 - k)) for k in t]
        path = [(s * 0.3, *p) for p in rim] + sag
        sweep("reins", "leather", path, slab(0.006, 0.02, 0.3), (1, 0, 0))


def flag():
    bm, uv = new_bm()
    cols, rows = 36, 7
    length, height, cut = 1.32, 0.66, 0.62
    for part in (0, 1):
        grid = []
        for i in range(cols + 1):
            u = i / cols
            c = max(0, (u - cut) / (1 - cut))
            inner = 0.5 + (0.45 if part else -0.45) * c
            outer = float(part)
            grid.append([(u, inner + (outer - inner) * j / rows) for j in range(rows + 1)])
        vs = [[bm.verts.new((0, -0.022 - u * length, 5.58 + v * height - 0.05 * u * (0.5 - v))) for u, v in r] for r in grid]
        for i in range(cols):
            for j in range(rows):
                ids = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
                f = bm.faces.new([vs[a][b] for a, b in ids])
                for l, (a, b) in zip(f.loops, ids):
                    l[uv].uv = grid[a][b]
    commit(bm, "flag", "flag")


def material(name, tex=None, color=(1, 1, 1), rough=0.5, metal=0.0, double=False, strength=1.0):
    old = bpy.data.materials.get(name)
    if old:
        bpy.data.materials.remove(old)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = not double
    nt = m.node_tree
    b = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED")
    if not tex:
        b.inputs["Base Color"].default_value = (*color, 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        return m

    def image(kind, data):
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(Path(ROOT) / "textures" / f"{tex}_{kind}.png"), check_existing=True)
        node.image.reload()
        node.image.colorspace_settings.name = "Non-Color" if data else "sRGB"
        return node

    nt.links.new(image("color", False).outputs["Color"], b.inputs["Base Color"])
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = strength
    nt.links.new(image("normal", True).outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(image("orm", True).outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], b.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], b.inputs["Metallic"])
    group = bpy.data.node_groups.get("glTF Material Output")
    if not group:
        group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        group.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    g = nt.nodes.new("ShaderNodeGroup")
    g.node_tree = group
    nt.links.new(sep.outputs["Red"], g.inputs["Occlusion"])
    return m


def assemble():
    for o in list(bpy.data.objects):
        if o.get("chariot") or o.get("rig") or o.name in ("Cube", "Light", "Camera"):
            bpy.data.objects.remove(o)
    for me in list(bpy.data.meshes):
        if not me.users:
            bpy.data.meshes.remove(me)
    col = bpy.data.collections.get("Chariot") or bpy.data.collections.new("Chariot")
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)
    mats = {k: material(k, k) for k in ("gold_carved", "gold_trim", "wood", "silk")}
    mats["flag"] = material("flag", "flag", double=True)
    mats["iron"] = material("iron", color=(0.17, 0.17, 0.18), rough=0.42, metal=1)
    mats["leather"] = material("leather", color=(0.07, 0.025, 0.014), rough=0.62)
    pivots = {"wheel_L": (1.12, 0, 0.85), "wheel_R": (-1.12, 0, 0.85)}
    for (node, mat), bm in buckets.items():
        name = f"{node}__{mat}"
        me = bpy.data.meshes.new(name)
        offset = Vector(pivots.get(node, (0, 0, 0)))
        bmesh.ops.translate(bm, verts=bm.verts, vec=-offset)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.to_mesh(me)
        bm.free()
        me.materials.append(mats[mat])
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(38))
        o = bpy.data.objects.new(name, me)
        o.location = offset
        o["chariot"] = node
        col.objects.link(o)
    buckets.clear()
    bpy.context.view_layer.update()


for part in (body, canopy, extras, flag, lambda: wheel(1), lambda: wheel(-1)):
    part()
assemble()
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.get("chariot")}
print("triangles", sum(tris.values()), tris)
