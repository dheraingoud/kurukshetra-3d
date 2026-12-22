# Generates the chariot PBR textures (base color, normal, occlusion-roughness-metal) into ../textures.
# Run with system Python: python textures.py
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "textures"
SHEET = HERE.parents[2] / "assets" / "chariot.png"
RNG = np.random.default_rng(18)


def blur(a, sx, sy=None):
    sy = sx if sy is None else sy
    fy = np.fft.fftfreq(a.shape[0])[:, None]
    fx = np.fft.rfftfreq(a.shape[1])[None, :]
    k = np.exp(-2 * np.pi**2 * ((fx * sx) ** 2 + (fy * sy) ** 2))
    return np.fft.irfft2(np.fft.rfft2(a) * k, s=a.shape)


def noise(shape, sx, sy=None):
    n = blur(RNG.standard_normal(shape), sx, sy)
    return (n - n.mean()) / n.std()


def fit(a, lo=1, hi=99):
    p, q = np.percentile(a, [lo, hi])
    return np.clip((a - p) / (q - p), 0, 1)


def stamp(h, x, y, rx, ry, ang, top):
    r = int(max(rx, ry)) + 2
    ix, iy = int(round(x)), int(round(y))
    gy, gx = np.mgrid[iy - r : iy + r + 1, ix - r : ix + r + 1]
    dx, dy = gx - x, gy - y
    c, s = np.cos(ang), np.sin(ang)
    d = ((dx * c + dy * s) / rx) ** 2 + ((-dx * s + dy * c) / ry) ** 2
    v = top * np.sqrt(np.clip(1 - d, 0, 1))
    yy, xx = gy % h.shape[0], gx % h.shape[1]
    h[yy, xx] = np.maximum(h[yy, xx], v)


def stroke(h, pts, w0, w1, top):
    pts = np.asarray(pts, float)
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    for s in np.arange(0, seg[-1], 2.0):
        t = s / seg[-1]
        w = w0 + (w1 - w0) * t
        x, y = np.interp(s, seg, pts[:, 0]), np.interp(s, seg, pts[:, 1])
        stamp(h, x, y, w, w, 0, top * (0.75 + 0.25 * w / max(w0, w1)))


def leaf(h, x, y, ang, size, top, curl=0.6):
    n = 22
    for k in range(n):
        t = k / (n - 1)
        a = ang + curl * t
        x += np.cos(a) * size * 1.35 / n
        y += np.sin(a) * size * 1.35 / n
        w = size * 0.3 * np.sin(np.pi * (0.12 + 0.86 * t)) ** 0.8
        px, py = -np.sin(a), np.cos(a)
        for side in (-1, 1):
            stamp(h, x + side * px * w * 0.5, y + side * py * w * 0.5, size * 0.1, max(w * 0.52, 1.5), a + side * 0.5, top * (0.95 - 0.3 * t))


def rosette(h, x, y, r, top, petals=6):
    for k in range(petals):
        a = 2 * np.pi * k / petals
        stamp(h, x + np.cos(a) * r * 0.6, y + np.sin(a) * r * 0.6, r * 0.42, r * 0.27, a, top * 0.85)
    stamp(h, x, y, r * 0.3, r * 0.3, 0, top)


def scroll(h, cx, cy, r, start, spin, w, top, turns=1.35):
    th = np.linspace(0, turns * 2 * np.pi, 90)
    rad = r * (1 - 0.72 * (th / th[-1]) ** 0.85)
    a = start + spin * th
    stroke(h, np.c_[cx + rad * np.cos(a), cy + rad * np.sin(a)], w, w * 0.55, top)
    for k in range(9):
        i = int(4 + k * 6.2)
        out = a[i] + spin * 0.75
        x, y = cx + (rad[i] + w * 0.6) * np.cos(a[i]), cy + (rad[i] + w * 0.6) * np.sin(a[i])
        leaf(h, x, y, out, r * 0.36, top * 0.8, curl=spin * 0.9)
    rosette(h, cx, cy, r * 0.27, top)


def rinceau(h, x0, x1, cy, amp, periods, r, w, top):
    n = periods * 2
    step = (x1 - x0) / n
    xs = np.linspace(x0, x1, 80 * periods)
    stroke(h, np.c_[xs, cy + amp * np.cos((xs - x0) / step * np.pi)], w, w, top * 0.9)
    for k in range(n):
        s = -1 if k % 2 else 1
        x, y = x0 + k * step, cy - s * amp * 0.3
        t = np.linspace(0, 1, 24)
        vine = cy + s * amp * np.cos(0.62 * np.pi)
        stroke(h, np.c_[x + step * 0.62 + (r - step * 0.62) * t**0.6, vine + (y - vine) * t], w, w * 0.8, top * 0.9)
        scroll(h, x, y, r, 0, -s, w * 0.8, top)
        leaf(h, x + step * 0.5, cy + s * amp * 0.55, s * 1.2, r * 0.75, top * 0.85, -s * 0.9)
        leaf(h, x + step * 0.5, cy - s * amp * 0.55, -s * 1.2 + np.pi, r * 0.75, top * 0.85, -s * 0.9)


