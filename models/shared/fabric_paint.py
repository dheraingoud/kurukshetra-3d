# Paints a character with sharp built-up materials: skin, silk, brocade, maroon cloth and hair strands.
# The art only decides which material goes where; folds and curls come from the high-detail sculpt as baked normals.
import runpy
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree

import human_paint as hp
import projection as pj
import skin as sk

HERE, WORK, cfg = hp.HERE, Path(sys.argv[2]), hp.cfg
NAME, FACE, CLOTH = cfg["NAME"], cfg.get("FACE"), cfg.get("CLOTH")
KINDS = ("skin", "silk", "brocade", "maroon", "hair")
smooth = pj.smoothstep


def rasterise(data, size):
    uv = data["uv"] * size - 0.5
    uv[:, 1] = size - 1 - uv[:, 1]
    which, w1, w2 = np.full((size, size), -1, np.int32), np.zeros((size, size), np.float32), np.zeros((size, size), np.float32)
    for t, loops in enumerate(data["loops"]):
        a, b, c = uv[loops]
        x0, y0 = np.maximum(np.floor(np.min([a, b, c], 0)).astype(int) - 1, 0)
        x1, y1 = np.minimum(np.ceil(np.max([a, b, c], 0)).astype(int) + 2, size)
        gy, gx = np.mgrid[y0:y1, x0:x1]
        den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-9:
            continue
        p = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / den
        q = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / den
        ok = (p > -0.08) & (q > -0.08) & (1 - p - q > -0.08)
        which[gy[ok], gx[ok]], w1[gy[ok], gx[ok]], w2[gy[ok], gx[ok]] = t, p[ok], q[ok]
    hit = which >= 0
    t = which[hit]
    w = np.stack([w1[hit], w2[hit], 1 - w1[hit] - w2[hit]], -1)[..., None]
    P, N = ((data[k][data["tri"][t]] * w).sum(1) for k in ("co", "no"))
    e1, e2 = data["co"][data["tri"]][:, 1:].transpose(1, 0, 2) - data["co"][data["tri"][:, 0]]
    d1, d2 = data["uv"][data["loops"]][:, 1:].transpose(1, 0, 2) - data["uv"][data["loops"][:, 0]]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    T = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * np.sign(det)[:, None]
    unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
    N, T = unit(N), T[t]
    T = unit(T - N * (T * N).sum(1, keepdims=True))
    return hit, P, N, T, np.cross(N, T) * np.sign(det)[t][:, None]


