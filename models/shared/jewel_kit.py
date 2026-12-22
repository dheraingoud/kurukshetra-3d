# Models a character's gold: crown, earrings, necklaces, armlets, bangles, anklets and belt, fitted to his own body.
# Run inside Blender after human_rig.py with ROOT and SHARED set. Uses JEWELS from config.py.
import importlib
import math
import runpy
import sys

import bpy
import numpy as np
from mathutils import Vector

if SHARED not in sys.path:
    sys.path.insert(0, SHARED)
import meshkit

importlib.reload(meshkit)
from meshkit import Bag, around, even, follow_skin, metal, on_skin, plain, stick_to, surface

cfg = runpy.run_path(ROOT + r"\config.py")
NAME, J, G = cfg["NAME"], cfg["JOINTS"], cfg["JEWELS"]
rig = bpy.data.objects[NAME + "_rig"]
GOLD = SHARED + r"\..\chariot\textures"
MATERIALS = {
    "gold_carved": metal("gold_carved", GOLD), "gold_trim": metal("gold_trim", GOLD),
    "ruby": plain("ruby", (0.42, 0.006, 0.02), 0.06), "emerald": plain("emerald", (0.005, 0.24, 0.09), 0.06), "pearl": plain("pearl", (0.82, 0.77, 0.68), 0.22),
}
body, face = surface(NAME), surface(NAME + "_head")
both = surface(NAME, NAME + "_head")
FRONT = Vector((0, -1, 0))
angle = lambda k, n: (math.tau * k / n + math.pi) % math.tau - math.pi


def crown(bag, c):
    centre, n = Vector(c["centre"]), 96
    level = lambda q: c["front"] + (c["back"] - c["front"]) * (1 - math.cos(q)) / 2
    ring = []
    for k in range(n):
        q = angle(k, n)
        d = Vector((math.sin(q), -math.cos(q), 0))
        reach = 0
        for z in np.linspace(level(q) - 0.004, level(q) + 0.05, 7):
            hit = face.ray_cast(Vector((centre.x, centre.y, z)) + d * 0.4, -d, 0.4)[0]
            if hit:
                reach = max(reach, (hit - Vector((centre.x, centre.y, z))).dot(d))
        ring.append(reach)
    r = np.array(ring)
    for _ in range(3):
        r = np.maximum(r, (np.roll(r, 3) + np.roll(r, -3)) / 2)
    for _ in range(12):
        r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
    r = (r + r[(-np.arange(n)) % n]) / 2 + 0.0035
    radius = lambda q: float(np.interp((q % math.tau) / math.tau * n, np.arange(n + 1), np.r_[r, r[0]]))

    def at(q, h, out=0.0):
        d = Vector((math.sin(q), -math.cos(q), 0))
        return Vector((centre.x, centre.y, level(q) + h)) + d * (radius(q) + out + 0.10 * max(h - 0.018, 0))

    turn = [angle(k, n) for k in range(n)]
    band = c["band"]
    rows = [[at(q, h, o) for q in turn] for h, o in ((0, -0.004), (0, 0.0022), (band * 0.5, 0.0034), (band, 0.0022), (band, -0.004))]
    bag.grid(rows, "gold_carved", closed=True, scale=0.05)
    for h in (0.0, band):
        bag.tube([at(q, h, 0.0024) for q in turn], 0.0022, "gold_trim", 6, closed=True)
    for i, p in enumerate(even([at(q, band * 0.5, 0.0042) for q in turn], 0.0105, True)):
        d = (p - Vector((centre.x, centre.y, p.z))).normalized()
        if i % 4 == 0:
            bag.gem(p, d, (0, 0, 1), 0.0042, 0.0042, "ruby" if i % 8 else "emerald")
        else:
            bag.bead(p, 0.0026, "pearl", 6, 4)
    height = lambda q: c["low"] + c["peak"] * math.exp(-((q / 0.36) ** 2)) + c["side"] * (math.exp(-(((abs(q) - 0.82) / 0.24) ** 2)) + 0.5 * math.exp(-(((abs(q) - 1.55) / 0.3) ** 2)))

    def petal(q0, half, h, base, out, mat, scale):
        wide = lambda v: (1 - v**2.6) ** 0.62 * (0.86 + 0.34 * math.sin(math.pi * min(v * 1.25, 1)))
        shape = lambda u, v, lift=0.0: at(q0 + u * half * wide(v), base + h * (v + 0.10 * (1 - abs(u)) * v**4), out + 0.0042 * (1 - u * u) * math.sin(math.pi * min(v + 0.12, 1)) + lift)
        us, vs = np.linspace(-1, 1, 9), np.linspace(0, 1, 11)
        bag.grid([[shape(u, v) for u in us] for v in vs], mat, scale=scale)
        bag.grid([[shape(u, v, -0.0022) for u in us] for v in vs], "gold_trim", flip=True)
        rim = [shape(-1, v) for v in vs] + [shape(1, v) for v in vs[::-1]]
        bag.tube(rim, 0.0015 + 0.008 * h, "gold_trim", 6)
        return shape

    count = c["petals"]
    for k in range(count):
        q = angle(k, count)
        h = height(q)
        half = math.pi / count * 1.16
        shape = petal(q, half, h, band * 0.8, 0.0008, "gold_carved", 0.06)
        tip = shape(0, 1.0)
        bag.bead(tip + Vector((0, 0, 0.002)), 0.0030, "pearl")
        mid = shape(0, 0.42, 0.0012)
        d = (mid - Vector((centre.x, centre.y, mid.z))).normalized()
        if k:
            size = 0.0030 + 0.045 * h * 0.8
            bag.gem(mid, d, (0, 0, 1), size, size * 1.35, ("ruby", "emerald")[k % 2])
    shape = petal(0.0, 0.40, height(0) * 1.06, band * 0.7, 0.0068, "gold_carved", 0.075)
    inner = petal(0.0, 0.24, height(0) * 0.70, band * 0.9, 0.0125, "gold_carved", 0.05)
    d = Vector((0, -1, 0.05))
    bag.gem(inner(0, 0.45, 0.001), d, (0, 0, 1), 0.0088, 0.0125, "ruby")
    bag.gem(inner(0, 0.90, 0.0006), d, (0, 0, 1), 0.0036, 0.0052, "emerald")
    for u, v in ((-0.55, 0.3), (0.55, 0.3), (-0.5, 0.62), (0.5, 0.62)):
        bag.gem(inner(u, v, 0.0006), (inner(u, v) - Vector((centre.x, centre.y, inner(u, v).z))), (0, 0, 1), 0.0030, 0.0036, "emerald" if v < 0.5 else "ruby")
    top = shape(0, 1.0)
    bag.turned(top + Vector((0, 0, -0.002)), (0, 0, 1), [(0.0035, 0), (0.0062, 0.003), (0.0040, 0.007), (0.0055, 0.011), (0.0030, 0.016), (0.0008, 0.024)], "gold_trim", 10)
    drop = at(0, -0.001, 0.0035)
    bag.gem(drop + Vector((0, 0, -0.005)), d, (0, 0, 1), 0.0040, 0.0058, "ruby")
    bag.bead(drop + Vector((0, 0, -0.0145)), 0.0025, "pearl")


