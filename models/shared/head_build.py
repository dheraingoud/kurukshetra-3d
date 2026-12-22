# Cleans the separately generated head, lays it on the body with the saved fit, trims it under the collar and unwraps it.
# Run inside Blender after human_prepare.py and head_fit.py with ROOT, SHARED and WORK set.
import importlib
import runpy
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

if SHARED not in sys.path:
    sys.path.insert(0, SHARED)
import cutting
import face_even

importlib.reload(cutting)
importlib.reload(face_even)
from cutting import bake_data, carve, grab, prism, reduce_to, soften, tidy, unwrap

cfg = runpy.run_path(ROOT + r"\config.py")
NAME, HEAD = cfg["NAME"], cfg["HEAD"]
for n in (NAME + "_head", NAME + "_headraw"):
    if n in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[n])
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=ROOT + rf"\{NAME}_head.glb")
new = [o for o in bpy.data.objects if o not in before]
raw = next(o for o in new if o.type == "MESH")
world = raw.matrix_world.copy()
raw.parent = None
raw.data.transform(world)
raw.matrix_world.identity()
for o in new:
    if o != raw:
        bpy.data.objects.remove(o)
raw.name = NAME + "_headraw"
np.save(WORK + rf"\{NAME}_headraw.npy", grab(raw.data.vertices, "co", 3))

fit = np.load(WORK + rf"\{NAME}_headfit.npz")
place = Matrix((fit["rotation"] * float(fit["scale"])).tolist()).to_4x4()
place.translation = fit["move"].tolist()
pivot = Vector(HEAD["pivot"])
grow = Matrix.Translation(pivot + Vector(HEAD.get("shift", (0, 0, 0)))) @ Matrix.Scale(HEAD.get("grow", 1), 4) @ Matrix.Translation(-pivot)
place = grow @ place

head = raw.copy()
head.data = raw.data.copy()
head.name = NAME + "_head"
bpy.context.scene.collection.objects.link(head)
reduce_to(head, 260000)
for p in HEAD["raw_cuts"]:
    carve(head, prism(*p))
head.data.transform(place)
if HEAD.get("even"):
    fix, centre = face_even.straighten(head, *HEAD["even"])
    place = fix @ place
    face_even.mirror(head, *HEAD["even"], centre)
for (x0, y0, z0), (x1, y1, z1) in HEAD.get("boxes", []):
    carve(head, prism("z", [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], (z0, z1)))
collar = HEAD["collar"]
carve(head, prism("y", [(-0.4, 1.0), (0.4, 1.0), *collar[::-1]], (-0.5, 0.5)))
reduce_to(head, HEAD["tris"])
tidy(head)
soften(head, HEAD.get("soft", []), 0.012)
if HEAD.get("cap"):
    for v in head.data.vertices:
        if v.co.y > HEAD["cap"][0]:
            v.co.z = min(v.co.z, HEAD["cap"][1])
head.data.shade_smooth()
width, depth = HEAD["tuck"]
line = np.array(collar).T
top = line[1].max() + 2 * width
edge = [v.co.copy() for v in head.data.vertices if abs(v.co.z - np.interp(v.co.x, *line)) < 0.0015]
tree = KDTree(len(edge))
for i, p in enumerate(edge):
    tree.insert(p, i)
tree.balance()
moves = []
for v in head.data.vertices:
    d = tree.find(v.co)[2] if edge and v.co.z < top else 9
    moves.append(v.co - v.normal * depth * max(0, 1 - d / width))
for v, p in zip(head.data.vertices, moves):
    v.co = p
if HEAD.get("flat_collar"):
    face_even.lay_collar(head, bpy.data.objects[NAME], line)
skin = BVHTree.FromPolygons([v.co for v in head.data.vertices], [p.vertices for p in head.data.polygons])
press = HEAD.get("press", (0.13, 0.04))
for v in bpy.data.objects[NAME].data.vertices:
    if abs(v.co.x) < press[0] and v.co.y < press[1] and v.co.z > np.interp(v.co.x, *line) + 0.004:
        spot, normal, _, gap = skin.find_nearest(v.co, 0.03)
        if spot and (v.co - spot).dot(normal) > -0.003:
            v.co = spot - normal * 0.003
soften(bpy.data.objects[NAME], cfg.get("BODY_SOFT", []), 0.012)
unwrap(head)
data = bake_data(head, raw)
np.savez(WORK + rf"\{NAME}_head_bake.npz", place=np.array(place), **data)
raw.hide_set(True)
raw.hide_render = True
bpy.ops.wm.save_as_mainfile(filepath=ROOT + rf"\{NAME}.blend")
print(NAME, "head", len(head.data.vertices), "verts", len(head.data.polygons), "tris")
