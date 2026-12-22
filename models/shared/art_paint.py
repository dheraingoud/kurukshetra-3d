# Paints a character straight from the concept art: four body views, plus the face close-up pinned to the sculpt.
# Usage: python art_paint.py <model folder> <work folder> [body] [head] [view]. "view" saves the sculpt as the camera sees it.
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree

import human_paint as hp
import projection as pj
from fabric_paint import rasterise, relief

HERE, WORK, cfg = hp.HERE, Path(sys.argv[2]), hp.cfg
NAME = cfg["NAME"]
SIZE = 2048


def load(file):
    data = dict(np.load(WORK / file))
    place = data.pop("place", None)
    raw = data["high_co"]
    if place is not None:
        data["high_co"] = raw @ place[:3, :3].T + place[:3, 3]
        data["high_no"] = data["high_no"] @ (place[:3, :3] / np.cbrt(np.linalg.det(place[:3, :3]))).T
    return data, place, raw


def close_up(raw):
    art = Image.open(HERE / "ref" / "face.png").convert("RGB")
    k = 1000 / art.height
    small = np.asarray(art.resize((int(art.width * k), 1000), Image.LANCZOS)).astype(float)
    view = {"right": np.array([1.0, 0, 0]), "toward": np.array([0, -1.0, 0]), "mask": pj.cut_out(small, floor=None)}
    known = np.load(WORK / f"{NAME}_headfit.npz")
    if "camera" in known:
        view["mask"] = ndi.binary_fill_holes(ndi.binary_closing(np.pad(view["mask"], 20), iterations=12))[20:-20, 20:-20]
        fit, still = known["camera"] * k, np.zeros(view["mask"].shape)
        return dict(view=view, fit=fit, dx=still, dy=still, depth=pj.depth_buffer(raw, view, fit, still.shape), k=k)
    fit, before = pj.align(raw[::3], view)
    shape = pj.silhouette(raw, view, fit, view["mask"].shape)
    dx, dy, after = pj.flex(shape, view["mask"], limit=14)
    print(f"{NAME} face: overlap {before:.3f} -> {after:.3f}", flush=True)
    return dict(view=view, fit=fit, dx=dx, dy=dy, depth=pj.depth_buffer(raw, view, fit, view["mask"].shape), k=k)


def spots(close, Q):
    x, y, z = pj.to_image(Q, close["view"], close["fit"])
    look = lambda g, order=1: ndi.map_coordinates(g, [y, x], order=order, mode="nearest")
    return np.stack([x + look(close["dx"]), y + look(close["dy"])], -1) / close["k"], z > look(close["depth"], 0) - 0.05


def pinned(close, at, P, N):
    sculpt, picture = (np.array(v, float) for v in zip(*cfg["FACE_POINTS"]))
    if cfg.get("POINTS_IN_VIEW"):
        there = sculpt
    else:
        front = np.nonzero((N[:, 1] < -0.2) & (P[:, 1] < cfg["JOINTS"]["head"][1] - 0.04))[0]
        there = at[front][cKDTree(P[front][:, (0, 2)]).query(sculpt)[1]]
    if cfg.get("VIEW_POINTS"):
        seen, wanted = (np.array(v, float) for v in zip(*cfg["VIEW_POINTS"]))
        there, picture = np.r_[there, seen], np.r_[picture, wanted]
    shift = RBFInterpolator(there, picture - there, kernel="thin_plate_spline", smoothing=2.0)
    middle, reach = (there.min(0) + there.max(0)) / 2, np.ptp(there, axis=0) / 2
    far = np.linalg.norm((at - middle) / (reach * 1.05), axis=1)
    fade = 1 - pj.smoothstep(1.05, 1.75, far)
    out = at.copy()
    near = fade > 0
    out[near] += shift(at[near]) * fade[near, None]
    print(f"{NAME} face: largest pin move {np.linalg.norm(picture - there, axis=1).max():.0f}px", flush=True)
    return out


