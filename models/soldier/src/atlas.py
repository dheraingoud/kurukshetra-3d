# Packs the soldier's body and head paint side by side, with a strip of plain material patches. Alpha 1 marks cloth the game may dye.
# Run with system Python: python atlas.py. Reads ../../bhima/textures, writes ../soldier.webp.
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
PATCHES = [("#a9adb0", 0.5), ("#a07a42", 0.5), ("#5a3a22", 0.5), ("#4a3021", 0.5), ("#a06a48", 0.5), ("#b0b0b0", 1.0)]
sheet = np.zeros((1088, 2048, 4), np.uint8)
for i, name in enumerate(("bhima", "bhima_head")):
    rgb = Image.open(HERE.parents[1] / "bhima" / "textures" / f"{name}_color.png").convert("RGB").resize((1024, 1024), Image.LANCZOS)
    hue, sat, value = np.moveaxis(np.asarray(rgb.convert("HSV")).astype(float), -1, 0)
    hue *= 360 / 255
    cloth = ((hue < 9) | (hue > 330) | ((hue > 75) & (hue < 190))) & (sat > 80) & (value > 14)
    dye = ndi.gaussian_filter(ndi.median_filter(cloth.astype(float), 7), 1.2) * (i == 0)
    sheet[:1024, i * 1024 : (i + 1) * 1024] = np.dstack([np.asarray(rgb), (127 + 128 * dye).astype(np.uint8)])
for i, (ink, alpha) in enumerate(PATCHES):
    sheet[1024:, i * 64 : i * 64 + 64] = [*(int(ink[k : k + 2], 16) for k in (1, 3, 5)), int(255 * alpha)]
sheet[1024:, len(PATCHES) * 64 :, 3] = 127
Image.fromarray(sheet).save(HERE.parent / "soldier.webp", quality=88, exact=True)
