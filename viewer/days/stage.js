// One battlefield for all 18 days: sky, sun, ground and camera are shared, and every scene gets its own placed station on it.
// createWorld(renderer).station(place) returns the stage object a scene's build(stage) receives. See days/README.md.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { createArrowEffect } from "../arrow_fx.js";
import { createReins } from "../reins.js";
import { createAura } from "./aura.js";
import { createBlasts } from "./blast.js";
import { loadSoldiers, ranks } from "./crowd.js";
import { LIVERIES, dressChariot, dressHorse } from "./liveries.js";
import { createPuffs } from "./puffs.js";
import { quality, small } from "./device.js";
import { NOISE, createWeather } from "./weather.js";
import { createShots } from "./shots.js";
import { addFace } from "./speech.js";

const MODELS = Object.fromEntries(Object.entries(import.meta.glob(["../../models/*/*.glb", "!**/*.raw.glb", "!**/*.tmp.glb", "!**/*_shape.glb", "!**/*_head.glb"], { query: "?url", import: "default", eager: true }))
  .map(([path, url]) => [path.split("/").at(-1).replace(".glb", ""), url]));
const breathe = () => new Promise((r) => setTimeout(r, 16));
const SHOTS = { face: [1.75, 25, 0.0], bust: [2.7, 27, 0.16], full: [5.6, 32, 0.55] }, EASE = 1.1;
const COATS = ["shaibya", "sugriva", "meghapushpa", "balahaka"];

export const MOODS = {
  morning: { top: "#6fa3cf", low: "#f6dfb4", sun: "#fff0cf", at: [-0.5, 0.3, 0.8], power: 3.2, fill: 0.7, fog: [30, 130], cloud: 0.35, glow: 1 },
  noon: { top: "#78b0dc", low: "#e9e2cf", sun: "#fffaf0", at: [0.2, 0.9, 0.4], power: 3.8, fill: 0.8, fog: [35, 140], cloud: 0.2, glow: 0.8 },
  sunset: { top: "#5a4a63", low: "#f58a3c", sun: "#ff9a4a", at: [0.55, 0.13, -0.8], power: 3.4, fill: 0.6, fog: [25, 120], cloud: 0.75, glow: 1.6 },
  dust: { top: "#9a6b42", low: "#c98f55", sun: "#ffc98a", at: [-0.4, 0.5, -0.7], power: 2.6, fill: 0.7, fog: [10, 70], cloud: 0.8, glow: 1 },
  smoke: { top: "#23252a", low: "#6e5b4c", sun: "#ffb47a", at: [0.5, 0.35, -0.6], power: 2.2, fill: 0.5, fog: [14, 85], cloud: 1, glow: 0.5 },
  dusk: { top: "#262c4a", low: "#b07a86", sun: "#c9a2c8", at: [-0.6, 0.12, -0.8], power: 1.6, fill: 0.55, fog: [20, 105], cloud: 0.6, glow: 0.7 },
  night: { top: "#050914", low: "#1c2740", sun: "#9db8ff", at: [0.4, 0.7, 0.5], power: 1.1, fill: 0.35, fog: [16, 90], cloud: 0.4, glow: 0.4, stars: 1 },
  cosmic: { top: "#0a0626", low: "#6a2f7a", sun: "#ffe2a0", at: [0, 0.45, 0.9], power: 3, fill: 0.6, fog: [30, 160], cloud: 0.5, glow: 0.8, stars: 1 },
};

