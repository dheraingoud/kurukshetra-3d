# Cuts Bhishma's views out of the concept sheet at double size, paints the arms out of the side views, and frames his face close-up.
# Run with system Python from anywhere: python views.py. Writes ref/*_fine.png, ref/*_body.png and ref/face.png.
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent.parent
SHEET = Image.open(HERE.parent.parent / "assets" / "bhishma.png").convert("RGB")
SPOTS = {"front": (24, 176), "back": (182, 334), "left": (346, 456), "right": (462, 560)}
UNIT, TOP, BOTTOM, UP = 2.688, 14, 334, 30
CLOSE = (766, 14, 987, 328)


def crop(x0, y0, x1, y1):
    return np.asarray(SHEET.crop([int(v * UNIT) for v in (x0, y0, x1, y1)]))


def view(name):
    x0, x1 = SPOTS[name]
    p = crop(x0, TOP, x1, BOTTOM)
    side = (1000 - p.shape[1]) // 2
    p = np.pad(p, ((UP, UP), (side, 1000 - p.shape[1] - side), (0, 0)), mode="edge")
    small = Image.open(HERE / "ref" / f"{name}.png").size
    return Image.fromarray(p).resize((small[0] * 2, small[1] * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(3, 70, 1))


def armless(im, outline, steps, twin=None):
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
    if twin is not None:
        band = np.s_[2 * 463 : 2 * 542]
        fresh[band] = np.roll(np.asarray(twin)[:, ::-1], 2 * 8, 1)[band]
    share = ndi.gaussian_filter(inside.astype(float), 2)[..., None]
    return Image.fromarray((a * (1 - share) + fresh * share).clip(0, 255).astype(np.uint8))


LEFT = [(582, 338), (668, 338), (664, 385), (657, 440), (650, 462), (642, 478), (636, 505), (620, 530), (602, 565), (594, 577), (594, 600), (586, 645), (575, 655), (528, 657), (528, 605), (543, 570), (548, 555), (558, 540), (574, 470), (578, 455), (588, 430), (596, 420), (584, 395), (580, 360)]
RIGHT = [(542, 338), (630, 338), (627, 385), (624, 400), (617, 420), (627, 450), (638, 480), (648, 520), (662, 555), (668, 570), (684, 600), (684, 662), (618, 662), (618, 600), (612, 574), (592, 530), (577, 500), (575, 480), (558, 440), (553, 400), (546, 360)]
fine = {name: view(name) for name in SPOTS}
for name, im in fine.items():
    im.save(HERE / "ref" / f"{name}_fine.png")
right = armless(fine["right"], RIGHT, ((503, 1, 48), (545, -1, 27), (575, -1, 40), (999, -1, 55)))
right.save(HERE / "ref" / "right_body.png")
armless(fine["left"], LEFT, ((465, -1, 70), (510, 1, 18), (999, 1, 55)), right).save(HERE / "ref" / "left_body.png")
face = np.pad(crop(*CLOSE), ((50, 0), (0, 0), (0, 0)), mode="edge")
im = Image.fromarray(face)
im.resize((im.width * 2, im.height * 2), Image.LANCZOS).save(HERE / "ref" / "face.png")
