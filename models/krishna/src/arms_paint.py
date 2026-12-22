# Paints the texture sheet for Krishna's rebuilt arms: skin on the lower half, armband and bracelet from the art on top.
# Run with system Python from anywhere, after armless.py.
import runpy
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent.parent
cfg = runpy.run_path(HERE / "config.py")
K, X0, Y0, SIZE = 425 / 740, 330, 150, 1024
view = Image.open(HERE / "ref" / "left_fine.png").convert("RGB")


def cut(corners, size):
    quad = [c for x, y in corners for c in (X0 + x / K, Y0 + y / K)]
    a = np.asarray(view.transform((size[0] * 2, size[1] * 2), Image.QUAD, quad, Image.BICUBIC).resize(size, Image.LANCZOS)).astype(float)
    return a + 0.9 * (a - ndi.gaussian_filter(a, (5, 5, 0)))


def grade(a):
    gamma, richer = cfg["GRADE"]
    a = np.clip(a / 255, 0, 1) ** gamma
    grey = (a @ [0.3, 0.59, 0.11])[..., None]
    return np.clip(grey + (a - grey) * richer, 0, 1)


tone = np.array(cfg["BARE"]["tone"], float)
sheet = np.ones((SIZE, SIZE, 3)) * tone
noise = np.random.default_rng(4).normal(size=(SIZE, SIZE))
soft = ndi.gaussian_filter(noise, 40, mode="wrap")
fine = ndi.gaussian_filter(noise, 1.4, mode="wrap")
sheet *= 1 + 0.05 * (soft / np.abs(soft).max())[..., None] + 0.012 * (fine / fine.std())[..., None]
metal = np.zeros((SIZE, SIZE))
s = 115 / 420
arm = cut([(175 + 48 * s, 250 + 88 * s), (175 + 48 * s, 250 + 282 * s), (175 + 362 * s, 250 + 282 * s), (175 + 362 * s, 250 + 88 * s)], (1024, 256))
q = 80 / 420
wrist = cut([(140 + 162 * q, 490 + 92 * q), (140 + 90 * q, 490 + 258 * q), (140 + 316 * q, 490 + 328 * q), (140 + 348 * q, 490 + 170 * q)], (1024, 256))
for top, art in ((0, arm), (256, wrist)):
    warm = art[..., 0] - art[..., 2]
    blue = np.clip((-warm - 5) / 25, 0, 1)[..., None] if top == 0 else 0
    gold = np.array([176, 122, 52.0]) * (0.55 + 0.9 * (art.mean(-1) / 255))[..., None]
    sheet[top : top + 256] = art * (1 - blue) + gold * blue
    metal[top : top + 256] = np.clip((sheet[top : top + 256, :, 0] - sheet[top : top + 256, :, 2] - 15) / 50, 0, 1)
colour = grade(sheet) ** 0.94
light = ndi.gaussian_filter(colour @ [0.3, 0.59, 0.11], 1.2)
light = light - ndi.gaussian_filter(light, 10)
power = np.where(np.arange(SIZE) < 512, 5.0, 0.8)[:, None]
normal = np.dstack([-np.gradient(light, axis=1) * power, np.gradient(light, axis=0) * power, np.ones_like(light)])
normal /= np.linalg.norm(normal, axis=2, keepdims=True)
orm = np.dstack([np.ones_like(metal), 0.6 - 0.27 * metal, 0.55 * metal])
for kind, a in (("color", colour), ("normal", normal * 0.5 + 0.5), ("orm", orm)):
    Image.fromarray((a.clip(0, 1) * 255 + 0.5).astype(np.uint8)).save(HERE / "textures" / f"krishna_arms_{kind}.png")