def carved(n=1024):
    h = np.zeros((n, n))
    c = n / 4
    for i in range(2):
        for j in range(2):
            s = 1 if (i + j) % 2 else -1
            cx, cy = c + i * n / 2, c + j * n / 2
            r = n * 0.172
            scroll(h, cx, cy, r, np.pi / 4, s, n * 0.02, 1.0, 1.5)
            qx, qy = cx + n * 0.25, cy + n * 0.25
            t = np.linspace(0, 1, 30)
            sx, sy = cx + r * np.cos(np.pi / 4), cy + r * np.sin(np.pi / 4)
            bow = np.sin(t * np.pi) * n * 0.018 * s
            stroke(h, np.c_[qx + (sx - qx) * t - bow, qy + (sy - qy) * t + bow], n * 0.024, n * 0.02, 1.0)
            for a in np.linspace(0, 2 * np.pi, 9)[:-1] + np.pi / 8:
                leaf(h, qx + n * 0.03 * np.cos(a), qy + n * 0.03 * np.sin(a), a, n * 0.078, 0.85, s * 0.7)
            for a in (np.pi / 2, np.pi):
                leaf(h, cx + n * 0.2 * np.cos(a), cy + n * 0.2 * np.sin(a), a + s * 1.3, n * 0.075, 0.8, -s)
            rosette(h, qx, qy, n * 0.046, 1.0, 8)
    ground = 0.07 * fit(noise((n, n), 2.2))
    return np.maximum(h, ground)


def trim():
    w = 2048
    rows = []
    a = np.zeros((384, w))
    rinceau(a, 0, w, 192, 118, 4, 84, 13, 1.0)
    a = np.maximum(a, 0.07 * fit(noise(a.shape, 2.2)))
    for y in (18, 366):
        a[y - 14 : y + 14] = 0.35
        for k in range(64):
            stamp(a, k * w / 64 + 16, y, 13, 11, 0, 1.0)
    rows.append(a)
    b = np.full((192, w), 0.12)
    for k in range(16):
        x = (k + 0.5) * w / 16
        for dx in (-64, 0):
            for t in np.linspace(0, 1, 40):
                ww = 54 * np.sin(np.pi * (0.32 + 0.68 * t)) ** 0.8 * (0.8 if dx else 1)
                stamp(b, x + dx, 160 - 128 * t, ww, 14, 0, 0.62 if dx else 0.9)
        stamp(b, x, 120, 17, 34, 0, 1.0)
    b[172:] = 0.8
    b[:14] = 0.8
    rows.append(b)
    c = np.full((128, w), 0.15)
    for k in range(32):
        x = (k + 0.5) * w / 32
        stamp(c, x, 64, 24, 36, 0, 1.0)
        stamp(c, x + 32, 64, 7, 40, 0, 0.8)
    c[:14] = 0.8
    c[-14:] = 0.8
    rows.append(c)
    d = 0.8 + 0.02 * noise((320, w), 30) + 0.006 * noise((320, w), 6, 1)
    rows.append(d)
    return np.vstack(rows)


def normal(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-gx, gy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def save(name, a):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / name)


def ramp(t, stops):
    p = [s[0] for s in stops]
    return np.dstack([np.interp(t, p, [s[1][k] / 255 for s in stops]) for k in range(3)])


def gold(name, h):
    h = blur(h, 1.1)
    hollow = np.clip((blur(h, 14) - h) * 1.6, 0, 1)
    lift = np.clip(h, 0, 1)
    wear = fit(noise(h.shape, 40) + 0.6 * noise(h.shape, 9))
    tone = np.clip(lift * 0.85 + 0.15 * wear - hollow * 0.35, 0, 1)
    color = ramp(tone, [(0, (146, 98, 42)), (0.3, (180, 126, 56)), (0.65, (212, 160, 78)), (1, (240, 196, 110))])
    ao = np.clip(1 - hollow * 0.7, 0.35, 1)
    rough = np.clip(0.58 - 0.26 * lift + 0.12 * wear + 0.25 * hollow, 0.22, 0.85)
    metal = np.clip(0.86 + 0.3 * lift, 0, 1)
    save(f"{name}_color.png", color)
    save(f"{name}_normal.png", normal(h, 9))
    save(f"{name}_orm.png", np.dstack([ao, rough, metal]))


