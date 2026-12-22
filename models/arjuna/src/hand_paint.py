# Paints skin, knuckles, creases and nails for the hands, matched to Arjuna's arm colour.
# Run with system Python after hand_mesh.py: python hand_paint.py <work folder>
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

from hand_shape import chains

HERE = Path(__file__).resolve().parent.parent
WORK = Path(sys.argv[1])
SIZE = 1024
data = np.load(WORK / "hand_bake.npz")
rng = np.random.default_rng(7)


def rasterise():
    uv = data["uv"] * SIZE - 0.5
    uv[:, 1] = SIZE - 1 - uv[:, 1]
    pos, nor, hit = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE), bool)
    for tri, loops in zip(data["tri"], data["loops"]):
        a, b, c = uv[loops]
        x0, y0 = np.maximum(np.floor(np.min([a, b, c], 0)).astype(int) - 1, 0)
        x1, y1 = np.minimum(np.ceil(np.max([a, b, c], 0)).astype(int) + 2, SIZE)
        gy, gx = np.mgrid[y0:y1, x0:x1]
        den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-9:
            continue
        w0 = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / den
        w1 = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / den
        w = np.stack([w0, w1, 1 - w0 - w1], -1)
        ok = (w > -0.1).all(-1)
        pos[gy[ok], gx[ok]] = w[ok] @ data["co"][tri]
        nor[gy[ok], gx[ok]] = w[ok] @ data["no"][tri]
        hit[gy[ok], gx[ok]] = True
    return pos, nor / (np.linalg.norm(nor, axis=2, keepdims=True) + 1e-9), hit


def step(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cloud(p, scale, seed):
    r = np.random.default_rng(seed)
    out = np.zeros(len(p))
    for _ in range(9):
        k = r.normal(size=3) * scale
        out += np.sin(p @ k + r.uniform(0, 7))
    return out / 3


pos, nor, hit = rasterise()
P, N = pos[hit], nor[hit]
body = np.load(WORK / "arjuna_bake.npz")
art = np.asarray(Image.open(HERE / "textures" / "arjuna_color.png").convert("RGB")) / 255
centre = body["co"][body["tri"]].mean(1)
uv = body["uv"][body["loops"]].mean(1)
arm = (np.abs(centre[:, 0]) > 0.27) & (centre[:, 2] > 1.1) & (centre[:, 2] < 1.23)
px = np.clip((uv[arm] * 2048).astype(int), 0, 2047)
tones = art[2047 - px[:, 1], px[:, 0]]
light = tones @ [0.3, 0.59, 0.11]
skin = np.median(tones[(light > np.percentile(light, 35)) & (light < np.percentile(light, 90))], 0)
skin = skin * 0.94
print("skin tone", (skin * 255).astype(int))

palm = step(-0.15, 0.55, N[:, 2])
colour = skin * (1 - palm[:, None]) + np.clip(skin * (1.12, 1.06, 1.06) + 0.02, 0, 1) * palm[:, None]
colour *= (1 + 0.045 * cloud(P, 90, 1) + 0.03 * cloud(P, 320, 2))[:, None]
height = 0.05 * cloud(P, 900, 3) + 0.04 * cloud(P, 1700, 4)
rough = np.full(len(P), 0.56) + 0.03 * cloud(P, 500, 5)
redness = np.zeros(len(P))
best = np.full(len(P), 1e9)
owner = {}
parts = chains()
for name, (pts, radii) in parts.items():
    d = np.min([np.linalg.norm(P - (a + np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a)), axis=1) for a, b in zip(pts, pts[1:])], 0)
    owner[name] = d
    best = np.minimum(best, d)