def relief(data):
    points, normals = data["high_co"], data["high_no"]
    tree = cKDTree(points)
    pick = points[::3]
    out = np.zeros(len(points))
    for radius, gain in ((0.010, 1.0), (0.024, 0.55)):
        dist, near = cKDTree(pick).query(points, k=24 if radius < 0.02 else 90, workers=3)
        w = np.exp(-((dist / radius) ** 2))
        middle = (pick[near] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
        out += gain * ((points - middle) * normals).sum(1) / radius
    return tree, normals, out


def tile(name, kind):
    return np.asarray(Image.open(HERE.parent / "chariot" / "textures" / f"{name}_{kind}.png").convert("RGB")).astype(float) / 255


def spread(P, N, grid, size):
    a = np.abs(N) ** 6
    a[:, 2] *= 0.3
    a /= a.sum(1, keepdims=True)
    h, w = grid.shape[:2]
    out = 0
    for k, (u, v) in enumerate(((1, 2), (0, 2), (0, 1))):
        x, y = (P[:, u] / size % 1) * w, (-P[:, v] / size % 1) * h
        out = out + ndi.map_coordinates(grid, [y, x], order=1, mode="grid-wrap") * a[:, k]
    return out


def dots(P, N, gap, r):
    a = np.abs(N)
    u = np.where(a[:, 0] > a[:, 1], P[:, 1], P[:, 0]) / gap
    v = P[:, 2] / gap
    u = u + 0.5 * (np.floor(v) % 2)
    x, y = (u % 1 - 0.5) * gap, (v % 1 - 0.5) * gap
    d = np.hypot(x, y)
    q = np.arctan2(y, x)
    flower = r * (0.72 + 0.34 * np.cos(q * 6))
    return (1 - smooth(0.85, 1.05, d / flower)) * (1 - 0.8 * (1 - smooth(0.2, 0.3, d / r)))


def reach_inside(P, shape):
    form, *spec = shape
    if form == "box":
        lo, hi = np.array(spec[0], float), np.array(spec[1], float)
        return np.minimum(P - lo, hi - P).min(1)
    if form == "limb":
        a, b, r = np.array(spec[0]), np.array(spec[1]), spec[2]
        t = np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        return r - np.linalg.norm(P - a - t[:, None] * (b - a), axis=1)
    (middle, heights, halves, y_from) = spec
    return np.minimum(np.interp(P[:, 2], heights, halves) - np.abs(P[:, 0] - middle), P[:, 1] - y_from)


def garments(P):
    who, border = np.full(len(P), KINDS.index("silk")), np.full(len(P), 9.0)
    for kind, *shapes in cfg["GARMENTS"]:
        depth = np.max([reach_inside(P, s) for s in shapes], 0)
        inside = depth > 0
        who[inside] = KINDS.index(kind)
        border = np.where(inside, depth, border)
    return who, border


def light_from_art(P, N, who):
    total, weight = hp.project(P, N, [hp.register(v) for v in hp.VIEWS])
    art = total / (weight[:, None] + 1e-6)
    r, g, b = art.T
    fits = {"skin": (b > r * 1.08) & (art.sum(1) > 170), "silk": (r > b * 1.7) & (g > r * 0.55), "brocade": (r > b * 1.15) & (g > r * 0.55), "maroon": r > g * 1.6}
    out, tones = np.ones_like(P), {}
    for kind, radius in (("skin", 0.0170), ("silk", 0.0040), ("brocade", 0.0130), ("maroon", 0.0060)):
        here = who == KINDS.index(kind)
        source = np.nonzero(here & (weight > 0.05) & fits[kind])[0]
        if kind == "skin":
            source = source[art[source].sum(1) > 0.62 * np.median(art[source].sum(1))]
        if len(source) < 500:
            continue
        source = source[:: max(len(source) // (25000 if kind == "skin" else 90000), 1)]
        tones[kind] = middle = np.median(art[source], 0)
        few = np.nonzero(here)[0][::4]
        dist, near = cKDTree(np.c_[P[source], N[source] * 0.012]).query(np.c_[P[few], N[few] * 0.012], k=160 if kind == "skin" else 48, workers=6)
        w = np.exp(-((dist / radius) ** 2)) + 1e-7 / (dist + 0.001)
        ratio = (art[source][near] * w[..., None]).sum(1) / w.sum(1, keepdims=True) / middle
        ratio = 1 + (ratio - 1) * np.clip(1.4 - dist[:, :1] / 0.03, 0, 1)
        dist, near = cKDTree(P[few]).query(P[here], k=6, workers=6)
        w = 1 / (dist + 0.0006)
        out[here] = (ratio[near] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
    limits = {"skin": (0.72, 1.12, 0.85), "silk": (0.74, 1.22, 0.7), "brocade": (0.82, 1.14, 0.6), "maroon": (0.7, 1.25, 0.7)}
    level = out @ [0.3, 0.59, 0.11]
    tint = np.clip(out / level[:, None], 0.94, 1.06)
    for kind, (low, high, power) in limits.items():
        here = who == KINDS.index(kind)
        level[here] = np.clip(level[here], low, high) ** power
    return level[:, None] * tint, tones


class FaceArt:
    def __init__(self):
        sculpt, picture = (np.array(v, float) for v in zip(*cfg["FACE_POINTS"]))
        self.map = RBFInterpolator(sculpt * 1000, picture, kernel="thin_plate_spline", smoothing=0.5)
        self.art = np.asarray(Image.open(HERE / "ref" / "face_fine.png").convert("RGB")).astype(float)
        level = self.art @ [0.3, 0.59, 0.11]
        flesh = ((self.art[..., 2] > self.art[..., 0] * 1.04) & (level > 45)).astype(float)
        broad = lambda sigma: ndi.zoom(ndi.gaussian_filter((level * flesh)[::8, ::8], sigma / 8) / (ndi.gaussian_filter(flesh[::8, ::8], sigma / 8) + 0.02), 8, order=1)[: level.shape[0], : level.shape[1]]
        shadow = broad(90)
        self.art = np.clip(self.art * (np.clip(130 / (shadow + 1), 0.7, 2.1) ** 0.85)[..., None], 0, 255)
        cheeks = self.at(np.array([[x, 0, z] for x in (-0.03, -0.02, 0.045, 0.055) for z in (1.668, 1.675, 1.682)]))
        self.gain = np.array(FACE["tone"]) / np.median(cheeks, 0)

    def at(self, P):
        spot = self.map(np.c_[P[:, 0], P[:, 2]] * 1000) * 2
        return pj.sample(self.art, spot[:, 0], spot[:, 1])

    def skin(self, P):
        return np.clip(self.at(P) * self.gain, 0, 255)


def hair_look(P, N, bumps, tone):
    q = np.arctan2(P[:, 0] - FACE["middle"], P[:, 1] - 0.01)
    wave = 5.0 * np.sin(P[:, 2] * 46 + 2.5 * np.sin(q * 3)) + 2.0 * np.sin(P[:, 2] * 110 + q * 5)
    fine = np.sin(q * 150 + wave * 3) * 0.5 + np.sin(q * 330 + wave * 5) * 0.3 + np.sin(q * 71 + wave * 2) * 0.4
    light = np.clip(0.9 + 0.38 * fine + 1.1 * np.clip(bumps, -0.6, 0.7), 0.2, 2.6)
    return np.array(tone) * light[:, None], fine


def paint(label, file, size, is_head):
    data = dict(np.load(WORK / file))
    place = data.pop("place", None)
    if place is not None:
        data["high_co"] = data["high_co"] @ place[:3, :3].T + place[:3, 3]
        data["high_no"] = data["high_no"] @ (place[:3, :3] / np.cbrt(np.linalg.det(place[:3, :3]))).T
    hit, P, N, T, B = rasterise(data, size)
    tree, normals, raised = relief(data)
    parts = np.array_split(np.arange(len(P)), 12)
    near_n, bumps = np.zeros_like(P), np.zeros(len(P))
    for part in parts:
        dist, near = tree.query(P[part], k=5, workers=6)
        w = 1 / (dist + 0.0006) ** 2
        w *= (normals[near] * N[part][:, None]).sum(2) > 0.1
        w += 1e-9
        near_n[part] = (normals[near] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
        bumps[part] = (raised[near] * w).sum(1) / w.sum(1)
    if is_head:
        x, z = P[:, 0] - FACE["middle"], P[:, 2]
        oval = np.hypot(x / (FACE["half_width"] + 0.004), (z - 1.690) / 0.092)
        level = np.interp(np.abs(x), *cfg["HAIRLINE"]) + 0.0016 * np.sin(x * 2600) + 0.0012 * np.sin(x * 5100 + 1)
        face = (P[:, 1] < cfg["EAR_Y"]) & (oval < 1.12) & (z < level)
        neck = (np.abs(P[:, 0] - 0.010) < np.interp(z, (1.50, 1.60, 1.66, 1.70), (0.074, 0.070, 0.069, 0.064))) & (P[:, 1] < np.interp(z, (1.5, 1.58, 1.64, 1.7), (0.06, 0.04, 0.03, 0.0))) & (z < 1.70)
        ears = np.zeros(len(P), bool)
        for lo, hi in cfg["EARS"]:
            ears |= ((P > lo) & (P < hi)).all(1)
        flesh = (face | neck | ears | ((z < cfg["SHOULDER_Z"]) & (np.abs(P[:, 0] - 0.010) < 0.079) & (P[:, 1] < 0.055))).astype(float)
        few = np.arange(0, len(P), 4)
        dist, near = cKDTree(P[few]).query(P, k=14, workers=6)
        flesh = flesh[few][near].mean(1)
        who, border = np.where(flesh > 0.5, 0, 4), np.full(len(P), 9.0)
    else:
        who, border = garments(P)
    print(label, "mapped", dict(zip(KINDS, (100 * np.bincount(who, minlength=5) / len(P)).round(1).tolist())), flush=True)
    carved = tile("gold_carved", "color") @ [0.3, 0.59, 0.11]
    carved = (carved - carved.min()) / np.ptp(carved)
    raised_map = ndi.gaussian_filter(carved, 1.2, mode="wrap")
    pattern = spread(P, N, raised_map, CLOTH["tile"])
    pattern = smooth(0.42, 0.66, pattern)
    folds = np.clip(1 + 0.75 * np.clip(bumps, -0.75, 0.5), 0.35, 1.35)[:, None]
    weave = 1 + 0.035 * np.sin(P[:, 2] * 2600) * np.sin((P[:, 0] + P[:, 1]) * 2600)
    colour, rough, metal, height = np.zeros_like(P), np.zeros(len(P)), np.zeros(len(P)), np.zeros(len(P))
    flower = dots(P, N, 0.036, 0.0052)
    thread = np.array(CLOTH["thread"], float)
    look = {}
    light = np.ones_like(P)
    if is_head:
        plain = np.array(FACE["tone"], float) * (1 + 0.022 * sk.wobble(P, 55, 1) + 0.09 * N[:, 2])[:, None]
        front = smooth(0.25, 0.62, -N[:, 1]) * (1 - smooth(0.90, 1.06, oval)) * (P[:, 1] < -0.03)
        near_face = front > 0
        flesh = plain
        flesh[near_face] += (FaceArt().skin(P[near_face]) - plain[near_face]) * front[near_face, None]
    else:
        light, tones = light_from_art(P, N, who)
        print("art tones", {k: v.astype(int).tolist() for k, v in tones.items()}, flush=True)
        flesh = np.array(FACE["tone"], float) * 0.93 * light
    fold_skin = np.clip(1 + 0.42 * np.clip(bumps, -0.8, 0.5), 0.6, 1.2)[:, None]
    rng = np.random.default_rng(4)
    pores = rng.normal(size=len(P))
    look["skin"] = (flesh * fold_skin, 0.50 + 0.05 * sk.wobble(P, 160, 9), 0.0, 0.075 * pores + 0.05 * sk.wobble(P, 900, 3))
    silk = np.array(CLOTH["silk"], float) * light * folds * weave[:, None]
    look["silk"] = (silk * (1 - 0.85 * flower[:, None]) + thread * 0.85 * flower[:, None], 0.52 - 0.12 * flower, 0.45 * flower, flower * 0.5)
    ground = np.array(CLOTH["ground"], float)
    look["brocade"] = ((ground * (1 - pattern[:, None]) + thread * pattern[:, None]) * folds * light, 0.55 - 0.2 * pattern, 0.65 * pattern, pattern * 0.8)
    look["maroon"] = ((np.array(CLOTH["maroon"], float) * (1 - 0.8 * flower[:, None]) + thread * 0.8 * flower[:, None]) * light * folds * weave[:, None], 0.6 - 0.15 * flower, 0.45 * flower, flower * 0.5)
    strands, fine = hair_look(P, N, bumps, FACE["hair_tone"])
    look["hair"] = (strands, 0.44, 0.0, fine * 0.35)
    for i, kind in enumerate(KINDS):
        c, ro, me, he = look[kind]
        on = who == i
        colour[on] = c[on]
        rough[on], metal[on], height[on] = (np.broadcast_to(v, len(P))[on] for v in (ro, me, he))
    cloth = np.isin(who, (1, 2, 3))
    cord = np.where(cloth, 1 - smooth(0.0026, 0.0036, border), 0) * (0.82 + 0.18 * np.sin((P[:, 0] + P[:, 1] + P[:, 2]) * 2200))
    line = np.where(cloth, bump_line(border, 0.0046, 0.0008) + bump_line(border, 0.0085, 0.0009), 0)
    colour = colour * (1 - cord[:, None]) + thread * 1.05 * cord[:, None]
    colour *= (1 - 0.45 * np.clip(line, 0, 1))[:, None]
    metal, rough, height = np.maximum(metal, 0.7 * cord), rough * (1 - 0.35 * cord), height + cord
    keep = np.ones(len(P))
    for lo, hi in cfg.get("PLAIN", []):
        depth = np.min(np.minimum(P - lo, hi - P), 1)
        keep = np.minimum(keep, 1 - smooth(-0.004, 0.012, depth))
    if is_head:
        keep = np.minimum(keep, 1 - (face * (1 - smooth(0.85, 1.05, oval))))
    D = near_n * keep[:, None] + N * (1 - keep[:, None])
    D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9
    flat = np.stack([(D * T).sum(1), (D * B).sum(1), np.clip((D * N).sum(1), 0.25, 1)], -1)
    pad = ndi.distance_transform_edt(~hit, return_distances=False, return_indices=True)

    def sheet(values):
        a = np.zeros((size, size) + values.shape[1:], np.float32)
        a[hit] = values
        return a[pad[0], pad[1]]

    h = ndi.gaussian_filter(sheet(height), 0.7)
    flat = sheet(flat)
    gain = size / 2048 * 0.55
    flat[..., 0] -= gain * (np.roll(h, -1, 1) - np.roll(h, 1, 1))
    flat[..., 1] += gain * (np.roll(h, -1, 0) - np.roll(h, 1, 0))
    flat /= np.linalg.norm(flat, axis=2, keepdims=True)
    shade = sheet(np.clip(1 + 0.9 * np.minimum(bumps, 0), 0.35, 1))
    pj.save(HERE / "textures" / f"{label}_color.png", sheet(colour) / 255)
    half = lambda a: a.reshape(size // 2, 2, size // 2, 2, -1).mean((1, 3))
    pj.save(HERE / "textures" / f"{label}_normal.png", flat * 0.5 + 0.5)
    pj.save(HERE / "textures" / f"{label}_orm.png", half(np.dstack([shade, sheet(rough), sheet(metal)])))
    return f"{label} painted at {size}"


def bump_line(t, at, w):
    return np.exp(-(((t - at) / w) ** 2))


def lids():
    d = np.load(WORK / f"{NAME}_lids.npz")
    size, sheets, art = 512, [], FaceArt()
    for ex, ey, ez in d["centres"]:
        yy, xx = np.mgrid[0:size, 0:size]
        span = float(d["span"])
        P = np.stack([ex + (xx.ravel() / size - 0.5) * span, np.full(size * size, ey - 0.02), ez + (0.5 - yy.ravel() / size) * span], -1)
        c = art.skin(P).reshape(size, size, 3)
        sheets.append(c)
    pj.save(HERE / "textures" / f"{NAME}_lids_color.png", np.concatenate(sheets, 1) / 255)
    pj.save(HERE / "textures" / f"{NAME}_eye_color.png", sk.eyeball(512, FACE["eye"][0]))
    tone = np.array(FACE["tone"]) / 255
    base = HERE.parent / "arjuna" / "textures"
    hand = np.asarray(Image.open(base / "hands_color.png").convert("RGB")) / 255
    pj.save(HERE / "textures" / "hands_color.png", (hand / np.median(hand.reshape(-1, 3), 0)) ** 0.8 * tone)
    return "lids, eyes and hands painted"


if __name__ == "__main__":
    with ProcessPoolExecutor(3) as pool:
        jobs = [pool.submit(paint, NAME, f"{NAME}_bake.npz", cfg.get("BODY_SIZE", 2048), False), pool.submit(paint, f"{NAME}_head", f"{NAME}_head_bake.npz", 2048, True), pool.submit(lids)]
        for j in jobs:
            print(j.result(), flush=True)
