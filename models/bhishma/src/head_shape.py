# Stand-in head: cuts Bhishma's head and beard off the body sculpt and lays Arjuna's finished eyes, nose and lips into the face.
# Run in Blender after human_prepare.py with ROOT, SHARED, WORK set; writes bhishma_head.glb and the head fit. A real sculpt replaces it.
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

if SHARED not in sys.path:
    sys.path.insert(0, SHARED)
from cutting import carve, grab, pick, prism, reduce_to

M, EYES = -0.012, 0.0388
HEIGHTS = np.array([[1.50, 1.59], [1.5755, 1.655], [1.6145, 1.690], [1.6264, 1.7005], [1.6455, 1.7165], [1.662, 1.728], [1.703, 1.783], [1.7235, 1.8005], [1.76, 1.835], [1.80, 1.875]])
OVAL = (M, 1.752, 0.060, 0.066)
MOUSTACHE = np.array([[0.0, 1.7150, 0.008], [0.02, 1.7130, 0.012], [0.04, 1.7040, 0.015], [0.057, 1.6930, 0.015], [0.068, 1.6915, 0.010]])
PICTURE = {
    (M - EYES, 1.783): (563, 668), (M - EYES - 0.0195, 1.782): (497, 682), (M - EYES + 0.0190, 1.7805): (620, 684), (M + EYES, 1.783): (812, 673), (M + EYES - 0.0190, 1.7805): (748, 687), (M + EYES + 0.0195, 1.782): (865, 690),
    (M, 1.7375): (715, 818), (M, 1.728): (705, 876), (M - 0.0225, 1.7325): (612, 845), (M + 0.0225, 1.7325): (775, 832), (M, 1.7005): (702, 960), (M - 0.031, 1.7005): (585, 962), (M + 0.031, 1.7005): (795, 960), (M, 1.8005): (702, 612),
}


def ramp(t, a, b):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


for n in ("bhishma_head", "bhishma_headraw", "arjuna_head"):
    if n in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[n])
high = bpy.data.objects["bhishma_high"]
high.hide_set(False)
head = high.copy()
head.data = high.data.copy()
head.name = "bhishma_headraw"
bpy.context.scene.collection.objects.link(head)
wide = [(-0.6, -0.5), (0.6, -0.5), (0.6, 0.5), (-0.6, 0.5)]
carve(head, prism("z", wide, (-0.2, 1.5)))
carve(head, prism("z", [(-0.06, 0.5), (-0.06, 0.25), (-0.085, 0.14), (-0.135, 0.108), (-0.2, 0.09), (-0.6, 0.09), (-0.6, 0.5)], (1.64, 2.2)))
carve(head, prism("z", [(-0.6, -0.08), (0.6, -0.08), (0.6, 0.5), (-0.6, 0.5)], (1.4, 1.645)))

pick(head)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="DESELECT")
bpy.ops.object.mode_set(mode="OBJECT")
for f in head.data.polygons:
    c = f.center
    f.select = c.y < 0.0 and abs(c.x - M) < 0.075 and 1.665 < c.z < 1.86
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_mode(type="FACE")
bpy.ops.mesh.quads_convert_to_tris()
bpy.ops.mesh.subdivide(number_cuts=2, smoothness=0)
bpy.ops.object.mode_set(mode="OBJECT")

with bpy.data.libraries.load(ROOT + r"\..\arjuna\arjuna.blend") as (there, here):
    here.objects = ["arjuna_head"]
model = here.objects[0]
face = BVHTree.FromPolygons([v.co for v in model.data.vertices], [p.vertices for p in model.data.polygons])
P = grab(head.data.vertices, "co", 3)
up = np.interp(P[:, 2], HEIGHTS[:, 1], HEIGHTS[:, 0])
broad = 1 + 0.13 * ramp(P[:, 2], 1.705, 1.725) * (1 - ramp(P[:, 2], 1.755, 1.80)) * (1 - ramp(np.abs(P[:, 0] - M), 0.024, 0.05))
side = (P[:, 0] - M) / broad * 0.0357 / EYES + 0.0005
near = (P[:, 1] < 0.0) & (np.abs(P[:, 0] - M) < 0.08) & (P[:, 2] > 1.66) & (P[:, 2] < 1.87)
depth = np.full(len(P), np.nan)
for i in np.nonzero(near)[0]:
    hit = face.ray_cast(Vector((side[i], -1, up[i])), Vector((0, 1, 0)))[0]
    if hit and hit.y < 0.03:
        depth[i] = hit.y * 1.1
far = np.hypot((P[:, 0] - OVAL[0]) / OVAL[2], (P[:, 2] - OVAL[1]) / OVAL[3])
rim = np.isfinite(depth) & (far > 0.8) & (far < 1.05)
basis = lambda q: np.c_[np.ones(len(q)), q[:, 0] - M, q[:, 2] - 1.76]
tilt = np.linalg.lstsq(basis(P[rim]), P[rim, 1] - depth[rim], rcond=None)[0]
print("rim gap mm", 1000 * np.abs(P[rim, 1] - depth[rim] - basis(P[rim]) @ tilt).mean().round(4))
good = np.isfinite(depth)
share = np.where(good, 1 - ramp(far, 0.72, 1.08), 0)
P[good, 1] += (depth[good] + basis(P[good]) @ tilt - P[good, 1]) * share[good]
spread = np.abs(P[:, 0] - M)
strand = np.interp(spread, *MOUSTACHE[:, :2].T), np.interp(spread, *MOUSTACHE[:, ::2].T)
puff = np.clip(1 - ((P[:, 2] - strand[0]) / strand[1]) ** 2, 0, 1) * near * (1 - ramp(spread, 0.064, 0.074))
P[:, 1] -= 0.0042 * puff
head.data.vertices.foreach_set("co", P.ravel())
head.data.update()
bpy.data.objects.remove(model)

front = np.nonzero(near)[0]
spots = np.array([P[front[np.argmin(np.hypot(P[front, 0] - x, P[front, 2] - z) + (P[front, 1] > -0.03))]] for x, z in PICTURE])
pixels = np.array(list(PICTURE.values()), float) * [1, -1]
middle = spots.mean(0)
A = np.linalg.lstsq(spots - middle, pixels - pixels.mean(0), rcond=None)[0].T
u, s, v = np.linalg.svd(A, full_matrices=False)
rows = u @ v
turn = np.array([rows[0], np.cross(rows[1], rows[0]), rows[1]])
print("camera stretch", s.round(1), "turn", np.degrees(np.arctan2(turn[1, 0], turn[1, 1])).round(1), "tilt", np.degrees(np.arcsin(turn[1, 2])).round(1))
size = s.mean()
miss = (spots - middle) @ rows.T * size + pixels.mean(0) - pixels
print("pin miss px", np.hypot(*miss.T).round(0))
raw = (P - middle) @ turn.T
head.data.vertices.foreach_set("co", raw.ravel())
head.data.update()
pick(head)
bpy.ops.export_scene.gltf(filepath=ROOT + r"\bhishma_head.glb", use_selection=True, export_materials="NONE")
np.savez(WORK + r"\bhishma_headfit.npz", rotation=turn.T, scale=1.0, move=middle, camera=[size, size, *(pixels.mean(0) * [1, -1])])
bpy.data.objects.remove(head)
high.hide_set(True)
