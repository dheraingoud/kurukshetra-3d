# Projects the four concept-art views plus the face close-up onto the Arjuna mesh and writes PBR textures.
# Run with system Python after prepare.py: python texture.py <folder holding arjuna_bake.npz>
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent.parent
SHEET = HERE.parent.parent / "assets" / "arjuna.png"
SIZE = 2048
VIEWS = {"front": (0, 1, 1, -1), "back": (0, -1, 1, 1), "left": (1, 1, 0, 1), "right": (1, -1, 0, -1)}
CLOSE = (116.14, 9.52, 0.26)
FACE_Z = (1.50, 1.55, 1.577, 1.613, 1.645, 1.69, 1.85)
FACE_Y = (690, 598, 522, 438, 388, 298, 44)
FACE_X = 314.5
data = np.load(Path(sys.argv[1]) / "arjuna_bake.npz")
HIGH = data["high_co"]


def load(name):
    image = np.asarray(Image.open(HERE / "ref" / f"{name}.png").convert("RGB")).astype(float)
    h, w, _ = image.shape
    yy, xx = np.mgrid[0:h, 0:w]
    u, v = xx / w - 0.5, yy / h - 0.5
    basis = np.stack([np.ones_like(u), u, v, u * u, v * v, u * v, v**3, v**4], -1)
    bg = np.zeros((h, w), bool)
    bg[:, :8] = bg[:, -8:] = bg[:12] = bg[-6:] = True
    for _ in range(4):
        fit = np.linalg.lstsq(basis[bg], image[bg], rcond=None)[0]
        gap = np.abs(image - basis @ fit).max(-1)
        bg = gap < 11
    solid = gap > 15
    chroma = image.max(-1) - image.min(-1)
    solid &= (yy < 720) | (chroma > 30)
    solid = ndi.binary_closing(ndi.median_filter(solid, 5), iterations=2)
    holes, count = ndi.label(ndi.binary_fill_holes(solid & (yy < 700)) & ~solid & (yy < 700))
    small = 1 + np.nonzero(ndi.sum(holes > 0, holes, range(1, count + 1)) < 90)[0]
    solid |= np.isin(holes, small)
    lab, n = ndi.label(solid)
    sizes = ndi.sum(solid, lab, range(1, n + 1))
    return image, np.isin(lab, 1 + np.nonzero(sizes > 900)[0])


def project(p, view, fit):
    ax, sign, depth_ax, depth_sign = VIEWS[view]
    sx, sz, tx, ty = fit
    return p[:, ax] * sign * sx + tx, ty - p[:, 2] * sz, p[:, depth_ax] * depth_sign


def silhouette(view, fit, shape):
    x, y, _ = project(HIGH, view, fit)
    x, y = np.round(x).astype(int), np.round(y).astype(int)
    ok = (x >= 0) & (x < shape[1]) & (y >= 0) & (y < shape[0])
    m = np.zeros(shape, bool)
    m[y[ok], x[ok]] = True
    return ndi.binary_closing(np.pad(m, 4), iterations=2)[4:-4, 4:-4]


def align(view, mask):
    ax, sign = VIEWS[view][:2]
    c = (HIGH[:, ax] * sign).min() / 2 + (HIGH[:, ax] * sign).max() / 2
    cols = np.nonzero(mask[:700].any(0))[0]
    p = [466.0, 466.0, (cols.min() + cols.max()) / 2 - c * 466, 887.0]

    def score(q):
        s = silhouette(view, q, mask.shape)
        return (s & mask).sum() / (s | mask).sum()

    best = score(p)
    for step in ((8, 4, 6, 4), (3, 2, 3, 2), (1, 1, 1, 1)):
        moved = True
        while moved:
            moved = False
            for i in range(4):
                for sgn in (-1, 1):
                    q = list(p)
                    q[i] += sgn * step[i]
                    if i == 0:
                        q[2] -= sgn * step[0] * c
                    v = score(q)
                    if v > best + 1e-5:
                        best, p, moved = v, q, True
    return p, best


