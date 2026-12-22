# Shared tools for projecting concept art onto a 3D mesh: cut-outs, alignment, flexing, unwrapped rasterising.
# Views are dicts with keys: right (3-vector for image right), toward (3-vector to the camera), image, mask.
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def smoothstep(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cut_out(image, near=11, far=15, floor=None, floor_chroma=30, floor_light=999, keep=900, hole=90):
    h, w, _ = image.shape
    yy, xx = np.mgrid[0:h, 0:w]
    u, v = xx / w - 0.5, yy / h - 0.5
    basis = np.stack([np.ones_like(u), u, v, u * u, v * v, u * v, v**3, v**4], -1)
    bg = np.zeros((h, w), bool)
    bg[:, :8] = bg[:, -8:] = bg[:12] = bg[-6:] = True
    for _ in range(4):
        fit = np.linalg.lstsq(basis[bg], image[bg], rcond=None)[0]
        gap = np.abs(image - basis @ fit).max(-1)
        bg = gap < near
    solid = gap > far
    if floor is not None:
        chroma = image.max(-1) - image.min(-1)
        solid &= (yy < floor) | (chroma > floor_chroma) | (image.mean(-1) > floor_light)
    solid = ndi.binary_closing(ndi.median_filter(solid, 5), iterations=2)
    holes, count = ndi.label(ndi.binary_fill_holes(solid) & ~solid)
    if count:
        solid |= np.isin(holes, 1 + np.nonzero(ndi.sum(holes > 0, holes, range(1, count + 1)) < hole)[0])
    lab, n = ndi.label(solid)
    sizes = ndi.sum(solid, lab, range(1, n + 1))
    return np.isin(lab, 1 + np.nonzero(sizes > keep)[0])


def to_image(points, view, fit):
    sx, sz, tx, ty = fit
    return points @ view["right"] * sx + tx, ty - points[:, 2] * sz, points @ view["toward"]


def silhouette(points, view, fit, shape):
    x, y, _ = to_image(points, view, fit)
    x, y = np.round(x).astype(int), np.round(y).astype(int)
    ok = (x >= 0) & (x < shape[1]) & (y >= 0) & (y < shape[0])
    m = np.zeros(shape, bool)
    m[y[ok], x[ok]] = True
    return ndi.binary_closing(np.pad(m, 4), iterations=2)[4:-4, 4:-4]


def align(points, view, below=1.0):
    mask = view["mask"]
    use = np.zeros_like(mask)
    use[: int(mask.shape[0] * below)] = True
    along = points @ view["right"]
    rows, cols = np.nonzero(mask.any(1))[0], np.nonzero(mask.any(0))[0]
    sx = (cols[-1] - cols[0]) / np.ptp(along)
    sz = (rows[-1] - rows[0]) / np.ptp(points[:, 2])
    c = (along.min() + along.max()) / 2
    p = [sx, sz, (cols[0] + cols[-1]) / 2 - c * sx, rows[-1] + points[:, 2].min() * sz]

    def score(q):
        s = silhouette(points, view, q, mask.shape)
        return (s & mask & use).sum() / ((s | mask) & use).sum()

    best = score(p)
    for step in ((8, 6, 6, 5), (3, 2, 3, 2), (1, 1, 1, 1)):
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


def flex(shape_mask, image_mask, limit=16):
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
            cap = np.minimum(1, limit / 2 / (np.hypot(dx, dy) + 1e-6))
            dx, dy = dx * cap, dy * cap
    grow = np.array(shape_mask.shape) / f.shape
    dx, dy = 2 * ndi.zoom(dx, grow, order=1), 2 * ndi.zoom(dy, grow, order=1)
    yy, xx = np.mgrid[0 : shape_mask.shape[0], 0 : shape_mask.shape[1]].astype(float)
    w = ndi.map_coordinates(image_mask.astype(float), [yy + dy, xx + dx], order=1) > 0.5
    return dx, dy, (w & shape_mask).sum() / (w | shape_mask).sum()


def depth_buffer(points, view, fit, shape):
    x, y, z = to_image(points, view, fit)
    buffer = np.full(shape, -9.0)
    ix, iy = np.clip(np.round(x).astype(int), 0, shape[1] - 1), np.clip(np.round(y).astype(int), 0, shape[0] - 1)
    np.maximum.at(buffer, (iy, ix), z)
    return ndi.grey_closing(ndi.maximum_filter(buffer, 3), 5)


def rasterise(data, size):
    uv = data["uv"] * size - 0.5
    uv[:, 1] = size - 1 - uv[:, 1]
    pos, nor = np.zeros((size, size, 3), np.float32), np.zeros((size, size, 3), np.float32)
    hit = np.zeros((size, size), bool)
    for tri, loops in zip(data["tri"], data["loops"]):
        a, b, c = uv[loops]
        x0, y0 = np.maximum(np.floor(np.min([a, b, c], 0)).astype(int) - 1, 0)
        x1, y1 = np.minimum(np.ceil(np.max([a, b, c], 0)).astype(int) + 2, size)
        gy, gx = np.mgrid[y0:y1, x0:x1]
        den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-9:
            continue
        w0 = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / den
        w1 = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / den
        w = np.stack([w0, w1, 1 - w0 - w1], -1)
        ok = (w > -0.08).all(-1)
        pos[gy[ok], gx[ok]] = w[ok] @ data["co"][tri]
        nor[gy[ok], gx[ok]] = w[ok] @ data["no"][tri]
        hit[gy[ok], gx[ok]] = True
    return pos, nor / (np.linalg.norm(nor, axis=2, keepdims=True) + 1e-9), hit


def sample(img, x, y):
    return np.stack([ndi.map_coordinates(img[..., k], [y, x], order=1, mode="nearest") for k in range(img.shape[2])], -1)


def save(path, array):
    Image.fromarray((np.clip(array, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path)