def calm(art, power):
    level = art @ [0.3, 0.59, 0.11]
    flesh = ((art[..., 2] > art[..., 0] * 1.04) & (level > 40)).astype(float)
    step = max(art.shape[0] // 400, 1)
    blur = lambda a: ndi.gaussian_filter(a[::step, ::step], 12)
    low = ndi.zoom(blur(level * flesh) / (blur(flesh) + 0.02), np.array(level.shape) / np.array(level[::step, ::step].shape), order=1)
    gain = np.clip(130 / (low + 1), 0.75, 1.9) ** power
    soft = ndi.gaussian_filter(flesh, step * 2)
    return np.clip(art * (1 + (gain - 1) * soft)[..., None], 0, 255)


def surface(data, P, N):
    tree, normals, raised = relief(data)
    near_n, bumps = np.zeros_like(P), np.zeros(len(P))
    for part in np.array_split(np.arange(len(P)), 12):
        dist, near = tree.query(P[part], k=5, workers=5)
        w = 1 / (dist + 0.0006) ** 2 * ((normals[near] * N[part][:, None]).sum(2) > 0.1) + 1e-9
        near_n[part] = (normals[near] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
        bumps[part] = (raised[near] * w).sum(1) / w.sum(1)
    return near_n / (np.linalg.norm(near_n, axis=1, keepdims=True) + 1e-9), bumps


def fill(P, N, colour, known, apart=None):
    key = np.c_[P * (1, 1, 2.0), N * 0.03]
    if apart is not None:
        key = np.c_[key, apart * 3]
    source = np.nonzero(known)[0][::7]
    dist, near = cKDTree(key[source]).query(key[~known], k=24, workers=5)
    w = 1 / (dist + 0.003) ** 2.5
    colour[~known] = (colour[source][near] * w[..., None]).sum(1) / w.sum(1, keepdims=True)


def mend(P, N, colour, fixed, box, tone, tol, bright):
    zone = np.nonzero(((P > box[0]) & (P < box[1])).all(1))[0]
    part = colour[zone]
    tone = np.median(part[fixed[zone]], 0) if tone is None else np.array(tone, float)
    alike = np.abs(part / (part.sum(1, keepdims=True) + 1) - tone / tone.sum()).max(1) < tol
    level = part.sum(1) / tone.sum()
    good = fixed[zone] | (alike & (level > bright[0]) & (level < bright[1]))
    good = good & (alike | ~fixed[zone])
    bad = ~good & ~fixed[zone]
    keep = good | bad
    fresh = part[keep]
    fill(P[zone][keep], N[zone][keep], fresh, good[keep])
    colour[zone[keep]] = fresh


def clone(P, N, colour, weight, zone, source, facing, keys, taken, shift, tone):
    usable = (weight > 0.15) & hp.inside(P, [source]) & (N @ np.array(facing, float) > 0.2)
    if tone:
        tone, level = np.array(tone, float), colour.sum(1)
        usable &= (np.abs(colour / (level[:, None] + 1) - tone / tone.sum()).max(1) < 0.09) & (level > 0.55 * tone.sum()) & (level < 1.4 * tone.sum())
    pick, here = np.nonzero(usable)[0], np.nonzero(hp.inside(P, [zone]) & ~hp.real_arm(P))[0]
    wanted = np.stack([P[here, axis] * sign + move for (axis, sign), move in zip(taken, shift)], 1)
    near = cKDTree(P[pick][:, keys]).query(wanted, workers=5)[1]
    mix = (0.2 / (weight[here] + 0.2))[:, None]
    colour[here] = colour[here] * (1 - mix) + colour[pick][near] * mix


def bare(P, N, colour, spec):
    tone, limb = np.array(spec["tone"], float), hp.real_arm(P)
    away = np.abs(P[:, 1] - spec["axis"]) < spec["thick"]
    skin = limb & (away | (P[:, 2] < spec["free"]))
    for box, sideways in spec["boxes"]:
        skin |= hp.inside(P, [box]) & (np.abs(N[:, 0]) > sideways)
    ornament = hp.inside(P, spec["bands"]) & limb
    warm = (colour[:, 0] - colour[:, 2]) / (colour.max(1) + 1)
    metal = ornament * pj.smoothstep(-0.16, -0.02, warm)
    for box, least in spec["cloth"]:
        metal = np.maximum(metal, hp.inside(P, [box]) * pj.smoothstep(least, least + 0.08, warm))
    here = np.nonzero(skin)[0]
    part, level = colour[here].copy(), colour[here].sum(1) / tone.sum()
    good = (warm[here] < -0.12) & (level > 0.55) & (level < 1.35)
    fill(P[here], N[here], part, good)
    level = (part.sum(1) / tone.sum()).clip(0.5, 1.5) ** 0.4
    fresh = tone * level[:, None]
    keep = metal[here, None]
    colour[here] = fresh * (1 - keep) + colour[here] * keep
    rest = ~skin & hp.inside(P, [spec["blend"]]) & (warm < -0.01) & (colour.sum(1) > 0.35 * tone.sum())
    level = colour[rest].sum(1) / tone.sum()
    share = pj.smoothstep(0.01, 0.09, -warm[rest])[:, None] * 0.85
    colour[rest] = colour[rest] * (1 - share) + tone * (level.clip(0.4, 1.6) ** 0.5)[:, None] * share


def cheeks(P, colour, w, spec):
    for half in (P[:, 0] > spec[0], P[:, 0] <= spec[0]):
        part = colour[half]
        cheek(P[half], part, w[half], spec)
        colour[half] = part


def cheek(P, colour, w, spec):
    middle, inner, outline = spec
    step = 0.001
    y0, z0 = np.min(outline, 0) - 0.03
    size = tuple(((np.max(outline, 0) + 0.03 - (y0, z0)) / step).astype(int))
    mask = Image.new("L", size)
    ImageDraw.Draw(mask).polygon([((y - y0) / step, (z - z0) / step) for y, z in outline], fill=255)
    soft = ndi.gaussian_filter(np.asarray(mask) / 255.0, 4)
    amount = ndi.map_coordinates(soft, [(P[:, 2] - z0) / step, (P[:, 1] - y0) / step], order=1)
    amount = amount * pj.smoothstep(inner, inner + 0.012, np.abs(P[:, 0] - middle))
    level = colour.sum(1)
    away, height = np.abs(P[:, 0] - middle), np.abs(P[:, 2] - np.mean(outline, 0)[1])
    near = (w > 1.5) & (height < 0.06) & (away > 0.025)
    tone = np.median(colour[near & (height < 0.03) & (away < 0.046)], 0)
    good = near & (amount < 0.1) & (np.abs(colour / (level[:, None] + 1) - tone / tone.sum()).max(1) < 0.05) & (level > 0.7 * tone.sum()) & (level < 1.3 * tone.sum())
    source, spot = np.nonzero(good)[0][::11], amount > 0.004
    dist, nearest = cKDTree(P[source]).query(P[spot], k=200, workers=5)
    share = 1 / (dist + 0.012) ** 2
    skin = (colour[source][nearest] * share[..., None]).sum(1) / share.sum(1, keepdims=True)
    colour[spot] += (skin - colour[spot]) * amount[spot, None]


def save_maps(label, hit, P, N, T, B, colour, detail, bumps, metal):
    pad = ndi.distance_transform_edt(~hit, return_distances=False, return_indices=True)

    def sheet(values):
        a = np.zeros((SIZE, SIZE) + values.shape[1:], np.float32)
        a[hit] = values
        return a[pad[0], pad[1]]

    tex = hp.grade(sheet(colour) / 255)
    hi, lo = tex.max(-1), tex.min(-1)
    sat = (hi - lo) / (hi + 1e-6)
    r, g, b = np.moveaxis(tex, -1, 0)
    hue = 60 * (g - b) / (hi - lo + 1e-6)
    h, s = metal["hue"], metal["sat"]
    step = pj.smoothstep
    gold = (hi == r) * step(h[0], h[1], hue) * (1 - step(h[2], h[3], hue)) * step(s[0], s[1], sat) * (1 - step(s[2], s[3], sat)) * step(0.16, 0.3, hi)
    gold = ndi.gaussian_filter(ndi.median_filter(gold, 5), 1.2)
    steel = np.zeros_like(gold)
    if metal.get("steel"):
        zones, hair, edge = metal["steel"]
        steel[hit] = hp.inside(P, zones) & ~hp.inside(P, hair)
        steel = ndi.gaussian_filter(ndi.median_filter(steel * (1 - step(edge[0], edge[1], sat)) * (1 - gold), 5), 1.2)
    lum = tex @ [0.3, 0.59, 0.11]
    fine = np.clip(ndi.gaussian_filter(lum, 0.8) - ndi.gaussian_filter(lum, 7), -0.18, 0.18) * (0.35 + 1.1 * gold)
    flat = sheet(np.stack([(detail * T).sum(1), (detail * B).sum(1), np.clip((detail * N).sum(1), 0.3, 1)], -1))
    flat[..., 0] -= 4.5 * (np.roll(fine, -1, 1) - np.roll(fine, 1, 1))
    flat[..., 1] += 4.5 * (np.roll(fine, -1, 0) - np.roll(fine, 1, 0))
    flat /= np.linalg.norm(flat, axis=2, keepdims=True)
    rough = 0.64 - metal["rough"] * gold - 0.24 * steel + 0.1 * (1 - step(0.05, 0.2, lum))
    lit = np.clip(tex ** (0.94 - 0.12 * gold[..., None]) * (1 + 0.16 * gold[..., None]), 0, 1)
    shade = sheet(np.clip(1 + 0.8 * np.minimum(bumps, 0), 0.4, 1))
    half = np.dstack([shade, rough, gold * metal["metal"] + 0.62 * steel]).reshape(SIZE // 2, 2, SIZE // 2, 2, 3).mean((1, 3))
    for kind, a in (("color", lit), ("normal", flat * 0.5 + 0.5), ("orm", half)):
        pj.save(HERE / "textures" / f"{label}_{kind}.png", a)


def body():
    data, _, _ = load(f"{NAME}_bake.npz")
    hit, P, N, T, B = rasterise(data, SIZE)
    total, weight = hp.project(P, N, [hp.register(v) for v in hp.VIEWS])
    known = weight > 0.02
    colour = np.zeros_like(P)
    colour[known] = total[known] / weight[known, None]
    fill(P, N, colour, known, hp.limb_of(P)[:, None])
    hp.fill_zones(P, N, colour, known, cfg.get("FILL_ZONES", []))
    for rule in cfg.get("CLONES", []):
        clone(P, N, colour, weight, *rule)
    if cfg.get("BARE"):
        bare(P, N, colour, cfg["BARE"])
    for rule in cfg.get("BODY_MEND", []):
        mend(P, N, colour, np.zeros(len(P), bool), *rule)
    for box, up, tone in cfg.get("INK", []):
        colour[hp.inside(P, [box]) & (N[:, 2] > up)] = tone
    if cfg.get("LINING"):
        boxes, tone = cfg["LINING"]
        lining = hp.inside(P, boxes) & (N[:, 1] < -0.12)
        folds = 1 + 0.12 * np.sin(P[lining, 0] * 210) + 0.05 * np.sin(P[lining, 2] * 37 + P[lining, 0] * 90)
        colour[lining] = np.array(tone, float) * folds[:, None]
    detail, bumps = surface(data, P, N)
    save_maps(NAME, hit, P, N, T, B, colour, detail, bumps, cfg["GOLD"])
    return f"{NAME} body: {100 * known.mean():.0f}% from art"


def head():
    HEAD = cfg["HEAD"]
    data, place, raw = load(f"{NAME}_head_bake.npz")
    hit, P, N, T, B = rasterise(data, SIZE)
    back = np.linalg.inv(place)
    Q = P @ back[:3, :3].T + back[:3, 3]
    close = close_up(raw)
    sharp = HERE / "ref" / "face_fine.png"
    art = np.asarray(Image.open(sharp if sharp.exists() else HERE / "ref" / "face.png").convert("RGB")).astype(float)
    if HEAD.get("calm"):
        art = calm(art, HEAD["calm"])
    times = art.shape[0] / Image.open(HERE / "ref" / "face.png").height
    safe = ndi.gaussian_filter(ndi.binary_erosion(close["view"]["mask"], iterations=4).astype(float), 1.5)
    turn = place[:3, :3] / np.cbrt(np.linalg.det(place[:3, :3]))

    def shoot(P, N):
        at, seen = spots(close, P @ back[:3, :3].T + back[:3, 3])
        at = pinned(close, at, P, N)
        inside = np.clip(ndi.map_coordinates(safe, [at[:, 1] * close["k"], at[:, 0] * close["k"]], order=1) * 2 - 1, 0, 1)
        return pj.sample(art, (at[:, 0] + 0.5) * times - 0.5, (at[:, 1] + 0.5) * times - 0.5), seen * inside * np.clip((-(N @ turn)[:, 1] - 0.06) / 0.45, 0, 1) ** 1.5 * 12

    front, w = shoot(P, N)
    if "twin" in HEAD:
        flip, axis = np.array([-1, 1, 1]), HEAD["twin"]
        other, w2 = shoot(P * flip + (2 * axis, 0, 0), N * flip)
        share = pj.smoothstep(-0.002, 0.01, P[:, 0] - axis)
        front, w = front * (1 - share)[:, None] + other * share[:, None], w * (1 - share) + w2 * share
    spot = P
    if HEAD.get("band"):
        depth, top, low, squash = HEAD["band"]
        crest, base, k = (np.interp(Q[:, 1], depth, a) for a in (top, low, squash))
        lift = np.where((Q[:, 2] < crest) & (Q[:, 2] > base), (crest - Q[:, 2]) * (1 - k), 0)
        spot = P + lift[:, None] * place[:3, 2]
    side, amount = hp.project(spot, N, [hp.register(v) for v in ("back", "left", "right") if v in hp.VIEWS])
    chest, share = hp.project(P, N, [hp.register("front")])
    below = 1 - pj.smoothstep(0.004, 0.022, P[:, 2] - np.interp(P[:, 0], *np.array(HEAD["collar"]).T))
    centre = cfg["JOINTS"]["head"]
    cheek = (P[:, 1] < HEAD.get("cheek_end", centre[1] - 0.01)) & (P[:, 2] < centre[2] + 0.17) & (P[:, 2] > centre[2] - 0.12)
    quiet = np.where(cheek, 0.02, 0.6)
    side, amount, w = side * quiet[:, None] + chest * below[:, None], amount * quiet + share * below, w * (1 - below)
    weight = w + amount
    known = weight > 0.02
    colour = np.zeros_like(P)
    colour[known] = (front * w[:, None] + side)[known] / weight[known, None]
    fill(P, N, colour, known)
    for rule in HEAD.get("mend", []):
        mend(P, N, colour, w > 1.5, *rule)
    for rule in HEAD.get("scrub", []):
        mend(P, N, colour, np.zeros(len(P), bool), *rule)
    if HEAD.get("eyes"):
        middle, apart, height, wide, tall, power = HEAD["eyes"]
        far = np.hypot((np.abs(P[:, 0] - middle) - apart) / wide, (P[:, 2] - height) / tall)
        share = ((1 - pj.smoothstep(0.7, 1.15, far)) * (P[:, 1] < centre[1]) * (N[:, 1] < 0))[:, None]
        colour += (np.clip((colour - 88) * power + 88, 4, 250) - colour) * share
    if HEAD.get("cheek"):
        cheeks(P, colour, w, HEAD["cheek"])
    detail, bumps = surface(data, P, N)
    for lo, hi, rounds in HEAD.get("soft", []):
        depth = np.min(np.minimum(P - lo, np.array(hi) - P), 1)
        keep = pj.smoothstep(0.0, 0.008, depth)[:, None]
        detail = detail * (1 - keep) + N * keep
        bumps = bumps * (1 - keep[:, 0])
    if HEAD.get("hair_line"):
        cap = Q[:, 2] > np.interp(Q[:, 1], *HEAD["hair_line"])
        angle = np.arctan2(Q[:, 0] - 0.06, Q[:, 1] - 0.1)
        strands = 0.5 * np.sin(angle * 90 + 6 * np.sin(Q[:, 2] * 9)) + 0.5 * np.sin(angle * 210 + 4 * np.sin(Q[:, 2] * 14))
        colour[cap] = (np.array([34, 28, 27.0]) * (1 + 0.35 * strands[:, None]))[cap]
    save_maps(f"{NAME}_head", hit, P, N, T, B, colour, detail, bumps, cfg["HEAD_GOLD"])
    return f"{NAME} head: {100 * known.mean():.0f}% from art"


def view():
    data, _, raw = load(f"{NAME}_head_bake.npz")
    normals = dict(np.load(WORK / f"{NAME}_head_bake.npz"))["high_no"]
    close = close_up(raw)
    at, seen = spots(close, raw)
    art = Image.open(HERE / "ref" / "face.png")
    zoom = 1000 / art.height * 0.6
    high, wide = int(art.height * zoom), int(art.width * zoom)
    ix, iy = np.round(at[:, 0] * zoom).astype(int), np.round(at[:, 1] * zoom).astype(int)
    ok = seen & (normals[:, 1] < -0.05) & (ix >= 0) & (iy >= 0) & (ix < wide) & (iy < high)
    light = np.clip(normals @ np.array([-0.45, -0.6, 0.66]), 0, 1) * 215 + 30
    order = np.nonzero(ok)[0][np.argsort(-raw[ok][:, 1])]
    out = np.full((high, wide), np.nan)
    out[iy[order], ix[order]] = light[order]
    pad = ndi.distance_transform_edt(np.isnan(out), return_distances=False, return_indices=True)
    Image.fromarray(ndi.median_filter(out[pad[0], pad[1]], 3).astype(np.uint8)).resize(art.size, Image.BICUBIC).save(WORK / f"{NAME}_sculpt.png")
    return "view saved"


def patch():
    data, _, _ = load(f"{NAME}_bake.npz")
    path = HERE / "textures" / f"{NAME}_color.png"
    sheet = np.asarray(Image.open(HERE / "ref" / "body_color.png").convert("RGB")).astype(float).copy()
    hit, P, N, _, _ = rasterise(data, sheet.shape[0])
    colour = sheet[hit]
    for rule in cfg["PATCH"]:
        mend(P, N, colour, np.zeros(len(P), bool), *rule)
    sheet[hit] = colour
    pj.save(path, sheet / 255)
    return "armour patched"


def tint_hands():
    tone = hp.grade(np.array(cfg["HAND_TONE"]) / 255) ** 0.94
    base = HERE.parent / "arjuna" / "textures"
    hand = np.asarray(Image.open(base / "hands_color.png").convert("RGB")) / 255
    pj.save(HERE / "textures" / "hands_color.png", (hand / np.median(hand.reshape(-1, 3), 0)) ** 0.85 * tone)
    return "hands tinted"


if __name__ == "__main__":
    jobs = {"body": body, "head": head, "view": view, "patch": patch}
    chosen = [jobs[a] for a in sys.argv[3:]] or [body, head]
    if "HAND_TONE" in cfg and body in chosen:
        chosen.append(tint_hands)
    with ProcessPoolExecutor(3) as pool:
        for j in [pool.submit(f) for f in chosen]:
            print(j.result(), flush=True)
