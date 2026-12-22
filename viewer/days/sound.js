// Film sound: recorded voices from days/voices, plus wind, war drums, distant armies and rushing air made live in the browser.
// createSound() returns start(), say(id) -> seconds, rush(0..1) for flying shots, and pause(on).
const files = import.meta.glob("./voices/*.mp3", { query: "?url", import: "default", eager: true });
const VOICES = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.match(/([^/]+)\.mp3$/)[1], url]));

export function createSound() {
  let audio = null, out, bed, rushGain, voice = null, begun = 0, hiss = null, spoken = {};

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

  function drum(when, deep, level) {
    const tone = audio.createOscillator(), gain = audio.createGain();
    tone.frequency.setValueAtTime(deep ? 92 : 150, when);
    tone.frequency.exponentialRampToValueAtTime(deep ? 38 : 72, when + 0.16);
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + (deep ? 0.95 : 0.4));
    tone.connect(gain).connect(bed);
    tone.start(when);
    tone.stop(when + 1);
  }

  function beat() {
    if (audio.state === "running") {
      const t = audio.currentTime + 0.05;
      [[0, 1, 0.5], [0.42, 0, 0.13], [0.63, 0, 0.17], [0.84, 1, 0.34], [1.68, 1, 0.42], [2.1, 0, 0.11], [2.31, 0, 0.13], [2.52, 0, 0.15]].forEach(([at, deep, level]) => drum(t + at, deep, level * (0.85 + Math.random() * 0.3)));
    }
    setTimeout(beat, 3360);
  }

  async function start() {
    if (audio) return;
    audio = new AudioContext();
    out = audio.createDynamicsCompressor();
    bed = audio.createGain();
    bed.gain.value = 0.55;
    bed.connect(out).connect(audio.destination);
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
    beat();
    await Promise.all(Object.entries(VOICES).map(async ([id, url]) => (spoken[id] = await audio.decodeAudioData(await (await fetch(url)).arrayBuffer()))));
  }

  function say(id) {
    const buffer = spoken[id];
    if (!audio || !buffer) return 0;
    voice?.stop();
    voice = audio.createBufferSource();
    const gain = audio.createGain();
    gain.gain.value = 1.35;
    voice.buffer = buffer;
    voice.connect(gain).connect(out);
    voice.start();
    begun = audio.currentTime;
    bed.gain.setTargetAtTime(0.24, audio.currentTime, 0.15);
    bed.gain.setTargetAtTime(0.55, audio.currentTime + buffer.duration, 0.6);
    return buffer.duration;
  }

  function boom(size, kind) {
    if (!audio || audio.state !== "running") return;
    const t = audio.currentTime, level = Math.min(1.4, 0.55 * size), source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    drum(t, 1, level);
    hiss ??= noise(1.5, 0.3).buffer;
    source.buffer = hiss;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(kind === "lightning" ? 7000 : 2600, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + 0.9);
    gain.gain.setValueAtTime(level * 0.7, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    source.connect(filter).connect(gain).connect(bed);
    source.start(t);
    source.stop(t + 1.3);
  }

  function thunder() {
    if (audio?.state !== "running") return;
    [0.25, 0.7, 1.3].forEach((wait, i) => setTimeout(() => boom(1.5 - i * 0.35, "thunder"), wait * 1000));
  }

  return {
    start, say, boom, thunder,
    get spoken() { return audio && voice ? audio.currentTime - begun : null; },
    rush: (amount) => rushGain?.gain.setTargetAtTime(amount * 2.2, audio.currentTime, 0.12),
    pause: (on) => (on ? audio?.suspend() : audio?.resume()),
  };
}
