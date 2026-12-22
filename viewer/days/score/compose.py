# Composes the eight themes of the film with band.py. All share the tonic D, so any theme can melt into any other.
# Run from viewer/: python days/score/compose.py [name ...]. Loops carry PAD seconds of themselves on both ends for a gapless repeat.
import subprocess
import sys
from pathlib import Path

import numpy as np
from band import RATE, add, bansuri, bell, brass, choir, cymbal, drum, finish, hall, pluck, rng, sarangi, strings, tasha

HERE = Path(__file__).resolve().parent
PAD = 0.2
D = 50


class Song:
    def __init__(self, bpm, bars, beats=4):
        self.beat, self.bars, self.beats = 60 / bpm, bars, beats
        self.long = self.beat * beats * bars
        self.dry, self.wet = (np.zeros((int((self.long + 9) * RATE), 2)) for _ in range(2))

    def at(self, bar, beat=0.0):
        return (bar * self.beats + beat) * self.beat

    def play(self, part, bar, beat=0.0, level=1.0, room=0.3):
        when = self.at(bar, beat) + abs(rng.normal(0, 0.004))
        add(self.dry, part, when, level)
        add(self.wet, part, when, level * room)

    def drone(self, notes, level=0.35):
        for bar in range(self.bars):
            for i, note in enumerate(notes):
                self.play(pluck(note, 5.5, 1.1, pan=0.5 * (-1) ** i, buzz=1.2), bar, i * self.beats / len(notes), level, 0.4)

    def groove(self, pattern, bars, level=1.0, players=5):
        kinds = {"N": "nagada", "T": "taiko", "D": "dhol", "t": "tilli", "c": "chenda", "m": "mridang"}
        for row in pattern:
            kind, steps = row.split(":")
            for bar in bars:
                for i, s in enumerate(steps * (1 if len(steps) > 8 else 2)):
                    if s != ".":
                        force = {"X": 1.0, "x": 0.62, "o": 0.36}[s] * rng.uniform(0.88, 1.08)
                        hit = tasha() if kind == "s" else drum(kinds[kind], players)
                        self.play(hit, bar, i * self.beats / 16, level * force * (0.4 if kind == "s" else 0.5 if kind in "tc" else 1), 0.22)

    def roll(self, bar, start, end, level=0.5):
        steps = int((end - start) * 8)
        for i in range(steps):
            self.play(tasha(), bar, start + i / 8, level * (0.15 + 0.85 * (i / steps) ** 1.6), 0.25)
            if i % 2 == 0:
                self.play(drum("nagada", 3), bar, start + i / 8, level * 1.2 * (0.15 + 0.85 * (i / steps) ** 1.6), 0.25)

    def crash(self, bar, beat=0.0, level=1.0):
        self.play(drum("taiko", 8, 0.02), bar, beat, 1.5 * level, 0.6)
        self.play(cymbal(), bar, beat, 0.35 * level, 0.4)

    def braam(self, bar, beat=0.0, long=2.2, level=1.0, root=D - 24):
        for note in (root, root + 7, root + 12, root + 24):
            self.play(brass(note, long, 5, 0.03, 0.7, 1.4), bar, beat, 0.75 * level, 0.5)

    def chord(self, player, notes, bar, beat, beats, level=0.3, room=0.45, **how):
        for note in notes:
            self.play(player(note, beats * self.beat * 0.98, **how), bar, beat, level, room)

    def tune(self, player, notes, bar, level=0.8, room=0.6, up=0, **how):
        self.play(player([(None if n is None else D + n + up, b * self.beat) for n, b in notes], **how), bar, 0, level, room)

    def mix(self, loud, wet=1.0, room=3.0):
        full = self.dry + (hall(self.wet, room, 1.0)[: len(self.dry)] - self.wet) * wet
        n = int(self.long * RATE)
        loop, tail = full[:n].copy(), full[n:]
        for i in range(0, len(tail), n):
            piece = tail[i : i + n]
            loop[: len(piece)] += piece
        loop, p = finish(np.concatenate([loop] * 3), loud)[n : 2 * n], int(PAD * RATE)
        return np.concatenate([loop[-p:], loop, loop[:p]])