const SKY = {
  vertexShader: "varying vec3 vRay; void main() { vRay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `
    uniform vec3 uTop, uLow, uSun, uAt; uniform float uCloud, uGlow, uStars, uTime, uFlash; varying vec3 vRay;
    ${NOISE}
    float ridge(float a, float n, float seed) { float s = 0.0, k = 0.5; for (int i = 0; i < 5; i++) { s += k * (1.0 - abs(noise(vec2(a * n, seed)) * 2.0 - 1.0)); n *= 2.17; seed += 7.7; k *= 0.48; } return s; }
    void main() {
      vec3 ray = normalize(vRay);
      float up = max(ray.y, 0.0), near = max(dot(ray, uAt), 0.0), around = atan(ray.z, ray.x), day = smoothstep(0.03, 0.5, dot(uLow, vec3(0.3, 0.5, 0.2)));
      vec3 haze = mix(uLow, uTop, 0.12), ink = mix(uLow, uTop, pow(up, 0.52));
      ink += uSun * (smoothstep(0.99955, 0.9998, near) * 6.0 + pow(near, 700.0) * 1.2 + pow(near, 26.0) * 0.32 + pow(near, 4.0) * 0.17) * uGlow;
      vec2 field = ray.xz / (ray.y + 0.4) * 160.0, star = floor(field);
      ink += step(0.9965, hash(star)) * hash(star + 3.0) * smoothstep(0.5, 0.05, length(fract(field) - 0.5)) * 1.8 * (0.75 + 0.25 * sin(uTime * 3.0 + hash(star + 7.0) * 40.0)) * uStars * smoothstep(0.05, 0.4, up);
      vec2 at = ray.xz / (ray.y + 0.13) * 1.25 + uTime * vec2(0.007, 0.003), toward = normalize(uAt.xz + 0.001) * 0.16;
      float warp = fbm(at * 0.7) * 0.9, body = fbm(at + warp) * 0.76 + fbm(at * 3.3 + warp * 2.0) * 0.24, thick = smoothstep(0.62 - 0.4 * uCloud, 1.02 - 0.32 * uCloud, body + 0.12);
      float lit = clamp((body - fbm(at + warp + toward)) * 3.2 + 0.5, 0.0, 1.0);
      vec3 cloudInk = mix(mix(uTop, uLow, 0.45) * mix(0.8, 0.45, uCloud * thick), mix(uLow, vec3(1.0), 0.35 * day) + uSun * 0.35 * day, lit) + uSun * pow(near, 5.0) * 0.8 * (1.0 - thick * 0.6) * uGlow;
      ink = mix(ink, cloudInk, thick * smoothstep(0.015, 0.2, up) * min(1.0, uCloud * 1.5));
      float wisps = smoothstep(0.5, 0.9, fbm(vec2(at.x * 0.5, at.y * 2.4) + 20.0)); ink = mix(ink, mix(uLow, vec3(1.0), 0.4 * day), wisps * 0.28 * (0.3 + 0.7 * day) * smoothstep(0.1, 0.35, up));
      ink += uFlash * vec3(0.55, 0.62, 0.8) * (0.35 + thick);
      float turn = around * 0.5;
      float far = ridge(turn, 3.0, 1.0) * 0.085 - 0.022, middle = ridge(turn + 4.0, 4.0, 5.0) * 0.06 - 0.02, wood = 0.006 + 0.007 * noise(vec2(around * 60.0, 2.0)) + 0.005 * noise(vec2(around * 190.0, 4.0)) + 0.004 * noise(vec2(around * 520.0, 6.0));
      float light = pow(max(dot(normalize(vec3(ray.x, 0.0, ray.z)), normalize(vec3(uAt.x, 0.0, uAt.z))), 0.0), 3.0);
      vec3 stone = mix(uTop * 0.55, haze, 0.72) + uSun * light * 0.06, hill = mix(uTop * 0.35 + vec3(0.03, 0.025, 0.01), haze, 0.52), trees = mix(vec3(0.05, 0.06, 0.03), haze, 0.42);
      ink = mix(ink, mix(stone, haze, smoothstep(far, far - 0.05, ray.y) * 0.75), smoothstep(far + 0.0012, far - 0.0012, ray.y));
      ink = mix(ink, mix(hill, haze, smoothstep(middle, middle - 0.035, ray.y) * 0.8), smoothstep(middle + 0.001, middle - 0.001, ray.y));
      ink = mix(ink, trees, smoothstep(wood + 0.0012, wood - 0.0012, ray.y) * smoothstep(0.3, 0.55, noise(vec2(around * 9.0, 8.0)) + 0.15));
      ink = mix(ink, haze, smoothstep(0.004, -0.004, ray.y));
      gl_FragColor = vec4(ink, 1.0);
      #include <colorspace_fragment>
    }`,
};

export async function createWorld(renderer) {
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 900);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
    ...SKY, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uAt: { value: new THREE.Vector3() }, uCloud: { value: 0 }, uGlow: { value: 1 }, uStars: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 } },
  }));
  sky.renderOrder = -1;
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadow, quality.shadow);
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 70 });
  const fill = new THREE.HemisphereLight("#ffffff", "#7a5232", 0.6);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1300), new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.55 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(sky, sun, sun.target, fill, ground);
  scene.fog = new THREE.Fog("#ffffff", 20, 100);
  const weather = createWeather({ scene, camera, renderer, ground });

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = {}, soldiers = await loadSoldiers();
  const load = (name) => (cache[name] ??= loader.loadAsync(MODELS[name]));
  const shaded = (o) => (o.traverse((m) => m.isMesh && Object.assign(m, { castShadow: !small || !/trim|jewel|reins|feather|hair|hands|bell/i.test(m.name), receiveShadow: true, frustumCulled: !m.isSkinnedMesh })), o);
  const shakes = { now: 0 }, ray0 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), aim = new THREE.Vector3();

  function lightOf(name, changes = {}, yaw = 0) {
    const m = { stars: 0, ...MOODS[name], ...changes };
    return { top: new THREE.Color(m.top), low: new THREE.Color(m.low), sun: new THREE.Color(m.sun), at: new THREE.Vector3(...m.at).normalize().applyAxisAngle(up, yaw), numbers: [m.power, m.fill, m.fog[0], m.fog[1], m.cloud, m.glow, m.stars, m.rain ?? 0, m.mist ?? 0, m.wind ?? 0.3, m.grass ?? 1] };
  }

  function mixLight(a, b, k) {
    return { top: a.top.clone().lerp(b.top, k), low: a.low.clone().lerp(b.low, k), sun: a.sun.clone().lerp(b.sun, k), at: a.at.clone().lerp(b.at, k).normalize(), numbers: a.numbers.map((n, i) => THREE.MathUtils.lerp(n, b.numbers[i], k)) };
  }

  function applyLight(light) {
    const u = sky.material.uniforms, [power, level, near, far, cloud, glow, stars, rain, mist, wind, grass] = light.numbers;
    weather.set({ rain, mist, wind, grass });
    weather.light(light.sun, light.low, power, level);
    u.uFlash.value = weather.flash;
    u.uTop.value.copy(light.top); u.uLow.value.copy(light.low); u.uSun.value.copy(light.sun); u.uAt.value.copy(light.at);
    u.uCloud.value = cloud; u.uGlow.value = glow; u.uStars.value = stars;
    sun.color.copy(light.sun); sun.intensity = power + weather.flash * 2.5;
    fill.color.copy(light.low).lerp(new THREE.Color("#ffffff"), 0.4); fill.intensity = level * 0.8;
    scene.environmentIntensity = 0.46 * level;
    scene.fog.color.copy(light.low).lerp(light.top, 0.12);
    scene.fog.near = near; scene.fog.far = far;
    ground.material.color.set("#ffffff").lerp(light.low, 0.18).multiplyScalar(1.15);
  }

  const panOf = (spot) => ray0.copy(spot).applyMatrix4(camera.matrixWorldInverse).x / (Math.abs(ray0.z) + Math.abs(ray0.x) + 4);

  function view({ position, look, fov, roll = 0, hand: held = 0 }, dt) {
    const tall = Math.min(1.6 / camera.aspect, THREE.MathUtils.lerp(1.35, 2.05, THREE.MathUtils.smoothstep(fov, 28, 52))), wide = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * Math.max(1, tall);
    camera.fov = THREE.MathUtils.radToDeg(Math.atan(wide)) * 2 + shakes.now * 3;
    camera.updateProjectionMatrix();
    const t = sky.material.uniforms.uTime.value, wave = (a, b) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.4;
    shakes.now *= Math.exp(-dt * 3.2);
    const hand = 0.015 + held * 0.045 + shakes.now * 0.25, jolt = shakes.now * 0.05;
    camera.position.set(position.x + wave(0.9, 2.3) * hand, Math.max(0.35, position.y + wave(1.3, 2.9) * hand), position.z + wave(1.1, 2.1) * hand);
    camera.lookAt(look);
    camera.rotateZ(roll + wave(0.7, 1.9) * 0.004 + Math.sin(t * 47) * jolt * 0.4);
    camera.rotateX(Math.sin(t * 53) * jolt);
    sky.position.copy(camera.position);
    ground.position.set(camera.position.x, 0, camera.position.z);
    aim.copy(look).sub(camera.position).clampLength(0, 14).add(camera.position).setY(0);
    sun.target.position.copy(aim);
    sun.position.copy(sky.material.uniforms.uAt.value).setY(Math.max(0.16, sky.material.uniforms.uAt.value.y)).multiplyScalar(34).add(aim);
  }

  const glows = new Set(), lamps = Array.from({ length: small ? 2 : 4 }, () => new THREE.PointLight("#ffffff", 0, 10, 1.5)), from = new THREE.Vector3();
  scene.add(...lamps);
  const gather = (root) => root.traverse((o) => o.isPointLight && !lamps.includes(o) && (glows.add(o), (o.visible = false)));

  function shine() {
    const lit = [...glows].filter((l) => l.intensity > 0.001).map((l) => ({ l, power: l.intensity / (1 + from.setFromMatrixPosition(l.matrixWorld).distanceTo(camera.position) / l.distance) })).sort((a, b) => b.power - a.power);
    lamps.forEach((lamp, i) => {
      const one = lit[i]?.l;
      lamp.intensity = one?.intensity ?? 0;
      if (!one) return;
      lamp.position.setFromMatrixPosition(one.matrixWorld);
      lamp.color.copy(one.color);
      Object.assign(lamp, { distance: one.distance, decay: one.decay });
    });
  }

  const blasts = createBlasts({ scene, renderer });
  gather(scene);
  const world = {
    stop: 0,
    THREE, scene, camera, renderer, view, applyLight, mixLight,
    shake: (amount) => (shakes.now = Math.max(shakes.now, amount)),
    soldiers, weather,
    advance(dt) { sky.material.uniforms.uTime.value += dt; soldiers.tick(dt); blasts.update(dt); weather.update(dt); },
    render() { scene.updateMatrixWorld(); shine(); renderer.render(scene, camera); },
    station,
    warm: () => renderer.compileAsync(scene, camera),
  };

  function station({ x = 0, z = 0, turn = 0 } = {}) {
  const root = new THREE.Group(), air = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = turn;
  root.updateMatrixWorld(true);
  root.visible = air.visible = false;
  scene.add(root, air);
  const heroes = {}, focuses = [], crowds = [];
  const slows = [], hidden = [];
  let lens = null, leader = null, jobs = [], shots = [], from = lightOf("morning", {}, turn), to = from, fade = 1, pace = 1;

  function along(seconds) {
    const i = Math.max(0, shots.findLastIndex((s) => s.t <= seconds)), a = shots[i], b = shots[Math.min(i + 1, shots.length - 1)];
    const before = shots[Math.max(0, i - 1)], after = shots[Math.min(i + 2, shots.length - 1)];
    const k = b.cut || a === b ? 0 : THREE.MathUtils.clamp((seconds - a.t) / (b.t - a.t), 0, 1);
    const p = (key) => new THREE.CatmullRomCurve3([before, a, b, after].map((s, n) => new THREE.Vector3(...s[key]).addScalar(n * 1e-5)), false, "centripetal").getPoint((1 + k) / 3);
    const ride = leader ? stage.local(leader.object.getWorldPosition(new THREE.Vector3())).sub(leader.start) : new THREE.Vector3();
    return { position: root.localToWorld(p("from").add(ride)), look: root.localToWorld(p("look").add(ride)), fov: THREE.MathUtils.lerp(a.fov, b.fov, THREE.MathUtils.smoothstep(k, 0, 1)) };
  }

  const eyes = new THREE.Vector3(), ahead = new THREE.Vector3(), spin = new THREE.Quaternion();

  function portrait({ hero, size, side = 0.45 }) {
    const [reach, fov, drop] = SHOTS[size];
    hero.bones.head.getWorldPosition(eyes);
    eyes.y += 0.07;
    hero.root.getWorldQuaternion(spin);
    ahead.set(0, 0, 1).applyQuaternion(spin).setY(0).normalize().applyAxisAngle(up, side);
    return { position: eyes.clone().addScaledVector(ahead, reach).add(new THREE.Vector3(0, size === "full" ? -0.35 : 0.02, 0)), look: eyes.clone().setY(eyes.y - drop), fov };
  }

  const stage = {
    THREE, renderer, root, MOODS,
    has: (name) => name in MODELS,
    each: (job) => (jobs.push(job), job),
    local: (v) => root.worldToLocal(v.clone()),
    shake: world.shake,
    puffs: (options) => { const p = createPuffs(renderer, options); root.add(p.mesh); jobs.push(p.update); return p; },

    mood(name, changes = {}, seconds = 0) {
      from = stage.light;
      to = lightOf(name, changes, turn);
      fade = seconds ? 0 : 1;
      pace = seconds ? 1 / seconds : 1;
    },
    get light() { return fade >= 1 ? to : mixLight(from, to, THREE.MathUtils.smootherstep(fade, 0, 1)); },

    async prop(name) {
      const model = shaded((await load(name)).scene.clone(true));
      root.add(model);
      return model;
    },

    async hero(name, { x = 0, y = 0, z = 0, turn = 0, clip = null, parent = root } = {}) {
      await breathe();
      const source = await load(name), body = shaded(clone(source.scene)), mixer = new THREE.AnimationMixer(body);
      const actions = Object.fromEntries(source.animations.map((c) => [c.name, mixer.clipAction(c)])), bends = new Map(), unbent = new Map(), bones = {};
      body.traverse((o) => o.isBone && (bones[o.name.replace(/_\d+$/, "")] ??= o));
      body.position.set(x, y, z);
      body.rotation.y = turn;
      parent.add(body);
      let effect = null, current = null, said = 0, talk = 0, nod = 0, beat = 0;
      const face = addFace(body, name);
      const q = new THREE.Quaternion(), p = new THREE.Quaternion(), r = new THREE.Quaternion(), e = new THREE.Euler();
      const hero = {
        root: body, bones, actions, mixer,
        get clip() { return current; },
        play(next, { fade = 0.3, at = 0, speed = 1, once = next === "shoot" } = {}) {
          const action = actions[next].reset();
          action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat);
          action.clampWhenFinished = true;
          action.time = at;
          action.setEffectiveTimeScale(speed).play();
          if (current && current !== next && fade) action.crossFadeFrom(actions[current], fade, false);
          else if (current && current !== next) actions[current].stop();
          current = next;
          return hero;
        },
        bend: (bone, ax = 0, ay = 0, az = 0) => (bends.set(bone, [ax, ay, az]), hero),
        relax: () => (bends.clear(), hero),
        show(part, on) { body.traverse((o) => o.isMesh && (o.name.startsWith(part) || o.parent?.name.startsWith(part)) && (o.visible = on)); return hero; },
        hold(bone, thing) { bones[bone].add(thing); return shaded(thing); },
        at: (bone) => root.worldToLocal(bones[bone].getWorldPosition(new THREE.Vector3())),
        element(kind) { effect = kind === "wind" || kind === "gold" ? createAura(renderer, root, hero, kind) : createArrowEffect(air, body, kind, { flies: false, onLoose: () => stage.sound("twang", hero.at("hand_L")) }); return hero; },
        speak: (level) => (said = level),
        feel: (kind, strength) => (face.feel(kind, strength), hero),
        update(dt) {
          for (const [bone, rest] of unbent) bone.quaternion.copy(rest);
          unbent.clear();
          mixer.update(dt);
          talk += (said - talk) * (1 - Math.exp(-dt * 26));
          nod += ((said > 0.02 ? 1 : 0) - nod) * (1 - Math.exp(-dt * 4));
          beat += dt;
          face.open = talk;
          face.update(dt);
          const own = bends.get("head") ?? [0, 0, 0], ribs = bends.get("chest") ?? [0, 0, 0];
          if (nod > 0.01) {
            bends.set("head", [own[0] + nod * (0.05 * Math.sin(beat * 2.3) - 0.07 * talk), own[1] + nod * 0.09 * Math.sin(beat * 1.35), own[2] + nod * 0.03 * Math.sin(beat * 1.9)]);
            bends.set("chest", [ribs[0] - nod * 0.025 * talk, ribs[1] + nod * 0.03 * Math.sin(beat * 1.1), ribs[2]]);
          }
          if (bends.size) {
            body.updateWorldMatrix(true, true);
            body.getWorldQuaternion(r);
            for (const [name, angles] of bends) {
              const bone = bones[name];
              unbent.set(bone, bone.quaternion.clone());
              q.setFromEuler(e.set(...angles)).premultiply(r).multiply(p.copy(r).invert());
              bone.parent.getWorldQuaternion(p);
              bone.quaternion.premultiply(p).premultiply(q).premultiply(p.invert());
              bone.updateWorldMatrix(false, true);
            }
          }
          if (nod > 0.01) bends.set("head", own), bends.set("chest", ribs);
          effect?.(dt, current, current ? actions[current].time : 0);
        },
      };
      if (clip) hero.play(clip, { fade: 0 });
      heroes[name] ??= hero;
      jobs.push(hero.update);
      return hero;
    },

    async chariot({ owner = "kaurava", x = 0, z = 0, turn = 0, driver = null, horses = LIVERIES[owner].horses } = {}) {
      const [body, horse] = await Promise.all([load("chariot"), load("horse"), breathe()]);
      const car = shaded(clone(body.scene)), mixer = new THREE.AnimationMixer(car), team = [];
      dressChariot(car, owner);
      car.traverse((o) => o.name.startsWith("reins") && (o.visible = false));
      car.position.set(x, 0, z);
      car.rotation.y = turn;
      root.add(car);
      const clips = Object.fromEntries(body.animations.map((c) => [c.name, mixer.clipAction(c)]));
      clips.wheel_spin.play();
      for (let i = 0; i < horses; i++) {
        const animal = shaded(clone(horse.scene)), gait = new THREE.AnimationMixer(animal);
        COATS.filter((c) => c !== COATS[i]).forEach((c) => animal.getObjectByName(c).removeFromParent());
        dressHorse(animal, owner);
        car.getObjectByName(`socket_horse_${horses === 2 ? i + 2 : i + 1}`).add(animal);
        const gaits = Object.fromEntries(horse.animations.map((c) => [c.name, gait.clipAction(c).play()]));
        Object.values(gaits).forEach((a) => (a.time = i * 0.09));
        team.push({ animal, gait, gaits });
      }
      const chariot = { root: car, team, speed: 0, turn: 0, archer: car.getObjectByName("socket_archer"), seat: car.getObjectByName("socket_driver"), driver: null };
      let running = null, reins = null, hands = null, time = 0;
      if (driver) {
        chariot.driver = await stage.hero(driver, { x: 0.2, parent: chariot.seat, clip: "hold" });
      } else if (horses && owner !== "arjuna") {
        const man = soldiers.charioteer(LIVERIES[owner].cloth);
        chariot.seat.add(man.root);
        hands = man.bones;
      }
      hands ??= chariot.driver?.bones;
      if (hands) {
        car.updateWorldMatrix(true, true);
        reins = createReins(air, team.map(({ animal }, i) => ({ horse: animal, grip: hands[i < horses / 2 ? "grip_L" : "grip_R"], anchor: [0, 1.57, 0.02], spread: (i % 2) * 0.012 })));
      }
      stage.each((dt) => {
        const v = chariot.speed, pace = v > 6 ? "gallop" : v > 0.3 ? "trot" : "idle";
        if (pace !== running) {
          const next = clips[pace].reset().play();
          if (running) next.crossFadeFrom(clips[running], 0.4, false);
          chariot.driver?.play(v > 0.3 ? "drive" : "hold");
          running = pace;
        }
        clips.wheel_spin.setEffectiveTimeScale(v / (2 * Math.PI * 0.85));
        for (const { gait, gaits } of team) {
          for (const name in gaits) gaits[name].setEffectiveWeight(name === pace ? 1 : 0);
          gait.update(dt);
        }
        mixer.update(dt);
        car.rotateY(chariot.turn * dt);
        car.translateZ(v * dt);
        car.updateMatrixWorld(true);
        reins?.((time += dt), v);
      });
      return chariot;
    },

    army({ x = 0, z = 0, cols = 20, rows = 8, gap = 1.3, turn = 0, cloth = "#8a2b22", foe = "#2c4f86", flags = 6, march = 0, mode = march ? "march" : "stand", kit } = {}) {
      const men = soldiers.crowd(ranks({ cols, rows, gap: mode === "fight" ? Math.max(gap, 1.6) : gap, cloth, foe, mode, kit })), group = men.root;
      const poleShape = new THREE.CylinderGeometry(0.03, 0.03, 5, 6), clothShape = new THREE.PlaneGeometry(1.5, 0.8, 10, 1).translate(0.75, 0, 0), wood = new THREE.MeshStandardMaterial({ color: "#4a321f" }), banners = [];
      for (let i = 0; i < flags; i++) {
        const pole = new THREE.Mesh(poleShape, wood), banner = new THREE.Mesh(clothShape.clone(), new THREE.MeshStandardMaterial({ color: mode === "fight" && i % 2 ? foe : cloth, side: THREE.DoubleSide, roughness: 0.9 }));
        pole.position.set(((i + 0.5) / flags - 0.5) * cols * gap, 2.5, -Math.random() * rows * gap);
        banner.position.y = 2;
        pole.add(banner);
        group.add(pole);
        banners.push(banner);
      }
      group.position.set(x, 0, z);
      group.rotation.y = turn;
      root.add(group);
      const crowd = { root: group, march, cheer: 0, mode };
      let time = Math.random() * 9;
      crowds.push(men);
      stage.each((dt) => {
        time += dt * (1 + crowd.march);
        men.clip(crowd.mode === "fight" ? "fight" : crowd.march > 0.05 ? "march" : crowd.cheer > 0.25 ? "cheer" : "stand");
        men.update(dt, camera);
        if (crowd.mode !== "fight") group.translateZ(crowd.march * dt);
        banners.forEach((b, k) => {
          const p = b.geometry.attributes.position;
          for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4 - time * 5 + k) * 0.13 * p.getX(i));
          p.needsUpdate = true;
        });
      });
      return crowd;
    },

    blast({ at, size = 1, kind = "dust" }) {
      const spot = root.localToWorld(new THREE.Vector3(...at));
      blasts.fire({ at: spot, size, kind });
      const near = THREE.MathUtils.clamp(1 - spot.distanceTo(camera.position) / 45, 0, 1);
      world.shake(size * 0.8 * near);
      if (size >= 1.2 && near > 0.35) world.stop = 0.05 + 0.03 * size;
      world.heard?.(size * (0.35 + 0.65 * near), kind, panOf(spot));
    },

    sound(name, at, level = 1) {
      const spot = root.localToWorld(at.clone());
      world.hit?.(name, { level: level / (1 + spot.distanceTo(camera.position) / 22), pan: panOf(spot) });
    },

    follow(object) {
      leader = object && { object, start: stage.local(object.getWorldPosition(new THREE.Vector3())) };
    },

    focus(hero, from, to, { size = "bust", side } = {}) {
      const about = { hero: typeof hero === "string" ? heroes[hero] : hero, from, to, size, side };
      if (about.hero) focuses.push(about);
      focuses.sort((a, b) => a.from - b.from);
      return about;
    },

    speaker: (name) => heroes[name],

    shots: (list) => lens.set(list),
    arrow: (options) => lens.arrow(options),
    slow: (from, to, rate = 0.3) => slows.push({ from, to, rate }),
    tempo(seconds) {
      const near = slows.map(({ from, to, rate }) => THREE.MathUtils.lerp(1, rate, THREE.MathUtils.smoothstep(seconds, from - 0.12, from + 0.05) * (1 - THREE.MathUtils.smoothstep(seconds, to - 0.05, to + 0.25))));
      return Math.min(1, ...near);
    },

    camera_path(list) { shots = list.map((s) => ({ fov: 38, ...s })); },

    pose(seconds, end = 20) {
      const now = lens.ready ? lens.at(seconds, end) : along(seconds);
      for (const about of focuses) {
        const share = THREE.MathUtils.smootherstep(seconds, about.from, about.from + EASE) * (1 - THREE.MathUtils.smootherstep(seconds, about.to, about.to + EASE));
        if (share <= 0) continue;
        const close = portrait(about);
        now.position.lerp(close.position, share);
        now.look.lerp(close.look, share);
        now.fov = THREE.MathUtils.lerp(now.fov, close.fov, share);
        now.roll = (now.roll ?? 0) * (1 - share);
        now.hand = (now.hand ?? 0) * (1 - share * 0.7);
      }
      return now;
    },

    settle() { gather(root); gather(air); },
    hide() {
      for (const g of [root, air]) g.traverse((o) => (o.isMesh || o.isPoints || o.isSprite) && (o.layers.mask = 0, hidden.push(o)));
      root.visible = air.visible = true;
    },
    reveal: (count = hidden.length) => hidden.splice(0, count).forEach((o) => o.layers.set(0)),

    async warm(gently) {
      const maps = new Set(), kinds = new Map(), waits = [];
      for (const g of [root, air]) g.traverse((o) => [o.material].flat().forEach((m) => {
        if (!m) return;
        Object.values(m).forEach((v) => v?.isTexture && v.image && maps.add(v));
        kinds.set(`${m.uuid}${!!o.isSkinnedMesh}${!!o.isInstancedMesh}${o.receiveShadow}`, o);
      }));
      for (const o of kinds.values()) {
        const solo = Object.assign(Object.create(o), { traverse: (visit) => visit(o), traverseVisible() {} });
        const known = renderer.info.programs.length, ready = renderer.compileAsync(solo, camera, scene);
        if (gently && renderer.info.programs.length > known) await ready.then(breathe);
        else if (!gently) waits.push(ready);
      }
      await Promise.all(waits);
      for (const map of maps) {
        renderer.initTexture(map);
        if (gently) await breathe();
      }
    },

    step(dt, seconds) {
      fade = Math.min(1, fade + dt * pace);
      for (const job of jobs) job(dt, seconds);
    },

    leave() {
      scene.remove(root, air);
      for (const g of [root, air]) g.traverse((o) => glows.delete(o));
      for (const g of [root, air]) g.traverse((o) => o.isInstancedMesh && o.dispose());
      root.traverse((o) => o.geometry?.attributes.jaw && (o.geometry.dispose(), o.material.dispose()));
      crowds.forEach((c) => c.dispose());
      jobs = [];
    },
  };
  lens = createShots(THREE, stage);
  return stage;
  }

  return world;
}