def flex(shape_mask, image_mask):
    f = ndi.zoom(ndi.gaussian_filter(shape_mask.astype(float), 2.5), 0.5, order=1)
    m = ndi.zoom(ndi.gaussian_filter(image_mask.astype(float), 2.5), 0.5, order=1)
    yy, xx = np.mgrid[0 : f.shape[0], 0 : f.shape[1]].astype(float)
    dx, dy = np.zeros_like(f), np.zeros_like(f)
    for sigma, rounds in ((20, 40), (9, 40), (5, 30)):
        for _ in range(rounds):
            w = ndi.map_coordinates(m, [yy + dy, xx + dx], order=1, mode="nearest")
            gy, gx = np.gradient(w)
            diff = f - w
            den = gx * gx + gy * gy + diff * diff * 0.4 + 1e-4
            ex, ey = np.clip(diff * gx / den, -3, 3), np.clip(diff * gy / den, -3, 3)
            weight = ndi.gaussian_filter((np.abs(gx) + np.abs(gy) > 0.02).astype(float), sigma) + 0.02
            dx += 0.8 * ndi.gaussian_filter(ex, sigma) / weight
            dy += 0.8 * ndi.gaussian_filter(ey, sigma) / weight
            size = np.hypot(dx, dy)
            limit = np.minimum(1, 8 / (size + 1e-6))
            dx, dy = dx * limit, dy * limit
    grow = np.array(shape_mask.shape) / f.shape
    dx, dy = 2 * ndi.zoom(dx, grow, order=1), 2 * ndi.zoom(dy, grow, order=1)
    yy, xx = np.mgrid[0 : shape_mask.shape[0], 0 : shape_mask.shape[1]].astype(float)
    w = ndi.map_coordinates(image_mask.astype(float), [yy + dy, xx + dx], order=1) > 0.5
    return dx, dy, (w & shape_mask).sum() / (w | shape_mask).sum()


def rasterise():
    uv = data["uv"] * SIZE - 0.5
    uv[:, 1] = SIZE - 1 - uv[:, 1]
    pos, nor = np.zeros((SIZE, SIZE, 3), np.float32), np.zeros((SIZE, SIZE, 3), np.float32)
    hit = np.zeros((SIZE, SIZE), bool)
    for tri, loops in zip(data["tri"], data["loops"]):
        a, b, c = uv[loops]
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1
        x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 2
        x0, y0 = max(x0, 0), max(y0, 0)
        gy, gx = np.mgrid[y0 : min(y1, SIZE), x0 : min(x1, SIZE)]
        den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-9:
            continue
        w0 = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / den
        w1 = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / den
        w = np.stack([w0, w1, 1 - w0 - w1], -1)
        inside = (w > -0.08).all(-1)
        yy, xx = gy[inside], gx[inside]
        pos[yy, xx] = w[inside] @ data["co"][tri]
        nor[yy, xx] = w[inside] @ data["no"][tri]
        hit[yy, xx] = True
    return pos, nor / (np.linalg.norm(nor, axis=2, keepdims=True) + 1e-9), hit


def sample(img, x, y):
    return np.stack([ndi.map_coordinates(img[..., k], [y, x], order=1, mode="nearest") for k in range(3)], -1)


def register(view):
    image, mask = load(view)
    fit, overlap = align(view, mask)
    shape_mask = silhouette(view, fit, mask.shape)
    dx, dy, after = flex(shape_mask, mask)
    return view, image, mask, fit, dx, dy, f"{view}: overlap {overlap:.3f} -> {after:.3f}, max shift {np.hypot(dx, dy)[shape_mask].max():.0f}px"


