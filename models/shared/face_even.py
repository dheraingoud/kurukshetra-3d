# Straightens a sculpted head and makes its face symmetrical, and lays the collar flat on the body.
# Used by head_build.py inside Blender; the face region is a box in metres.
import math

import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree


def tree_of(o):
    return BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices for p in o.data.polygons])


def depth(tree, x, z):
    spot = tree.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
    return None if spot is None else spot.y


def straighten(o, lo, hi):
    tree = tree_of(o)
    middle = Vector(((lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2))
    points = []
    for x in np.linspace(lo[0] + 0.012, hi[0] - 0.012, 22):
        for z in np.linspace(lo[2] + 0.01, hi[2] - 0.01, 24):
            y = depth(tree, x, z)
            if y is not None:
                points.append(Vector((x, y, z)))

    def plane(q):
        normal = Vector((1, q[1], q[2])).normalized()
        return normal, Vector((middle.x + q[0], 0, middle.z))

    def cost(q):
        normal, base = plane(q)
        total = 0
        for p in points:
            total += min(tree.find_nearest(p - normal * 2 * (p - base).dot(normal))[3], 0.006)
        return total / len(points)

    q, best = [0.0, 0.0, 0.0], cost([0, 0, 0])
    first = best
    for step in (0.004, 0.002, 0.001, 0.0005):
        moved = True
        while moved:
            moved = False
            for i, unit in enumerate((1, 12, 12)):
                for s in (-1, 1):
                    trial = list(q)
                    trial[i] += s * step * unit
                    value = cost(trial)
                    if value < best - 1e-7:
                        q, best, moved = trial, value, True
    normal, base = plane(q)
    turn = normal.rotation_difference(Vector((1, 0, 0))).to_matrix().to_4x4()
    pivot = Vector((base.x, 0.0, middle.z))
    fix = Matrix.Translation(pivot) @ turn @ Matrix.Translation(-pivot)
    offset = (fix @ base).x
    o.data.transform(fix)
    print(f"face plane: x {offset:.4f}, turned {math.degrees(normal.angle(Vector((1, 0, 0)))):.1f} deg, mismatch {first * 1000:.2f} -> {best * 1000:.2f} mm")
    return fix, offset


def mirror(o, lo, hi, centre, feather=0.012):
    tree = tree_of(o)
    changes = []
    for v in o.data.vertices:
        x, y, z = v.co
        inside = min(abs(hi[0] - lo[0]) / 2 - abs(x - centre), z - lo[2], hi[2] - z)
        if inside <= 0:
            continue
        here, there = depth(tree, x, z), depth(tree, 2 * centre - x, z)
        if here is None or there is None or abs(here - y) > 0.0015 or abs(there - here) > 0.02:
            continue
        changes.append((v, y + (there - here) / 2 * min(1, inside / feather)))
    for v, y in changes:
        v.co.y = y
    print("mirrored", len(changes))


def lay_collar(head, body, line, reach=0.024, lift=0.0012):
    tree = tree_of(body)
    for v in head.data.vertices:
        above = v.co.z - float(np.interp(v.co.x, *line))
        if above > reach or v.co.y > 0.03:
            continue
        spot, normal, _, gap = tree.find_nearest(v.co, 0.03)
        if spot:
            t = max(0.0, above / reach)
            v.co = v.co.lerp(spot + normal * lift, 1 - t * t * (3 - 2 * t))
