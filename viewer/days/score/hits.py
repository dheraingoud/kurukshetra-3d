# Makes the battle sounds of the film with band.py: bowstrings, arrows in flight and landing, steel, maces, conch and one blast for every element.
# Run from viewer/: python days/score/hits.py. Writes days/score/hits/*.mp3; numbered names are takes of the same sound.
import subprocess
from pathlib import Path

import numpy as np
from band import RATE, add, band, bell, brass, choir, clock, conch, cymbal, drum, hall, rng, stereo

HERE = Path(__file__).resolve().parent / "hits"


def noise(t):
    return rng.normal(size=len(t))


def sweep(t, start, end, fall):
    return np.sin(2 * np.pi * np.cumsum(end + (start - end) * np.exp(-t / fall)) / RATE)


def moving(x, f, q=2.2):
    out, step = np.zeros(len(x)), 512
    window = np.hanning(step * 2)
    for i in range(0, len(x) - step * 2, step):
        c = f[i + step]
        out[i : i + step * 2] += band(x[max(0, i - 800) : i + step * 2], max(40, c / q**0.5), min(20000, c * q**0.5))[-step * 2 :] * window
    return out


def twang(note):
    t = clock(0.9)
    f = note * (1 + 0.09 * np.exp(-t / 0.03))
    string = sum(np.sin(2 * np.pi * np.cumsum(f * k * (1 + 0.0004 * k * k)) / RATE + k) * np.exp(-t * (7 + 3.2 * k)) / k**0.7 for k in range(1, 14))
    snap = band(noise(t), 1800, 9000) * np.exp(-t / 0.006) * 2.2 + sweep(t, 190, 85, 0.02) * np.exp(-t / 0.05) * 1.6
    rush = band(noise(t), 1200, 6000) * np.exp(-(((t - 0.07) / 0.05) ** 2)) * 0.7
    return stereo(np.tanh((string * 0.5 + snap + rush) * 0.9)) + 0


def whoosh(long, high):
    t = clock(long)
    k = t / long
    near = np.exp(-(((k - 0.45) / 0.16) ** 2))
    air = moving(noise(t), 500 + high * near) * near
    whistle = np.sin(2 * np.pi * np.cumsum(high * (1.12 - 0.3 * k + 0.012 * np.sin(2 * np.pi * 38 * t))) / RATE) * near**2 * 0.12
    x, side = air * 2 + whistle, -0.85 + 1.7 * k
    return np.stack([x * np.sqrt((1 - side) / 2), x * np.sqrt((1 + side) / 2)], 1)


def thunk(deep, wood):
    t = clock(0.55)
    hit = sweep(t, deep * 2.4, deep, 0.012) * np.exp(-t / 0.07) * 1.6 + band(noise(t), 300, 2600) * np.exp(-t / 0.012) * 2
    shaft = sum(np.sin(2 * np.pi * wood * m * t + m) * np.exp(-t / d) for m, d in ((1, 0.09), (2.76, 0.05), (5.4, 0.025))) * (0.55 + 0.45 * np.sin(2 * np.pi * 27 * t)) * 0.5
    return stereo(np.tanh(hit + shaft))


def clang(base, long=1.6):
    t = clock(long)
    ring = sum(g * np.sin(2 * np.pi * base * m * t + rng.random() * 6) * np.exp(-t / d) for m, g, d in ((1, 1, 0.5), (1.51, 0.8, 0.42), (2.32, 0.8, 0.3), (2.9, 0.5, 0.24), (3.77, 0.6, 0.18), (5.2, 0.4, 0.1), (6.9, 0.3, 0.07)))
    return stereo(np.tanh(ring * 0.5 + band(noise(t), 2500, 12000) * np.exp(-t / 0.01) * 2 + sweep(t, 300, 70, 0.03) * np.exp(-t / 0.1)))


def blast(crack, body, long, dirt):
    t = clock(long)
    low = sweep(t, 120, 30, 0.11) * np.exp(-t / (0.3 * long)) * 1.7
    snap = band(noise(t), crack[0], crack[1]) * np.exp(-t / 0.02) * 2.4
    roar = np.zeros((len(t), 2))
    for c in range(2):
        roar[:, c] = band(noise(t), 45, body) * np.exp(-t / (0.2 * long)) * 2.2 + band(noise(t), 120, body * 2.4) * np.exp(-t / (0.09 * long))
    stones = np.zeros(len(t))
    for _ in range(dirt):
        at = int((0.18 + rng.random() ** 1.5 * long * 0.6) * RATE)
        s = band(rng.normal(size=1800), 300, 2200) * np.exp(-np.arange(1800) / 260) * rng.uniform(0.1, 0.5)
        n = min(1800, len(stones) - at)
        stones[at : at + n] += s[:n]
    return np.tanh((stereo(low + snap + stones, 0) * 1.3 + roar) * 1.1)


