# Reshapes Arjuna's finished head: slimmer jaw and cheeks, finer nose, larger eyes, lifted brows and a hint of a smile.
# Run once inside Blender on the head made by head_build.py, before head.py exports it; paint moves with the surface.
import math

import bpy

head = bpy.data.objects["arjuna_head"]
C, EYE, EYE_Z, MOUTH, CHIN = 0.0005, 0.0357, 1.703, 1.6264, 1.5755


def ramp(x, a, b):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


bell = lambda d, w: math.exp(-((d / w) ** 2))


def shape(p):
    x, y, z = p.x - C, p.y, p.z
    front = 1 - ramp(y, -0.01, 0.045)
    jaw = ramp(z, 1.562, 1.588) * (1 - ramp(z, 1.645, 1.70))
    x *= 1 - 0.085 * front * jaw
    x *= 1 - 0.03 * front * ramp(z, 1.62, 1.66) * (1 - ramp(z, 1.70, 1.74))
    ahead = 1 - ramp(y, -0.085, -0.055)
    nose = bell(z - 1.658, 0.013) * (1 - ramp(abs(x), 0.02, 0.034)) * ahead
    x *= 1 - 0.13 * nose
    bridge = bell(z - 1.688, 0.02) * (1 - ramp(abs(x), 0.012, 0.024)) * ahead
    x *= 1 - 0.1 * bridge
    z += 0.0016 * bell(z - 1.657, 0.008) * (1 - ramp(abs(x), 0.008, 0.02)) * ahead
    side = 1 if x > 0 else -1
    dx, dz = x - side * EYE, z - EYE_Z
    eye = math.exp(-((dx / 0.026) ** 4) - (dz / 0.0125) ** 4) * front
    x, z = x + dx * 0.05 * eye, z + dz * 0.15 * eye
    brow = bell(z - 1.7205, 0.008) * ramp(abs(x), 0.008, 0.02) * (1 - ramp(abs(x), 0.062, 0.075)) * front
    z += brow * (0.0012 + 0.0016 * ramp(abs(x), 0.02, 0.05))
    lips = bell(z - (MOUTH - 0.002), 0.011) * (1 - ramp(abs(x), 0.034, 0.05)) * front
    z += (z - MOUTH) * 0.12 * lips + 0.0022 * lips * ramp(abs(x), 0.016, 0.034)
    y -= 0.0012 * lips * (1 - ramp(abs(x), 0.012, 0.03))
    chin = bell(z - (CHIN + 0.012), 0.016) * (1 - ramp(abs(x), 0.012, 0.03)) * front
    y, z = y - 0.0022 * chin, z - 0.0018 * chin
    cheek = math.exp(-(((abs(x) - 0.047) / 0.014) ** 2) - ((z - 1.678) / 0.014) ** 2) * front
    x += side * 0.0014 * cheek
    return x + C, y, z


if not head.get("shaped"):
    for v in head.data.vertices:
        v.co = shape(v.co)
    head["shaped"] = True
    head.data.update()
    print("face reshaped")
