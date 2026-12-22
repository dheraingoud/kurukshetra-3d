# Cuts Krishna's views out of the concept sheet, enlarges them, and frames the face close-up.
# Run with system Python from anywhere: python views.py. Writes ref/*.png (shape size), *_fine.png (twice that) and face_fine.png.
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent.parent
SHEET = Image.open(HERE.parent.parent / "assets" / "krishna.png").convert("RGB")
SPOTS = {"front": (24, 288), "back": (292, 500), "left": (546, 690), "right": (702, 856)}
ZOOM, WIDTH, FLOOR = 28 / 15, 700, 553.5
CLOSE = (1176, 0, 1515, 549)


def view(a, b, times):
    k = ZOOM * times
    wide = WIDTH * times
    w, h = int((b - a) * k), int(FLOOR * ZOOM) * times
    im = SHEET.resize((w, h), Image.LANCZOS, box=(a, 0, b, FLOOR))
    if times == 1:
        im = im.filter(ImageFilter.UnsharpMask(5, 90, 1))
    left = ((WIDTH - int((b - a) * ZOOM)) // 2) * times
    right = wide - w - left
    pad = np.pad(np.asarray(im).astype(float), ((0, 0), (left, right), (0, 0)), mode="edge")
    soft = ndi.gaussian_filter1d(pad, 25 * times, axis=0)
    pad[:, :left], pad[:, wide - right :] = soft[:, :left], soft[:, wide - right :]
    return pad


for name, (a, b) in SPOTS.items():
    for times, tail in ((1, ""), (2, "_fine")):
        image = view(a, b, times)
        Image.fromarray(image.clip(0, 255).astype(np.uint8)).save(HERE / "ref" / f"{name}{tail}.png")
close = np.full((1576 * 2, 1024 * 2, 3), (88, 77, 70), np.uint8)
close[232 : 232 + 2928 - 8, 120 : 120 + 1808] = np.asarray(SHEET.resize((1808, 2928), Image.LANCZOS, box=CLOSE))[: 2928 - 8]
Image.fromarray(close).save(HERE / "ref" / "face_fine.png")