def divine():
    s = Song(66, 16)
    s.drone([D - 5, D, D, D - 12], 0.3)
    for i, notes in enumerate([(0, 7, 12), (0, 7, 11), (-1, 6, 11), (0, 4, 7)] * 2):
        s.chord(choir, [D + n for n in notes], i * 2, 0, 8, 0.14, 0.8, vowel="ooh", attack=1.4, release=1.8)
        s.chord(strings, [D + notes[0] - 12, D + notes[1]], i * 2, 0, 8, 0.2, 0.6, attack=1.6, release=1.6, bright=1100)
    song = [(7, 2), (11, 1), (12, 3), (11, 0.5), (9, 0.5), (7, 3), (None, 2), (6, 1), (7, 1), (9, 1), (7, 0.5), (6, 0.5), (4, 3), (None, 1), (2, 1), (4, 1), (6, 1), (7, 2.5), (4, 0.5), (2, 1), (0, 3), (None, 1.5)]
    s.tune(bansuri, song, 1, 0.75, 0.8, up=12)
    s.tune(bansuri, [(12, 2), (14, 1), (16, 3), (14, 0.5), (12, 0.5), (11, 2), (12, 3), (None, 1), (9, 1), (11, 1), (12, 1), (7, 3), (6, 0.5), (4, 0.5), (6, 1), (7, 4), (None, 2)], 9, 0.75, 0.8, up=12)
    for bar in range(0, 16, 2):
        s.play(bell(D + 36, 4.5, 0.4), bar, 0, 0.13, 0.7)
        s.play(bell(D + 43, 3.5, -0.4), bar + 1, 2, 0.08, 0.7)
    return s.mix(0.1, 1.0, 3.6)


def cosmic():
    s = Song(66, 16)
    s.drone([D - 24, D - 12], 0.3)
    for i, (low, notes) in enumerate([(0, (0, 7, 12, 15)), (-4, (-4, 3, 8, 12)), (1, (1, 5, 8, 13)), (0, (0, 7, 12, 16))] * 2):
        s.chord(choir, [D + n for n in notes], i * 2, 0, 7.6, 0.3, 0.8, vowel="aah", attack=0.5, release=1.2, voices=11)
        s.chord(choir, [D + low - 12], i * 2, 0, 7.6, 0.4, 0.8, vowel="ohm", attack=0.4, release=1.2)
        s.chord(strings, [D + n + 12 for n in notes[1:]], i * 2, 0, 7.8, 0.22, 0.6, attack=0.6, release=0.9, bright=4200)
        s.braam(i * 2, 0, 4.2, 0.55, D + low - 24)
        s.crash(i * 2, 0, 0.9)
    s.groove(["T:X.......x...x...", "N:X..x..x.X..x..xx"], range(4, 16), 0.75, 7)
    s.groove(["m:..x..x..x..x..x."], range(8, 16), 0.5)
    s.tune(brass_line, [(0, 3), (7, 3), (8, 2), (7, 4), (5, 2), (4, 2), (1, 4), (4, 2), (5, 2), (7, 4), (0, 4)], 8, 0.7)
    for bar in range(0, 16, 4):
        s.play(bell(D + 24, 6), bar, 0, 0.3, 0.9)
    for bar in (3, 7, 11, 15):
        s.roll(bar, 2, 4, 0.5)
    return s.mix(0.15, 1.0, 4.2)


def brass_line(notes):
    out = np.zeros((int((sum(d for _, d in notes) + 1) * RATE), 2))
    at = 0.0
    for note, long in notes:
        if note is not None:
            for shift, level in ((0, 1), (-12, 0.8)):
                add(out, brass(note + shift, long * 0.94, 4, 0.07, 0.2, 1.1), at, level)
        at += long
    return out


def string_line(notes):
    out = np.zeros((int((sum(d for _, d in notes) + 1) * RATE), 2))
    at = 0.0
    for note, long in notes:
        if note is not None:
            for shift, level in ((0, 0.8), (12, 0.7)):
                add(out, strings(note + shift, long * 0.98, 8, 0.07, 0.2, 5200, 0.3), at, level)
        at += long
    return out


def grief():
    s = Song(58, 12)
    s.drone([D - 5, D, D, D - 12], 0.2)
    for i, notes in enumerate([(-12, 0, 3, 7), (-12, -5, 3, 9), (-14, -5, 2, 5), (-12, -5, 0, 3)] * 1 + [(-9, -2, 3, 7), (-12, 0, 3, 7)]):
        s.chord(strings, [D + n for n in notes], i * 2, 0, 8, 0.24, 0.6, attack=1.3, release=1.5, bright=1300)
        s.chord(choir, [D + notes[2] + 12], i * 2, 0, 8, 0.1, 0.9, vowel="ooh", attack=1.8, release=1.8)
    s.tune(sarangi, [(None, 1), (7, 2), (9, 0.5), (7, 0.5), (3, 3), (2, 1), (0, 3), (None, 1), (2, 1), (3, 1), (7, 1.5), (3, 0.5), (2, 1), (3, 0.5), (2, 0.5), (0, 3.5), (None, 1.5)], 0, 0.8, 0.8, up=12)
    s.tune(sarangi, [(None, 1), (12, 2.5), (14, 0.5), (15, 1.5), (14, 0.5), (12, 2), (9, 1), (7, 2), (None, 1), (9, 0.5), (12, 0.5), (9, 1), (7, 1), (3, 2), (2, 1), (0, 4), (None, 2)], 6, 0.85, 0.8, up=12)
    for bar in range(0, 12, 2):
        s.play(drum("taiko", 6, 0.03), bar, 0, 0.6, 0.9)
    return s.mix(0.1, 1.0, 3.8)


