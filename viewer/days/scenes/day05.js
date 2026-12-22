// Day 5: Bhishma leads his archers across a darkened field, looses one arrow, and burning arrows cover the sky until Arjuna charges through them.
// Art: "Blazing celestial arrows" on the effects board.
import { createGlow, createPoser, strew } from "../mace.js";
import { createShots, steer } from "../props.js";
import { playBeats, trackFoe } from "./day02.js";

const LOOSED = 10.6, REPLY = [15.4, 16.8], AHEAD = [0.8, 0.6], LEFT = [0.6, -0.8], START = -9;
const spot = (along, left = 0, y = 0) => [AHEAD[0] * along + LEFT[0] * left, y, START + AHEAD[1] * along + LEFT[1] * left];
const advance = (time) => { const t = Math.max(0, time); return -36 + (t < 1 ? 1.3 * t * t : 2.6 * t - 1.3); };
const charge = (time) => { const t = Math.max(0, time - 10.1); return 44 - (t < 2 ? 1.1 * t * t : 4.4 * t - 4.4); };

function createFireRain(THREE, count = 440, joints = 14) {
  const shape = new THREE.InstancedBufferGeometry(), strip = [], faces = [], data = (n) => new THREE.InstancedBufferAttribute(new Float32Array(count * n), n), from = data(3), push = data(3), time = data(3);
  for (let j = 0; j <= joints; j++) strip.push(-1, j / joints, 0, 1, j / joints, 0);
  for (let j = 0; j < joints; j++) faces.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
  shape.setAttribute("position", new THREE.Float32BufferAttribute(strip, 3));
  shape.setIndex(faces);
  for (let i = 0; i < count; i++) {
    const side = i % 5 < 3 ? -1 : 1, life = 3.4 + Math.random() * 1.4, z = i < 26 ? -20 : -4, start = [side * (20 + Math.random() * 12), 1.5, z - Math.random() * 24], end = [-side * (3 + Math.random() * 24), 0, z - Math.random() * 24];
    from.setXYZ(i, ...start);
    push.setXYZ(i, (end[0] - start[0]) / life, (4.9 * life * life - 1.5) / life, (end[2] - start[2]) / life);
    time.setXYZ(i, i < 26 ? -9 + Math.random() * 6 : LOOSED + 0.05 + Math.random() ** 1.5 * 5.4, life, Math.random());
  }
  Object.entries({ from, push, time }).forEach(([name, a]) => shape.setAttribute(name, a));
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: { value: -99 } },
    vertexShader: `attribute vec3 from, push, time; uniform float uTime; varying vec4 vFire;
      vec3 spot(float t) { return from + push * t - vec3(0.0, 4.9 * t * t, 0.0); }
      void main() {
        float age = uTime - time.x, cycle = time.y + 1.0;
        float now = age < 0.0 ? -1.0 : mod(age, cycle), k = position.y, t = min(now, time.y) - k * (0.4 + 0.3 * time.z);
        vec3 p = (modelMatrix * vec4(spot(max(t, 0.0)), 1.0)).xyz, q = (modelMatrix * vec4(spot(max(t, 0.0) + 0.03), 1.0)).xyz;
        float far = distance(p, cameraPosition), body = smoothstep(0.0, 0.05, k) * pow(1.0 - k, 0.7);
        vec3 side = normalize(cross(q - p, cameraPosition - p));
        p += side * position.x * (0.025 + 0.1 * body) * (0.8 + 0.5 * time.z) * (1.0 + far * 0.012);
        vFire = vec4(position.x, k, time.z * 40.0 + uTime * 5.0, now < 0.0 || t < 0.0 ? 0.0 : smoothstep(time.y + 0.6, time.y, now) * smoothstep(0.0, 0.25, now));
        gl_Position = vFire.w <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `varying vec4 vFire;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float k = vFire.y, x = abs(vFire.x), lick = noise(vec2(vFire.x * 1.6 + vFire.z, k * 9.0 - vFire.z * 1.5));
        float tip = smoothstep(0.0, 0.07, k), core = exp(-x * x * 12.0) * pow(1.0 - k, 3.0) * tip, fire = smoothstep(1.0, 0.1, x + 0.9 * lick * (0.25 + k)) * pow(1.0 - k, 1.3) * tip;
        vec3 ink = vec3(1.0, 0.27, 0.04) * fire * 1.1 + vec3(1.0, 0.7, 0.28) * core * 1.5 + vec3(1.0, 0.74, 0.4) * exp(-x * x * 7.0) * exp(-pow((k - 0.05) / 0.04, 2.0)) * 1.8;
        gl_FragColor = vec4(ink * vFire.w, clamp(fire * 0.55 + core * 0.3, 0.0, 1.0) * vFire.w);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

