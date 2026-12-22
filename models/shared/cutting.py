# Blender helpers shared by the character build scripts: prism cutters, booleans, reducing, unwrapping, saving bake data.
# A prism is (axis it runs along, outline points in the other two axes, (start, end)).
import bmesh
import bpy
import numpy as np


def solid(verts, faces):
    me = bpy.data.meshes.new("cut")
    me.from_pydata(verts, [], faces)
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(me)
    b.free()
    o = bpy.data.objects.new("cut", me)
    bpy.context.scene.collection.objects.link(o)
    return o


def prism(axis, outline, extent):
    n = len(outline)
    at = {"x": lambda p, e: (e, *p), "y": lambda p, e: (p[0], e, p[1]), "z": lambda p, e: (*p, e)}[axis]
    verts = [at(p, e) for e in extent for p in outline]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return solid(verts, faces)


def pick(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.hide_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def carve(o, cutter):
    pick(o)
    m = o.modifiers.new("cut", "BOOLEAN")
    m.object, m.operation, m.solver = cutter, "DIFFERENCE", "EXACT"
    before = len(o.data.polygons)
    bpy.ops.object.modifier_apply(modifier="cut")
    bpy.data.objects.remove(cutter)
    print("carved", before, "->", len(o.data.polygons))


def reduce_to(o, count):
    pick(o)
    m = o.modifiers.new("reduce", "DECIMATE")
    m.ratio = min(1, count / len(o.data.polygons))
    bpy.ops.object.modifier_apply(modifier="reduce")


def soften(o, zones, edge=0.02):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for lo, hi, rounds in zones:
        share = {}
        for v in bm.verts:
            inside = min(min(c - a, b - c) for c, a, b in zip(v.co, lo, hi))
            if inside > 0:
                share[v] = min(inside / edge, 1) * 0.6
        for _ in range(rounds):
            moved = [(v, v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), v.co * 0) / len(v.link_edges), k)) for v, k in share.items()]
            for v, p in moved:
                v.co = p
    bm.to_mesh(o.data)
    bm.free()


def tidy(o, smallest=60):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    left, groups = set(bm.verts), []
    while left:
        stack, group = [left.pop()], []
        while stack:
            a = stack.pop()
            group.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b in left:
                    left.remove(b)
                    stack.append(b)
        groups.append(group)
    bmesh.ops.delete(bm, geom=[v for g in groups if len(g) < smallest for v in g], context="VERTS")
    print("parts", sorted((len(g) for g in groups), reverse=True)[:8], "open edges", sum(len(e.link_faces) != 2 for e in bm.edges))
    bm.to_mesh(o.data)
    bm.free()


def unwrap(o, angle=1.25):
    pick(o)
    while o.data.uv_layers:
        o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.materials.clear()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=angle, island_margin=0.002, area_weight=0.3)
    bpy.ops.object.mode_set(mode="OBJECT")
    o.data.shade_smooth()


def grab(items, key, width):
    a = np.empty(len(items) * width)
    items.foreach_get(key, a)
    return a.reshape(-1, width)


def bake_data(o, high):
    me = o.data
    me.calc_loop_triangles()
    return dict(
        co=grab(me.vertices, "co", 3), no=grab(me.vertices, "normal", 3), uv=grab(me.uv_layers[0].data, "uv", 2),
        tri=np.array([t.vertices[:] for t in me.loop_triangles]), loops=np.array([t.loops[:] for t in me.loop_triangles]),
        high_co=grab(high.data.vertices, "co", 3), high_no=grab(high.data.vertices, "normal", 3),
    )
