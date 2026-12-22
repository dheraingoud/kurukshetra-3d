// Browser test bench for game assets: Krishna driving Arjuna's four-horse chariot, three heroes on foot, every exported clip playable.
// Wheel speed is driven by ground speed so the tyres never skid.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import arjunaUrl from "../models/arjuna/arjuna.glb?url";
import bhishmaUrl from "../models/bhishma/bhishma.glb?url";
import chariotUrl from "../models/chariot/chariot.glb?url";
import dronaUrl from "../models/drona/drona.glb?url";
import horseUrl from "../models/horse/horse.glb?url";
import karnaUrl from "../models/karna/karna.glb?url";
import krishnaUrl from "../models/krishna/krishna.glb?url";
import { createArrowEffect } from "./arrow_fx.js";
import { createReins } from "./reins.js";

const WHEEL_TURN = 2 * Math.PI * 0.85;
const SPEEDS = { idle: 0, trot: 4, gallop: 11, halt: 0 };
const TILE = 6;
const TEAM = [
  { coat: "shaibya", offset: 0 },
  { coat: "sugriva", offset: 0.06 },
  { coat: "meghapushpa", offset: 0.03 },
  { coat: "balahaka", offset: 0.1 },
];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#c39a6b");
scene.fog = new THREE.Fog("#c39a6b", 24, 85);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;

const sun = new THREE.DirectionalLight("#ffd9a0", 3.2);
sun.position.set(7, 10, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -6, far: 30 });
scene.add(sun, new THREE.HemisphereLight("#ffe9c8", "#7a5232", 0.5));

function sandTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d");
  g.fillStyle = "#7d5a35";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = Math.random() > 0.5 ? "#9a744899" : "#5c402499";
    const r = Math.random() * 3 + 0.5;
    g.fillRect(Math.random() * 512, Math.random() * 512, r, r);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.set(180 / TILE, 180 / TILE);
  texture.anisotropy = 8;
  return texture;
}

const sand = sandTexture();
const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), new THREE.MeshStandardMaterial({ map: sand, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
camera.position.set(8.4, 4.0, 11.6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2.9, 0.9);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 2;
controls.maxDistance = 30;

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const [gltf, hero, horse, krishna, bhishma, karna, drona] = await Promise.all([chariotUrl, arjunaUrl, horseUrl, krishnaUrl, bhishmaUrl, karnaUrl, dronaUrl].map((url) => loader.loadAsync(url)));
const chariot = gltf.scene;
let triangles = 0;
chariot.getObjectByName("socket_archer").add(hero.scene);
krishna.scene.position.x = 0.2;
chariot.getObjectByName("socket_driver").add(krishna.scene);
const team = TEAM.map(({ coat, offset }, i) => {
  const body = clone(horse.scene);
  TEAM.filter((t) => t.coat !== coat).forEach((t) => body.getObjectByName(t.coat).removeFromParent());
  chariot.getObjectByName(`socket_horse_${i + 1}`).add(body);
  const gait = new THREE.AnimationMixer(body);
  const gaits = Object.fromEntries(horse.animations.map((c) => [c.name, gait.clipAction(c).play()]));
  for (const name in gaits) gaits[name].time = gaits[name].getClip().duration * (name === "idle" ? i * 0.27 : offset);
  return { body, mixer: gait, gaits };
});
bhishma.scene.position.set(3.1, 0, 1.6);
karna.scene.position.set(-3.1, 0, 1.6);
drona.scene.position.set(4.9, 0, 0.6);
const onFoot = [bhishma.scene, karna.scene, drona.scene];
for (const root of [chariot, ...onFoot]) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = !o.isSkinnedMesh;
    triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3;
  });
  scene.add(root);
}

const figure = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.36, 6, 16), new THREE.MeshStandardMaterial({ color: "#2f4f86", roughness: 0.8 }));
figure.position.y = 0.9;
figure.castShadow = true;
figure.visible = false;
chariot.getObjectByName("socket_archer").add(figure);