def dread():
    s = Song(84, 12)
    for bar in range(12):
        lift = 0.5 + 0.5 * (bar % 6) / 5
        for i, n in enumerate([0, 0, 1, 0, 0, 0, 4, 1]):
            s.play(strings(D - 12 + n, 0.16, 6, 0.012, 0.12, 1500, 0.8), bar, i / 2, 0.42 * lift, 0.3)
        s.play(drum("taiko", 6), bar, 0, 0.8 * lift, 0.7)
        s.play(drum("taiko", 6), bar, 0.5, 0.45 * lift, 0.7)
    for i, notes in enumerate([(0, 1), (0, 6), (1, 8)] * 2):
        s.chord(choir, [D - 12 + n for n in notes], i * 2, 0, 7.6, 0.24, 0.8, vowel="ohm", attack=1.5, release=1.5)
        s.chord(strings, [D + 12 + n for n in notes], i * 2, 0, 7.8, 0.12, 0.7, attack=2.4, release=0.8, bright=3400)
    s.groove(["c:..o...o...o...oo", "N:X.....x.X.....xx"], range(6, 12), 0.6)
    for bar in (5, 11):
        s.roll(bar, 0, 4, 0.55)
    return s.mix(0.11, 0.9, 3.0)


THEME = [(0, 1.5), (0, 0.5), (7, 2), (8, 1), (7, 0.5), (5, 0.5), (4, 2), (5, 1), (4, 0.5), (1, 0.5), (0, 2), (1, 1), (4, 1), (7, 2), (None, 0)]
REPLY = [(12, 1.5), (11, 0.5), (12, 2), (13, 1), (12, 0.5), (11, 0.5), (8, 2), (7, 1), (8, 0.5), (7, 0.5), (5, 1), (4, 1), (1, 1), (4, 1), (0, 2)]


