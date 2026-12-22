// Day 3: Bhishma presses Arjuna from a charging chariot until Krishna leaps down and strides at him with the Sudarshana Chakra.
// Art: assets/days1-9.png frame 8 and the Sudarshana frame of the effects board. createChakra is also used by day 1.
import { createGlow, createPoser, follow, strew } from "../mace.js";
import { createShots, steer } from "../props.js";
import { playBeats, trackFoe } from "./day02.js";

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

function discTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext("2d"), turn = (n, draw) => { for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * Math.PI * 2); draw(i); g.restore(); } };
  g.fillStyle = "#5a2a06";
  g.fillRect(0, 0, 1024, 1024);
  g.translate(512, 512);
  const line = (r, w, ink) => { g.lineWidth = w; g.strokeStyle = ink; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
  g.fillStyle = "#d98a1e"; g.beginPath(); g.arc(0, 0, 505, 0, 7); g.fill();
  g.fillStyle = "#6b3206"; g.beginPath(); g.arc(0, 0, 392, 0, 7); g.fill();
  turn(48, () => { g.fillStyle = "#ffe9a8"; g.beginPath(); g.moveTo(-14, -400); g.quadraticCurveTo(0, -500, 14, -400); g.fill(); });
  turn(8, () => {
    g.fillStyle = "#ffc24a"; g.beginPath(); g.moveTo(-74, -150); g.bezierCurveTo(-120, -250, -30, -270, 0, -375); g.bezierCurveTo(30, -270, 120, -250, 74, -150); g.fill();
    g.fillStyle = "#8a4308"; g.beginPath(); g.moveTo(-30, -165); g.bezierCurveTo(-56, -235, -12, -250, 0, -320); g.bezierCurveTo(12, -250, 56, -235, 30, -165); g.fill();
  });
  turn(8, () => { g.rotate(Math.PI / 8); g.strokeStyle = "#ffdf8a"; g.lineWidth = 9; g.beginPath(); g.arc(0, -300, 34, 0.6, 5.7); g.stroke(); });
  line(500, 12, "#fff3c8"); line(396, 12, "#fff3c8"); line(142, 16, "#fff3c8");
  g.fillStyle = "#fff8dc"; g.beginPath(); g.arc(0, 0, 88, 0, 7); g.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function createChakra(THREE, size = 0.42) {
  const root = new THREE.Group(), wheel = new THREE.Group(), map = discTexture(THREE);
  const face = new THREE.MeshStandardMaterial({ map, metalness: 0.7, roughness: 0.3, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 1.5, fog: false });
  const rim = new THREE.MeshStandardMaterial({ color: "#ffc860", metalness: 0.8, roughness: 0.25, emissive: "#ffa21f", emissiveIntensity: 1.6, fog: false });
  const plate = new THREE.CylinderGeometry(size, size, size * 0.05, 72);
  wheel.add(new THREE.Mesh(plate, [rim, face, face]));
  for (const [r, w] of [[1, 0.035], [0.78, 0.02], [0.28, 0.03]]) wheel.add(new THREE.Mesh(new THREE.TorusGeometry(size * r, size * w, 10, 72).rotateX(Math.PI / 2), rim));
  const blades = new THREE.InstancedMesh(new THREE.ConeGeometry(size * 0.055, size * 0.2, 4).scale(1, 1, 0.3), rim, 36), dummy = new THREE.Object3D();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * size * 1.09, 0, Math.sin(a) * size * 1.09);
    dummy.rotation.set(Math.PI / 2, 0, a - Math.PI / 2 - 0.5, "XYZ");
    dummy.updateMatrix();
    blades.setMatrixAt(i, dummy.matrix);
  }
  wheel.add(blades);
  const uniforms = { uTime: { value: 0 }, uPower: { value: 1 } };
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(size * 5.4, size * 5.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 5.4 - 2.7; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uTime, uPower; varying vec2 vAt; ${NOISE}
      void main() {
        float r = length(vAt), a = atan(vAt.y, vAt.x) + log(r + 0.05) * 1.9 + uTime * 5.0;
        vec2 q = vec2(cos(a), sin(a));
        float wisps = noise(q * 3.2 + r * 1.4 - uTime) * 0.6 + noise(q * 9.0 - r * 2.0 + uTime * 0.7) * 0.4;
        float reach = 1.02 + 1.35 * wisps * wisps * (0.55 + 0.45 * uPower);
        float fire = smoothstep(reach, 0.98, r) * smoothstep(0.86, 1.04, r) * (0.35 + 1.3 * wisps);
        float strands = pow(max(0.0, 1.0 - abs(wisps - 0.52) * 9.0), 2.0) * smoothstep(2.6, 1.1, r) * smoothstep(0.95, 1.1, r);
        float haze = exp(-r * r * 1.1) * 0.16;
        vec3 ink = mix(vec3(1.0, 0.28, 0.03), vec3(1.0, 0.86, 0.5), clamp(fire * 1.1 + strands * 0.3, 0.0, 1.0));
        gl_FragColor = vec4(ink * (fire * 1.7 + strands * 0.7 + haze) * uPower, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  const glow = createGlow(THREE, "#ffb04a", [[0, 0.55], [0.25, 0.3], [0.6, 0.07], [1, 0]]), light = new THREE.PointLight("#ffb254", 0, 14, 1.3);
  glow.scale.setScalar(size * 7);
  root.add(wheel, flame, glow, light);
  return {
    root, light,
    update(dt, power = 1) {
      uniforms.uTime.value += dt;
      uniforms.uPower.value = power * (0.94 + 0.06 * Math.sin(uniforms.uTime.value * 23));
      wheel.rotation.y += dt * 9;
      glow.material.opacity = 0.75 * power;
      light.intensity = 26 * power * size;
    },
  };
}

export function hangShawl(THREE, hero) {
  const cloth = hero.bones.drape1, spin = (o) => o.getWorldQuaternion(new THREE.Quaternion());
  hero.root.updateWorldMatrix(true, true);
  const rest = spin(hero.root).invert().multiply(spin(cloth));
  return () => {
    cloth.quaternion.copy(spin(cloth.parent).invert().multiply(spin(hero.root)).multiply(rest));
    cloth.updateWorldMatrix(false, true);
  };
}

const LATE = 6.2, RUN = 24, BRAKE = 6.6, FROM = [6.5, -2.5], TO = [0.6, 0.2], LEAP = 4.7, LAND = 5.6, GO = 6.05, HALT = 11.2;

const cruise = (k, ramp) => (k < ramp ? (k * k) / (2 * ramp) : k > 1 - ramp ? 1 - ramp - ((1 - k) * (1 - k)) / (2 * ramp) : k - ramp / 2) / (1 - ramp);

function footfall(THREE, cycles, step, far, lead) {
  const { smoothstep, clamp, lerp } = THREE.MathUtils, n = Math.floor(cycles), f = cycles - n, land = (i) => clamp((2 * i - lead) * step, 0, far);
  const from = land(n), to = land(n + 1), size = Math.min(1, (to - from) / step), push = 0.95 * smoothstep(f, 0.36, 0.62) * size;
  if (f < 0.62) return { along: from + 0.13 * (1 - Math.cos(push)), up: 0.13 * Math.sin(push), pitch: push - 0.24 * (1 - smoothstep(f, 0, 0.1)) * Math.min(1, (from - land(n - 1)) / step), down: true };
  const k = (f - 0.62) / 0.38, go = smoothstep(k, -0.15, 1.05);
  return { along: lerp(from + 0.054 * size, to, go), up: lerp(0.106, 0, smoothstep(k, 0, 0.9)) * size + 0.05 * Math.sin(Math.PI * k) * size, pitch: size * lerp(0.95, -0.24, smoothstep(k, 0, 0.75)), down: false };
}

const AIR = [
  { t: 0, wrist: [-0.27, 1.78, 0.2], lean: 0.02, head: 0.02, arm: [0.3, 1.02, 0.12] },
  { t: 6.4, wrist: [-0.25, 1.9, 0.08], lean: 0.1, head: -0.04, arm: [0.36, 1.05, -0.12] },
  { t: 10.4, wrist: [-0.25, 1.9, 0.04], lean: 0.12, head: -0.02, arm: [0.42, 1.12, 0.18] },
  { t: 11.8, wrist: [-0.27, 1.88, 0.1], lean: 0.03, head: 0.02, arm: [0.32, 1.02, 0.14] },
  { t: 20, wrist: [-0.3, 1.82, 0.16], lean: 0, head: 0.06, arm: [0.28, 1, 0.14] },
];

export default {
  title: "Krishna lifts the discus",
  line: "He had sworn to carry no weapon. For Arjuna he broke his word, and Bhishma smiled.",
  mood: "noon",
  length: 27.4,
  cues: [6.75, 19],
  frames: [{ size: "bust", side: 0.6 }, { size: "bust", side: 0.6 }],
  async build(stage) {
    const { THREE, root } = stage, { smoothstep, lerp } = THREE.MathUtils;
    stage.mood("noon", { top: "#5f8fb8", low: "#e3bf8a", sun: "#fff2d6", at: [0.15, 0.7, 0.7], power: 3.5, fill: 0.7, fog: [22, 100], cloud: 0.4, glow: 0.9, wind: 0.55, grass: 0.6 });
    const start = new THREE.Vector3(FROM[0], 0, FROM[1]), way = new THREE.Vector3(TO[0], 0, TO[1]).sub(start), far = way.length(), turn = Math.atan2(way.x, way.z);
    way.normalize();
    const side = new THREE.Vector3(way.z, 0, -way.x);

    const race = [[-7.6, -2.4, 1.35, "bhishma"], [8.8, -7, -1.2, "arjuna"]];
    const cars = await Promise.all(race.map(([, , , owner]) => stage.chariot({ owner })));
    const paths = race.map(([x, z, yaw]) => (t) => { const left = RUN * (1 - THREE.MathUtils.clamp(t / BRAKE, 0, 1)) ** 2; return new THREE.Vector3(x - Math.sin(yaw) * left, 0, z - Math.cos(yaw) * left); });
    const trails = race.map(() => stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [0.9, 0.1, 0.9], rate: 32, size: 1.9, alpha: 0.2, prewarm: 0 }));
    stage.each((dt, seconds) => cars.forEach((car, i) => {
      steer(car, paths[i], Math.max(0, seconds));
      car.root.rotation.y = race[i][2];
      if (seconds <= 0) car.speed = 0;
      trails[i].at.copy(car.root.position).setY(0.2);
      trails[i].rate = 1 + 5 * car.speed;
    }));

    const krishna = await stage.hero("krishna", { x: FROM[0], z: FROM[1], turn, clip: "hold" }), pose = createPoser(THREE, krishna, krishna.root), hang = hangShawl(THREE, krishna);
    krishna.element("gold");
    const chakra = createChakra(THREE);
    root.add(chakra.root);
    const step = far / 9, spot = new THREE.Vector3(), leg = 0.985 * (krishna.bones.shin_L.getWorldPosition(new THREE.Vector3()).distanceTo(krishna.bones.thigh_L.getWorldPosition(new THREE.Vector3())) + krishna.bones.foot_L.getWorldPosition(new THREE.Vector3()).distanceTo(krishna.bones.shin_L.getWorldPosition(new THREE.Vector3())));
    const joint = krishna.root.worldToLocal(krishna.bones.thigh_L.getWorldPosition(new THREE.Vector3())).y;
    let clock = 0, height = -0.03;
    stage.each((dt, seconds) => {
      clock += dt;
      const now = seconds - LATE, p = follow(THREE, AIR, now), long = HALT - GO, k = THREE.MathUtils.clamp((now - GO) / long, 0, 1), gone = far * cruise(k, 0.09), phase = gone / step + 0.6 + 0.9 * smoothstep(now, HALT - 0.1, HALT + 0.45), moving = smoothstep(now, GO, GO + 0.3) * (1 - smoothstep(now, HALT - 0.2, HALT + 0.3));
      const off = smoothstep(now, GO - 0.25, GO + 0.2), feet = [["L", 0, 1], ["R", 1, -1]].map(([name, lead, out]) => {
        const f = footfall(THREE, (phase + lead) / 2, step, far, lead);
        return { name, out, along: f.along * off, up: f.up * off, pitch: f.pitch * off, down: f.down };
      });
      const planted = feet.filter((f) => f.down).map((f) => 0.09 + f.up + Math.sqrt(Math.max(0.1, leg ** 2 - (f.along - gone) ** 2)));
      const swing = Math.cos(phase * Math.PI) * moving, dip = 0.13 * Math.exp(-(((now - LAND - 0.12) / 0.16) ** 2));
      height += (Math.min(...planted) - joint - height) * (1 - Math.exp(-dt * 11));
      krishna.root.position.copy(start).addScaledVector(way, gone).addScaledVector(side, -0.022 * Math.sin(phase * Math.PI) * moving).setY(height - dip + Math.sin(clock * 1.7) * 0.003);
      const air = smoothstep(now, LEAP, LAND), aloft = air < 1, tuck = Math.sin(Math.PI * air);
      if (aloft) {
        const seat = root.worldToLocal(cars[1].seat.getWorldPosition(new THREE.Vector3()));
        krishna.root.position.copy(seat).lerp(start, air).setY(lerp(seat.y, height, air * air) + 0.75 * tuck);
      }
      krishna.root.rotation.y = lerp(race[1][2], turn, air);
      krishna.bend("hips", 0.03 * moving, -0.13 * swing, 0.03 * Math.sin(phase * Math.PI) * moving).bend("spine", p.lean, 0.13 * swing, 0).bend("chest", p.lean * 0.4, 0.06 + 0.1 * swing, 0).bend("neck", -p.lean * 0.6, 0, 0).bend("head", p.head - p.lean * 0.6, 0.05, 0);
      krishna.root.updateWorldMatrix(true, true);
      for (const { name, out, along, up, pitch } of feet) {
        spot.copy(start).addScaledVector(way, along).addScaledVector(side, out * 0.085).setY(0.09 + up);
        krishna.root.worldToLocal(root.localToWorld(spot));
        if (aloft) spot.set(out * 0.12, 0.09 + (out > 0 ? 0.4 : 0.16) * tuck, 0.05 + (out > 0 ? 0.3 : -0.25) * tuck);
        pose.step(name, spot, out * 0.12, new THREE.Vector3(out * 0.08, 0, 1), aloft ? 0.35 * tuck : pitch);
      }
      pose.keep();
      pose.palm("R", new THREE.Vector3(...p.wrist), new THREE.Vector3(0.05, 1, 0.05), new THREE.Vector3(1, 0, 0.15), new THREE.Vector3(-1, -0.4, 0.25), 1);
      ["index1_R", "index2_R", "index3_R"].forEach((b) => krishna.bones[b].quaternion.identity());
      pose.ease(smoothstep(now, 3.3, 4.5));
      hang();
      pose.palm("L", new THREE.Vector3(p.arm[0], p.arm[1], p.arm[2] - 0.24 * swing), new THREE.Vector3(0.15, -0.75, 0.65), new THREE.Vector3(-0.6, 0.2, 0.6), new THREE.Vector3(0.7, -0.2, -0.8), 0.6);
      krishna.root.updateWorldMatrix(true, true);
      chakra.root.position.copy(krishna.at("index3_R")).add(spot.set(0, 0.075, 0));
      chakra.root.rotation.set(0.52 + 0.04 * Math.sin(clock * 2.1), 0, 0.1 + 0.05 * Math.sin(clock * 1.6));
      const wake = smoothstep(now, 4.2, 5.4);
      chakra.root.visible = wake > 0.01;
      chakra.root.scale.setScalar(Math.max(0.01, wake));
      chakra.update(dt, wake * (0.72 + 0.35 * Math.exp(-((now - HALT) ** 2) * 1.5) - 0.3 * smoothstep(now, 14, 19)));
      krishna.power = 0.55 * wake;
      gust.at.copy(krishna.root.position).setY(0.1);
      gust.rate = 3 + 11 * moving;
    });
    const gust = stage.puffs({ kind: "dust", at: [0, 0.1, 0], spread: [0.35, 0.05, 0.35], rate: 8, size: 0.8, alpha: 0.16 });
    stage.puffs({ kind: "ember", at: [1, 1.6, 0], spread: [3, 1.2, 1.2], rate: 16, wind: [-0.7, 0.2, 0] });

    const bhishma = (await stage.hero("bhishma", { parent: cars[0].archer, clip: "aim" })).element("water"), old = createPoser(THREE, bhishma, bhishma.root), aimBhishma = trackFoe(cars[0], bhishma);
    bhishma.play("shoot", { fade: 0, at: 0.05 });
    bhishma.actions.shoot.setEffectiveTimeScale(0);
    stage.each((dt, seconds) => {
      const now = seconds - LATE, k = 0.4 * smoothstep(now, 10.8, 12.6) + 0.6 * smoothstep(now, 18.2, 19.8), heart = smoothstep(now, 11.2, 12.8);
      aimBhishma(dt, now > LEAP ? krishna.root.position : cars[1].root.position);
      bhishma.bend("spine", 0.16 * k, 0, 0).bend("chest", 0.12 * k + 0.012 * Math.sin(clock * 1.6), 0, 0).bend("neck", 0.18 * k, 0, 0).bend("head", 0.36 * k, 0, 0);
      if (heart <= 0) return;
      bhishma.root.updateWorldMatrix(true, true);
      old.keep();
      old.palm("R", new THREE.Vector3(-0.09, 1.25, 0.29), new THREE.Vector3(0.75, 0.62, 0.1), new THREE.Vector3(-0.4, 0.6, -0.4), new THREE.Vector3(-1, -0.6, 0.1), 0.15);
      old.ease(heart);
    });

    const arjuna = (await stage.hero("arjuna", { parent: cars[1].archer, clip: "stand" })).element("lightning"), plea = createPoser(THREE, arjuna, arjuna.root), aimArjuna = trackFoe(cars[1], arjuna), shots = createShots(stage, 14, "#8fdcff", { long: 3, wide: 0.02, opacity: 0.8 });
    arjuna.play("ride", { fade: 0 });
    let struck = -9;
    stage.each((dt, seconds) => {
      const now = seconds - LATE, reach = smoothstep(now, LAND, LAND + 1) * (1 - 0.7 * smoothstep(now, 13, 16)), jolt = Math.exp(-Math.max(0, seconds - struck) * 1.6) * smoothstep(seconds, struck, struck + 0.18);
      aimArjuna(dt, now > LEAP ? krishna.root.position : cars[0].root.position);
      shots.update(dt);
      arjuna.bend("spine", 0.28 * reach - 0.18 * jolt, 0, 0.1 * jolt).bend("chest", 0.1 * reach - 0.12 * jolt, 0.2 * reach, 0).bend("head", -0.2 * reach + 0.3 * jolt, 0, 0);
      if (reach <= 0.01) return;
      arjuna.root.updateWorldMatrix(true, true);
      plea.keep();
      plea.palm("R", new THREE.Vector3(-0.2, 1.42 + 0.03 * Math.sin(clock * 5), 0.68), new THREE.Vector3(0.1, 0.35, 1), new THREE.Vector3(0.9, 0.2, 0), new THREE.Vector3(-0.8, -0.8, 0), 0.05);
      plea.ease(reach);
    });
    const volley = (ahead, size) => () => {
      const hit = cars[1].root.position.clone().add(new THREE.Vector3(Math.sin(race[1][2]), 0, Math.cos(race[1][2])).multiplyScalar(ahead));
      for (const drift of [-1.9, 0, 1.9]) shots.fire(bhishma.at("hand_L"), hit.clone().add(new THREE.Vector3(0.4 * drift, 0.2, drift)), { long: 0.55, high: 0.7, wait: Math.abs(drift) * 0.07, blast: { size: drift ? size * 0.7 : size, kind: "water" } });
    };
    stage.army({ x: -15, z: -18, cols: 18, rows: 6, turn: 0.45, cloth: "#5f7f8c", flags: 5 });
    stage.army({ x: 16, z: -20, cols: 18, rows: 6, turn: -0.45, cloth: "#c7b48e", flags: 5 });
    stage.army({ x: -13, z: 6, cols: 5, rows: 4, gap: 1.7, turn: 1.9, cloth: "#c7b48e", foe: "#5f7f8c", flags: 1, mode: "fight" });
    stage.army({ x: 13.5, z: 5, cols: 5, rows: 4, gap: 1.7, turn: -1.9, cloth: "#5f7f8c", foe: "#c7b48e", flags: 1, mode: "fight" });
    stage.army({ x: 0, z: -31, cols: 12, rows: 4, gap: 1.8, cloth: "#c7b48e", foe: "#5f7f8c", flags: 3, mode: "fight" });
    root.add(strew(THREE, { count: 70, at: [0, -4], spread: [13, 8], keep: (p) => (p.z < -11 || p.z > 2) && !(p.z > 1 && Math.abs(p.x) < 6) }));
    stage.puffs({ kind: "dust", at: [0, 0.4, -10], spread: [18, 0.5, 4], rate: 22, size: 4.5, alpha: 0.1, wind: [1.2, 0, 0] });
    stage.slow(LEAP + LATE + 0.2, LAND + LATE - 0.25, 0.25);
    const field = [0, 2.4, -4.5], wide = { on: field, world: true };
    stage.shots([
      { t: 0, move: "orbit", ...wide, on: [-14, 2.2, -4], angle: [0.5, 0.3], reach: [21, 16], rise: -1, fov: 56 },
      { t: 1.3, move: "wheel", join: "whip", on: cars[0], offset: [[-2.5, -2.2], [0.6, 0.5], [-1.6, 0]], look: [-0.6, 1.1, 4.6], hand: 0.8 },
      { t: 2.2, move: "over", join: "cut", on: bhishma, to: arjuna, side: [-0.55, -0.42], reach: [1.3, 1.1], hand: 0.6 },
      { t: 3.6, move: "hooves", join: "whip", on: cars[1], hand: 0.8 },
      { t: 4.8, move: "push", join: "cut", on: cars[1], high: 2.6, angle: [0.75, 0.6], reach: [9, 6.4], rise: -0.6, fov: 46, hand: 0.8 },
      { t: 6.3, move: "push", join: "whip", on: krishna, high: 1.7, angle: 0.5, reach: [4.4, 2.6], rise: 0, fov: 32, hand: 0.2 },
      { t: LEAP + LATE - 0.2, move: "orbit", on: krishna, world: true, high: 1.5, angle: [-0.75, 0.05], reach: [5.6, 4.6], rise: [-0.9, -0.7], fov: 46 },
      { t: 13.2, move: "track", join: "whip", on: krishna, offset: [[3.4, 2.7], [1.1, 1.3], [1, 2.2]], look: [0, 1.65, 0.1], fov: 46, hand: 0.8 },
      { t: 15.1, move: "push", join: "whip", on: arjuna, high: 1.6, angle: 0.1, reach: [4.2, 2.8], rise: 0, fov: 34 },
      { t: 16.5, move: "over", join: "whip", on: krishna, to: bhishma, side: [-1, -0.8], reach: [3, 2.4], rise: 0.1, fov: [42, 36], hand: 0.2 },
      { t: 25, move: "crane", on: [-0.8, 2.1, -2.2], world: true, angle: [0.25, 0.05], reach: [10, 14], rise: [0.2, 3.2], fov: 50, ease: "soft", hand: 0.15 },
    ]);
    this.beats = [
      [0, () => { bhishma.actions.shoot.setEffectiveTimeScale(1); bhishma.feel("resolve"); arjuna.feel("resolve"); krishna.feel("anger", 0.6); }],
      [2.3, volley(5.6, 1.2)],
      [2.7, () => { bhishma.play("shoot", { at: 0.1, fade: 0.5 }); arjuna.feel("fear", 0.8); }],
      [4.95, volley(6.4, 1.1)],
      [5.5, () => { struck = 5.5; arjuna.feel("pain"); krishna.feel("fury"); }],
      [5.9, () => { bhishma.play("aim", { fade: 0.5 }); arjuna.play("stand", { fade: 0.8 }); arjuna.show("arrow", false); }],
      [LEAP + LATE - 0.4, () => stage.mood("sunset", { top: "#7a5a4a", low: "#f4b05a", sun: "#ffcb74", at: [-0.35, 0.4, 0.8], power: 3.1, fill: 0.62, fog: [20, 95], cloud: 0.6, glow: 1.1, wind: 0.8, grass: 0.6 }, 3.5)],
      [LAND + LATE, () => { stage.blast({ at: [FROM[0], 0.1, FROM[1]], size: 0.8, kind: "gold" }); arjuna.feel("fear"); bhishma.feel("awe"); }],
      [15, () => arjuna.feel("grief")],
      [10.8 + LATE, () => bhishma.play("stand", { fade: 1.8 })],
      [18.8, () => krishna.feel("anger", 0.5)],
      [25.4, () => { bhishma.feel("serene"); krishna.feel("serene"); arjuna.feel("awe", 0.7); }],
    ];
  },
  update(seconds) {
    playBeats(this.beats, seconds);
  },
};
