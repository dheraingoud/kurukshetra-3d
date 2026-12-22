# Defines the left hand skeleton in hand space (x to fingertips, y to thumb, z to palm) and sculpts its surface.
# Run with a Python that has scikit-image: python hand_shape.py <work folder>; writes hand_shape.npz there.
import sys
from pathlib import Path

import numpy as np

FINGERS = {
    "index": ((0.095, 0.0325, 0.000), 4.0, (0.046, 0.027, 0.023), (0.0114, 0.0106, 0.0098, 0.0084)),
    "middle": ((0.099, 0.0100, -0.003), 0.8, (0.051, 0.031, 0.024), (0.0116, 0.0108, 0.0100, 0.0086)),
    "ring": ((0.093, -0.0128, -0.001), -2.8, (0.047, 0.029, 0.024), (0.0110, 0.0102, 0.0094, 0.0081)),
    "pinky": ((0.084, -0.0342, 0.003), -7.0, (0.037, 0.023, 0.021), (0.0098, 0.0089, 0.0082, 0.0071)),
}
THUMB = ((0.020, 0.024, 0.012), (0.060, 0.050, 0.022), (0.091, 0.062, 0.027), (0.119, 0.068, 0.030))
THUMB_R = (0.0160, 0.0134, 0.0122, 0.0100)
REST_CURL = (10, 14, 9)


def chains():
    out = {}
    for name, (base, splay, lengths, radii) in FINGERS.items():
        p, pts, bend = np.array(base), [np.array(base)], 0
        for length, curl in zip(lengths, REST_CURL):
            bend += np.radians(curl)
            a = np.radians(splay)
            p = p + length * np.array([np.cos(a) * np.cos(bend), np.sin(a) * np.cos(bend), np.sin(bend)])
            pts.append(p)
        out[name] = (np.array(pts), radii)
    out["thumb"] = (np.array(THUMB), THUMB_R)
    return out


def cone(q, a, b, ra, rb, flat=None):
    d = b - a
    t = np.clip(((q - a) @ d) / (d @ d), 0, 1)
    v = q - a - t[..., None] * d
    if flat is not None:
        v = v / flat
    return np.linalg.norm(v, axis=-1) - (ra + (rb - ra) * t)


def blob(q, c, r):
    k = (q - np.array(c)) / np.array(r)
    n = np.linalg.norm(k, axis=-1)
    return (n - 1) * min(r)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def field(q):
    c = chains()
    flat = np.array([1, 1.3, 0.94])
    wrist = cone(q, np.array([-0.05, -0.001, 0]), np.array([0.012, 0.0, 0.001]), 0.0255, 0.0245, flat)
    palm = wrist
    for name in FINGERS:
        base = c[name][0][0]
        palm = smin(palm, cone(q, np.array([0.004, base[1] * 0.5, 0.0]), base + (-0.006, 0, 0.002), 0.0175, 0.0128), 0.012)
    palm = smin(palm, blob(q, (0.050, 0.026, 0.013), (0.036, 0.016, 0.0135)), 0.012)
    palm = smin(palm, blob(q, (0.044, -0.025, 0.010), (0.038, 0.013, 0.0135)), 0.010)
    palm = -smin(-palm, blob(q, (0.066, 0.000, 0.031), (0.030, 0.020, 0.0155)), 0.010)
    out = palm
    digits = None
    for name, (pts, r) in c.items():
        d = None
        for i in range(3):
            part = cone(q, pts[i], pts[i + 1] - (0 if i < 2 else 1) * r[3] * (pts[3] - pts[2]) / np.linalg.norm(pts[3] - pts[2]), r[i], r[i + 1])
            d = part if d is None else smin(d, part, 0.0025)
            if i:
                axis = pts[i + 1] - pts[i - 1]
                up = np.cross(axis, (0, 1, 0) if name != "thumb" else (0.4, -0.5, 0.75))
                up = up / np.linalg.norm(up)
                up = -up if up[2] > 0 else up
                d = smin(d, np.linalg.norm(q - pts[i] - up * r[i] * 0.16, axis=-1) - r[i] * 0.93, 0.004)
        if name != "thumb":
            pad = pts[2] * 0.35 + pts[3] * 0.65
            d = smin(d, np.linalg.norm(q - pad - np.array([0, 0, 0.0012]), axis=-1) - r[3] * 1.0, 0.005)
            d = smin(d, np.linalg.norm(q - pts[0] - np.array([-0.001, 0, -0.0035]), axis=-1) - 0.0092, 0.006)
        digits = d if digits is None else np.minimum(digits, d)
        out = smin(out, d, 0.009 if name == "thumb" else 0.0055)
    return out


def main(folder):
    from skimage.measure import marching_cubes

    step = 0.0015
    lo, hi = np.array([-0.048, -0.066, -0.036]), np.array([0.215, 0.090, 0.075])
    axes = [np.arange(a, b, step) for a, b in zip(lo, hi)]
    grid = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    volume = np.concatenate([field(s) for s in np.array_split(grid, 24)])
    volume[0] = np.maximum(volume[0], step)
    v, f, _, _ = marching_cubes(volume, 0, spacing=(step,) * 3)
    np.savez(Path(folder) / "hand_shape.npz", v=v + lo, f=f)
    print("verts", len(v), "faces", len(f), "length", round(float((v + lo)[:, 0].max()), 4))


if __name__ == "__main__":
    main(sys.argv[1])