const guides = [figure];
function addGuide(socket, size, position, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color, roughness: 0.8, transparent: true, opacity: 0.7 }));
  mesh.position.set(...position);
  mesh.visible = false;
  mesh.name = `guide_${socket}`;
  chariot.getObjectByName(socket).add(mesh);
  guides.push(mesh);
}
addGuide("socket_archer", [0.05, 1.6, 0.05], [0.78, 1.54, -0.15], "#1f7a5c");
for (let i = 1; i <= 4; i++) addGuide(`socket_horse_${i}`, [0.6, 1.5, 2.2], [0, 0.75, -0.2], "#e8e2d6");

const mixer = new THREE.AnimationMixer(chariot);
const actions = Object.fromEntries(gltf.animations.map((c) => [c.name, mixer.clipAction(c)]));
actions.halt.setLoop(THREE.LoopOnce);
actions.halt.clampWhenFinished = true;
actions.wheel_spin.play();

function createArcher(model, rest, element) {
  const mixer = new THREE.AnimationMixer(model.scene);
  const actions = Object.fromEntries(model.animations.map((c) => [c.name, mixer.clipAction(c)]));
  actions.shoot.setLoop(THREE.LoopOnce);
  actions.shoot.clampWhenFinished = true;
  const effect = createArrowEffect(scene, model.scene, element);
  const archer = { mixer, actions, clip: null };
  archer.perform = (name, fade = 0.35) => {
    if (archer.clip === name && name !== "shoot") return;
    const next = actions[name].reset().play();
    if (archer.clip && archer.clip !== name) next.crossFadeFrom(actions[archer.clip], fade, false);
    archer.clip = name;
  };
  archer.update = (dt) => {
    mixer.update(dt);
    effect(dt, model.scene.visible ? archer.clip : null, actions[archer.clip].time);
  };
  mixer.addEventListener("finished", () => archer.clip === "shoot" && archer.perform(rest(), 0.25));
  return archer;
}

const arjuna = createArcher(hero, () => restClip(), "lightning");
const elder = createArcher(bhishma, () => "stand", "water");
const sunborn = createArcher(karna, () => "stand", "fire");
elder.perform("stand");
const teacher = createArcher(drona, () => "stand", "astra");
sunborn.perform("stand");
teacher.perform("stand");

const driverMixer = new THREE.AnimationMixer(krishna.scene);
const driverActions = Object.fromEntries(krishna.animations.map((c) => [c.name, driverMixer.clipAction(c)]));
for (const once of ["urge", "pull"]) {
  driverActions[once].setLoop(THREE.LoopOnce);
  driverActions[once].clampWhenFinished = true;
}
let driverClip = null;

function driver(name, fade = 0.3) {
  if (driverClip === name) return;
  const next = driverActions[name].reset().play();
  if (driverClip) next.crossFadeFrom(driverActions[driverClip], fade, false);
  driverClip = name;
}

driverMixer.addEventListener("finished", () => driver(driverClip === "urge" ? "drive" : "hold", 0.35));

const state = { clip: null, speed: 0, time: 0, paused: false };
const restClip = () => (state.clip === "idle" ? "stand" : "ride");
const nav = document.querySelector("nav");
const buttons = {};

function play(name) {
  if (state.clip === name) return;
  const next = actions[name].reset().play();
  if (state.clip) next.crossFadeFrom(actions[state.clip], name === "halt" ? 0.15 : 0.5, false);
  driver({ idle: driverClip === "pull" ? "pull" : "hold", halt: "pull" }[name] ?? "urge", 0.3);
  state.clip = name;
  if (arjuna.clip !== "shoot" && arjuna.clip !== "aim") arjuna.perform(restClip(), 0.6);
  for (const key in SPEEDS) buttons[key].setAttribute("aria-pressed", key === name);
}

function addButton(label, onClick) {
  const b = document.createElement("button");
  b.textContent = label;
  b.addEventListener("click", () => onClick(b));
  nav.append(b);
  return b;
}