def blend_views():
    P, N = pos[hit].astype(float), nor[hit].astype(float)
    total, weight = np.zeros((len(P), 3)), np.zeros(len(P))
    k = Image.open(SHEET).width / 2576
    close = np.asarray(Image.open(SHEET).convert("RGB").crop([int(v * k) for v in (1968, 34, 2546, 896)])).astype(float)
    with ProcessPoolExecutor(4) as pool:
        views = list(pool.map(register, VIEWS))
    for view, image, mask, fit, dx, dy, note in views:
        print(note)
        _, _, dax, dsign = VIEWS[view]
        hx, hy, hz = project(HIGH, view, fit)
        zbuf = np.full(mask.shape, -9.0)
        ix, iy = np.clip(np.round(hx).astype(int), 0, mask.shape[1] - 1), np.clip(np.round(hy).astype(int), 0, mask.shape[0] - 1)
        np.maximum.at(zbuf, (iy, ix), hz)
        zbuf = ndi.grey_closing(ndi.maximum_filter(zbuf, 3), 5)
        x, y, z = project(P, view, fit)
        look = lambda grid, order=1: ndi.map_coordinates(grid, [y, x], order=order, mode="nearest")
        seen = z > look(zbuf, 0) - 0.016
        clear = z > look(ndi.maximum_filter(zbuf, 23), 0) - 0.075
        x2, y2 = x + look(dx), y + look(dy)
        safe = ndi.gaussian_filter(ndi.binary_erosion(mask, iterations=3).astype(float), 1.0)
        inside = np.clip(ndi.map_coordinates(safe, [y2, x2], order=1) * 2 - 1, 0, 1)
        facing = np.clip(N[:, dax] * dsign, 0, 1)
        w = seen * clear * inside * np.clip((facing - 0.12) / 0.88, 0, 1) ** 3
        face = np.clip((P[:, 2] - 1.5) / 0.03, 0, 1) * np.clip((-0.02 - P[:, 1]) / 0.03, 0, 1)
        if view in ("front", "back"):
            w *= 1.6
        if view == "front":
            pin = np.clip((P[:, 2] - 1.5) / 0.05, 0, 1) * np.clip((0.115 - np.abs(P[:, 0])) / 0.035, 0, 1)
            x2 = x2 * (1 - pin) + pin * (CLOSE[0] + CLOSE[2] * FACE_X + P[:, 0] * fit[0])
            y2 = y2 * (1 - pin) + pin * (CLOSE[1] + CLOSE[2] * np.interp(P[:, 2], FACE_Z, FACE_Y))
        colour = sample(image, x2, y2)
        if view == "front":
            cx, cy = (x2 - CLOSE[0]) / CLOSE[2], (y2 - CLOSE[1]) / CLOSE[2]
            fine = sample(close, cx, cy)
            blend = np.clip((158 - y2) / 14, 0, 1) * np.clip((x2 - 148) / 8, 0, 1) * np.clip((246 - x2) / 8, 0, 1)
            fine = np.clip(fine * (image[70:135, 175:220].mean((0, 1)) / close[232:482, 226:400].mean((0, 1))), 0, 255)
            colour = colour * (1 - blend[:, None]) + fine * blend[:, None]
            w *= 1 + 9 * face
        total += colour * w[:, None]
        weight += w
    return P, N, total, weight


