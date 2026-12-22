# Exports the rigged chariot to chariot.raw.glb with WebP textures; run in Blender through run.py after animate.py.
# Then run "npm run compress" in viewer/ to write the game-ready chariot.glb.
from pathlib import Path

import bpy

for o in bpy.context.scene.objects:
    o.select_set(bool(o.get("chariot") or o.get("rig")))
out = Path(ROOT) / "chariot.raw.glb"
bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_apply=False,
    export_tangents=False,
    export_image_format="WEBP",
    export_image_quality=88,
    export_draco_mesh_compression_enable=False,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_force_sampling=True,
    export_optimize_animation_size=True,
    export_optimize_animation_keep_anim_armature=False,
    export_skins=True,
    export_def_bones=False,
)
print(out, round(out.stat().st_size / 1e6, 2), "MB")
