# Replaces Krishna's sculpted arms with clean lofted ones: measured from his left arm, mirrored, with separate armbands and bracelets.
# Run inside Blender after human_rig.py with ROOT set. Texture comes from arms_paint.py.
import math
import runpy

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

cfg = runpy.run_path(ROOT + r"\config.py")
J = {k: Vector(v) for k, v in cfg["JOINTS"].items()}
rig, body, high, hands = (bpy.data.objects[n] for n in ("krishna_rig", "krishna", "krishna_high", "hands"))
CUT, START, NT, NS = 0.124, 0.07, 44, 84
SKIN_V = (0.03, 0.47)


class Axis:
    def __init__(self, n):
        self.side = 1 if n == "L" else -1
        self.a, self.b, self.c = J[f"shoulder_{n}"], J[f"elbow_{n}"], J[f"wrist_{n}"]
        self.upper, self.fore = (self.b - self.a).length, (self.c - self.b).length
        self.length = self.upper + self.fore

    def at(self, t):
        bend = 0.045
        raw = lambda q: self.a.lerp(self.b, q / self.upper) if q < self.upper else self.b.lerp(self.c, (q - self.upper) / self.fore)
        near = abs(t - self.upper) < bend
        return sum((raw(t + d * bend * 0.5) for d in (-1, 0, 1)), Vector()) / 3 if near else raw(t)

    def frame(self, t):
        along = (self.at(t + 0.012) - self.at(t - 0.012)).normalized()
        out = Vector((self.side, 0, 0))
        out = (out - along * out.dot(along)).normalized()
        front = Vector((0, -1, 0))
        front -= along * front.dot(along)
        front = (front - out * front.dot(out)).normalized()
        return along, out, front

    def point(self, t, angle, r):
        _, out, front = self.frame(t)
        return self.at(t) + (out * math.cos(angle) + front * math.sin(angle)) * r

    def nearest(self, p):
        best = (9, 0)
        for start, end, base in ((self.a, self.b, 0), (self.b, self.c, self.upper)):
            d = end - start
            k = (p - start).dot(d) / d.length_squared
            k = min(max(k, 0 if base else -9), 9 if base else 1)
            gap = (p - start - d * k).length
            if gap < best[0]:
                best = (gap, base + k * d.length)
        return best


tree_of = lambda o: BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices for p in o.data.polygons])
angles = np.arange(NT) * math.tau / NT


def measure(tree, axis, stops, limit=0.095):
    r = np.full((len(stops), NT), np.nan)
    for i, t in enumerate(stops):
        for j, angle in enumerate(angles):
            hit = tree.ray_cast(axis.at(t), axis.point(t, angle, 1) - axis.at(t), limit)
            if hit[0]:
                r[i, j] = hit[3]
    return r


def smooth(a, rounds, wrap):
    for _ in range(rounds):
        if wrap:
            a = (np.roll(a, 1, 1) + 2 * a + np.roll(a, -1, 1)) / 4
        else:
            pad = np.vstack([a[:1], a, a[-1:]])
            a = (pad[:-2] + 2 * a + pad[2:]) / 4
    return a


left = Axis("L")
stops = np.linspace(START, left.length + 0.006, NS)
profile = measure(tree_of(high), left, stops)
flip = (NT // 2 - np.arange(NT)) % NT
inner = np.cos(angles) < 0.1
fused = stops < left.upper * 0.72
profile[np.ix_(fused, inner)] = profile[:, flip][np.ix_(fused, inner)]
profile = np.where(np.isnan(profile), profile[:, flip], profile)
for j in range(NT):
    good = ~np.isnan(profile[:, j]) & ~((stops > 0.098) & (stops < 0.178)) & (stops < left.length - 0.075)
    profile[:, j] = np.interp(stops, stops[good], profile[good, j])
cuff = np.mean([left.nearest(v.co)[0] for v in hands.data.vertices if v.co.x > 0 and abs(left.nearest(v.co)[1] - left.length) < 0.008])
tail = np.clip((stops - (left.length - 0.10)) / 0.10, 0, 1)[:, None]
profile = profile * (1 - tail) + np.maximum(cuff * 1.02, 0.026) * tail
upper = np.clip((left.upper - stops) / 0.12, 0, 1)[:, None]
profile *= 1 - 0.12 * upper * np.cos(angles)[None] ** 2
profile = smooth(smooth(profile, 5, False), 2, True)
print("cuff", round(float(cuff), 4), "biceps", profile[20].round(3)[::11], "forearm", profile[52].round(3)[::11])

body_tree = tree_of(body)
kd = KDTree(len(body.data.vertices))
for v in body.data.vertices:
    kd.insert(v.co, v.index)
kd.balance()
labels = {g.index: g.name for g in body.vertex_groups}
weight_at = [{labels[g.group]: g.weight for g in v.groups} for v in body.data.vertices]
verts, faces, uvs, skins = [], [], [], []
ramp = lambda x, a, b: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (x - a) / (b - a))))