def earring(bag, p, size):
    p, s = Vector(p), size
    bag.gem(p + Vector((0, -0.004, 0)), (0, -1, 0), (0, 0, 1), 0.0060 * s, 0.0060 * s, "ruby")
    for k in range(10):
        q = math.tau * k / 10
        bag.bead(p + Vector((math.cos(q) * 0.0092 * s, -0.0035, math.sin(q) * 0.0092 * s)), 0.0019 * s, "gold_trim")
    top = p + Vector((0, 0, -0.012 * s))
    bell = [(0.0015, 0), (0.0045, -0.002), (0.0035, -0.005), (0.0068, -0.008), (0.0108, -0.013), (0.0128, -0.019), (0.0136, -0.0225), (0.0128, -0.024), (0.0095, -0.023)]
    bag.turned(top, (0, 0, 1), [(r * s, h * s) for r, h in bell], "gold_carved", 18)
    for h, r in ((-0.0125, 0.0112), (-0.0225, 0.0140)):
        bag.tube([top + Vector((math.cos(q) * r * s, math.sin(q) * r * s, h * s)) for q in np.linspace(0, math.tau, 19)[:-1]], 0.0010 * s, "gold_trim", 5, closed=True)
    for k in range(12):
        q = math.tau * k / 12
        e = top + Vector((math.cos(q) * 0.0128 * s, math.sin(q) * 0.0128 * s, -0.0265 * s))
        bag.bead(e, 0.0021 * s, "pearl")
    bag.bead(top + Vector((0, 0, -0.029 * s)), 0.0042 * s, "gold_trim", 9, 6)


