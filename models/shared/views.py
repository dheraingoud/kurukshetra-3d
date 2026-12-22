# Cuts a hero's views out of the concept sheet at double size, paints the arms out of the side views, and frames the face close-up.
# Run with system Python: python views.py <model folder>. Reads SHEET in its config.py; writes ref/*_fine.png, ref/*_body.png and ref/face.png.
import runpy
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

HERE = Path(sys.argv[1]).resolve()
cfg = runpy.run_path(HERE / "config.py")["SHEET"]
ART = Image.open(HERE.parent.parent / "assets" / cfg.get("sheet", f"{HERE.name}.png")).convert("RGB")
SPOTS = {"front": (24, 176), "back": (182, 334), "left": (346, 456), "right": (462, 560), **cfg.get("spots", {})}
UNIT, UP = 2.688, 30


def crop(x0, y0, x1, y1):
    return np.asarray(ART.crop([int(v * UNIT) for v in (x0, y0, x1, y1)]))


def mirrored(p, middle, way, top, bottom=9999, away=100):
    y, x = np.mgrid[0 : p.shape[0], 0:1000]
    other = p[:, np.clip(2 * middle - np.arange(1000), 0, 999)].astype(float)
    share = (np.clip(((x - middle) * way - away) / 5, 0, 1) * np.clip((y - top) / 12, 0, 1) * np.clip((bottom - y) / 12, 0, 1))[..., None]
    return (p * (1 - share) + other * share).astype(np.uint8)


def view(name):
    x0, x1 = SPOTS[name]
    p = crop(x0, cfg["rows"][0], x1, cfg["rows"][1])
    side = (1000 - p.shape[1]) // 2
    p = np.pad(p, ((UP, UP), (side, 1000 - p.shape[1] - side), (0, 0)), mode="edge")
    for rule in cfg.get("mirror", {}).get(name, []):
        p = mirrored(p, *rule)
    for x0, x1, y0, y1 in cfg.get("wipe", {}).get(name, []):
        k = np.linspace(0, 1, y1 - y0)[:, None, None]
        p = p.copy()
        p[y0:y1, x0:x1] = p[y0 - 3 : y0, x0:x1].mean(0) * (1 - k) + p[y1 : y1 + 3, x0:x1].mean(0) * k
    small = HERE / "ref" / f"{name}.png"
    if not small.exists():
        Image.fromarray(p).resize((1200, int(1200 * p.shape[0] / 1000)), Image.LANCZOS).save(small)
    small = Image.open(small).size
    return Image.fromarray(p).resize((small[0] * 2, small[1] * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(3, 70, 1))


def armless(im, outline, steps):
    mask = Image.new("L", im.size)
    ImageDraw.Draw(mask).polygon([(2 * x, 2 * y) for x, y in outline], fill=255)
    a, inside = np.asarray(im).astype(float), ndi.binary_dilation(np.asarray(mask) > 0, iterations=6)
    fresh = a.copy()
    for y in np.nonzero(inside.any(1))[0]:
        cols = np.nonzero(inside[y])[0]
        way, room = next((w, r) for last, w, r in steps if y < 2 * last)
        edge = cols[0] - 3 if way < 0 else cols[-1] + 3
        away = np.abs(cols - edge)
        fresh[y, cols] = a[y, edge + way * (2 * room - np.abs(away % (4 * room) - 2 * room))]
    share = ndi.gaussian_filter(inside.astype(float), 2)[..., None]
    return Image.fromarray((a * (1 - share) + fresh * share).clip(0, 255).astype(np.uint8))


for name in [n for n in SPOTS if SPOTS[n]]:
    im = view(name)
    im.save(HERE / "ref" / f"{name}_fine.png")
    if name in cfg.get("arms", {}):
        armless(im, *cfg["arms"][name]).save(HERE / "ref" / f"{name}_body.png")
x0, y0, x1, y1 = cfg["face"]
p = crop(x0, y0, x1, y1)
sky = np.broadcast_to(p[4:12, 8:60].mean((0, 1)).astype(np.uint8), (50, p.shape[1], 3))
im = Image.fromarray(np.concatenate([sky, p]))
im.resize((im.width * 2, im.height * 2), Image.LANCZOS).save(HERE / "ref" / "face.png")
