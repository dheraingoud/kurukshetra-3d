# Exports a character's skinned parts and clips to <name>.raw.glb; run inside Blender after animate.py with ROOT set.
# Then run "npm run compress -- <name>" in viewer/ to write the game-ready <name>.glb.
from pathlib import Path

import bpy

name = Path(ROOT).name
rig = bpy.data.objects[name + "_rig"]
rig.animation_data.action = None
for image in bpy.data.images:
    if image.filepath and Path(image.filepath).name.endswith(("normal.png", "orm.png")) and image.size[0] > 1024:
        image.scale(1024, 1024)
for o in bpy.context.scene.objects:
    keep = o == rig or o.parent == rig
    if keep:
        o.hide_set(False)
    o.select_set(keep)
out = Path(ROOT) / f"{name}.raw.glb"
bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_format="GLB",
    use_selection=True,
    export_image_format="WEBP",
    export_image_quality=90,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_force_sampling=True,
    export_optimize_animation_size=True,
    export_optimize_animation_keep_anim_armature=False,
    export_skins=True,
)
for image in bpy.data.images:
    if image.filepath:
        image.reload()
print(out.name, round(out.stat().st_size / 1e6, 2), "MB")