def collar(bag, c):
    n = 72
    spots = []
    for k in range(n):
        q = angle(k, n)
        z = c["side"] - (c["side"] - c["front"]) * max(math.cos(q), 0) ** 1.4
        d = Vector((math.sin(q), -math.cos(q), 0))
        middle = Vector((*c["centre"], z))
        hit = both.ray_cast(middle + d * 0.18, -d, 0.18)[0]
        r = min(max((hit - middle).dot(d) if hit and abs(q) < 1.9 else c["radius"], c["radius"] * 0.8), c["radius"] * 1.3)
        spots.append((middle + d * r, (d + Vector((0, 0, 0.45 * max(math.cos(q), 0)))).normalized()))
    P, D = np.array([p for p, _ in spots]), np.array([d for _, d in spots])
    for _ in range(6):
        P, D = ((np.roll(a, 1, 0) + 2 * a + np.roll(a, -1, 0)) / 4 for a in (P, D))
    ring = []
    for p, d in zip(P, D):
        d = Vector(d).normalized()
        up = (Vector((0, 0, 1)) - d * d.z).normalized()
        ring.append((Vector(p) + d * c["lift"], d, up))
    h = c["height"]
    rows = [[p + u * (h * a) + d * o for p, d, u in ring] for a, o in ((-0.5, -0.003), (-0.5, 0.0014), (-0.2, 0.0030), (0.2, 0.0030), (0.5, 0.0014), (0.5, -0.003))]
    bag.grid(rows, "gold_carved", closed=True, scale=0.055)
    for row, r in ((rows[1], 0.0020), (rows[4], 0.0017)):
        bag.tube(row, r, "gold_trim", 6, closed=True)
    bag.chain([p + u * h * 0.64 + d * 0.001 for p, d, u in ring] + [ring[0][0] + ring[0][2] * h * 0.64 + ring[0][1] * 0.001], 0.0022, 0.0050, "pearl")
    for k, (p, d, _) in enumerate(ring):
        q = angle(k, n)
        low = rows[1][k]
        if abs(q) < 1.3 and k % 2 == 0:
            long = 0.004 + 0.007 * math.exp(-((q / 0.7) ** 2))
            e = on_skin(both, [low + Vector((0, 0, -0.005 - long * 0.5))], 0.0030)[0]
            bag.gem(e, d + Vector((0, 0, 0.3)), (0, 0, 1), 0.0030, 0.0030 + long * 0.35, ("ruby", "gold_trim", "emerald", "gold_trim")[(k // 2) % 4])
            bag.bead(on_skin(both, [e + Vector((0, 0, -0.0052 - long * 0.5))], 0.0024)[0], 0.0020, "pearl")
        if abs(q) < 2 and k % 6 == 3:
            bag.gem((rows[2][k] + rows[3][k]) / 2, d, (0, 0, 1), 0.0034, 0.0044, "ruby" if k % 12 == 3 else "emerald")


def pendant(bag, at, normal, size, stone="ruby"):
    up = Vector((0, 0, 1))
    out = Vector(normal).normalized()
    up = (up - out * up.dot(out)).normalized()
    side = up.cross(out)
    s = size
    bag.turned(at, out, [(0.021 * s, -0.003), (0.0222 * s, 0.0016), (0.0205 * s, 0.0034), (0.013 * s, 0.0040), (0.0125 * s, 0.0030)], "gold_carved", 24)
    for k in range(12):
        q = math.tau * k / 12
        d = side * math.cos(q) + up * math.sin(q)
        bag.gem(at + d * 0.0238 * s + out * 0.0002, out, d, 0.0040 * s, 0.0062 * s, ("gold_trim", "ruby", "gold_trim", "emerald")[k % 4])
        bag.bead(at + d * 0.0165 * s + out * 0.0042, 0.0018 * s, "pearl")
    bag.gem(at + out * 0.0030, out, up, 0.0085 * s, 0.0100 * s, stone)
    for k in (-2, -1, 0, 1, 2):
        long = (0.017 - 0.004 * abs(k)) * s
        root = at + side * 0.0085 * k * s - up * (0.0262 - 0.0022 * k * k) * s
        bag.tube([root, root - up * long * 0.6], 0.0007, "gold_trim", 4)
        bag.turned(root - up * long * 0.55, -up, [(0.0006, 0), (0.0028 * s, 0.003 * s), (0.0036 * s, 0.0065 * s), (0.0022 * s, 0.0095 * s), (0.0004, 0.0112 * s)], ("pearl", "gold_trim")[k % 2], 8)


def necklace(bag, c):
    ts = np.linspace(-1, 1, 61)
    guess = [(c["middle"] + c["wide"] * math.sin(t * math.pi / 2) , c["front"] + (c["end_y"] - c["front"]) * abs(t) ** 2.6, c["low"] + (c["top"] - c["low"]) * abs(t) ** c["curve"]) for t in ts]
    for strand, (mat, r, gap) in enumerate(c["strands"]):
        shift = strand * c["gap"]
        path = on_skin(both, [(x * (1 + shift * 0), y, z + shift * (1 - 0.6 * abs(t) ** 3)) for (x, y, z), t in zip(guess, ts)], r * 1.05 + 0.0012)
        bag.chain(path, r, gap, mat)
        if mat == "gold_trim":
            bag.tube(path, r * 0.35, "gold_trim", 4)
    if c.get("plates"):
        path = on_skin(both, guess, 0.0036)
        for i, p in enumerate(even(path, c["plates"])):
            out = both.find_nearest(p)[1]
            if p.y < 0.0:
                bag.gem(p, out, (0, 0, 1), 0.0050, 0.0062, ("ruby", "emerald")[i % 2])
    if c.get("pendant"):
        low = Vector((c["middle"], c["front"], c["low"] - c.get("hang", 0.016)))
        hit, normal, _, _ = both.find_nearest(low)
        normal = (normal + Vector((0, -1.2, 0))).normalized()
        pendant(bag, hit + normal * 0.0055, normal, c["pendant"])


def cuff(bag, a, b, t, height, front, lift, plate=0.0, tree=body, tiles=0.05, inward=0.0, radius=None):
    ring = around(tree, a, b, t, 40, front, lift, inward=inward)
    if radius:
        middle = Vector(a).lerp(Vector(b), t)
        ring = [(middle + d * (min((p - middle).length, radius)), d, u) for p, d, u in ring]
    axis = ring[0][2]
    rows = [[p + axis * height * k + d * o for p, d, _ in ring] for k, o in ((-0.5, -0.006), (-0.5, 0.0012), (-0.22, 0.0028), (0.22, 0.0028), (0.5, 0.0012), (0.5, -0.006))]
    bag.grid(rows, "gold_carved", closed=True, flip=True, scale=tiles)
    for row in (rows[1], rows[4]):
        bag.tube(row, 0.0019, "gold_trim", 6, closed=True)
    bag.chain([p + axis * height * 0.64 + d * 0.0005 for p, d, _ in ring] + [ring[0][0] + axis * height * 0.64 + ring[0][1] * 0.0005], 0.0021, 0.0056, "pearl")
    p, d, _ = ring[0]
    if plate:
        up = -axis
        side = up.cross(d)
        s = plate
        outline = [(-1, 0), (-0.72, 0.5), (-0.42, 0.62), (0, 1.5), (0.42, 0.62), (0.72, 0.5), (1, 0), (0.6, -0.55), (0, -0.85), (-0.6, -0.55)]
        rim = [p + side * x * 0.021 * s + up * y * 0.021 * s + d * (0.0052 - 0.0068 * x * x) for x, y in outline]
        mid = p + d * 0.0088
        n = len(rim)
        rows2 = [[mid] * (n + 1), [mid.lerp(q, 0.55) + d * 0.0010 for q in rim + rim[:1]], rim + rim[:1], [q - d * 0.004 for q in rim + rim[:1]]]
        bag.grid(rows2, "gold_carved", scale=0.05, flip=True)
        bag.tube(rim, 0.0016, "gold_trim", 6, closed=True)
        bag.gem(mid, d, up, 0.0072 * s, 0.0088 * s, "ruby")
        for x, y in ((-0.6, 0.08), (0.6, 0.08), (0, 0.98), (0, -0.55)):
            bag.gem(p + side * x * 0.021 * s + up * y * 0.021 * s + d * (0.0068 - 0.0050 * x * x), d, up, 0.0028 * s, 0.0032 * s, "emerald")
        for x, y in outline:
            bag.bead(p + side * x * 0.0235 * s + up * y * 0.0235 * s + d * (0.0050 - 0.0075 * x * x), 0.0018, "pearl")


def belt(bag, c):
    ring = around(body, (0, c["y"], c["z"] - 0.1), (0, c["y"], c["z"] + 0.1), 0.5, 80, FRONT, c["lift"], lambda q: -c["dip"] * math.cos(q))
    axis, h = ring[0][2], c["height"]
    rows = [[p + axis * h * k + d * o for p, d, _ in ring] for k, o in ((-0.5, -0.008), (-0.5, 0.0016), (-0.2, 0.0042), (0.2, 0.0042), (0.5, 0.0016), (0.5, -0.008))]
    bag.grid(rows, "gold_carved", closed=True, scale=0.07)
    for row in (rows[1], rows[4]):
        bag.tube(row, 0.0030, "gold_trim", 7, closed=True)
    for k, (p, d, _) in enumerate(ring):
        if k % 5 == 0 and k:
            bag.gem(p + d * 0.0044, d, axis, 0.0062, 0.0078, ("ruby", "emerald")[(k // 5) % 2])
        elif k % 5 in (2, 3):
            for s in (-0.22, 0.22):
                bag.bead(p + d * 0.0044 + axis * h * s, 0.0022, "pearl")
    p, d, _ = ring[0]
    pendant(bag, p + d * 0.0085, d, c["medal"])
    span = [i for i in range(-c["swag_from"], c["swag_to"] + 1, 5)]
    for a, b in zip(span, span[1:]):
        for deep, r in ((0.030, 0.0026), (0.050, 0.0021)):
            path = []
            for t in np.linspace(0, 1, 13):
                i = a + (b - a) * t
                p0, d0 = ring[int(math.floor(i)) % 80], ring[int(math.ceil(i)) % 80]
                q = p0[0].lerp(d0[0], i - math.floor(i)) - axis * (h * 0.5 + deep * 4 * t * (1 - t))
                path.append(q + p0[1] * 0.002)
            hit = []
            for q in path:
                e = Vector((q.x, q.y, 0)) - Vector((0, c["y"], 0))
                e = Vector((e.x, e.y, 0)).normalized()
                h0 = body.ray_cast(q + e * 0.12, -e, 0.2)[0]
                hit.append((h0 if h0 and (h0 - q).length < 0.05 else q) + e * (r + 0.001))
            bag.chain(hit, r, r * 2.15, "gold_trim")
        e = path[6]
        n = Vector((e.x, e.y - c["y"], 0)).normalized()
        bag.turned(hit[6] + n * 0.002, (0, 0, -1), [(0.0006, 0), (0.0036, 0.004), (0.0046, 0.009), (0.0028, 0.013), (0.0005, 0.0155)], "pearl", 8)


pieces = {}


def piece(name, make):
    bag = pieces.setdefault(name, Bag())
    make(bag)


piece("crown", lambda b: crown(b, G["crown"]))
for p in G["earrings"]:
    piece("crown", lambda b, p=p: earring(b, p, G.get("earring_size", 1)))
piece("collar", lambda b: collar(b, G["collar"]))
for c in G["necklaces"]:
    piece("chains", lambda b, c=c: necklace(b, c))
for n, s in (("L", 1), ("R", -1)):
    J2 = {k: Vector(J[f"{k}_{n}"]) for k in ("shoulder", "elbow", "wrist", "knee", "ankle")}
    a = G["armlet"]
    piece("chains", lambda b: cuff(b, J2["shoulder"], J2["elbow"], a["at"], a["height"], Vector((s * 0.8, -0.6, 0)), a["lift"], a["plate"]))
    w = G["bracelet"]
    piece("chains", lambda b: cuff(b, J2["elbow"], J2["wrist"], w["at"], w["height"], Vector((s, -0.3, 0)), w["lift"], w["plate"], inward=w.get("inward", 0), radius=w.get("radius")))
    k = G["anklet"]
    piece("chains", lambda b: cuff(b, J2["knee"], J2["ankle"], k["at"], k["height"], FRONT, k["lift"], k["plate"]))
piece("belt", lambda b: belt(b, G["belt"]))
total = 0
for name, bag in pieces.items():
    o = bag.build(f"{NAME}_{name}", MATERIALS)
    total += sum(len(p.vertices) - 2 for p in o.data.polygons)
    if name == "crown":
        stick_to(o, rig, "head")
    else:
        follow_skin(o, rig, [NAME, NAME + "_head"] if name == "collar" else [NAME])
print("jewellery triangles", total)
bpy.ops.wm.save_as_mainfile(filepath=ROOT + rf"\{NAME}.blend")