def ostinato(s, bars, level, figure=(0, 0, 7, 0, 8, 7, 0, 4, 0, 0, 7, 0, 5, 4, 1, 4), roots=(0, 0, -4, 1)):
    for bar in bars:
        root = roots[(bar // 2) % len(roots)]
        for i, n in enumerate(figure):
            s.play(strings(D + (n + root if n else root), 0.1, 6, 0.006, 0.08, 4200, 1.1), bar, i / 4, level * (1.25 if i % 4 == 0 else 0.8), 0.22)
        s.chord(strings, [D - 24 + root, D - 12 + root], bar, 0, 3.8, 0.42, 0.3, attack=0.03, bright=1200)


def war():
    s = Song(108, 16)
    kuthu = ["D:X..X..X.X..X..X.", "t:..xx.xx.x.xx.xxx", "N:X.....x.X...x.x.", "T:X.......X......."]
    s.groove(kuthu, range(16), 0.8)
    s.groove(["s:x.xxx.xxx.xxx.xx", "c:x..x..x.x..x..x."], range(8, 16), 0.55)
    ostinato(s, range(16), 0.36)
    s.tune(brass_line, THEME, 4, 0.75)
    s.tune(brass_line, THEME, 8, 0.7)
    s.tune(string_line, REPLY, 12, 0.6)
    s.tune(brass_line, THEME, 12, 0.6, up=0)
    for bar in range(8, 16):
        for beat in (0, 1.5, 3):
            s.chord(choir, [D, D + 7, D + 12], bar, beat, 0.5, 0.26, 0.5, vowel="hey" if beat else "aah", attack=0.02, release=0.18)
    for bar in (0, 4, 8, 12):
        s.crash(bar, 0, 0.9)
    s.braam(0, 0, 2.4, 0.6)
    for bar in (3, 7, 11, 15):
        s.roll(bar, 2, 4, 0.6)
    return s.mix(0.16, 0.8, 2.4)


def fury():
    s = Song(124, 16)
    s.groove(["D:X.XX.XX.X.XX.XXX", "t:xxxxx.xxxxxxx.xx", "N:X..X..X.X..X.XX.", "T:X...X...X...X...", "s:xoxxxoxxxoxxxoxx"], range(16), 0.8)
    ostinato(s, range(16), 0.4, (0, 7, 0, 8, 0, 7, 0, 5, 0, 7, 0, 8, 0, 5, 4, 1), (0, 1, 0, -4))
    for bar in range(0, 16, 2):
        s.braam(bar, 0, 1.5, 0.75, D - 24 + (0, 1, 0, -4)[(bar // 2) % 4])
        s.crash(bar, 0, 0.8)
        for beat, notes in ((0, (0, 7, 12)), (1, (0, 7, 12)), (1.5, (1, 8, 13)), (3, (0, 7, 12)), (4, (0, 7, 12)), (5, (4, 7, 13)), (5.5, (1, 8, 13)), (7, (0, 7, 12))):
            s.chord(choir, [D + n for n in notes], bar, beat, 0.6, 0.34, 0.5, vowel="aah", attack=0.015, release=0.2)
    s.tune(string_line, REPLY, 4, 0.6)
    s.tune(brass_line, REPLY, 8, 0.7)
    s.tune(string_line, REPLY, 12, 0.6, up=0)
    s.tune(brass_line, THEME, 12, 0.65)
    for bar in (3, 7, 11, 15):
        s.roll(bar, 1, 4, 0.75)
    return s.mix(0.18, 0.7, 2.2)


def night():
    s = Song(60, 12)
    s.drone([D - 5, D, D, D - 12], 0.3)
    for i, notes in enumerate([(-12, 0), (-14, -2), (-9, 3), (-12, 0), (-7, 5), (-12, 0)]):
        s.chord(strings, [D + n for n in notes] + [D + notes[1] + 7], i * 2, 0, 8, 0.16, 0.7, attack=1.8, release=1.8, bright=900)
    for bar, beat, n in [(0, 1, 12), (0, 2, 15), (0, 2.5, 17), (1, 0, 19), (1, 3, 17), (2, 1, 15), (2, 2, 12), (3, 0, 10), (3, 2, 12), (6, 1, 19), (6, 2, 22), (7, 0, 24), (7, 2, 22), (8, 0, 19), (8, 2, 17), (9, 0, 15), (9, 2, 12)]:
        s.play(pluck(D + n, 3.2, 1.0, 0.2, 0.6), bar, beat, 0.42, 0.6)
    s.tune(bansuri, [(None, 2), (7, 3), (10, 1), (12, 4), (10, 1), (7, 3), (None, 2), (5, 1), (7, 1), (3, 2), (0, 5)], 4, 0.55, 0.9, up=12)
    return s.mix(0.075, 1.0, 3.4)


def glory():
    s = Song(92, 16)
    chords = [(0, (0, 4, 7, 12)), (-3, (-3, 4, 9, 12)), (-7, (-7, 5, 9, 12)), (-5, (-5, 2, 7, 11))]
    for bar in range(16):
        low, notes = chords[bar % 4]
        s.chord(strings, [D + n + 12 for n in notes], bar, 0, 4, 0.2, 0.5, attack=0.1, release=0.4, bright=4200)
        s.chord(brass, [D + low - 12, D + low - 24], bar, 0, 3.8, 0.4, 0.4)
        s.chord(choir, [D + n for n in notes], bar, 0, 4, 0.26, 0.8, vowel="aah", attack=0.12, release=0.5)
    s.groove(["N:X...x.x.X...x.xx", "T:X.......X.......", "D:x..x..x.x..x..x.", "t:..x...x...x...xx"], range(16), 0.65)
    song = [(7, 1), (9, 1), (12, 2), (14, 1), (12, 0.5), (9, 0.5), (12, 2), (9, 1), (7, 1), (4, 1), (7, 1), (2, 3), (None, 1)]
    s.tune(brass_line, song, 0, 0.6)
    s.tune(string_line, song, 4, 0.6)
    s.tune(brass_line, song, 8, 0.65)
    s.tune(string_line, [(12, 1), (14, 1), (16, 2), (19, 1), (16, 1), (14, 2), (16, 1), (14, 1), (12, 1), (9, 1), (12, 4)], 12, 0.6)
    for bar in range(0, 16, 4):
        s.crash(bar, 0, 0.9)
        s.play(bell(D + 24, 5), bar, 0, 0.25, 0.8)
        s.roll(bar + 3, 2, 4, 0.5)
    return s.mix(0.15, 0.9, 3.0)


def save(name, x):
    raw = (np.clip(x, -1, 1) * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-b:a", "128k", str(HERE / f"{name}.mp3")], input=raw, check=True)
    print(name, round(len(x) / RATE - 2 * PAD, 3), "s", flush=True)


THEMES = {f.__name__: f for f in (divine, cosmic, grief, dread, war, fury, night, glory)}
for wanted in sys.argv[1:] or THEMES:
    save(wanted, THEMES[wanted]())