for (const name in SPEEDS) buttons[name] = addButton(name[0].toUpperCase() + name.slice(1), () => play(name));

function addToggle(label, objects, on) {
  const button = addButton(label, (b) => {
    const show = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", show);
    objects.forEach((o) => (o.visible = show));
  });
  button.setAttribute("aria-pressed", on);
}

const parts = (prefix) => {
  const found = [];
  chariot.traverse((o) => o.isMesh && o.name.startsWith(prefix) && found.push(o));
  return found;
};
const stand = parts("stand");
for (const [name, archer, rest] of [["Arjuna", arjuna, restClip], ["Bhishma", elder, () => "stand"], ["Karna", sunborn, () => "stand"], ["Drona", teacher, () => "stand"]]) {
  addButton(`${name}: shoot`, () => archer.clip !== "shoot" && archer.perform("shoot", 0.2));
  addButton(`${name}: aim`, () => archer.perform(archer.clip === "aim" ? rest() : "aim", 0.6));
}
addToggle("Size guides", guides, false);

parts("reins").forEach((o) => (o.visible = false));
chariot.updateMatrixWorld(true);
const updateReins = createReins(
  scene,
  team.map(({ body }, i) => ({ horse: body, grip: krishna.scene.getObjectByName(i < 2 ? "grip_L" : "grip_R"), anchor: [0, 1.57, 0.02], spread: (i % 2) * 0.012 })),
);

mixer.addEventListener("finished", () => state.clip === "halt" && play("idle"));
play("idle");

function driveTeam(dt) {
  const moving = THREE.MathUtils.smoothstep(state.speed, 0, 1.4);
  const galloping = THREE.MathUtils.smoothstep(state.speed, 5.5, 7.5);
  for (const { mixer: gait, gaits } of team) {
    gaits.idle.setEffectiveWeight(1 - moving);
    gaits.trot.setEffectiveWeight(moving * (1 - galloping)).setEffectiveTimeScale(Math.max(state.speed, 1.5) / SPEEDS.trot);
    gaits.gallop.setEffectiveWeight(moving * galloping).setEffectiveTimeScale(Math.max(state.speed, 5) / SPEEDS.gallop);
    gait.update(dt);
  }
}

function step(dt) {
  state.speed += (SPEEDS[state.clip] - state.speed) * (1 - Math.exp(-dt * (state.clip === "halt" ? 3.5 : 1.8)));
  if (Math.abs(state.speed) < 0.01) state.speed = 0;
  actions.wheel_spin.setEffectiveTimeScale(state.speed / WHEEL_TURN);
  sand.offset.y = (sand.offset.y - (state.speed * dt) / TILE) % 1;
  stand.forEach((o) => (o.visible = state.speed === 0));
  onFoot.forEach((o) => (o.visible = state.speed === 0));
  mixer.update(dt);
  driveTeam(dt);
  driverActions.drive.setEffectiveTimeScale(state.speed > 7 ? 1.15 : 0.85);
  driverMixer.update(dt);
  state.time += dt;
  chariot.updateMatrixWorld(true);
  arjuna.update(dt);
  elder.update(dt);
  sunborn.update(dt);
  teacher.update(dt);
  chariot.updateMatrixWorld(true);
  updateReins(state.time, state.speed);
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", resize);
resize();

const timer = new THREE.Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  if (!state.paused) step(Math.min(timer.getDelta(), 0.1));
  controls.update();
  renderer.render(scene, camera);
});

document.querySelector("#info").textContent = `Krishna, Arjuna, Bhishma, Karna, Drona, chariot and horses · ${Math.round(triangles).toLocaleString()} triangles`;
window.bench = { team, krishna, driverActions, driver, THREE, scene, camera, controls, renderer, chariot, mixer, actions, hero, bhishma, karna, drona, arjuna, elder, sunborn, teacher, state, play, step, animations: gltf.animations };
