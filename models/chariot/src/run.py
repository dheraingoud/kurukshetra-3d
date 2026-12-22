# Executes a chariot source file inside Blender with ROOT set, then saves chariot.blend.
# In Blender: exec(open(r"<models/chariot/src/run.py>").read(), {"STEP": "build", "ROOT": r"<models/chariot>"})
import bpy

path = rf"{ROOT}\src\{STEP}.py"
exec(compile(open(path, encoding="utf8").read(), path, "exec"), {"ROOT": ROOT, "__name__": STEP})
bpy.ops.wm.save_as_mainfile(filepath=rf"{ROOT}\chariot.blend")
