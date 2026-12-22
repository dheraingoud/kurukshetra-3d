# Projects a character's front, back, left and right art onto the mesh and writes colour, normal and ORM textures.
# Run with system Python after human_prepare.py: python human_paint.py <model folder> <work folder>
import pickle
import runpy
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

import projection as pj

SIZE = 2048
VIEWS = {"front": ((1, 0, 0), (0, -1, 0)), "back": ((-1, 0, 0), (0, 1, 0)), "left": ((0, 1, 0), (1, 0, 0)), "right": ((0, -1, 0), (-1, 0, 0))}
HERE = Path(sys.argv[1]).resolve()
cfg = runpy.run_path(HERE / "config.py")
VIEWS = {name: axes for name, axes in VIEWS.items() if (HERE / "ref" / f"{name}.png").exists()}
data = dict(np.load(Path(sys.argv[2]) / f"{cfg['NAME']}_bake.npz"))


def register(name):
    saved, art = Path(sys.argv[2]) / f"{cfg['NAME']}_{name}_view.pkl", HERE / "ref" / f"{name}.png"
    if saved.exists() and saved.stat().st_mtime > max(art.stat().st_mtime, (HERE / "config.py").stat().st_mtime):
        return pickle.loads(saved.read_bytes())
    result = measure(name)
    saved.write_bytes(pickle.dumps(result))
    return result


def measure(name):
    right, toward = (np.array(v, float) for v in VIEWS[name])
    small = np.asarray(Image.open(HERE / "ref" / f"{name}.png").convert("RGB")).astype(float)
    mask = pj.cut_out(small, **{"floor": small.shape[0] * 0.93, "floor_chroma": 30, **cfg.get("CUT", {})})
    view = {"right": right, "toward": toward, "mask": mask}
    points = data["high_co"]
    fit, before = (cfg["FIT"][name], 0) if name in cfg.get("FIT", {}) else pj.align(points[::2], view)
    shape = pj.silhouette(points, view, fit, mask.shape)
    dx, dy, after = pj.flex(shape, mask, limit=cfg.get("FLEX", 18))
    depth = pj.depth_buffer(points, view, fit, mask.shape)
    return name, view, fit, dx, dy, depth, f"{name}: overlap {before:.3f} -> {after:.3f}"


def on_arm(P, margin=1.0):
    near = np.zeros(len(P), bool)
    for n in "LR":
        a, b, c = (np.array(cfg["JOINTS"][f"{part}_{n}"]) for part in ("shoulder", "elbow", "wrist"))
        for p, q in ((a, b), (b, c), (c, c + (c - b) * 0.75)):
            t = np.clip((P - p) @ (q - p) / ((q - p) @ (q - p)), 0, 1)
            near |= np.linalg.norm(P - p - t[:, None] * (q - p), axis=1) < cfg["ARM_RADIUS"] * margin
    return near


def real_arm(P):
    wrist, elbow = (min(cfg["JOINTS"][f"{part}_{n}"][2] for n in "LR") for part in ("wrist", "elbow"))
    return (limb_of(P) != 0) & (P[:, 2] > wrist - 0.015) & (on_arm(P, 1.1) | (P[:, 2] > elbow - 0.01))


def project(P, N, registered):
    if "ARM_RADIUS" not in cfg:
        return gather(P, N, registered, "")
    total, weight = np.zeros((len(P), 3)), np.zeros(len(P))
    limb, high = limb_of(P) != 0, data["high_co"]
    trunk = high[(limb_of(high) == 0) | (high[:, 2] < 0.3)]
    total[limb], weight[limb] = gather(P[limb], N[limb], registered, "")
    bare = [(name, view, fit, dx, dy, pj.depth_buffer(trunk, view, fit, view["mask"].shape) if armless(name) else depth, note) for name, view, fit, dx, dy, depth, note in registered]
    total[~limb], weight[~limb] = gather(P[~limb], N[~limb], bare, "_body")
    return total, weight


def armless(name):
    return (HERE / "ref" / f"{name}_body.png").exists()