def skin(n, axis, p, t):
    along = ((axis.c - axis.b).normalized() + (axis.b - axis.a).normalized()).normalized()
    bend = ramp((p - axis.b).dot(along), -0.05, 0.05)
    mine = {f"upperarm_{n}": 1 - bend, f"forearm_{n}": bend}
    keep = ramp(t, 0.125, 0.19)
    if keep < 1:
        mine = {k: w * keep for k, w in mine.items()}
        found = kd.find_n(p, 4)
        total = sum(1 / (d + 0.003) for _, _, d in found)
        for _, i, d in found:
            for k, w in weight_at[i].items():
                mine[k] = mine.get(k, 0) + (1 - keep) * w / (d + 0.003) / total
    return mine


def grid(rows, coords, weights, side):
    base, width = len(verts), len(rows[0])
    for row, w in zip(rows, weights):
        verts.extend(row)
        skins.extend(w)
    for i in range(len(rows) - 1):
        for j in range(width - 1):
            ids = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            if side < 0:
                ids.reverse()
            faces.append([base + a * width + b for a, b in ids])
            uvs.extend(coords[a][b] for a, b in ids)


def ping(degrees):
    x = abs(degrees)
    return x if x < 72 else 34 + abs((x - 72) % 76 - 38)


def band(n, axis, table, centre, up, down, lift, v0, v1):
    span = [(-1, 0.0004), (-0.95, 0.6), (-0.8, 1), (-0.4, 1), (0, 1), (0.4, 1), (0.8, 1), (0.95, 0.6), (1, 0.0004)]
    rows, coords, weights = [[] for _ in span], [[] for _ in span], [[] for _ in span]
    steps = 96
    for j in range(steps + 1):
        degrees = 180 - 360 * j / steps
        angle, across = math.radians(degrees), abs(math.sin(math.radians(min(abs(degrees), 90)))) if abs(degrees) < 90 else 1
        folded = math.sin(math.radians(ping(degrees))) * (1 if degrees >= 0 else -1)
        tall, deep = up(across), down(across)
        for i, (k, rise) in enumerate(span):
            t = centre + (deep if k > 0 else tall) * k
            place = np.interp(t, stops, np.arange(NS))
            lo, hi = int(place), min(int(place) + 1, NS - 1)
            slot = (degrees % 360) / 360 * NT
            a, b = int(slot) % NT, (int(slot) + 1) % NT
            pick = lambda q: table[q, a] * (1 - slot % 1) + table[q, b] * (slot % 1)
            r = pick(lo) * (1 - place % 1) + pick(hi) * (place % 1)
            p = axis.point(t, angle, r + lift * rise + 0.0008)
            rows[i].append(p)
            coords[i].append((0.5 - 0.45 * folded, (v0 + v1) / 2 - (v1 - v0) / 2 * 0.98 * ((t - centre) / (up(0) if k < 0 else down(0)))))
            weights[i].append(skin(n, axis, axis.at(t), t))
    grid(rows, coords, weights, -axis.side)


