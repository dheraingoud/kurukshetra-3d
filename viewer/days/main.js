// The 18 days of Kurukshetra as one film: a single camera flies left and right across one battlefield, from day to day.
// URL hash #7 starts at day 7. window.show drives it for testing: await show.go(7), show.seek(seconds), show.paused.
import * as THREE from "three";
import { createField } from "./field.js";
import { LINES } from "./lines.js";
import { createSound } from "./sound.js";
import { TONES, lengthOf, loudness } from "./speech.js";
import { createWorld } from "./stage.js";

const files = import.meta.glob("./scenes/day*.js");
const days = Object.keys(files).map((path) => +path.match(/\d+/)[0]).sort((a, b) => a - b);
const FLIGHT = 6.5, GAP = 66, ASIDE = 31;
const place = (day) => ({ x: day % 2 ? -ASIDE : ASIDE, z: -(day - 1) * GAP, turn: day % 2 ? 1.12 : -1.12 });
const $ = (id) => document.getElementById(id);
const { smoothstep, smootherstep, clamp } = THREE.MathUtils;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);
const world = await createWorld(renderer), field = createField(world, days.map(place)), sound = createSound();
const show = (window.show = { world, day: 0, seconds: 0, paused: false, here: null, ahead: null, flight: 0, go, seek, tick, sound });
let ticket = 0;
world.heard = sound.boom;
world.weather.onThunder = sound.thunder;
const voiceOf = (day, i) => `day${String(day).padStart(2, "0")}_${i}`;

async function build(day) {
  const scene = Object.create((await files[`./scenes/day${String(day).padStart(2, "0")}.js`]()).default);
  const stage = world.station(place(day));
  stage.mood(scene.mood ?? "morning");
  await scene.build(stage);
  LINES[day].forEach((line, i) => {
    const at = scene.cues?.[i];
    if (at !== undefined && line.who !== "narrator" && scene.frames?.[i] !== null) stage.focus(line.who, Math.max(0, at - 0.9), at + lengthOf(voiceOf(day, i)) - 0.2, { size: "bust", ...scene.frames?.[i] });
  });
  if (import.meta.env.DEV) inspect(day, scene, stage);
  stage.step(0.001, 0);
  await renderer.compileAsync(stage.root, world.camera, world.scene);
  return { day, scene, stage, seconds: 0, spoken: 0, length: scene.length ?? 14 };
}

function inspect(day, scene, stage) {
  LINES[day].forEach((_, i) => {
    const from = scene.cues?.[i], to = from + lengthOf(voiceOf(day, i)), next = scene.cues?.[i + 1] ?? scene.length - 0.5;
    if (!(to <= next)) console.warn(`day ${day} line ${i} ends at ${to?.toFixed(1)}, after ${next}`);
    for (let t = from; t < to; t += 0.05) if (stage.tempo(t) < 0.98) return console.warn(`day ${day} line ${i} is spoken during slow motion at ${t.toFixed(1)}`);
  });
}

async function go(day) {
  const mine = ++ticket;
  $("veil").classList.add("on");
  await new Promise((r) => setTimeout(r, 500));
  for (const part of [show.here, await show.ahead]) part?.stage.leave();
  Object.assign(show, { here: null, ahead: null, flight: 0 });
  const part = await build(day);
  if (mine !== ticket) return part.stage.leave();
  arrive(part);
  tick(0.001);
  $("veil").classList.remove("on");
}

function arrive(part) {
  Object.assign(show, { here: part, day: part.day, seconds: 0, ahead: null, flight: 0 });
  history.replaceState(null, "", `#${part.day}`);
  $("speech").classList.remove("on");
  title(part);
  const next = days[days.indexOf(part.day) + 1];
  if (next) {
    const mine = ticket;
    show.ahead = new Promise((r) => setTimeout(r, 1200)).then(() => (mine === ticket ? build(next) : null)).then((p) => (mine === ticket ? (show.next = p) : (p?.stage.leave(), null)));
  }
}

function title({ day, scene }) {
  $("day").textContent = `Day ${day}`;
  $("title").textContent = scene.title;
  $("line").textContent = scene.line;
  $("words").classList.remove("on");
  void $("words").offsetWidth;
  $("words").classList.add("on");
}

function play(part, dt, running) {
  const { id, since, hero } = part.saying ?? {}, heard = sound.spoken;
  const told = part.seconds - since;
  if (id) hero?.speak(loudness(id, heard !== null && Math.abs(heard - told) < 1.5 ? heard : told));
  if (running) part.seconds += dt;
  part.scene.update?.(part.seconds, dt, part.stage);
  part.stage.step(dt, part.seconds);
  const line = LINES[part.day]?.[part.spoken], at = part.scene.cues?.[part.spoken];
  if (running && line && part.seconds >= at) {
    const id = voiceOf(part.day, part.spoken++), long = lengthOf(id) + 0.3;
    sound.say(id);
    part.stage.speaker(line.who)?.feel(TONES[line.tone]);
    part.saying = { id, since: part.seconds, hero: part.stage.speaker(line.who) };
    $("speech").innerHTML = "";
    if (line.who !== "narrator") $("speech").append(Object.assign(document.createElement("b"), { textContent: line.who[0].toUpperCase() + line.who.slice(1) }));
    $("speech").append(line.text);
    $("speech").classList.add("on");
    clearTimeout(show.hush);
    show.hush = setTimeout(() => $("speech").classList.remove("on"), long * 1000);
  }
}