export default {
  title: "The sky catches fire",
  line: "On the fifth day the sun was lost behind the arrows, and they burned as they flew.",
  mood: "smoke",
  length: 22,
  cues: [0.4, 5.2],
  frames: [undefined, { size: "bust", side: 0.6 }],
  async build(stage) {
    const { THREE, root } = stage, { smoothstep } = THREE.MathUtils, v = (...a) => new THREE.Vector3(...a), yaw = Math.atan2(AHEAD[0], AHEAD[1]);
    stage.mood("smoke", { top: "#1d2230", low: "#7c5a48", sun: "#ffb684", at: [0.35, 0.42, 0.8], power: 2.3, fill: 0.55, fog: [24, 100], cloud: 0.9, glow: 0.4, wind: 1 });
    const cars = await Promise.all([stage.chariot({ owner: "bhishma" }), stage.chariot({ owner: "arjuna", driver: "krishna" }), stage.chariot(), stage.chariot()]);
    const paths = [(t) => v(...spot(advance(t))), (t) => v(...spot(charge(t), 5)), (t) => v(...spot(advance(t) - 6, -6.5)), (t) => v(...spot(advance(t) - 7.5, 12))];
    const bhishma = (await stage.hero("bhishma", { parent: cars[0].archer, clip: "stand" })).element("water"), pose = createPoser(THREE, bhishma, bhishma.root);
    const arjuna = (await stage.hero("arjuna", { parent: cars[1].archer, clip: "ride" })).element("lightning"), brow = createPoser(THREE, arjuna, arjuna.root);
    arjuna.play("ride", { fade: 0 });
    for (const car of cars.slice(2)) car.archer.add(stage.army({ cols: 1, rows: 1, flags: 0, cloth: "#c9692c", kit: [5] }).root);
    const aimBhishma = trackFoe(cars[0], bhishma), aimArjuna = trackFoe(cars[1], arjuna), ahead = v();
    const trails = cars.map(() => stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [0.9, 0.1, 0.9], rate: 30, size: 1.9, alpha: 0.18, wind: [1.4, 0.1, 0], prewarm: 0 }));

    const rain = createFireRain(THREE), shots = createShots(stage, 14, "#6db4ff", { long: 3.2, wide: 0.022, opacity: 0.85 });
    root.add(rain);
    const archers = stage.army({ x: spot(-43)[0], z: spot(-43)[2], cols: 14, rows: 3, turn: yaw, cloth: "#c9692c", flags: 4 });
    const line = stage.army({ x: spot(-20, 19)[0], z: spot(-20, 19)[2], cols: 14, rows: 4, turn: yaw, cloth: "#c9692c", flags: 4 });
    const foes = stage.army({ x: spot(25, 18)[0], z: spot(25, 18)[2], cols: 14, rows: 5, turn: yaw + Math.PI, cloth: "#27304f", flags: 5 });
    const rear = stage.army({ x: spot(41, 0)[0], z: spot(41, 0)[2], cols: 12, rows: 3, turn: yaw + Math.PI, cloth: "#27304f", flags: 4 });
    stage.army({ x: -25, z: -6, cols: 6, rows: 5, gap: 1.8, turn: 1.2, cloth: "#c9692c", foe: "#27304f", flags: 2, mode: "fight" });
    stage.army({ x: -11, z: 9, cols: 4, rows: 4, gap: 1.8, turn: 2.2, cloth: "#c9692c", foe: "#27304f", flags: 1, mode: "fight" });
    stage.army({ x: 15, z: 13, cols: 5, rows: 4, gap: 1.8, turn: -2.2, cloth: "#27304f", foe: "#c9692c", flags: 1, mode: "fight" });
    const lamp = new THREE.PointLight("#ff7a30", 0, 60, 1);
    lamp.position.set(0, 13, START);
    root.add(lamp, strew(THREE, { count: 110, at: [0, START], spread: [26, 20], keep: (p) => { const left = p.x * LEFT[0] + (p.z - START) * LEFT[1]; return (left < -9 || left > 14 || (left > 7.5 && left < 9.5)) && !(p.z > 1.5 && Math.abs(p.x) < 6); } }));
    const fires = [[-7, -1, 1], [8, -21, 1.3], [15, -13, 1.2], [-19, -10, 1.5], [-3, 9, 0.8], [-3, -29, 1.7], [25, -7, 1.5]].map(([x, z, s], i) => {
      const glow = createGlow(THREE, "#ff7a2a", [[0, 0.6], [0.3, 0.22], [1, 0]]);
      glow.position.set(x, 0.7 * s, z);
      root.add(glow);
      return {
        glow, s, start: LOOSED + 2.6 + i * 0.55,
        fire: stage.puffs({ kind: "fire", at: [x, 0.15, z], spread: [0.5 * s, 0.05, 0.4 * s], rate: 60, size: 0.75 * s, alpha: 0.5, prewarm: 0 }),
        smoke: stage.puffs({ kind: "smoke", at: [x, 1.2 * s, z], spread: [0.4, 0.3, 0.4], rate: 7, size: 1.7 * s, alpha: 0.24, wind: [1.6, 0, 0], prewarm: 0 }),
      };
    });
    const sparks = stage.puffs({ kind: "ember", at: [0, 2, 1], spread: [9, 2, 6], rate: 46, wind: [1.6, -0.2, 0.2], prewarm: 0 });
    stage.puffs({ kind: "dust", at: [0, 0.3, -12], spread: [24, 0.3, 8], rate: 18, size: 4, alpha: 0.08, wind: [2.4, 0, 0] });

    let clock = 0, ride = 0;
    stage.each((dt, now) => {
      clock += dt;
      if (now > 0) ride += dt;
      cars.forEach((car, i) => {
        steer(car, paths[i], Math.min(ride, 23));
        if (ride === 0 || ride > 23) car.speed = 0;
        if (i === 1 && ride < 10.1) car.root.rotation.y = yaw + Math.PI;
        trails[i].at.copy(car.root.position).setY(0.2);
        trails[i].rate = 1 + car.speed * 5;
      });
      aimBhishma(dt, now > 12.5 ? cars[1].root.position : ahead.set(...spot(advance(ride) + 20)));
      aimArjuna(dt, cars[0].root.position);
      const dread = smoothstep(now, 11.2, 12.2) * (1 - smoothstep(now, 12.8, 13.5)), call = smoothstep(now, 4.5, 5.6) * (1 - smoothstep(now, 7.4, 8.3)), lift = smoothstep(now, 8.7, 10.1) * (1 - smoothstep(now, LOOSED + 1.3, LOOSED + 3)), watch = smoothstep(now, LOOSED + 1.3, LOOSED + 3) * (1 - smoothstep(now, 14.6, 15.3));
      bhishma.bend("spine", -0.05 * call - 0.2 * lift, 0, 0).bend("chest", -0.26 * lift + 0.012 * Math.sin(clock * 1.7), 0, 0).bend("head", -0.1 * call - 0.05 * lift - 0.22 * watch, 0, 0);
      arjuna.bend("chest", 0.012 * Math.sin(clock * 1.9), 0, 0).bend("head", -0.22 * dread, 0, 0);
      if (dread > 0.01) {
        arjuna.root.updateWorldMatrix(true, true);
        brow.keep();
        brow.palm("R", v(-0.2, 1.68, 0.3), v(0.75, 0.35, -0.25), v(0, -0.2, -1), v(-1, -0.3, 0.2), 0.08);
        brow.ease(dread);
      }
      if (call > 0.01) {
        bhishma.root.updateWorldMatrix(true, true);
        pose.keep();
        pose.palm("R", v(-0.34, 1.86, 0.22), v(-0.1, 1, 0.2), v(1, 0, 0.1), v(-1, -0.4, 0.1), 0.05);
        pose.ease(call);
      }
      shots.update(dt);
      rain.material.uniforms.uTime.value = now > 0 ? now : (clock % 6) - 6;
      const blaze = smoothstep(now, LOOSED + 0.6, LOOSED + 3.6);
      lamp.intensity = 70 * blaze * (0.85 + 0.15 * Math.sin(clock * 9) * Math.sin(clock * 5.3));
      sparks.rate = 46 * blaze;
      fires.forEach((f) => {
        const on = smoothstep(now, f.start, f.start + 0.8);
        if (now > f.start && !f.lit) { f.lit = true; stage.blast({ at: [f.glow.position.x, 0.2, f.glow.position.z], size: 1.3 * f.s, kind: "fire" }); }
        f.fire.rate = 60 * on; f.smoke.rate = 7 * on;
        f.glow.scale.setScalar(4.5 * f.s * (0.9 + 0.1 * Math.sin(clock * 11 + f.start))); f.glow.material.opacity = 0.7 * on;
      });
      archers.march = line.march = now > 0 && now < 12 ? 2 : 0;
      line.cheer = archers.cheer = now > 12 ? 0.7 : 0.1;
      foes.cheer = rear.cheer = 0.1 + 0.6 * smoothstep(now, 14.5, 16);
    });

    const answer = () => {
      const target = cars[0].root.position.clone().add(v(AHEAD[0] * 4.5, 0.2, AHEAD[1] * 4.5));
      for (const side of [-1.6, 0, 1.6]) shots.fire(arjuna.at("hand_L"), target.clone().add(v(LEFT[0] * side, 0, LEFT[1] * side)), { long: 0.42, high: 0.4, wait: Math.abs(side) * 0.04, blast: { size: side ? 0.8 : 1.5, kind: "lightning" } });
    };
    this.beats = [
      [0, () => { bhishma.feel("calm"); arjuna.feel("resolve", 0.7); cars[1].driver.feel("calm"); }],
      [LOOSED - 2.35, () => { bhishma.feel("resolve"); bhishma.play("shoot", { fade: 0.5 }); }],
      [LOOSED + 0.7, () => stage.mood("smoke", { top: "#0c0f17", low: "#5a2f1e", sun: "#ff8a4c", at: [0.35, 0.42, 0.8], power: 1.35, fill: 0.42, fog: [22, 95], cloud: 1, glow: 0.15, wind: 1 }, 1.6)],
      [14, () => stage.blast({ at: spot(26, 12, 0.2), size: 1.8, kind: "fire" })],
      [LOOSED + 1.6, () => { bhishma.play("stand", { fade: 1 }); arjuna.feel("awe"); cars[1].driver.feel("resolve"); }],
      [REPLY[0] - 2.35, () => { arjuna.feel("anger"); arjuna.play("shoot", { fade: 0.5 }); }],
      [REPLY[0], answer],
      [REPLY[0] + 0.5, () => { bhishma.feel("awe", 0.8); bhishma.play("ride", { fade: 0.8 }); }],
      [REPLY[1] - 1.3, () => arjuna.play("shoot", { at: 1.05, fade: 0.35 })],
      [REPLY[1], answer],
      [REPLY[1] + 0.9, () => { arjuna.play("ride", { fade: 0.8 }); arjuna.feel("fury", 0.8); bhishma.feel("joy", 0.8); }],
    ];
    const burning = stage.arrow({ from: spot(-6, 3, 15), to: spot(26, 12, 0.2), start: 12.7, seconds: 1.3, kind: "fire", arc: 1.4 }), above = advance(LOOSED);
    stage.slow(13.1, 13.4, 0.3);
    stage.shots([
      { t: 0, move: "path", from: [[1, 1.3, 9], [-3, 1.5, 1], [-9, 1.6, -9]], look: [[-6, 7.5, -20], [-12, 5, -22], [-19, 2.6, -24]], fov: 54, ease: "soft" },
      { t: 4.2, move: "track", on: cars[0], offset: [[-4.6, -3.6], 1.5, [7.5, 5.5]], look: [0, 2.3, 0.4], fov: 46 },
      { t: 8.3, move: "orbit", on: bhishma, high: 1.6, angle: [1.2, 0.7], reach: [3.8, 2.7], rise: [-0.3, -0.45], fov: 40 },
      { t: LOOSED + 0.05, move: "path", join: "whip", from: [spot(above + 6, -6, 1.4), spot(above + 6, -7, 3), spot(above + 5, -8, 7.5)], look: [spot(above + 3, 0, 5), spot(above + 12, 2, 12), spot(above + 22, 6, 15)], fov: 64, ease: "out" },
      { t: 11.8, move: "push", join: "whip", on: arjuna, high: 1.65, angle: 0.4, reach: [3.6, 2.5], rise: -0.1, fov: 34 },
      { t: 12.85, move: "arrow", join: "whip", on: burning, reach: [1.2, 2.4] },
      { t: 14.05, move: "hooves", join: "whip", on: cars[1], hand: 0.9 },
      { t: REPLY[0] - 0.1, move: "duel", join: "cut", on: cars[0], to: cars[1], reach: [0.56, 0.62], rise: [-0.4, 0], fov: 60, hand: 0.7 },
      { t: 17.4, move: "orbit", join: "whip", on: spot(8, 2, 2.6), world: true, angle: [-0.25, 0.05], reach: [13, 11], rise: -1.2, fov: 58, hand: 0.6 },
      { t: 19.4, move: "crane", on: spot(7, 2, 2.6), world: true, angle: [0, -0.1], reach: [12, 18], rise: [0, 7], fov: 58, ease: "soft", hand: 0.15 },
    ]);
  },
  update(seconds) {
    playBeats(this.beats, seconds);
  },
};
