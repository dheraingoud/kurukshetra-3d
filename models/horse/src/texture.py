# Paints the four horses' own coats onto the shared horse mesh from their side views in horses.png.
# Run with system Python after prepare.py: python texture.py <work folder>
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE.parent / "shared"))
import projection as pj

SIZE = 2048
COATS = ("shaibya", "sugriva", "meghapushpa", "balahaka")
SHEET = Image.open(HERE.parent.parent / "assets" / "horses.png").convert("RGB")
CHEST = SHEET.crop([int(v * SHEET.width / 2576) for v in (2221, 992, 2519, 1156)])
SIDES = {"left": ((0, 1, 0), (1, 0, 0)), "right": ((0, -1, 0), (-1, 0, 0))}


def paint(name, data, pos, nor, hit):
    art = Image.open(HERE / "ref" / f"{name}.png").convert("RGB")
    art = art.resize((art.width * 2, art.height * 2), Image.LANCZOS)
    points = data["high_co"][::2]
    P, N = pos[hit].astype(float), nor[hit].astype(float)
    total, weight = np.zeros((len(P), 3)), np.zeros(len(P))
    image = np.asarray(art).astype(float)
    mask = pj.cut_out(image, floor=art.height * 0.8, floor_chroma=24, floor_light=138, hole=160)
    right, toward = SIDES["left"]
    view = {"right": np.array(right, float), "toward": np.array(toward, float), "mask": mask}
    fit, first = pj.align(points, view)
    dx, dy, after = pj.flex(pj.silhouette(points, view, fit, mask.shape), mask, limit=34)
    note = f"overlap {first:.3f}->{after:.3f}"
    for side in SIDES:
        right, toward = SIDES[side]
        if side == "right":
            image, mask = image[:, ::-1], mask[:, ::-1]
            dx, dy = -dx[:, ::-1], dy[:, ::-1]
            fit = [fit[0], fit[1], mask.shape[1] - 1 - fit[2], fit[3]]
        view = {"right": np.array(right, float), "toward": np.array(toward, float)}
        buffer = pj.depth_buffer(data["high_co"], view, fit, mask.shape)
        x, y, z = pj.to_image(P, view, fit)
        look = lambda grid, order=1: ndi.map_coordinates(grid, [y, x], order=order, mode="nearest")
        seen = z > look(buffer, 0) - 0.02
        x2, y2 = x + look(dx), y + look(dy)
        safe = ndi.gaussian_filter(ndi.binary_erosion(mask, iterations=6).astype(float), 1.2)
        inside = np.clip(ndi.map_coordinates(safe, [y2, x2], order=1) * 2 - 1, 0, 1)
        facing = np.clip(N @ view["toward"], 0, 1)
        w = seen * inside * np.clip((facing - 0.05) / 0.95, 0, 1) ** 2
        total += pj.sample(image, x2, y2) * w[:, None]
        weight += w
    plate = np.asarray(CHEST).astype(float)
    h, wide, _ = plate.shape
    px, py = wide * (0.487 + P[:, 0] / 0.215 * 0.43), h * (0.02 + (1.30 - P[:, 2]) / 0.34 * 0.95)
    spread = plate.max(-1) - plate.min(-1)
    metal = ndi.gaussian_filter(ndi.binary_closing(ndi.median_filter(spread, 5) > 48, iterations=3).astype(float), 1.5)
    on = (px > 1) & (px < wide - 2) & (py > 1) & (py < h - 2) & (P[:, 1] < -0.2) & (P[:, 2] > 0.94) & (P[:, 2] < 1.31)
    w = on * np.clip(-N[:, 1], 0, 1) ** 1.2 * ndi.map_coordinates(metal, [py, px], order=1, mode="nearest") * 1.4
    total += pj.sample(plate, px, py) * w[:, None]
    weight += w
    known = weight > 0.06
    colour = np.zeros_like(P)
    colour[known] = total[known] / weight[known, None]
    source = np.nonzero(known)[0][::9]
    key = np.c_[P, N * 0.05]
    dist, near = cKDTree(key[source]).query(key[~known], k=26, workers=2)
    nw = 1 / (dist + 0.004) ** 2.5
    colour[~known] = (colour[source][near] * nw[..., None]).sum(1) / nw.sum(1, keepdims=True)
    height = P[:, 2]
    flank = known & (height > 1.0) & (height < 1.4) & (P[:, 1] > 0.25) & (P[:, 1] < 0.95) & (np.ptp(colour, axis=1) < 45)
    coat = np.percentile(colour[flank], 62, axis=0)
    hoof = np.array([112, 90, 74.0])
    shade = np.interp(height, (0.1, 0.2, 0.42, 0.55, 0.62, 0.9), (0.8, 0.93, 0.98, 0.88, 0.96, 1.0))
    clean = coat[None] * shade[:, None] * (1 + 0.05 * N[:, 2:3])
    clean = clean + (hoof - clean) * (1 - pj.smoothstep(0.085, 0.125, height))[:, None]
    guard = pj.smoothstep(0.2, 0.23, height) if name == "balahaka" else pj.smoothstep(0.62, 0.7, height)
    ornament = pj.smoothstep(34, 60, np.ptp(colour, axis=1)) * guard
    legs = (1 - pj.smoothstep(0.66, 0.88, height)) * (P[:, 1] < 1.07) * (1 - ornament) * 0.92
    colour = colour + (clean - colour) * legs[:, None]
    pad = ndi.distance_transform_edt(~hit, return_distances=False, return_indices=True)
    tex = np.zeros((SIZE, SIZE, 3))
    tex[hit] = colour
    tex = tex[pad[0], pad[1]] / 255
    hi, lo = tex.max(-1), tex.min(-1)
    r, g, b = np.moveaxis(tex, -1, 0)
    sat = (hi - lo) / (hi + 1e-6)
    hue = 60 * (g - b) / (hi - lo + 1e-6)
    gold = (hi == r) * pj.smoothstep(26, 33, hue) * (1 - pj.smoothstep(54, 62, hue)) * pj.smoothstep(0.38, 0.5, sat) * pj.smoothstep(0.2, 0.34, hi)
    gold = ndi.gaussian_filter(ndi.median_filter(gold, 5), 1.2)
    lum = tex @ [0.3, 0.59, 0.11]
    fine = np.clip(ndi.gaussian_filter(lum, 0.8) - ndi.gaussian_filter(lum, 7), -0.16, 0.16) * (0.4 + gold)
    gx, gy = np.roll(fine, -1, 1) - np.roll(fine, 1, 1), np.roll(fine, -1, 0) - np.roll(fine, 1, 0)
    n = np.dstack([-gx * 5, gy * 5, np.ones_like(gx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    leather = pj.smoothstep(0.4, 0.55, sat) * (1 - gold) * (1 - pj.smoothstep(22, 30, hue))
    rough = 0.62 - 0.3 * gold - 0.12 * leather
    out = np.clip(tex ** (0.9 - 0.1 * gold[..., None]) * (1 + 0.15 * gold[..., None]), 0, 1)
    pj.save(HERE / "textures" / f"{name}_color.png", out)
    pj.save(HERE / "textures" / f"{name}_normal.png", n * 0.5 + 0.5)
    pj.save(HERE / "textures" / f"{name}_orm.png", np.dstack([np.ones_like(rough), rough, gold * 0.85]))
    return f"{name}: {note}, painted {100 * known.mean():.0f}%"


if __name__ == "__main__":
    data = dict(np.load(Path(sys.argv[1]) / "horse_bake.npz"))
    pos, nor, hit = pj.rasterise(data, SIZE)
    with ProcessPoolExecutor(4) as pool:
        for job in [pool.submit(paint, c, data, pos, nor, hit) for c in COATS]:
            print(job.result(), flush=True)
