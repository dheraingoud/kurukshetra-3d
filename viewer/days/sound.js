// Film sound: acted voices, battle hits, and a score that melts from theme to theme, over wind, far armies and rushing air made live in the browser.
// createSound() returns start(), prepare(day), say(id), hit(name, { level, pan }), boom(size, kind, pan), score(day, seconds), rush(0..1), slow(pace), pause(on), silent.
import { SCORE } from "./score/score.js";

const urls = (files) => Object.fromEntries(Object.entries(files).map(([path, url]) => [path.match(/([^/]+)\.mp3$/)[1], url]));
const VOICES = urls(import.meta.glob("./voices/*.mp3", { query: "?url", import: "default", eager: true }));
const THEMES = urls(import.meta.glob("./score/*.mp3", { query: "?url", import: "default", eager: true }));
const HITS = urls(import.meta.glob("./score/hits/*.mp3", { query: "?url", import: "default", eager: true }));
const PAD = 0.2, MUSIC = 0.62;
const LEVELS = { twang: 0.5, whoosh: 0.55, thunk: 0.6, clang: 0.75, volley: 0.8, braam: 0.7, conch: 0.5, dust: 0.8, lightning: 0.85, fire: 0.85, water: 0.8, gold: 0.75, green: 0.8 };

export function createSound() {
  let audio = null, out, bed, blows, music, duck, tone, rushGain, voice = null, begun = 0;
  const kept = new Map(), recent = {}, takes = {}, asked = new Set();
  let playing = null, wanted = null, cue = "";

  function noise(seconds, tint) {
    const buffer = audio.createBuffer(2, audio.sampleRate * seconds, audio.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      let last = 0;
      for (let i = 0; i < data.length; i++) data[i] = last = last * tint + (Math.random() * 2 - 1) * (1 - tint);
    }
    const source = audio.createBufferSource();
    Object.assign(source, { buffer, loop: true });
    source.start();
    return source;
  }

  function strip(source, type, frequency, q, level, target = bed) {
    const filter = audio.createBiquadFilter(), gain = audio.createGain();
    Object.assign(filter, { type });
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(target);
    return { filter, gain };
  }

  function keep(id, url) {
    if (!kept.has(id)) kept.set(id, { ready: fetch(url).then((r) => r.arrayBuffer()).then((data) => audio.decodeAudioData(data)).then((buffer) => (kept.get(id) && (kept.get(id).buffer = buffer))).catch(() => kept.delete(id)) });
    return kept.get(id);
  }

  function prepare(day) {
    asked.add(day);
    if (!audio) return;
    const near = (id) => id.startsWith(`day${String(day).padStart(2, "0")}`) || id.startsWith(`day${String(day + 1).padStart(2, "0")}`);
    const themes = new Set([day, day + 1].flatMap((d) => (SCORE[d] ?? []).map((c) => c[1])));
    for (const id of kept.keys()) if ((id in VOICES && !near(id)) || (id in THEMES && !themes.has(id) && playing?.name !== id)) kept.delete(id);
    Object.keys(VOICES).filter(near).forEach((id) => keep(id, VOICES[id]));
    [...themes].filter(Boolean).reduce((before, id) => before.then(() => keep(id, THEMES[id]).ready), Promise.resolve());
  }

  function start() {
    if (audio) return;
    audio = new AudioContext();
    out = audio.createDynamicsCompressor();
    Object.assign(out.threshold, { value: -14 });
    out.connect(audio.destination);
    [bed, blows, duck] = [0.4, 0.9, 1].map((level) => { const g = audio.createGain(); g.gain.value = level; g.connect(out); return g; });
    tone = audio.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 18000;
    music = audio.createGain();
    music.gain.value = MUSIC;
    music.connect(tone).connect(duck);
    const wind = strip(noise(7, 0.97), "bandpass", 340, 0.5, 1.5), sway = audio.createOscillator(), depth = audio.createGain();
    sway.frequency.value = 0.09;
    depth.gain.value = 170;
    sway.connect(depth).connect(wind.filter.frequency);
    sway.start();
    const crowd = strip(noise(5, 0.6), "bandpass", 620, 1.4, 0.11), swell = audio.createOscillator(), rise = audio.createGain();
    swell.frequency.value = 0.21;
    rise.gain.value = 0.05;
    swell.connect(rise).connect(crowd.gain.gain);
    swell.start();
    rushGain = strip(noise(4, 0.9), "bandpass", 520, 0.7, 0).gain;
    for (const id in HITS) {
      keep(id, HITS[id]);
      (takes[id.replace(/\d+$/, "")] ??= []).push(id);
    }
    asked.forEach(prepare);
  }

  const live = () => audio?.state === "running";

  function source(buffer, level, target, pan = 0) {
    const node = audio.createBufferSource(), gain = audio.createGain(), side = audio.createStereoPanner();
    node.buffer = buffer;
    gain.gain.value = level;
    side.pan.value = pan;
    node.connect(gain).connect(side).connect(target);
    return { node, gain };
  }

  function say(id) {
    const buffer = kept.get(id)?.buffer;
    if (!live() || !buffer) return 0;
    const now = audio.currentTime;
    if (voice) voice.gain.gain.setTargetAtTime(0, now, 0.08), voice.node.stop(now + 0.5);
    voice = source(buffer, 1.5, out);
    voice.node.start();
    begun = now;
    for (const [bus, low, full] of [[bed, 0.08, 0.4], [duck, 0.2, 1], [blows, 0.22, 0.9]]) {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setTargetAtTime(low, now, 0.12);
      bus.gain.setTargetAtTime(full, now + buffer.duration - 0.4, 0.5);
    }
    return buffer.duration;
  }

  function hit(name, { level = 1, pan = 0, gap = 0.07 } = {}) {
    if (!live() || !takes[name]) return;
    const now = audio.currentTime, last = (recent[name] ??= []);
    while (last.length && now - last[0] > 0.2) last.shift();
    if (last.length && now - last.at(-1) < gap) return;
    if (last.length > 3) return;
    last.push(now);
    const buffer = kept.get(takes[name][Math.floor(Math.random() * takes[name].length)])?.buffer;
    if (!buffer) return;
    const { node } = source(buffer, level * LEVELS[name] * (0.88 + Math.random() * 0.24), blows, Math.max(-0.9, Math.min(0.9, pan)));
    node.playbackRate.value = name === "braam" || name === "conch" || name === "gold" ? 1 : 0.92 + Math.random() * 0.16;
    node.start();
  }

  function boom(size, kind, pan = 0) {
    hit(takes[kind] ? kind : "dust", { level: Math.min(1.3, 0.3 + 0.42 * size), pan });
  }

  function theme(name, level) {
    wanted = { name, level };
    if (!audio) return;
    const now = audio.currentTime;
    if (playing && playing.name === name) return playing.gain.gain.setTargetAtTime(level, now, 0.6);
    if (name && !keep(name, THEMES[name]).buffer) {
      kept.get(name).ready.then(() => wanted.name === name && kept.get(name)?.buffer && theme(name, wanted.level));
      return;
    }
    if (playing) {
      playing.gain.gain.cancelScheduledValues(now);
      playing.gain.gain.setTargetAtTime(0, now, name ? 0.55 : 0.1);
      playing.node.stop(now + (name ? 3.5 : 0.8));
      playing = null;
    }
    if (!name) return;
    const part = source(kept.get(name).buffer, 0, music);
    Object.assign(part.node, { loop: true, loopStart: PAD, loopEnd: part.node.buffer.duration - PAD });
    part.node.start(0, PAD);
    part.gain.gain.setTargetAtTime(level, now, 0.22);
    playing = { ...part, name };
  }

  function score(day, seconds) {
    const list = SCORE[day], i = list.findLastIndex((c) => c[0] <= seconds);
    if (i < 0 || cue === `${day}:${i}`) return;
    cue = `${day}:${i}`;
    const [at, name, level = 1, opening] = list[i];
    theme(name, level);
    if (opening && seconds - at < 0.5) hit(opening);
  }

  function thunder() {
    if (live()) [0.25, 0.7, 1.3].forEach((wait, i) => setTimeout(() => hit("dust", { level: 0.9 - i * 0.2, pan: Math.random() - 0.5 }), wait * 1000));
  }

  return {
    start, prepare, say, hit, boom, thunder, score,
    get spoken() { return live() && voice ? audio.currentTime - begun : null; },
    get silent() { return !live(); },
    get state() { return { state: audio?.state, playing: playing?.name ?? null, kept: [...kept].filter(([, v]) => v.buffer).length, cue }; },
    wake: () => audio?.resume(),
    rush: (amount) => rushGain?.gain.setTargetAtTime(amount * 1.8, audio.currentTime, 0.12),
    slow: (pace) => tone?.frequency.setTargetAtTime(pace < 0.9 ? 900 : 18000, audio.currentTime, 0.09),
    pause: (on) => (on ? audio?.suspend() : audio?.resume()),
  };
}
