# Paints the detailed head: the face close-up projected straight on, with side and back views filling the rest.
# Run with system Python after head_build.py: python head_paint.py <model folder> <work folder>
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

import human_paint as hp
import projection as pj

HERE, WORK, cfg = hp.HERE, Path(sys.argv[2]), hp.cfg
NAME, HEAD = cfg["NAME"], cfg["HEAD"]
data = dict(np.load(WORK / f"{NAME}_head_bake.npz"))
place = data.pop("place")
raw = np.load(WORK / f"{NAME}_headraw.npy")


def close_up():
    art = Image.open(HERE / "ref" / "face.png").convert("RGB")
    k = 1000 / art.height
    small = np.asarray(art.resize((int(art.width * k), 1000), Image.LANCZOS)).astype(float)
    mask = pj.cut_out(small, floor=None, **HEAD.get("face_cut", {}))
    view = {"right": np.array([1.0, 0, 0]), "toward": np.array([0, -1.0, 0]), "mask": mask}
    fit, before = pj.align(raw[::3], view)
    shape = pj.silhouette(raw, view, fit, mask.shape)
    dx, dy, after = pj.flex(shape, mask, limit=HEAD.get("flex", 14))
    return view, fit, dx, dy, pj.depth_buffer(raw, view, fit, mask.shape), f"face: overlap {before:.3f} -> {after:.3f}", k


def main():
    with ProcessPoolExecutor(5) as pool:
        grid = pool.submit(pj.rasterise, data, hp.SIZE)
        face = pool.submit(close_up)
        bodies = [pool.submit(hp.register, v) for v in ("front", "back", "left", "right")]
        pos, nor, hit = grid.result()
        view, fit, dx, dy, depth, note, k = face.result()
        bodies = [b.result() for b in bodies]
    print(note)
    P, N = pos[hit].astype(float), nor[hit].astype(float)
    turn = place[:3, :3] / np.cbrt(np.linalg.det(place[:3, :3]))
    inside_out = np.linalg.inv(place)
    Q, M = P @ inside_out[:3, :3].T + inside_out[:3, 3], N @ turn
    art = np.asarray(Image.open(HERE / "ref" / "face.png").convert("RGB")).astype(float)
    x, y, z = pj.to_image(Q, view, fit)
    look = lambda g, order=1: ndi.map_coordinates(g, [y, x], order=order, mode="nearest")
    seen = z > look(depth, 0) - 0.05
    x2, y2 = x + look(dx), y + look(dy)
    safe = ndi.gaussian_filter(ndi.binary_erosion(view["mask"], iterations=4).astype(float), 1.5)
    inside = np.clip(ndi.map_coordinates(safe, [y2, x2], order=1) * 2 - 1, 0, 1)
    facing = np.clip(-M[:, 1], 0, 1)
    w = seen * inside * np.clip((facing - 0.06) / 0.5, 0, 1) ** 1.5 * 12
    front = pj.sample(art, (x2 + 0.5) / k - 0.5, (y2 + 0.5) / k - 0.5)
    side, amount = hp.project(P, N, bodies[1:])
    chest, share = hp.project(P, N, bodies[:1])
    below = (P[:, 2] < HEAD["body_below"][0]) & (np.abs(P[:, 0]) > HEAD["body_below"][1])
    side, amount, w = side + chest * below[:, None], amount + share * below, w * ~below
    skin = (P[:, 1] < HEAD["skin"][0]) & (P[:, 2] < HEAD["skin"][1])
    amount *= np.where(skin, 0.15, 1)
    weight = w + amount * 0.6
    known = weight > 0.02
    colour = np.zeros_like(P)
    colour[known] = (front * w[:, None] + side * (0.6 * np.where(skin, 0.15, 1))[:, None])[known] / weight[known, None]
    print(f"head covered: {100 * known.mean():.0f}%")
    key = np.c_[P, N * 0.02]
    source = np.nonzero(known)[0][::7]
    dist, near = cKDTree(key[source]).query(key[~known], k=16, workers=4)
    nw = 1 / (dist + 0.002) ** 2.5
    colour[~known] = (colour[source][near] * nw[..., None]).sum(1) / nw.sum(1, keepdims=True)
    hp.fill_zones(P, N, colour, w > 0.6, cfg.get("HEAD_ZONES", []))
    hair = hp.inside(Q, HEAD["hair"])
    angle = np.arctan2(Q[:, 0] - 0.06, Q[:, 1] - 0.1)
    strands = np.sin(angle * 90 + 6 * np.sin(Q[:, 2] * 9 + angle * 5)) * 0.5 + np.sin(angle * 210 + 4 * np.sin(Q[:, 2] * 14)) * 0.5
    colour[hair] = (np.array(HEAD["hair_tone"]) * (1 + 0.45 * strands[:, None]))[hair]
    hp.write_maps(hit, colour, f"{NAME}_head", cfg["HEAD_GOLD"])


if __name__ == "__main__":
    main()
