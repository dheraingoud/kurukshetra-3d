# Records the Sanskrit lines of days/lines.js with neural voices that keep every Sanskrit ending. Phrases are never cut or bent: only joined in silence.
# Run from viewer/: python days/voices/record.py [day ...]. Needs edge-tts, numpy, scipy, ffmpeg and internet; only the line text is sent.
import asyncio
import json
import subprocess
import sys
import tempfile
from array import array
from hashlib import md5
from pathlib import Path

import edge_tts
import numpy as np
from scipy.signal import butter, sosfilt

HERE = Path(__file__).resolve().parent
CACHE = Path(tempfile.gettempdir()) / "kurukshetra_voices"
RATE = 24000
KANNADA, TELUGU, MALAYALAM, SINHALA = ("kn-IN-GaganNeural", 0x380), ("te-IN-MohanNeural", 0x300), ("ml-IN-MidhunNeural", 0x400), ("si-LK-SameeraNeural", None)
WHO = {
    "narrator": (MALAYALAM, 0.93), "krishna": (KANNADA, 0.98), "arjuna": (TELUGU, 0.98), "bhishma": (MALAYALAM, 0.86), "drona": (TELUGU, 0.87),
    "karna": (MALAYALAM, 0.99), "bhima": (SINHALA, 0.85), "duryodhana": (KANNADA, 0.86), "abhimanyu": (TELUGU, 1.07), "ashwatthama": (SINHALA, 0.98),
}
TONE = {"calm": (-20, -2, 0.55), "command": (-8, 4, 0.3), "fury": (2, 12, 0.3), "grief": (-30, -8, 0.75), "awe": (-28, -4, 0.7), "whisper": (-32, -10, 0.8), "vow": (-20, 0, 0.5)}
SINHALA_LETTERS = dict(zip("अआइईउऊऋएऐओऔकखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहािीुूृेैोौ्ंः", "අආඉඊඋඌඍඒඓඕඖකඛගඝඞචඡජඣඤටඨඩඪණතථදධනපඵබභමයරලවශෂසහාිීුූෘේෛෝෞ්ංඃ"))


def script():
    code = "import{LINES}from'file:///" + (HERE.parent / "lines.js").as_posix() + "';console.log(JSON.stringify(Object.entries(LINES).flatMap(([d,l])=>l.map((v,i)=>({id:'day'+d.padStart(2,'0')+'_'+i,...v})))))"
    return json.loads(subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, encoding="utf-8", check=True).stdout)


def respell(text, shift):
    text = text.replace("।", ".").replace("ऽ", "")
    return "".join(SINHALA_LETTERS.get(c, c) if shift is None else chr(ord(c) + shift) if 0x900 <= ord(c) <= 0x963 else c for c in text)


def phrases(text):
    parts = [""]
    for c in text:
        parts[-1] += c
        if c in ",।!?":
            parts.append("")
    return [p.strip() for p in parts if p.strip()]


async def speak(text, voice, rate, pitch):
    CACHE.mkdir(exist_ok=True)
    raw = CACHE / f"{md5(f'{voice}{text}{rate}{pitch}'.encode()).hexdigest()}.mp3"
    for wait in (2, 6, 15, 30):
        if raw.exists() and raw.stat().st_size > 1000:
            break
        try:
            await edge_tts.Communicate(text, voice, rate=f"{rate:+d}%", pitch=f"{pitch:+d}Hz").save(str(raw))
        except Exception:
            await asyncio.sleep(wait)
    pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(raw), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(pcm, np.float32).astype(float)


def trim(x):
    loud = np.sqrt(np.convolve(x**2, np.ones(480) / 480, "same"))
    heard = np.flatnonzero(loud > 0.008 * loud.max())
    x = x[max(0, heard[0] - 700) : heard[-1] + 1900].copy()
    fade = np.linspace(0, 1, 480)
    x[:480] *= fade
    x[-480:] *= fade[::-1]
    return x


def band(x, kind, at):
    return sosfilt(butter(1, at, kind, fs=RATE, output="sos"), x)


def warm(x):
    x = np.concatenate([x, np.zeros(int(0.25 * RATE))])
    x = x + 0.45 * band(x, "lowpass", 210) + 0.2 * band(x, "highpass", 3500)
    speech = np.abs(x) > 0.05 * np.abs(x).max()
    x *= 0.17 / np.sqrt((x[speech] ** 2).mean())
    return 0.95 * np.tanh(x / 0.95)


async def record(line):
    (voice, shift), size = WHO[line["who"]]
    tone = line.get("tone", "calm")
    rate, pitch, gap = TONE[tone]
    sound = []
    for text in phrases(line["say"]):
        sound += [trim(await speak(respell(text, shift), voice, rate, pitch)), np.zeros(int(gap * size * RATE))]
    x = np.concatenate(sound[:-1])
    x = np.interp(np.arange(0, len(x) - 1, size), np.arange(len(x)), x)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-ar", "44100", "-b:a", "128k", str(HERE / f"{line['id']}.mp3")], input=warm(x).astype("<f4").tobytes(), check=True)
    print(line["id"], line["who"], tone, round(len(x) / RATE, 1), flush=True)


def loudness(path):
    raw = array("h", subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path), "-af", "highpass=f=180,lowpass=f=3200", "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], capture_output=True, check=True).stdout)
    steps = [(sum(v * v for v in raw[i : i + 320]) / 320) ** 0.5 for i in range(0, len(raw), 320)]
    top = sorted(steps)[int(len(steps) * 0.93)] or 1
    return "".join(str(min(9, round(9 * max(0, v / top - 0.12) ** 0.8))) for v in steps)


async def main():
    wanted = {f"day{int(d):02d}" for d in sys.argv[1:]}
    for line in script():
        if not wanted or line["id"][:5] in wanted:
            await record(line)
    (HERE / "loudness.json").write_text(json.dumps({f.stem: loudness(f) for f in sorted(HERE.glob("day??_?.mp3"))}, indent=0))


asyncio.run(main())