for name, (pts, radii) in parts.items():
    mine = (owner[name] <= best + 1e-9) & (owner[name] < radii[0] * 1.6)
    for i in range(3):
        axis = pts[i + 1] - pts[max(i - 1, 0)]
        axis /= np.linalg.norm(axis)
        side = np.cross(axis, (0, 0, 1)) if name != "thumb" else np.cross(axis, (0.45, -0.55, 0.7))
        side /= np.linalg.norm(side)
        up = np.cross(axis, side)
        up = up if up[2] < 0 else -up
        rel = P - pts[i]
        s, across = rel @ axis, rel @ side
        dorsal = step(0.15, 0.65, N @ up) * mine
        under = step(0.2, 0.6, -(N @ up)) * mine
        near = np.exp(-((s / (radii[i] * 0.9)) ** 2))
        redness += dorsal * near * (0.9 if i else 0.7)
        if i:
            for k in (-2, -1, 0, 1, 2):
                line = np.exp(-(((s - k * 0.0021 - 0.0007 * np.sin(across * 700 + k)) / 0.00045) ** 2))
                height -= dorsal * line * (0.4 - 0.09 * abs(k))
                colour *= (1 - 0.08 * dorsal * line)[:, None]
            for k in (-0.0009, 0.0011):
                line = np.exp(-(((s - k) / 0.0006) ** 2))
                height -= under * line * 0.8
                colour *= (1 - 0.11 * under * line)[:, None]
        elif name != "thumb":
            line = np.exp(-(((s - 0.02) / 0.0008) ** 2))
            height -= under * line * 0.8
            colour *= (1 - 0.11 * under * line)[:, None]
    axis = pts[3] - pts[2]
    length = np.linalg.norm(axis)
    axis /= length
    side = np.cross(axis, (0, 0, 1)) if name != "thumb" else np.cross(axis, (0.45, -0.55, 0.7))
    side /= np.linalg.norm(side)
    up = np.cross(axis, side)
    up = up if up[2] < 0 else -up
    rel = P - pts[2]
    s, across, lift = rel @ axis, rel @ side, N @ up
    a, b = (s - length * 0.77) / (length * 0.31), across / (radii[3] * 0.83)
    shape = (np.abs(a) ** 2.6 + np.abs(b) ** 2.6) ** (1 / 2.6)
    top = step(0.0, 0.25, lift) * mine
    nail = (1 - step(0.93, 1.0, shape)) * top
    groove = np.exp(-(((shape - 1.04) / 0.07) ** 2)) * top
    tint = np.clip(skin * (1.12, 1.03, 1.0) + (0.07, 0.05, 0.05), 0, 1)
    moon = (1 - step(-0.75, -0.5, a)) * 0.35 + step(0.8, 0.9, a) * 0.6
    nail_colour = tint * (1 - moon[:, None]) + np.array([0.86, 0.76, 0.68]) * moon[:, None]
    colour = colour * (1 - nail[:, None]) + nail_colour * nail[:, None]
    colour *= (1 - 0.22 * groove)[:, None]
    height = height * (1 - nail) + 0.35 * nail - 0.7 * groove
    rough = rough * (1 - nail) + 0.3 * nail
colour = colour * (1 - 0.16 * np.clip(redness, 0, 1)[:, None] * np.array([0.4, 1.0, 1.05]))
for points in (((0.028, 0.012), (0.045, 0.004), (0.068, 0.008), (0.086, 0.034)), ((0.078, 0.036), (0.070, 0.010), (0.060, -0.014), (0.050, -0.034)), ((0.070, -0.040), (0.080, -0.020), (0.086, 0.002), (0.092, 0.018))):
    t = np.linspace(0, 1, 60)[:, None]
    q = [np.array(x) for x in points]
    curve = (1 - t) ** 3 * q[0] + 3 * t * (1 - t) ** 2 * q[1] + 3 * t**2 * (1 - t) * q[2] + t**3 * q[3]
    d = np.min(np.linalg.norm(P[:, None, :2] - curve[None], axis=2), 1)
    line = np.exp(-((d / 0.0008) ** 2)) * step(0.3, 0.7, N[:, 2])
    height -= 0.9 * line
    colour *= (1 - 0.12 * line)[:, None]
for y in (0.024, 0.008, -0.008, -0.024):
    d = np.abs(P[:, 1] - y * (0.45 + 0.55 * np.clip(P[:, 0] / 0.09, 0, 1)))
    height += 0.5 * np.exp(-((d / 0.0028) ** 2)) * step(0.4, 0.8, -N[:, 2]) * step(0.01, 0.04, P[:, 0]) * (1 - step(0.075, 0.092, P[:, 0]))

pad = ndi.distance_transform_edt(~hit, return_distances=False, return_indices=True)


def fill(values, width):
    a = np.zeros((SIZE, SIZE, width))
    a[hit] = values.reshape(-1, width)
    return a[pad[0], pad[1]]


tex = fill(np.clip(colour, 0, 1), 3)
bump = ndi.gaussian_filter(fill(height, 1)[..., 0], 0.7)
gx, gy = np.roll(bump, -1, 1) - np.roll(bump, 1, 1), np.roll(bump, -1, 0) - np.roll(bump, 1, 0)
n = np.dstack([-gx * 1.1, gy * 1.1, np.ones_like(gx)])
n /= np.linalg.norm(n, axis=2, keepdims=True)
r = np.clip(fill(rough, 1)[..., 0], 0.2, 0.9)
for name, a in (("color", tex), ("normal", n * 0.5 + 0.5), ("orm", np.dstack([np.ones_like(r), r, np.zeros_like(r)]))):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(HERE / "textures" / f"hands_{name}.png")
