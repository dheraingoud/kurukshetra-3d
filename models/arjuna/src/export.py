# Exports Arjuna, his bow and clips to arjuna.raw.glb; run inside Blender after animate.py with ROOT set.
# Then run "npm run compress" in viewer/ to write the game-ready arjuna.glb.
from pathlib import Path

import bpy

keep = {"arjuna", "arjuna_head", "hands", "arjuna_rig", "bow", "bowstring", "arrow"}
bpy.data.objects["arjuna_rig"].animation_data.action = None
for o in bpy.context.scene.objects:
    o.select_set(o.name in keep)
out = Path(ROOT) / "arjuna.raw.glb"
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
print(out.name, round(out.stat().st_size / 1e6, 2), "MB")
