# Small mesh builder for fine details on characters: tubes, beads, plates, turned pieces and gems with metre-based UVs.
# Also binds finished pieces to a rig by copying skin weights from the nearest body vertex.
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

TILE = 0.11


class Bag:
    def __init__(self):
        self.v, self.f, self.uv, self.m, self.names = [], [], [], [], []

    def slot(self, name):
        if name not in self.names:
            self.names.append(name)
        return self.names.index(name)

    def grid(self, rows, mat, closed=False, flip=False, scale=TILE, uv=None):
        base, n, k = len(self.v), len(rows), len(rows[0])
        self.v += [Vector(p) for r in rows for p in r]
        across, along = [0.0], [0.0]
        for j in range(1, k + closed):
            across.append(across[-1] + max((Vector(r[j % k]) - Vector(r[j - 1])).length for r in rows))
        for i in range(1, n):
            along.append(along[-1] + (Vector(rows[i][k // 2]) - Vector(rows[i - 1][k // 2])).length)
        s = self.slot(mat)
        for i in range(n - 1):
            for j in range(k - 1 + closed):
                q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                if flip:
                    q = q[::-1]
                self.f.append([base + a * k + b % k for a, b in q])
                self.uv.append([uv(a, b) if uv else (across[b] / scale, along[a] / scale) for a, b in q])
                self.m.append(s)

    def tube(self, path, r, mat, seg=6, closed=False):
        path = [Vector(p) for p in path]
        n = len(path)
        rows, side = [], None
        for i, p in enumerate(path):
            a = path[(i - 1) % n] if closed or i else p
            b = path[(i + 1) % n] if closed or i < n - 1 else p
            t = (b - a).normalized()
            side = (side - t * side.dot(t)).normalized() if side else t.orthogonal().normalized()
            up = t.cross(side)
            w = r[i] if isinstance(r, (list, tuple)) else r
            rows.append([p + (side * math.cos(q) + up * math.sin(q)) * w for q in (math.tau * k / seg for k in range(seg))])
        if closed:
            rows.append(rows[0])
        self.grid(rows, mat, closed=True, flip=True)

    def turned(self, at, axis, profile, mat, seg=12, squash=1.0, side=None):
        axis = Vector(axis).normalized()
        x = Vector(side) if side else axis.orthogonal()
        x = (x - axis * x.dot(axis)).normalized()
        y = axis.cross(x)
        rows = [[Vector(at) + axis * h + (x * math.cos(q) * squash + y * math.sin(q)) * r for q in (math.tau * k / seg for k in range(seg))] for r, h in profile]
        self.grid(rows, mat, closed=True)

    def bead(self, at, r, mat, seg=7, rings=5):
        self.turned(at, (0, 0, 1), [(max(math.sin(math.pi * i / rings), 0.02) * r, -math.cos(math.pi * i / rings) * r) for i in range(rings + 1)], mat, seg)

    def gem(self, at, out, up, w, h, mat, rim="gold_trim"):
        out, up = Vector(out).normalized(), Vector(up)
        up = (up - out * up.dot(out)).normalized()
        k = w / h
        self.turned(at, out, [(h * 1.28, -0.001), (h * 1.32, h * 0.22), (h * 1.15, h * 0.36), (h * 1.0, h * 0.24)], rim, 10, k, up.cross(out))
        self.turned(at, out, [(h * 1.02, h * 0.18), (h * 0.86, h * 0.42), (h * 0.5, h * 0.62), (h * 0.02, h * 0.68)], mat, 10, k, up.cross(out))

    def chain(self, path, r, gap, mat):
        for p in even(path, gap):
            self.bead(p, r, mat, 5, 3)

    def build(self, name, materials):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in self.v], [], self.f)
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", [c for f in self.uv for q in f for c in q])
        for n in self.names:
            me.materials.append(materials[n])
        me.polygons.foreach_set("material_index", self.m)
        me.shade_smooth()
        old = bpy.data.objects.get(name)
        if old:
            bpy.data.objects.remove(old)
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        return o


def even(path, gap, closed=False):
    path = [Vector(p) for p in path] + ([Vector(path[0])] if closed else [])
    at = np.r_[0, np.cumsum([(b - a).length for a, b in zip(path, path[1:])])]
    count = max(int(round(at[-1] / gap)), 1)
    pts = np.array(path)
    return [Vector([np.interp(d, at, pts[:, k]) for k in range(3)]) for d in np.linspace(0, at[-1], count + 1)[: count if closed else None]]


def surface(*names):
    verts, faces = [], []
    for n in names:
        me = bpy.data.objects[n].data
        base = len(verts)
        verts += [v.co.copy() for v in me.vertices]
        faces += [[base + i for i in p.vertices] for p in me.polygons]
    return BVHTree.FromPolygons(verts, faces)


def around(tree, a, b, t, seg, start, lift=0.0, tilt=None, inward=0.0, reach=(0.7, 1.45)):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    x = Vector(start)
    x = (x - axis * x.dot(axis)).normalized()
    y = axis.cross(x)
    radii, spokes = [], []
    for k in range(seg):
        q = math.tau * k / seg
        d = x * math.cos(q) + y * math.sin(q)
        o = a.lerp(b, t) + axis * (tilt(q) if tilt else 0)
        spokes.append((o, d))
        if inward:
            hit = tree.ray_cast(o + d * inward, -d, inward)[0]
        else:
            hit = tree.ray_cast(o, d, 0.4)[0]
        radii.append((hit - o).dot(d) if hit else None)
    known = [r for r in radii if r]
    typical = float(np.median(known))
    r = np.array([min(max(q or typical, typical * reach[0]), typical * reach[1]) for q in radii])
    for _ in range(2):
        r = np.maximum(r, (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4)
    r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
    return [(o + d * (q + lift), d, axis) for (o, d), q in zip(spokes, r)]


def on_skin(tree, points, lift):
    out = []
    for p in points:
        hit, normal, _, _ = tree.find_nearest(Vector(p))
        out.append(hit + normal * lift)
    return out


def follow_skin(o, rig, sources):
    pool = []
    for n in sources:
        s = bpy.data.objects[n]
        names = {g.index: g.name for g in s.vertex_groups}
        pool += [(v.co.copy(), {names[g.group]: g.weight for g in v.groups}) for v in s.data.vertices]
    tree = KDTree(len(pool))
    for i, (p, _) in enumerate(pool):
        tree.insert(p, i)
    tree.balance()
    share = {}
    for v in o.data.vertices:
        total = {}
        for _, i, d in tree.find_n(v.co, 4):
            for b, w in pool[i][1].items():
                total[b] = total.get(b, 0) + w / (d + 0.002)
        best = sorted(total.items(), key=lambda q: -q[1])[:4]
        full = sum(w for _, w in best)
        for b, w in best:
            share.setdefault(b, []).append((v.index, w / full))
    for b, items in share.items():
        g = o.vertex_groups.new(name=b)
        for i, w in items:
            g.add([i], w, "REPLACE")
    attach(o, rig)


def stick_to(o, rig, bone):
    o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)), 1, "REPLACE")
    attach(o, rig)


def attach(o, rig):
    o.parent = rig
    o.modifiers.new("rig", "ARMATURE").object = rig


def metal(name, folder, tint=(1, 1, 1)):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    for n in [n for n in tree.nodes if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL")]:
        tree.nodes.remove(n)

    def texture(kind, data):
        n = tree.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(folder + rf"\{name}_{kind}.png", check_existing=True)
        n.image.colorspace_settings.name = "Non-Color" if data else "sRGB"
        return n.outputs["Color"]

    bump, split, link = tree.nodes.new("ShaderNodeNormalMap"), tree.nodes.new("ShaderNodeSeparateColor"), tree.links.new
    link(texture("color", False), shader.inputs["Base Color"])
    link(texture("normal", True), bump.inputs["Color"])
    link(bump.outputs["Normal"], shader.inputs["Normal"])
    link(texture("orm", True), split.inputs["Color"])
    link(split.outputs["Green"], shader.inputs["Roughness"])
    link(split.outputs["Blue"], shader.inputs["Metallic"])
    return m


def plain(name, colour, rough, metallic=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    s = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    s.inputs["Base Color"].default_value = (*colour, 1)
    s.inputs["Roughness"].default_value = rough
    s.inputs["Metallic"].default_value = metallic
    return m
