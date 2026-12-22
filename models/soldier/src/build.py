# Builds the foot soldier from Arjuna's body: light copies of the finished body and head, plus helmet, spear, sword and shield.
# Run in Blender with bhima.blend open (Arjuna's body without quiver) and ROOT set. TEXCOORD_1.x marks the kit each part belongs to.
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

BODY, HEAD, RIG = (bpy.data.objects["bhima" + end] for end in ("", "_head", "_rig"))
TILE, TALL = 1024, 1088
PATCH = {name: ((i + 0.5) * 64 / 2048, 32 / TALL) for i, name in enumerate(("steel", "bronze", "wood", "leather", "skin", "dye"))}
SPEAR, SWORD, SHIELD, HELMET, CREST = 1, 2, 3, 4, 5
RIG.data.pose_position = "REST"
joint = lambda name: RIG.matrix_world @ RIG.data.bones[name].head_local
HAND = {side: joint(f"hand_{side}") + (joint(f"hand_{side}") - joint(f"forearm_{side}")).normalized() * 0.085 for side in "LR"}


def light(source, faces, tile):
    o = source.copy()
    o.data = source.data.copy()
    bpy.context.scene.collection.objects.link(o)
    o.hide_set(False)
    for m in list(o.modifiers):
        o.modifiers.remove(m)
    o.modifiers.new("less", "DECIMATE").ratio = faces / len(o.data.polygons)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.ops.object.modifier_apply(modifier="less")
    while len(o.data.uv_layers) > 1:
        o.data.uv_layers.remove(o.data.uv_layers[-1])
    o.data.uv_layers[0].name = "UVMap"
    for spot in o.data.uv_layers[0].data:
        u, v = spot.uv
        spot.uv = ((u + tile) / 2, (v * TILE + TALL - TILE) / TALL)
    o.data.uv_layers.new(name="kit")
    for spot in o.data.uv_layers["kit"].data:
        spot.uv = (0, 0)
    return o


def part(bm, patch, kit, bone):
    me = bpy.data.meshes.new("part")
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for name, value in (("UVMap", PATCH[patch]), ("kit", (kit, 0))):
        for spot in me.uv_layers.new(name=name).data:
            spot.uv = value
    me.polygons.foreach_set("use_smooth", [kit in (0, HELMET, SHIELD)] * len(me.polygons))
    o = bpy.data.objects.new("part", me)
    bpy.context.scene.collection.objects.link(o)
    o.vertex_groups.new(name=bone).add(range(len(me.vertices)), 1, "REPLACE")
    return o


def lathe(profile, sides, matrix):
    bm = bmesh.new()
    rings = [[bm.verts.new(matrix @ Vector((r * math.cos(k * math.tau / sides), r * math.sin(k * math.tau / sides), h))) for k in range(sides)] for r, h in profile]
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return bm


def kit(sides):
    yield from (p for i, p in enumerate(every(sides)) if sides > 3 or keep(p, i))


def keep(o, index):
    if index in (0, 1, 3, 5, 7):
        return True
    bpy.data.objects.remove(o)
    return False


def every(sides):
    ahead = Matrix.Rotation(math.radians(90), 4, "X")
    grip = Matrix.Translation(HAND["R"]) @ ahead
    blade = grip @ Matrix.Diagonal((0.3, 1, 1, 1))
    wrist, elbow = joint("hand_L"), joint("forearm_L")
    face = Matrix.Translation(elbow.lerp(wrist, 0.6) + Vector((0.075, 0, 0))) @ Matrix.Rotation(math.radians(90), 4, "Y")
    crown = Matrix.Translation((0.0005, 0.062, 1.772)) @ Matrix.Diagonal((1, 1.2, 1, 1))
    yield part(lathe([(0.0, -0.95), (0.013, -0.95), (0.013, 1.45), (0.0, 1.45)], sides, grip), "wood", SPEAR, "hand_R")
    yield part(lathe([(0.017, 1.4), (0.02, 1.47), (0.04, 1.54), (0.0, 1.76)], 4, blade), "steel", SPEAR, "hand_R")
    yield part(lathe([(0.0, -0.1), (0.02, -0.09), (0.014, -0.05), (0.014, 0.05), (0.075, 0.06), (0.075, 0.08), (0.0, 0.085)], sides, grip), "bronze", SWORD, "hand_R")
    yield part(lathe([(0.03, 0.08), (0.027, 0.5), (0.036, 0.66), (0.0, 0.86)], 4, blade), "steel", SWORD, "hand_R")
    yield part(lathe([(0.0, 0.075), (0.05, 0.065), (0.07, 0.035)], sides + 2, face), "bronze", SHIELD, "forearm_L")
    yield part(lathe([(0.07, 0.037), (0.2, 0.022), (0.27, 0.0)], sides * 2, face), "dye", SHIELD, "forearm_L")
    yield part(lathe([(0.27, 0.002), (0.295, 0.008), (0.3, -0.012), (0.27, -0.016), (0.0, 0.0)], sides * 2, face), "bronze", SHIELD, "forearm_L")
    yield part(lathe([(0.112, -0.03), (0.119, -0.022), (0.113, -0.008), (0.112, 0.03), (0.095, 0.08), (0.055, 0.118), (0.018, 0.135), (0.012, 0.17), (0.0, 0.215)], sides * 2, crown), "steel", HELMET, "head")
    yield part(lathe([(0.1165, -0.012), (0.1195, 0.0), (0.1165, 0.012)], sides * 2, crown), "bronze", HELMET, "head")
    yield part(lathe([(0.013, 0.16), (0.03, 0.21), (0.022, 0.28), (0.0, 0.33)], sides, crown), "dye", CREST, "head")
    for side in "LR":
        knuckles = Matrix.Translation(HAND[side]) @ Matrix.Diagonal((0.036, 0.046, 0.05, 1))
        yield part(lathe([(0.0, -1), (0.75, -0.7), (1.0, 0.0), (0.8, 0.8), (0.55, 1.6), (0.0, 1.7)], sides, knuckles), "skin", 0, f"hand_{side}")


def soldier(name, body, head, sides):
    parts = [light(BODY, body, 0), light(HEAD, head, 1), *kit(sides)]
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    whole = bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    whole.name = whole.data.name = name
    whole.data.materials.clear()
    whole.data.materials.append(bpy.data.materials.get("soldier") or bpy.data.materials.new("soldier"))
    whole.parent = RIG
    whole.modifiers.new("rig", "ARMATURE").object = RIG
    print(name, len(whole.data.polygons), "triangles", len(whole.data.vertices), "vertices")
    return whole


chosen = [soldier("near", 1900, 620, 6), soldier("far", 640, 90, 3), RIG]
bpy.ops.object.select_all(action="DESELECT")
for o in chosen:
    o.hide_set(False)
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=ROOT + r"\soldier.glb", export_format="GLB", use_selection=True, export_animations=False, export_materials="NONE", export_yup=True, export_def_bones=False, export_influence_nb=4)