const lift = new THREE.Vector3(), a1 = new THREE.Vector3(), b1 = new THREE.Vector3(), ahead = new THREE.Vector3(), p0 = new THREE.Vector3(), p2 = new THREE.Vector3();
function bezier(out, a, b, c, d, t) {
  const u = 1 - t;
  return out.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
}

function fly(from, to, t) {
  const A = from.stage.pose(from.length, from.length), B = to.stage.pose(0, to.length), k = smootherstep(t, 0, 1) * 0.75 + t * 0.25;
  const span = A.position.distanceTo(B.position);
  a1.copy(A.position).addScaledVector(lift.copy(A.position).sub(A.look).setY(0).normalize(), span * 0.16).add(lift.set(0, 7 + span * 0.05, -span * 0.12));
  b1.copy(B.position).addScaledVector(lift.copy(B.position).sub(B.look).setY(0).normalize(), span * 0.3).add(lift.set(0, 3.5, span * 0.1));
  const position = bezier(new THREE.Vector3(), A.position, a1, b1, B.position, k);
  bezier(p0, A.position, a1, b1, B.position, Math.max(0, k - 0.03));
  bezier(p2, A.position, a1, b1, B.position, Math.min(1, k + 0.03));
  ahead.copy(p2).sub(p0).normalize().multiplyScalar(18).add(position).setY(1.6);
  const look = A.look.clone().lerp(ahead, smoothstep(t, 0, 0.38)).lerp(B.look, smootherstep(t, 0.4, 0.96));
  const swing = clamp((p2.x - position.x) * (position.z - p0.z) - (p2.z - position.z) * (position.x - p0.x), -3, 3);
  return { position, look, fov: THREE.MathUtils.lerp(A.fov, B.fov, k) + 12 * Math.sin(Math.PI * k), roll: -swing * 0.09 * Math.sin(Math.PI * t) };
}

function tick(dt, draw = true) {
  const here = show.here;
  if (!here) return;
  const done = here.seconds >= here.length, next = show.next?.day > here.day ? show.next : null, pace = done && next ? 1 : world.stop > 0 ? 0.05 : here.stage.tempo(here.seconds);
  world.stop -= dt;
  dt *= pace;
  play(here, dt, !done || !next);
  show.seconds = here.seconds;
  if (done && next) {
    show.flight += dt / FLIGHT;
    play(next, dt, false);
    const t = Math.min(1, show.flight);
    world.applyLight(world.mixLight(here.stage.light, next.stage.light, smootherstep(t, 0.1, 0.9)));
    world.view(fly(here, next, t), dt);
    $("words").classList.toggle("on", false);
    sound.rush(Math.sin(Math.PI * t));
    if (t >= 1) {
      here.stage.leave();
      show.next = null;
      arrive(next);
    }
  } else {
    world.applyLight(here.stage.light);
    world.view(here.stage.pose(Math.min(here.seconds, here.length), here.length), dt);
    sound.rush(0.45 * (1 - pace));
  }
  if (done && here.day === days.at(-1) && !show.ended) {
    show.ended = true;
    setTimeout(finish, 1800);
  }
  field.calm = !!here.scene.calm;
  field.update(dt);
  world.advance(dt);
  if (draw) world.render();
}

function seek(seconds) {
  while (show.seconds < seconds && show.here.seconds < show.here.length) tick(Math.min(1 / 30, seconds - show.seconds + 1e-4), false);
  world.render();
}

function resize() {
  world.camera.aspect = innerWidth / innerHeight;
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", resize);
resize();
const jump = (step) => days[days.indexOf(show.day) + step] && go(days[days.indexOf(show.day) + step]);
function hold() {
  show.paused = !show.paused;
  sound.pause(show.paused);
}
addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") jump(1);
  if (e.key === "ArrowLeft") jump(-1);
  if (e.key === " " && show.started) hold();
});
const SHARP = [0.6, 0.75, 0.9, 1, 1.25, 1.5, 1.75].filter((r) => r <= Math.min(devicePixelRatio, 1.75) || r <= 1);
let pace = 0.025, held = 0, sharp = SHARP.length - 1;
function steady(gap) {
  if (gap > 0.4 || !show.started || show.paused) return;
  pace += (gap - pace) * 0.05;
  if ((held += gap) < 1.6) return;
  const next = pace > 0.034 ? sharp - 1 : pace < 0.0185 ? sharp + 1 : sharp;
  if (!SHARP[next] || next === sharp) return;
  held = 0;
  sharp = next;
  renderer.setPixelRatio(SHARP[sharp]);
}

const timer = new THREE.Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  const dt = Math.min(timer.getDelta(), 0.05);
  steady(timer.getDelta());
  if (!show.paused && show.started) tick(dt);
});

const first = days.includes(+location.hash.slice(1)) ? +location.hash.slice(1) : days[0];
go(first).then(() => ($("begin").disabled = false));
$("begin").addEventListener("click", async () => {
  $("begin").disabled = true;
  document.documentElement.requestFullscreen?.().catch(() => {});
  sound.start();
  if (show.ended) await go(days[0]);
  Object.assign(show, { started: true, ended: false });
  $("cover").classList.add("gone");
  document.body.classList.add("playing");
  title(show.here);
});

function finish() {
  $("begin").disabled = false;
  $("note").textContent = "Where there is dharma, there is victory.";
  $("begin").textContent = "Watch again";
  $("speech").classList.remove("on");
  $("cover").classList.remove("gone");
  document.body.classList.remove("playing");
}
