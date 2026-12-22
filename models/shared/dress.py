# Gives a hero made by derive.py his own painted materials. Run in Blender on his .blend after art_paint.py, with ROOT set.
# Hands keep the base hero's normal and roughness maps; run quiver.py and human_export.py afterwards.
import runpy
from pathlib import Path

import bpy

NAME = Path(ROOT).name
cfg = runpy.run_path(ROOT + r"\config.py")
rig = bpy.data.objects[NAME + "_rig"]
rig.data.pose_position = "POSE"
source = bpy.data.objects["hands"].data.materials[0]
for part, look, kinds in ((NAME, NAME, ("color", "normal", "orm")), (NAME + "_head", NAME + "_head", ("color", "normal", "orm")), ("hands", "hands", ("color",))):
    m = bpy.data.materials.get(NAME + "_" + part) or source.copy()
    m.name = NAME + "_" + part
    for n in m.node_tree.nodes:
        kind = next((k for k in kinds if n.type == "TEX_IMAGE" and k in Path(n.image.filepath).name), None)
        if kind:
            space = n.image.colorspace_settings.name
            n.image = bpy.data.images.load(ROOT + rf"\textures\{look}_{kind}.png", check_existing=True)
            n.image.reload()
            n.image.colorspace_settings.name = space
    mesh = bpy.data.objects[part].data
    mesh.materials.clear()
    mesh.materials.append(m)
if not cfg.get("PROPS", True):
    for name in ("bow", "bowstring", "arrow"):
        if name in bpy.data.objects:
            bpy.data.objects.remove(bpy.data.objects[name])
bpy.ops.wm.save_as_mainfile(filepath=ROOT + rf"\{NAME}.blend")
