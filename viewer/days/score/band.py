# Instruments of the film score, played with numpy alone: war drums, strings, brass, choir, bansuri, sarangi, tanpura, bells, conch and a hall.
# Every player returns a stereo array at RATE; notes are midi numbers, times are seconds. Used by compose.py and hits.py.
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

RATE = 44100
rng = np.random.default_rng(18)


def hz(note):
    return 440.0 * 2 ** ((np.asarray(note, float) - 69) / 12)


def clock(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def band(x, low=None, high=None, order=2):
    if low and high:
        return sosfilt(butter(order, [low, high], "bandpass", fs=RATE, output="sos"), x, axis=0)
    return sosfilt(butter(order, low or high, "highpass" if low else "lowpass", fs=RATE, output="sos"), x, axis=0)


def swell(n, attack, release, hold=1.0):
    t = np.arange(n) / RATE
    rise = np.clip(t / max(attack, 1e-4), 0, 1)
    fall = np.clip((n / RATE - t) / max(release, 1e-4), 0, 1)
    return np.sin(rise * np.pi / 2) ** 2 * np.sin(fall * np.pi / 2) ** 2 * hold


def stereo(x, pan=0.0):
    angle = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    return np.stack([x * np.cos(angle), x * np.sin(angle)], 1)


def add(track, part, at, level=1.0):
    i = int(at * RATE)
    n = min(len(part), len(track) - i)
    if n > 0 and i >= 0:
        track[i : i + n] += part[:n] * level


def saw(freq):
    phase = (np.cumsum(freq) / RATE + rng.random()) % 1
    step = freq / RATE
    out = 2 * phase - 1
    low, high = phase < step, phase > 1 - step
    a, b = phase[low] / step[low], (phase[high] - 1) / step[high]
    out[low] -= a + a - a * a - 1
    out[high] -= b * b + b + b + 1
    return out


def drift(n, rate=0.7, deep=1.0):
    knots = rng.normal(0, deep, int(n / RATE * rate) + 4)
    return np.interp(np.arange(n) / RATE * rate, np.arange(len(knots)), knots)


MODES = [(1, 1, 1), (1.59, 0.55, 0.62), (2.14, 0.4, 0.45), (2.3, 0.28, 0.4), (2.65, 0.22, 0.32), (2.92, 0.18, 0.28), (3.6, 0.1, 0.2)]


def skin(f0, ring, slap=0.5, bend=0.5, bright=3500, drive=1.6):
    t = clock(ring * 2.6)
    glide = 1 + bend * np.exp(-t / 0.028)
    body = sum(g * np.sin(2 * np.pi * np.cumsum(f0 * m * glide) / RATE + rng.random()) * np.exp(-t / (ring * d)) for m, g, d in MODES)
    stick = band(rng.normal(size=len(t)), 700, bright) * np.exp(-t / 0.011) * slap * 3 + band(rng.normal(size=len(t)), 180, 1200) * np.exp(-t / 0.04) * slap
    return np.tanh((body * 0.6 + stick) * drive) / drive


KIT = {
    "nagada": dict(f0=82, ring=0.36, slap=0.55, bend=0.55), "taiko": dict(f0=46, ring=0.62, slap=0.4, bend=0.9, bright=2200, drive=2.2), "dhol": dict(f0=68, ring=0.24, slap=0.7, bend=0.7, drive=2),
    "tilli": dict(f0=305, ring=0.055, slap=1.3, bend=0.12, bright=7500), "chenda": dict(f0=410, ring=0.035, slap=1.6, bend=0.08, bright=9000), "mridang": dict(f0=147, ring=0.2, slap=0.5, bend=0.06),
}


def drum(kind, players=5, spread=0.013, wide=0.8):
    out = np.zeros((int(RATE * (KIT[kind]["ring"] * 2.8 + 0.1)), 2))
    for _ in range(players):
        k = dict(KIT[kind])
        k["f0"] *= 1 + rng.normal(0, 0.035)
        k["slap"] *= rng.uniform(0.7, 1.3)
        add(out, stereo(skin(**k), rng.uniform(-wide, wide)), abs(rng.normal(0, spread)), rng.uniform(0.7, 1) / players**0.6)
    return out


def tasha(seconds=0.12, level=1.0):
    t = clock(seconds)
    snare = band(rng.normal(size=len(t)), 1800, 9500) * np.exp(-t / 0.028) + np.sin(2 * np.pi * 360 * t) * np.exp(-t / 0.018) * 0.7
    return stereo(snare * level, rng.uniform(-0.6, 0.6))


def cymbal(seconds=2.6):
    t = clock(seconds)
    metal = sum(np.sign(np.sin(2 * np.pi * f * t + rng.random() * 6)) for f in (2430, 3170, 4110, 5390, 6250, 7340)) * 0.06
    return np.stack([band(metal + rng.normal(size=len(t)) * 0.5, 3800, 14000) * np.exp(-t / (seconds * 0.24)) for _ in range(2)], 1)


def strings(note, seconds, voices=7, attack=0.12, release=0.25, bright=2600, bite=0.0):
    n = int((seconds + release) * RATE)
    out = np.zeros((n, 2))
    t = np.arange(n) / RATE
    for i in range(voices):
        wobble = 0.12 * np.sin(2 * np.pi * rng.uniform(4.8, 6.1) * t + rng.random() * 6) * np.clip(t / 0.4, 0, 1)
        out += stereo(saw(hz(note + rng.normal(0, 0.07) + wobble + drift(n, 1.2, 0.03))), (i / max(1, voices - 1) - 0.5) * 1.5)
    out = band(out, 90, bright) + 0.35 * band(out, 900, 1700) + bite * band(out, 2500, 6500) * np.exp(-t / 0.05)[:, None]
    return out * swell(n, attack, release)[:, None] / voices**0.75 * 0.5


def brass(note, seconds, voices=4, attack=0.06, release=0.18, blare=1.0):
    n = int((seconds + release) * RATE)
    t = np.arange(n) / RATE
    env = swell(n, attack, release) * (0.72 + 0.28 * np.exp(-t / 0.25))
    out = np.zeros((n, 2))
    for i in range(voices):
        scoop = -0.7 * np.exp(-t / 0.035)
        out += stereo(saw(hz(note + scoop + rng.normal(0, 0.06) + 0.07 * np.sin(2 * np.pi * 5.2 * t + i) * np.clip(t - 0.3, 0, 1))), (i / max(1, voices - 1) - 0.5) * 1.1)
    dark, warm, hot = band(out, None, 520), band(out, 300, 1500), band(out, 1400, 5200)
    e = env[:, None]
    return np.tanh((dark * e + warm * e**1.6 * 0.9 + hot * e**2.6 * 0.75 * blare) * 0.9) / voices**0.7


VOWELS = {"aah": [(730, 1), (1090, 0.65), (2440, 0.25), (3300, 0.16)], "ooh": [(330, 1), (800, 0.35), (2300, 0.06)], "ohm": [(420, 1), (760, 0.5), (2500, 0.08)], "hey": [(520, 1), (1850, 0.55), (2600, 0.35)]}


def choir(note, seconds, vowel="aah", voices=9, attack=0.22, release=0.45):
    n = int((seconds + release) * RATE)
    t = np.arange(n) / RATE
    raw = np.zeros((n, 2))
    for i in range(voices):
        late = abs(rng.normal(0, 0.025))
        wobble = 0.22 * np.sin(2 * np.pi * rng.uniform(4.6, 5.9) * t + rng.random() * 6) * np.clip(t - 0.15, 0, 1) - 0.5 * np.exp(-np.clip(t - late, 0, None) / 0.05)
        raw += stereo(saw(hz(note + rng.normal(0, 0.09) + wobble + drift(n, 1.5, 0.05))), rng.uniform(-0.95, 0.95))
    raw += rng.normal(size=raw.shape) * 0.12 * voices**0.5
    out = sum(g * band(raw, f * 0.88, f * 1.13, 1) for f, g in VOWELS[vowel])
    return out * swell(n, attack, release)[:, None] / voices**0.6 * 1.3


def line(notes, glide=0.09):
    total = sum(d for _, d in notes)
    n = int(total * RATE)
    pitch, loud, at = np.zeros(n), np.zeros(n), 0.0
    last = next(p for p, _ in notes if p is not None)
    for p, d in notes:
        a, b = int(at * RATE), int((at + d) * RATE)
        t = np.arange(b - a) / RATE
        if p is None:
            pitch[a:b] = last
        else:
            pitch[a:b] = p + (last - p) * np.exp(-t / glide)
            loud[a:b] = np.clip(t / 0.05, 0, 1) * 0.25 + 0.75
            last = p
        at += d
    smooth = np.hanning(int(0.09 * RATE))
    return pitch, np.convolve(loud, smooth / smooth.sum(), "same")


def bansuri(notes, glide=0.07):
    pitch, loud = line(notes, glide)
    n, t = len(pitch), np.arange(len(pitch)) / RATE
    f = hz(pitch + 0.16 * np.sin(2 * np.pi * 5.1 * t + drift(n, 2, 0.6)) * loud**2 + drift(n, 3, 0.03))
    phase = 2 * np.pi * np.cumsum(f) / RATE
    tone = np.sin(phase) + 0.34 * np.sin(2 * phase + 0.4) + 0.13 * np.sin(3 * phase) + 0.05 * np.sin(4 * phase + 1)
    air = band(rng.normal(size=n), 900, 5200) * 0.16 + band(rng.normal(size=n), 300, 900) * 0.12
    return stereo((tone * (0.9 + 0.1 * np.sin(2 * np.pi * 5.1 * t)) + air) * loud * 0.4, 0.12)


def sarangi(notes, glide=0.11, nasal=1.0):
    pitch, loud = line(notes, glide)
    n, t = len(pitch), np.arange(len(pitch)) / RATE
    f = hz(pitch + 0.24 * np.sin(2 * np.pi * 5.6 * t + drift(n, 2, 0.8)) * loud**2 + drift(n, 4, 0.04))
    raw = saw(f) + 0.5 * saw(f * 1.003) + rng.normal(size=n) * 0.07
    out = band(raw, 250, 900) + 0.85 * nasal * band(raw, 1050, 1700) + 0.42 * nasal * band(raw, 2500, 3600)
    return stereo(out * loud * 0.42 * (1 + 0.12 * drift(n, 3, 1)), -0.12)


def pluck(note, seconds, bright=1.0, pan=0.0, buzz=0.4):
    t = clock(seconds)
    f, out = float(hz(note)), 0
    for k in range(1, 26):
        if f * k > 9000:
            break
        late = np.exp(-t * (0.55 + 0.32 * k)) + buzz * np.exp(-(((t - 0.05 * k) / (0.09 + 0.03 * k)) ** 2)) * 0.7
        out = out + np.sin(2 * np.pi * f * k * (1 + 0.00006 * k * k) * t + k) * late * bright ** (k * 0.16) / k**0.85
    return stereo(out * np.clip(t / 0.003, 0, 1) * np.clip((seconds - t) / 0.2, 0, 1) * 0.3, pan)


def bell(note, seconds=4.0, pan=0.0):
    t, f = clock(seconds), float(hz(note))
    out = sum(g * np.sin(2 * np.pi * f * m * t + rng.random() * 6) * np.exp(-t / (seconds * d)) for m, g, d in [(0.5, 0.3, 0.4), (1, 1, 0.3), (1.19, 0.5, 0.24), (1.56, 0.4, 0.2), (2, 0.55, 0.16), (2.66, 0.3, 0.1), (3.76, 0.2, 0.06), (5.1, 0.12, 0.04)])
    return stereo(out * 0.3, pan)


def conch(seconds=3.4, note=57):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    f = hz(note - 5 * np.exp(-t / 0.13) - 2.5 * np.clip((t - seconds + 0.45) / 0.45, 0, 1) ** 2 + 0.12 * np.sin(2 * np.pi * 5.4 * t) + drift(n, 4, 0.04))
    phase = 2 * np.pi * np.cumsum(f) / RATE
    env = swell(n, 0.28, 0.6)
    tone = sum(np.sin(k * phase + k) * a * env ** (1 + 0.3 * k) for k, a in [(1, 1), (2, 0.75), (3, 0.5), (4, 0.3), (5, 0.17), (6, 0.1), (7, 0.05)])
    return stereo((tone + band(rng.normal(size=n), 250, 1500) * 0.25 * env) * 0.32)


def hall(x, seconds=2.8, wet=0.3, dark=4200):
    t = clock(seconds)
    room = np.stack([band(rng.normal(size=len(t)), 160, dark) * np.exp(-t * 6.9 / seconds) * np.clip(t / 0.02, 0, 1) for _ in range(2)], 1)
    room /= np.sqrt((room**2).sum(0))
    tail = wet * np.stack([fftconvolve(x[:, c], room[:, c]) for c in range(2)], 1)
    tail[: len(x)] += x
    return tail


def finish(x, loud=0.16, top=0.89):
    x = band(x, 28)
    x = x * loud / np.sqrt((x**2).mean())
    return np.tanh(x / top) * top
