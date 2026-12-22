# Paints clean, aligned skin for a character's face from measured landmarks: tone, brows, lips, forehead mark, eye shading.
# Also paints the eyeball and the eyelid sheets, so lids and face always match.
import numpy as np

from projection import smoothstep


def bump(t, w):
    return np.exp(-((t / w) ** 2))


def mix(colour, tone, amount):
    return colour + (np.asarray(tone, float) - colour) * np.clip(amount, 0, 1)[:, None]


def wobble(P, scale, seed):
    r = np.random.default_rng(seed)
    return sum(np.sin(P @ (r.normal(size=3) * scale) + r.uniform(0, 7)) for _ in range(8)) / 2.8


def skin(P, N, face):
    tone = np.array(face["tone"], float)
    x, z = P[:, 0] - face["middle"], P[:, 2]
    side = np.abs(x)
    front = smoothstep(0.0, 0.03, face["front"] - P[:, 1])
    colour = np.repeat(tone[None], len(P), 0) * (1 + 0.022 * wobble(P, 55, 1) + 0.014 * wobble(P, 210, 2))[:, None]
    ez, half = face["eye_z"], face["eye_gap"] / 2
    w, up, low, _ = face["eye"]
    warm = np.array(face["blush"], float)
    colour = mix(colour, warm, front * 0.30 * bump(side - half - 0.004, 0.016) * bump(z - (ez - 0.028), 0.014))
    colour = mix(colour, warm, front * 0.22 * bump(x, 0.009) * bump(z - face["nose_z"], 0.008))
    colour *= (1 + 0.09 * N[:, 2] - 0.05 * np.abs(N[:, 0]))[:, None]
    middle = face["eye_z"] - 0.030
    hollow = bump(side - half - 0.020, 0.012) * bump(z - middle + 0.014, 0.016)
    ridge = np.maximum(bump(x, 0.0045) * smoothstep(face["nose_z"], face["nose_z"] + 0.01, z) * (1 - smoothstep(ez, ez + 0.02, z)), 0.8 * bump(x, 0.02) * bump(z - ez - 0.036, 0.013))
    ridge = np.maximum(ridge, 0.7 * bump(side - half - 0.006, 0.012) * bump(z - middle - 0.006, 0.006))
    colour *= (1 + front * (0.13 * ridge - 0.15 * hollow))[:, None]
    shade = tone * 0.52
    socket = np.hypot((side - half) / (w * 1.5), (z - ez - 0.002) / (up * 1.9))
    colour = mix(colour, shade, front * 0.50 * (1 - smoothstep(0.62, 1.15, socket)))
    lid_line = z - (ez + up * 1.35 - 0.0028 * ((side - half) / w) ** 2)
    colour = mix(colour, shade * 0.8, front * 0.45 * bump(lid_line, 0.0009) * (1 - smoothstep(0.85, 1.1, np.abs(side - half) / w)))
    b = face["brow"]
    t = (side - b["from"]) / (b["to"] - b["from"])
    line = np.interp(t, [p[0] for p in b["curve"]], [p[1] for p in b["curve"]])
    line = np.where(t < 1, line, line)
    thick = b["thick"] * np.interp(t, (0, 0.12, 0.45, 1), (0.75, 1.0, 0.92, 0.15))
    hairs = 0.86 + 0.14 * np.sin((z * 900 + side * 1500 * (0.4 + np.clip(t, 0, 1))) * 1.0)
    brow = (1 - smoothstep(0.62, 1.05, np.abs(z - line) / thick)) * smoothstep(-0.03, 0.07, t) * (1 - smoothstep(0.95, 1.02, t))
    colour = mix(colour, face["hair"], front * brow * hairs * 0.96)
    m = face["mouth"]
    u = x / m["half"]
    seam = m["z"] + m["smile"] * np.abs(u) ** 2.2 - 0.0006 * bump(u, 0.18)
    body = np.clip(1 - np.abs(u) ** 2.4, 0, 1)
    upper = m["upper"] * body**0.75 * (1 - 0.24 * bump(u, 0.13)) * (1 + 0.1 * bump(np.abs(u) - 0.24, 0.12))
    lower = m["lower"] * body**0.62
    over, under = z - seam, seam - z
    lip = np.where(over > 0, 1 - smoothstep(0.86, 1.06, over / (upper + 1e-5)), 1 - smoothstep(0.86, 1.06, under / (lower + 1e-5))) * (np.abs(u) < 1)
    colour = mix(colour, face["lip"], front * lip * np.where(over > 0, 0.95, 0.86))
    colour = mix(colour, np.array(face["lip"]) * 1.25 + 14, front * 0.35 * lip * bump(under - lower * 0.42, lower.max() * 0.22) * bump(u, 0.45))
    colour = mix(colour, np.array(face["lip"]) * 0.28, front * bump(z - seam, 0.0007) * (np.abs(u) < 1.02) * 0.92)
    n = face["nostril"]
    hole = np.hypot((side - n[0]) / n[2], (P[:, 1] - n[1]) / (n[2] * 1.5))
    colour = mix(colour, tone * 0.2, (1 - smoothstep(0.6, 1.1, hole)) * smoothstep(0.55, 0.85, -N[:, 2]) * (np.abs(z - face["nose_z"] + 0.008) < 0.01) * 0.9)
    k = face.get("mark")
    if k:
        arm = bump(side - k["half"] * (0.86 + 0.14 * smoothstep(k["low"], k["high"], z)), 0.00125) * smoothstep(k["low"] - 0.001, k["low"] + 0.001, z) * (1 - smoothstep(k["high"], k["high"] + 0.002, z))
        foot = bump(z - k["low"] + 0.0016 * (1 - (side / k["half"]) ** 2), 0.0012) * (side < k["half"])
        colour = mix(colour, (236, 230, 214), front * np.maximum(arm, foot) * 0.97)
        drop = (1 - smoothstep(0.7, 1.1, side / (0.0016 + 0.0010 * smoothstep(k["high"], k["low"], z)))) * smoothstep(k["low"] + 0.002, k["low"] + 0.004, z) * (1 - smoothstep(k["low"] + 0.017, k["low"] + 0.022, z))
        colour = mix(colour, (168, 22, 26), front * drop)
    return np.clip(colour, 0, 255)


