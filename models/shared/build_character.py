# Rebuilds a character from shape to finished rig in one go; run inside Blender with ROOT, SHARED and WORK set.
# STAGE "shape" makes the meshes for painting; STAGE "finish" adds the rig, extras, jewellery and clips.
import os

steps = {"shape": ("human_prepare", "head_build", "face_kit"), "finish": ("human_rig", "+feather", "jewel_kit", "+animate")}[STAGE]
for step in steps:
    path = ROOT + rf"\src\{step[1:]}.py" if step[0] == "+" else SHARED + rf"\{step}.py"
    if os.path.exists(path):
        exec(compile(open(path).read(), path, "exec"), {"ROOT": ROOT, "SHARED": SHARED, "WORK": WORK})