for n in "LR":
    axis = Axis(n)
    real = measure(body_tree, axis, stops[: NS // 4], 0.088)
    table = profile.copy()
    for i in range(NS // 4):
        t = stops[i]
        share = 1 - ramp(t, 0.128, 0.185)
        ok = ~np.isnan(real[i])
        table[i, ok] = profile[i, ok] * (1 - share) + (real[i, ok] - 0.004 * (1 - ramp(t, 0.108, 0.122))) * share
    table = smooth(smooth(table, 2, False), 2, True)
    rows, coords, weights = [], [], []
    for i, t0 in enumerate(stops):
        t = min(t0, axis.length + 0.006)
        rows.append([axis.point(t, -angles[j % NT], table[i, -j % NT]) for j in range(NT + 1)])
        coords.append([(j / NT, SKIN_V[1] - (SKIN_V[1] - SKIN_V[0]) * i / (NS - 1)) for j in range(NT + 1)])
        weights.append([skin(n, axis, p, t) for p in rows[-1]])
    grid(rows, coords, weights, axis.side)
    band(n, axis, table, 0.132, lambda s: 0.017 + 0.028 * max(0, 1 - s / 0.36), lambda s: 0.016 + 0.024 * max(0, 1 - s / 0.17), 0.0035, 0.75, 1.0)
    band(n, axis, table, axis.length - 0.026, lambda s: 0.027, lambda s: 0.027, 0.004, 0.5, 0.75)

seams = {}
for n in "LR":
    x, z = np.array(cfg["SEAMS"][n]).T
    seams[n] = (z[np.argsort(z)], x[np.argsort(z)])
bm = bmesh.new()
bm.from_mesh(body.data)
uv = bm.loops.layers.uv.active


def on_arm(n, axis, p):
    if p.x * axis.side < 0.1 or p.z < 0.6:
        return None
    gap, t = axis.nearest(p)
    beyond = (p.x - np.interp(p.z, *seams[n])) * axis.side > 0.0005
    return t if beyond and gap < (0.0915 if n == "L" else 0.105) else None


gone = set()
for n in "LR":
    axis = Axis(n)
    along = axis.frame(CUT)[0]
    near = [f for f in bm.faces if any((on_arm(n, axis, v.co) or 0) > 0.05 for v in f.verts)]
    near = [f for f in near if abs((f.calc_center_median() - axis.at(CUT)).dot(along)) < 0.05]
    parts = list({e for f in near for e in f.edges}) + list({v for f in near for v in f.verts}) + near
    bmesh.ops.bisect_plane(bm, geom=parts, dist=1e-5, plane_co=axis.at(CUT), plane_no=along)
    for v in bm.verts:
        t = on_arm(n, axis, v.co)
        if t is not None and (v.co - axis.at(CUT)).dot(along) > 1e-4 and t > 0.09:
            gone.add(v)
bmesh.ops.delete(bm, geom=list(gone), context="VERTS")
tint = {v: v.link_loops[0][uv].uv.copy() for e in bm.edges if e.is_boundary for v in e.verts if v.link_loops}
patch = bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)["faces"]
patch = bmesh.ops.triangulate(bm, faces=patch)["faces"]
for f in patch:
    f.smooth = True
    flat = next((tint[v] for v in f.verts if v in tint), None)
    for loop in f.loops:
        if flat:
            loop[uv].uv = flat
    f.normal_update()
    middle = f.calc_center_median()
    if f.normal.dot(Vector((middle.x - 0.02, middle.y * 0.6, 0))) < 0:
        f.normal_flip()
left_over = set(bm.verts)
while left_over:
    island, todo = set(), [left_over.pop()]
    while todo:
        v = todo.pop()
        island.add(v)
        for e in v.link_edges:
            w = e.other_vert(v)
            if w in left_over:
                left_over.discard(w)
                todo.append(w)
    if len(island) < 60:
        bmesh.ops.delete(bm, geom=list(island), context="VERTS")
print("patched", len(patch), "still open", sum(e.is_boundary for e in bm.edges))
slope = ([0.05, 0.075, 0.1, 0.13, 0.17], [1.545, 1.505, 1.482, 1.466, 1.46])
for v in bm.verts:
    if -0.17 < v.co.x < -0.055 and -0.08 < v.co.y < (0.13 if v.co.x < -0.08 else 0.075):
        v.co.z = min(v.co.z, float(np.interp(-v.co.x, *slope)))
bm.to_mesh(body.data)
bm.free()
body.data.materials[0].use_backface_culling = False

old = bpy.data.objects.get("krishna_arms")
if old:
    bpy.data.objects.remove(old)
me = bpy.data.meshes.new("krishna_arms")
me.from_pydata(verts, [], faces)
me.uv_layers.new(name="UVMap").data.foreach_set("uv", [c for uv in uvs for c in uv])
me.shade_smooth()
m = bpy.data.materials.get("krishna_arms") or body.data.materials[0].copy()
m.name = "krishna_arms"
for node in m.node_tree.nodes:
    if node.type == "TEX_IMAGE":
        kind = next(k for k in ("color", "normal", "orm") if k in node.image.filepath)
        space = node.image.colorspace_settings.name
        node.image = bpy.data.images.load(ROOT + rf"\textures\krishna_arms_{kind}.png", check_existing=True)
        node.image.reload()
        node.image.colorspace_settings.name = space
me.materials.append(m)
o = bpy.data.objects.new("krishna_arms", me)
bpy.context.scene.collection.objects.link(o)
for name in sorted({k for w in skins for k in w}):
    group = o.vertex_groups.new(name=name)
    for i, w in enumerate(skins):
        if w.get(name, 0) > 0.002:
            group.add([i], w[name] / sum(w.values()), "REPLACE")
o.parent = rig
o.modifiers.new("rig", "ARMATURE").object = rig
print("arms", len(verts), "verts", len(faces) * 2, "tris; body lost", len(gone))
