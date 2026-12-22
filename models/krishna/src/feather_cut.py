# Cuts the peacock feather out of the crown panel on Krishna's sheet into textures/feather_color.png.
# Run with system Python from anywhere: python feather_cut.py
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent.parent
sheet = Image.open(HERE.parent.parent / "assets" / "krishna.png").convert("RGB")
art = np.asarray(sheet.resize((1092, 900), Image.LANCZOS, box=(872, 638, 1054, 788))).astype(float)
crown = Image.new("L", (1092, 900))
ImageDraw.Draw(crown).polygon([(612, 0), (606, 285), (560, 290), (505, 345), (440, 362), (402, 425), (398, 500), (0, 500), (0, 900), (1092, 900), (1092, 0)], fill=255)
frame = np.zeros((900, 1092), bool)
frame[:16] = frame[:, :14] = True
backdrop = np.median(art[40:120, 760:1000].reshape(-1, 3), 0)
gap = np.abs(art - backdrop).max(-1)
tint = art[..., 1] - (art[..., 0] * 0.35 + art[..., 2] * 0.65)
alpha = np.clip((np.maximum(gap - 14, 2.0 * (tint - 6))) / 26, 0, 1) * (np.asarray(crown) == 0) * ~frame
core = ndi.binary_fill_holes(ndi.binary_opening(alpha > 0.5, iterations=8))
alpha = np.maximum(alpha, ndi.gaussian_filter(core.astype(float), 2))
near = ndi.distance_transform_edt(alpha < 0.5, return_distances=False, return_indices=True)
colour = art[near[0], near[1]]
box = (slice(14, 490), slice(30, 612))
out = np.dstack([colour, alpha * 255])[box].clip(0, 255).astype(np.uint8)
Image.fromarray(out, "RGBA").resize((640, 524), Image.LANCZOS).save(HERE / "textures" / "feather_color.png")