def lightning():
    x = blast((2200, 14000), 900, 2.6, 0)
    t = clock(2.6)
    zap = np.zeros(len(t))
    for _ in range(26):
        at, n = int(rng.random() ** 2 * 0.7 * RATE), int(rng.uniform(0.004, 0.03) * RATE)
        zap[at : at + n] += band(rng.normal(size=n), 1500, 15000) * np.hanning(n) * rng.uniform(0.5, 2)
    hum = np.sign(np.sin(2 * np.pi * 98 * t)) * np.sin(2 * np.pi * 2300 * t) * np.exp(-t / 0.22) * 0.3
    return np.tanh(x + stereo(zap + hum) * 1.2)


def fire():
    x, t = blast((700, 5000), 520, 2.8, 8), clock(2.8)
    flare = moving(noise(t), 260 + 1500 * np.exp(-(((t - 0.22) / 0.2) ** 2)), 3) * np.exp(-t / 0.7) * 3
    crackle = noise(t) * (rng.random(len(t)) > 0.9988) * 7 * np.exp(-t / 1.1)
    return np.tanh(x + stereo(flare + band(crackle, 900, 9000)))


def water():
    x, t = blast((400, 2600), 420, 2.6, 0) * 0.75, clock(2.6)
    spray = band(noise(t), 1400, 9000) * np.exp(-(((t - 0.16) / 0.13) ** 2)) * 1.2 + band(noise(t), 2400, 8000) * np.exp(-t / 0.7) * 0.25
    drops = np.zeros(len(t))
    for _ in range(70):
        at, f, n = int((0.2 + rng.random() * 1.9) * RATE), rng.uniform(500, 1900), int(0.05 * RATE)
        s = np.arange(n) / RATE
        drops[at : at + n] += (np.sin(2 * np.pi * (f * s + f * 5 * s * s)) * np.exp(-s / 0.012) * rng.uniform(0.05, 0.3))[: len(drops) - at]
    return np.tanh(x + stereo(spray + drops))


def divine(low, high):
    x = blast((900, 7000), 380, 3.4, 0) * 0.8
    for note in (low, low + 7, low + 12):
        add(x, choir(note, 1.4, "aah", 7, 0.05, 1.5), 0.02, 0.5)
    for i, note in enumerate(high):
        add(x, bell(note, 3, (-1) ** i * 0.5), 0.02 * i, 0.55)
    return np.tanh(x)


def braam():
    x = np.zeros((int(3.6 * RATE), 2))
    for note in (26, 33, 38, 50):
        add(x, brass(note, 1.9, 6, 0.02, 1.2, 1.6), 0, 0.8)
    add(x, drum("taiko", 9, 0.02), 0, 2)
    add(x, cymbal(), 0, 0.35)
    return np.tanh(x)


def volley():
    x = np.zeros((int(1.9 * RATE), 2))
    for i in range(16):
        add(x, twang(rng.uniform(85, 140)), abs(rng.normal(0, 0.09)), 0.3)
        add(x, whoosh(rng.uniform(0.5, 0.9), rng.uniform(1100, 2600)), 0.12 + rng.random() * 0.7, 0.45)
    return np.tanh(x)


SOUNDS = {
    "twang1": lambda: twang(98), "twang2": lambda: twang(112), "twang3": lambda: twang(88), "whoosh1": lambda: whoosh(0.55, 1900), "whoosh2": lambda: whoosh(0.7, 1500), "whoosh3": lambda: whoosh(0.45, 2500),
    "thunk1": lambda: thunk(88, 310), "thunk2": lambda: thunk(74, 260), "thunk3": lambda: thunk(105, 380), "clang1": lambda: clang(410), "clang2": lambda: clang(520), "volley": volley, "braam": braam, "conch": conch,
    "dust": lambda: blast((400, 3000), 480, 2.4, 26), "lightning": lightning, "fire": fire, "water": water, "gold": lambda: divine(50, (74, 81, 86)), "green": lambda: divine(45, (69, 70, 76)),
}
ROOM = {"twang": 0.12, "whoos": 0.1, "thunk": 0.14, "clang": 0.3}

HERE.mkdir(exist_ok=True)
for name, make in SOUNDS.items():
    x = hall(make(), 1.8, ROOM.get(name[:5], 0.35), 3800)
    level = np.sqrt((x**2).mean(1))
    x = x[: np.flatnonzero(level > 0.0025 * level.max())[-1] + 1]
    x = x / np.abs(x).max() * 0.92 * np.clip((len(x) - np.arange(len(x))) / 3000, 0, 1)[:, None]
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-b:a", "112k", str(HERE / f"{name}.mp3")], input=(x * 32767).astype("<i2").tobytes(), check=True)
    print(name, round(len(x) / RATE, 2), end="  ", flush=True)