def gather(P, N, registered, kind):
    total, weight = np.zeros((len(P), 3)), np.zeros(len(P))
    for name, view, fit, dx, dy, depth, note in registered:
        print(note, flush=True)
        files = [HERE / "ref" / f"{name}{end}.png" for end in (kind or "_fine", "_fine", "")]
        fine = np.asarray(Image.open(next(f for f in files if f.exists())).convert("RGB")).astype(float)
        times = fine.shape[0] / view["mask"].shape[0]
        x, y, z = pj.to_image(P, view, fit)
        look = lambda grid, order=1: ndi.map_coordinates(grid, [y, x], order=order, mode="nearest")
        seen = z > look(depth, 0) - 0.016
        clear = z > look(ndi.maximum_filter(depth, 17), 0) - 0.075
        x2, y2 = x + look(dx), y + look(dy)
        if not kind and name in cfg.get("ARM_SHIFT", {}):
            side = {"front": np.sign(P[:, 0]), "back": -np.sign(P[:, 0])}.get(name, 1)
            x2 = x2 + side * np.interp(P[:, 2], *np.array(cfg["ARM_SHIFT"][name]).T)
        safe = ndi.gaussian_filter(ndi.binary_erosion(view["mask"], iterations=3).astype(float), 1.0)
        inside = np.clip(ndi.map_coordinates(safe, [y2, x2], order=1) * 2 - 1, 0, 1)
        facing = np.clip(N @ view["toward"], 0, 1)
        w = seen * clear * inside * np.clip((facing - 0.12) / 0.88, 0, 1) ** 3
        if name in ("front", "back"):
            w *= 1.6
        if name == "front":
            head = cfg["JOINTS"]["head"]
            w *= 1 + 9 * np.clip((P[:, 2] - head[2] + 0.06) / 0.03, 0, 1) * np.clip((head[1] - 0.03 - P[:, 1]) / 0.03, 0, 1)
        total += pj.sample(fine, (x2 + 0.5) * times - 0.5, (y2 + 0.5) * times - 0.5) * w[:, None]
        weight += w
    return total, weight


def limb_of(P):
    side = np.zeros(len(P))
    for tag, points in cfg["SEAMS"].items():
        sign = 1 if tag == "L" else -1
        x, z = np.array(points).T
        order = np.argsort(z)
        far = (P[:, 0] * sign > np.interp(P[:, 2], z[order], x[order] * sign)) & (P[:, 2] < z.max() + 0.03) & (P[:, 2] > z.min() - 0.4)
        side[far] = sign
    return side