def eyeball(size, width, iris=(74, 40, 20)):
    yy, xx = np.mgrid[0:size, 0:size]
    a, b = (xx / size - 0.5) * 2.4 * width, (0.5 - yy / size) * 2.4 * width
    r, q = np.hypot(a, b), np.arctan2(b, a)
    big = width * 0.44
    white = np.array([204, 199, 196.0]) * (1 - 0.34 * np.clip(np.abs(a) / width, 0, 1)[..., None] ** 2.4 * np.array([0.7, 1.0, 1.0]))
    white *= (1 - 0.32 * smoothstep(0.0, width * 0.5, b))[..., None]
    fibres = 0.78 + 0.22 * np.sin(q * 46 + 3 * np.sin(q * 9)) * np.sin(q * 17 + 1)
    colour = np.array(iris, float) * (fibres * (0.75 + 0.95 * smoothstep(0.3 * big, 0.85 * big, r)))[..., None]
    colour *= (1 - 0.8 * smoothstep(0.82 * big, 1.0 * big, r))[..., None]
    colour *= (1 - 0.45 * smoothstep(-0.2 * big, big, b))[..., None]
    pupil = 1 - smoothstep(0.38 * big, 0.46 * big, r)
    colour *= (1 - 0.94 * pupil)[..., None]
    inside = (1 - smoothstep(0.96 * big, 1.05 * big, r))[..., None]
    out = white * (1 - inside) + colour * inside
    for cx, cy, w, k in ((-0.3, 0.42, 0.17, 1.0), (0.34, -0.38, 0.09, 0.45)):
        glint = (1 - smoothstep(0.6, 1.0, np.hypot(a / big - cx, b / big - cy) / w))[..., None] * k
        out = out * (1 - glint) + 250 * glint
    return out / 255
