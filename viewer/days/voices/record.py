# Records the Sanskrit lines of days/lines.js with free neural voices, one voice per character and one treatment per tone.
# Run from viewer/: python days/voices/record.py [day ...]. Needs edge-tts, ffmpeg and internet; only the line text is sent.
import asyncio
import json
import subprocess
import sys
from array import array
from pathlib import Path

import edge_tts

HERE = Path(__file__).resolve().parent
KANNADA, TELUGU, MALAYALAM = ("kn-IN-GaganNeural", 0x380), ("te-IN-MohanNeural", 0x300), ("ml-IN-MidhunNeural", 0x400)
WHO = {
    "narrator": (MALAYALAM, -16, -16), "krishna": (KANNADA, -8, -18), "arjuna": (TELUGU, 2, -10), "bhishma": (MALAYALAM, -34, -20), "drona": (TELUGU, -26, -16),
    "karna": (KANNADA, -20, -10), "bhima": (TELUGU, -38, -6), "duryodhana": (KANNADA, -34, -8), "abhimanyu": (TELUGU, 16, -4), "ashwatthama": (KANNADA, -12, 0), "soldier": (MALAYALAM, 0, -4),
}
TONE = {"calm": (0, -6, 0), "command": (-4, 0, 10), "fury": (-2, 12, 20), "grief": (-6, -18, -6), "awe": (-2, -14, 0), "whisper": (-6, -14, -30), "vow": (-8, -10, 8)}
HALL = "aecho=0.8:0.72:46|83|131:0.16|0.11|0.07"
SOUND = {
    "calm": HALL, "command": "acompressor=threshold=-20dB:ratio=5:makeup=5,bass=g=4," + HALL, "fury": "acompressor=threshold=-26dB:ratio=9:makeup=8,bass=g=5,treble=g=3," + HALL,
    "grief": "lowpass=f=5200," + HALL, "awe": "aecho=0.8:0.8:90|180|290|420:0.3|0.22|0.16|0.1,bass=g=5", "whisper": "highpass=f=170,treble=g=5," + HALL, "vow": "bass=g=5,aecho=0.8:0.8:70|150|240:0.24|0.16|0.1",
}


def script():
    code = "import{LINES}from'file:///" + (HERE.parent / "lines.js").as_posix() + "';console.log(JSON.stringify(Object.entries(LINES).flatMap(([d,l])=>l.map((v,i)=>({id:'day'+d.padStart(2,'0')+'_'+i,...v})))))"
    return json.loads(subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, encoding="utf-8", check=True).stdout)


def respell(text, shift):
    return "".join(chr(ord(c) + shift) if 0x900 <= ord(c) <= 0x963 and c not in "\u0964\u093d" else {"\u0964": ".", "\u093d": ""}.get(c, c) for c in text)


async def record(line, gate):
    (voice, shift), pitch, rate = WHO[line["who"]]
    p, r, v = TONE[line.get("tone", "calm")]
    raw, out, note = HERE / f"{line['id']}.raw.mp3", HERE / f"{line['id']}.mp3", HERE / f"{line['id']}.txt"
    key = json.dumps([line["who"], line.get("tone"), line["say"], voice, pitch, rate])
    if out.exists() and note.exists() and note.read_text(encoding="utf-8") == key:
        return
    async with gate:
        await edge_tts.Communicate(respell(line["say"], shift), voice, pitch=f"{pitch + p:+d}Hz", rate=f"{rate + r:+d}%", volume=f"{v:+d}%").save(str(raw))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-af", f"{SOUND[line.get('tone', 'calm')]},apad=pad_dur=0.5,loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-b:a", "96k", str(out)], check=True)
    raw.unlink()
    note.write_text(key, encoding="utf-8")
    print(line["id"], line["who"], line.get("tone"), flush=True)


def loudness(path):
    raw = array("h", subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path), "-af", "highpass=f=180,lowpass=f=3200", "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], capture_output=True, check=True).stdout)
    steps = [(sum(v * v for v in raw[i : i + 320]) / 320) ** 0.5 for i in range(0, len(raw), 320)]
    top = sorted(steps)[int(len(steps) * 0.93)] or 1
    return "".join(str(min(9, round(9 * max(0, v / top - 0.12) ** 0.8))) for v in steps)


async def main():
    wanted = {f"day{int(d):02d}" for d in sys.argv[1:]}
    lines = [l for l in script() if not wanted or l["id"][:5] in wanted]
    gate = asyncio.Semaphore(4)
    await asyncio.gather(*(record(l, gate) for l in lines))
    (HERE / "loudness.json").write_text(json.dumps({f.stem: loudness(f) for f in sorted(HERE.glob("day??_?.mp3"))}, indent=0))
    print(len(lines), "lines ready")


asyncio.run(main())