def fill_zones(P, N, colour, known, zones):
    share = colour / (colour.sum(1, keepdims=True) + 1)
    for zone, tone in zones:
        tone = np.array(tone, float)
        cloth = tone[0] > tone[2] + 60
        fill = inside(P, [zone]) & (~known | (cloth & ((colour[:, 2] > 0.8 * colour[:, 0]) | (colour.sum(1) < 0.42 * tone.sum()))))
        alike = known & (np.abs(share - tone / tone.sum()).max(1) < 0.06) & (colour.sum(1) > 0.55 * tone.sum()) & (colour.sum(1) < 1.6 * tone.sum())
        source = np.nonzero(alike)[0][::7]
        if not fill.any():
            continue
        shade = 1 + 0.12 * N[fill, 2:3] - 0.1 * np.abs(N[fill, :1])
        flat = tone * shade
        if len(source) > 50:
            dist, near = cKDTree(P[source]).query(P[fill], k=60, workers=4)
            w = 1 / (dist + 0.01) ** 2
            local = (colour[source][near] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
            trust = np.clip(1.4 - dist[:, :1] / 0.2, 0, 1)
            flat = flat * (1 - trust) + local * trust
        colour[fill] = flat


def inside(P, boxes):
    return np.any([((P > lo) & (P < hi)).all(1) for lo, hi in boxes], 0)


def grade(tex):
    gamma, richer = cfg.get("GRADE", (1, 1))
    tex = np.clip(tex, 0, 1) ** gamma
    grey = (tex @ [0.3, 0.59, 0.11])[..., None]
    return np.clip(grey + (tex - grey) * richer, 0, 1)


def write_maps(hit, colour, label, metal):
    tex = np.zeros((SIZE, SIZE, 3))
    tex[hit] = colour
    pad = ndi.distance_transform_edt(~hit, return_distances=False, return_indices=True)
    tex = grade(tex[pad[0], pad[1]] / 255)
    hi, lo = tex.max(-1), tex.min(-1)
    sat = (hi - lo) / (hi + 1e-6)
    r, g, b = np.moveaxis(tex, -1, 0)
    hue = 60 * (g - b) / (hi - lo + 1e-6)
    h, s = metal["hue"], metal["sat"]
    gold = (hi == r) * pj.smoothstep(h[0], h[1], hue) * (1 - pj.smoothstep(h[2], h[3], hue)) * pj.smoothstep(s[0], s[1], sat) * (1 - pj.smoothstep(s[2], s[3], sat)) * pj.smoothstep(0.16, 0.3, hi)
    gold = ndi.gaussian_filter(ndi.median_filter(gold, 5), 1.2)
    lum = tex @ [0.3, 0.59, 0.11]
    detail = np.clip(ndi.gaussian_filter(lum, 0.8) - ndi.gaussian_filter(lum, 7), -0.18, 0.18)
    height = detail * (0.35 + 1.1 * gold)
    gx, gy = np.roll(height, -1, 1) - np.roll(height, 1, 1), np.roll(height, -1, 0) - np.roll(height, 1, 0)
    normal = np.dstack([-gx * 5, gy * 5, np.ones_like(gx)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    rough = 0.64 - metal["rough"] * gold + 0.14 * (1 - pj.smoothstep(0.05, 0.2, lum))
    lit = np.clip(tex ** (0.92 - 0.12 * gold[..., None]) * (1 + 0.18 * gold[..., None]), 0, 1)
    out = HERE / "textures"
    out.mkdir(exist_ok=True)
    pj.save(out / f"{label}_color.png", lit)
    pj.save(out / f"{label}_normal.png", normal * 0.5 + 0.5)
    pj.save(out / f"{label}_orm.png", np.dstack([np.ones_like(rough), rough, gold * metal["metal"]]))


def main():
    with ProcessPoolExecutor(5) as pool:
        grid = pool.submit(pj.rasterise, data, SIZE)
        registered = list(pool.map(register, VIEWS))
        pos, nor, hit = grid.result()
    P, N = pos[hit].astype(float), nor[hit].astype(float)
    total, weight = project(P, N, registered)
    known = weight > 0.02
    colour = np.zeros_like(P)
    colour[known] = total[known] / weight[known, None]
    print(f"covered by artwork: {100 * known.mean():.0f}%")
    key = np.c_[P * (1, 1, 2.2), N * 0.04, limb_of(P)[:, None] * 3]
    source = np.nonzero(known)[0][::7]
    dist, near = cKDTree(key[source]).query(key[~known], k=40, workers=4)
    nw = 1 / (dist + 0.004) ** 2.5
    colour[~known] = (colour[source][near] * nw[..., None]).sum(1) / nw.sum(1, keepdims=True)
    fill_zones(P, N, colour, known, cfg.get("FILL_ZONES", []))
    write_maps(hit, colour, cfg["NAME"], cfg["GOLD"])
    out = HERE / "textures"
    tone = grade(np.array(cfg["HAND_TONE"]) / 255) ** 0.92
    base = HERE.parent / "arjuna" / "textures"
    hand = np.asarray(Image.open(base / "hands_color.png").convert("RGB")) / 255
    pj.save(out / "hands_color.png", (hand / np.median(hand.reshape(-1, 3), 0)) ** 0.9 * tone)
    for kind in ("normal", "orm"):
        (out / f"hands_{kind}.png").write_bytes((base / f"hands_{kind}.png").read_bytes())


if __name__ == "__main__":
    main()
