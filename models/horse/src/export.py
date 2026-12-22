# Exports the horse with its four coats and gaits to horse.raw.glb; run inside Blender after animate.py with ROOT set.
# Then run "npm run compress" in viewer/ to write the game-ready horse.glb.
from pathlib import Path

import bpy

COATS = ("shaibya", "sugriva", "meghapushpa", "balahaka")
rig, body = bpy.data.objects["horse_rig"], bpy.data.objects["horse"]
rig.animation_data.action = None
for image in bpy.data.images:
    if image.name.split("_")[0] in COATS and not image.name.endswith("color.png") and image.size[0] > 1024:
        image.scale(1024, 1024)
copies = []
for name in COATS:
    o = body.copy()
    o.data = body.data.copy()
    o.name = name
    o.data.materials[0] = bpy.data.materials[name]
    bpy.context.scene.collection.objects.link(o)
    copies.append(o)
for o in bpy.context.scene.objects:
    o.select_set(o in copies or o == rig)
out = Path(ROOT) / "horse.raw.glb"
bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_format="GLB",
    use_selection=True,
    export_image_format="WEBP",
    export_image_quality=88,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_force_sampling=True,
    export_optimize_animation_size=True,
    export_optimize_animation_keep_anim_armature=False,
    export_skins=True,
)
for o in copies:
    bpy.data.meshes.remove(o.data)
for image in bpy.data.images:
    image.reload()
print(out.name, round(out.stat().st_size / 1e6, 2), "MB")