def wood(n=1024):
    warp = noise((n, n), 160, 40) * 14
    yy, xx = np.mgrid[0:n, 0:n]
    base = noise((n, n), 220, 3.2)
    fine = noise((n, n), 60, 0.8)
    src = (yy + warp).astype(int) % n
    grain = fit(base[src, xx] + 0.45 * fine[src, xx])
    pores = np.clip(noise((n, n), 26, 0.7) - 1.5, 0, 1)
    tone = np.clip(grain - 0.5 * pores, 0, 1)
    color = ramp(tone, [(0, (44, 22, 14)), (0.45, (88, 47, 30)), (1, (134, 80, 52))])
    save("wood_color.png", color)
    save("wood_normal.png", normal(blur(tone, 0.8), 2.2))
    save("wood_orm.png", np.dstack([np.clip(1 - pores * 0.5, 0, 1), 0.72 - 0.2 * tone, np.zeros((n, n))]))


def silk(motif):
    n = 512
    m = np.asarray(Image.fromarray((motif * 255).astype(np.uint8)).resize((n, n), 3)) / 255
    m = np.clip((m - 0.3) * 3, 0, 1)
    yy, xx = np.mgrid[0:n, 0:n]
    weave = 0.5 + 0.25 * np.sin(xx * np.pi / 2) + 0.25 * np.sin(yy * np.pi / 2)
    cloth = ramp(fit(noise((n, n), 30)), [(0, (92, 12, 22)), (1, (128, 22, 34))])
    thread = np.array([176, 122, 58]) / 255
    save("silk_color.png", cloth * (1 - 0.55 * m[..., None]) + thread * 0.55 * m[..., None])
    save("silk_normal.png", normal(0.25 * weave + m, 1.6))
    save("silk_orm.png", np.dstack([np.ones((n, n)), 0.78 - 0.25 * m, 0.45 * m]))


def flag():
    w, h = 1024, 768
    im = Image.open(SHEET).convert("RGB")
    k = im.width / 2576
    fig = im.crop([int(v * k) for v in (2262, 1108, 2400, 1240)]).resize((966, 924), Image.LANCZOS)
    f = np.asarray(fig).astype(float) / 255
    mask = np.clip((f[..., 1] - 0.33 * f[..., 0] - 0.06) * 7, 0, 1)
    mask = np.clip((blur(mask, 3) - 0.42) * 6, 0, 1)
    gy, gx = np.mgrid[0:924, 0:966]
    gx, gy = gx / 966, gy / 924
    keep = (gx > 0.05) & (gx < 0.72) & (gy > 0.02) & (gy < 0.895) & ~((gy < 0.15) & (gx > 0.43))
    keep &= ~((gx < 0.115) & (gy > 0.56)) & ~((gx < 0.075) & (gy > 0.3))
    mask = mask * keep
    lum = np.clip(blur(f.mean(2), 1.5) * 1.5, 0, 1)
    s = 0.62
    size = (int(966 * s), int(924 * s))
    mask = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).resize(size, 3)) / 255
    lum = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).resize(size, 3)) / 255
    gold_mask = np.zeros((h, w))
    shade = np.ones((h, w))
    x0, y0 = 130, 96
    gold_mask[y0 : y0 + size[1], x0 : x0 + size[0]] = np.clip(mask, 0, 1)
    shade[y0 : y0 + size[1], x0 : x0 + size[0]] = lum
    border = np.zeros((h, w))
    for y in (30, h - 30):
        border[y - 26 : y + 26] = 0.6
        for i in range(32):
            rosette(border, i * 32 + 16, y, 15, 1.0, 5)
    border[:, :44] = np.maximum(border[:, :44], 0.6)
    yy, xx = np.mgrid[0:h, 0:w]
    cut = (xx / w - 0.62) / 0.38
    for side in (-1, 1):
        edge = h * (0.5 + side * 0.45 * cut)
        border = np.maximum(border, 0.6 * ((cut > -0.04) & (np.abs(yy - edge) < 34)))
    g = np.maximum(gold_mask, np.clip(border, 0, 1))
    cloth = ramp(fit(noise((h, w), 50)), [(0, (118, 14, 26)), (1, (158, 26, 40))])
    thread = ramp(np.clip(shade * (0.55 + 0.45 * np.where(border > 0, border, 1)), 0, 1), [(0, (92, 56, 20)), (0.5, (176, 122, 48)), (1, (240, 196, 108))])
    save("flag_color.png", cloth * (1 - g[..., None]) + thread * g[..., None])
    save("flag_normal.png", normal(blur(g * (0.6 + 0.4 * shade), 1.2), 3))
    save("flag_orm.png", np.dstack([np.ones((h, w)), 0.8 - 0.35 * g, 0.55 * g]))


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    motif = carved()
    gold("gold_carved", motif)
    gold("gold_trim", trim())
    wood()
    silk(motif)
    flag()
    print(sorted(p.name for p in OUT.iterdir()))
