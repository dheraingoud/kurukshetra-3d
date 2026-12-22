# Finds the scale, tilt and position that lay a separately generated head-and-shoulders shape onto a character's body.
# Run with system Python: python head_fit.py <model folder> <work folder>. Writes <name>_headfit.npz to the work folder.
import runpy
import sys
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

HERE, WORK = Path(sys.argv[1]).resolve(), Path(sys.argv[2])
cfg = runpy.run_path(HERE / "config.py")
name, head = cfg["NAME"], cfg["HEAD"]
raw = np.load(WORK / f"{name}_headraw.npy")
body = np.load(WORK / f"{name}_bake.npz")["high_co"]
body = body[(body[:, 2] > head["match"][0]) & (np.abs(body[:, 0]) < head["match"][1])]
lo, hi = np.array(head["use"]).T
part = raw[((raw > lo) & (raw < hi)).all(1)]
part = part[np.random.default_rng(3).choice(len(part), 9000, replace=False)]
tree = cKDTree(body)


def place(q, p):
    return np.exp(q[0]) * Rotation.from_euler("xyz", (q[1], q[2], q[3])).apply(p) + q[4:7]


q = np.array([np.log(head["scale"]), 0, 0, 0, *head["at"]])
for reach in (0.06, 0.04, 0.025, 0.018, 0.014, 0.012, 0.012, 0.012):
    here = place(q, part)
    dist, near = tree.query(here)
    good = dist < reach
    goal = body[near[good]]
    src = part[good]
    q = least_squares(lambda v: (place(v, src) - goal).ravel(), q, loss="soft_l1", f_scale=0.004).x
    print(f"reach {reach}: used {good.mean():.2f}, median gap {np.median(dist) * 1000:.1f} mm, scale {np.exp(q[0]):.4f}, tilt {np.degrees(q[1:4]).round(1)}, at {q[4:7].round(3)}")
np.savez(WORK / f"{name}_headfit.npz", scale=np.exp(q[0]), rotation=Rotation.from_euler("xyz", q[1:4]).as_matrix(), move=q[4:7])