def smoothstep(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def extend_around(P, colour, source, target, fallback):
    w, h = 900, 520

    def cell(p):
        angle = np.arctan2(p[:, 0], p[:, 1] - 0.045) / (2 * np.pi) + 0.5
        return (angle * w) % w, (p[:, 2] - 0.7) / 0.7 * (h - 1)

    x, y = cell(P[source])
    ix, iy = x.astype(int) % w, np.clip(np.round(y).astype(int), 0, h - 1)
    grid, count = np.zeros((h, w, 3)), np.zeros((h, w))
    np.add.at(grid, (iy, ix), colour[source])
    np.add.at(count, (iy, ix), 1)
    roll = lambda a: np.concatenate([a, a, a], 1)
    count, grid = roll(count), roll(grid)
    dense = ndi.gaussian_filter(count, 0.8)
    grid = np.stack([ndi.gaussian_filter(grid[..., k], 0.8) for k in range(3)], -1) / (dense[..., None] + 1e-9)
    have = ndi.binary_opening(ndi.binary_closing(dense > 0.02, iterations=3), iterations=4)
    have = ndi.median_filter(have.astype(np.uint8), (31, 5)) > 0
    near = ndi.distance_transform_edt(dense < 0.02, return_distances=False, return_indices=True)
    grid = grid[near[0], near[1]]
    out = grid.copy()
    for r in range(h):
        row = have[r]
        if not row.any():
            continue
        edge = np.flatnonzero(np.diff(np.r_[1, row.astype(int), 1]))
        for a, b in edge.reshape(-1, 2):
            if a < 3 or b > 3 * w - 3:
                continue
            i = np.arange(a, b)
            left, right = np.clip(2 * a - 1 - i, 0, 3 * w - 1), np.clip(2 * b - 1 - i, 0, 3 * w - 1)
            t = smoothstep(0.42, 0.58, (i - a + 0.5) / (b - a))[:, None]
            out[r, a:b] = grid[r, left] * (1 - t) + grid[r, right] * t
    x, y = cell(P[target])
    good = ndi.map_coordinates(roll(np.ones((h, w))), [y, x + w], order=0) > 0
    new = np.stack([ndi.map_coordinates(out[..., k], [y, x + w], order=1, mode="nearest") for k in range(3)], -1)
    return np.where(good[:, None], new, fallback)


def main():
    global pos, nor, hit
    pos, nor, hit = rasterise()
    P, N, total, weight = blend_views()
    known = weight > 0.02
    colour = np.zeros_like(P)
    colour[known] = total[known] / weight[known, None]
    print("covered by artwork: %.1f%%" % (100 * known.mean()))
    is_arm = (np.abs(P[:, 0]) > np.interp(P[:, 2], (0.72, 0.87, 1.02, 1.12, 1.25, 1.4), (0.25, 0.245, 0.228, 0.208, 0.192, 0.172))) & (P[:, 2] < 1.385) & (P[:, 2] > 0.72)
    key = np.c_[P * (1, 1, 2.5), N * 0.04, is_arm * 3.0]
    source = np.nonzero(known)[0][::5]
    dist, near = cKDTree(key[source]).query(key[~known], k=90, workers=-1)
    nw = 1 / (dist + 0.004) ** 2.5
    colour[~known] = (colour[source][near] * nw[..., None]).sum(1) / nw.sum(1, keepdims=True)

    wrap = ~is_arm & (P[:, 2] > 0.7) & (P[:, 2] < 1.4) & (P[:, 1] < 0.17)
    colour[wrap & ~known] = extend_around(P, colour, wrap & known, wrap & ~known, colour[wrap & ~known])

    tex = np.zeros((SIZE, SIZE, 3))
    tex[hit] = colour
    pad = ndi.distance_transform_edt(~hit, return_distances=False, return_indices=True)
    tex = tex[pad[0], pad[1]] / 255


    hi, lo = tex.max(-1), tex.min(-1)
    sat = (hi - lo) / (hi + 1e-6)
    r, g, b = np.moveaxis(tex, -1, 0)
    hue = 60 * (g - b) / (hi - lo + 1e-6)
    gold = (hi == r) * smoothstep(27, 34, hue) * (1 - smoothstep(54, 62, hue)) * smoothstep(0.28, 0.42, sat) * smoothstep(0.16, 0.3, hi)
    gold = ndi.gaussian_filter(ndi.median_filter(gold, 5), 1.2)
    gold[(pos[pad[0], pad[1]][..., 2] > 1.52)] *= 0.55
    lum = tex @ [0.3, 0.59, 0.11]
    detail = np.clip(ndi.gaussian_filter(lum, 0.8) - ndi.gaussian_filter(lum, 7), -0.18, 0.18)
    height = detail * (0.35 + 1.1 * gold)
    gx, gy = np.roll(height, -1, 1) - np.roll(height, 1, 1), np.roll(height, -1, 0) - np.roll(height, 1, 0)
    normal = np.dstack([-gx * 5, gy * 5, np.ones_like(gx)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    dark = 1 - smoothstep(0.05, 0.2, lum)
    rough = 0.66 - 0.27 * gold + 0.14 * dark
    colour_out = np.clip(tex ** (0.92 - 0.12 * gold[..., None]) * (1 + 0.18 * gold[..., None]), 0, 1)
    out = HERE / "textures"
    out.mkdir(exist_ok=True)
    for name, a in (("color", colour_out), ("normal", normal * 0.5 + 0.5), ("orm", np.dstack([np.ones_like(rough), rough, gold * 0.85]))):
        Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out / f"arjuna_{name}.png")


if __name__ == "__main__":
    main()
