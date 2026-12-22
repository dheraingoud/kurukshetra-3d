// Day 2: grandson and grandsire greet each other across the field, charge, and lightning meets water between their chariots.
// Art: assets/days1-9.png, frame 7. trackFoe and playBeats are also used by days 3 to 5.
import { createPoser, createSparks, strew } from "../mace.js";
import { createShots, facing, steady, steer } from "../props.js";

const CHARGE = 11.8, START = 34.8, LANES = [-8.5, -3.5], SHOTS = [14, 15.6], MEET = 0.9, RADIUS = 9, TURN = 4, DRAW = 0.14;
const run = (time) => {
  const t = time < 18.3 ? time : 19.5 - 1.2 * Math.exp((18.3 - time) / 1.2), s = Math.max(0, t - CHARGE), gallop = Math.min(s, 2.5);
  return Math.max(0, t) + gallop * gallop + 5 * Math.max(0, s - 2.5);
};

function lane(THREE, side) {
  const z = LANES[side < 0 ? 0 : 1];
  return (t) => {
    const x = run(t) - START, bend = Math.max(0, x - TURN) / RADIUS;
    return new THREE.Vector3(-side * (x - Math.max(0, x - TURN) + Math.sin(bend) * RADIUS), 0, z + (1 - Math.cos(bend)) * RADIUS);
  };
}

export function trackFoe(car, archer, limit = 0.9) {
  return (dt, foe) => {
    const away = facing(car.root.position, foe) - car.root.rotation.y, angle = Math.atan2(Math.sin(away), Math.cos(away));
    archer.root.rotation.y += ((Math.abs(angle) < limit ? angle - DRAW : 0) - archer.root.rotation.y) * (1 - Math.exp(-dt * 6));
  };
}

export function playBeats(beats, seconds) {
  beats.sort((a, b) => a[0] - b[0]);
  while (beats[0]?.[0] <= seconds) beats.shift()[1]();
}

function createBolts(THREE, count = 9, joints = 8) {
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshBasicMaterial({ color: "#bfe0ff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), count * joints);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), way = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
  mesh.frustumCulled = false;
  return {
    mesh,
    draw(at, power) {
      mesh.visible = power > 0.05;
      if (!mesh.visible) return;
      for (let i = 0; i < count; i++) {
        way.randomDirection().multiplyScalar(0.55 * (0.5 + power));
        a.copy(at);
        for (let j = 0; j < joints; j++) {
          b.copy(a).add(way).add(size.randomDirection().multiplyScalar(0.2));
          const long = a.distanceTo(b), thin = 0.034 * power * (1 - j / joints);
          matrix.compose(a.clone().add(b).multiplyScalar(0.5), turn.setFromUnitVectors(up, size.subVectors(b, a).normalize()), size.set(thin, long, thin));
          mesh.setMatrixAt(i * joints + j, matrix);
          a.copy(b);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export default {
  title: "Arjuna meets Bhishma",
  line: "The hands that taught him to hold a bow now draw one against him.",
  mood: "morning",
  length: 22.4,
  cues: [3.2, 8],
  frames: [{ size: "bust", side: -0.5 }, { size: "bust", side: 0.7 }],
  async build(stage) {
    const { THREE, root } = stage, { smoothstep } = THREE.MathUtils, v = (...a) => new THREE.Vector3(...a);
    stage.mood("morning", { top: "#2f78c8", low: "#f3dfba", sun: "#fff1cc", at: [0.35, 0.34, 0.85], power: 3.4, fill: 0.75, fog: [38, 150], cloud: 0.28, glow: 1, wind: 0.75 });
    const cars = await Promise.all([stage.chariot({ owner: "arjuna", driver: "krishna" }), stage.chariot({ owner: "bhishma" })]), paths = [lane(THREE, -1), lane(THREE, 1)];
    const arjuna = steady(await stage.hero("arjuna", { parent: cars[0].archer, clip: "ride" })).element("lightning");
    const bhishma = (await stage.hero("bhishma", { parent: cars[1].archer, clip: "ride" })).element("water"), blessing = createPoser(THREE, bhishma, bhishma.root);
    bhishma.play("ride", { fade: 0 });
    const track = [trackFoe(cars[0], arjuna), trackFoe(cars[1], bhishma)];
    const trails = cars.map(() => stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [0.9, 0.1, 0.9], rate: 34, size: 1.8, alpha: 0.2, wind: [0.9, 0.1, 0], prewarm: 0 }));

    const hosts = [
      stage.army({ x: -7, z: -16.5, cols: 8, rows: 9, turn: Math.PI / 2, cloth: "#2f5fa8", flags: 5 }),
      stage.army({ x: 7, z: -16.5, cols: 8, rows: 9, turn: -Math.PI / 2, cloth: "#e9e2d2", flags: 5 }),
      stage.army({ x: -39, z: -6, cols: 10, rows: 4, turn: Math.PI / 2, cloth: "#2f5fa8", flags: 4 }),
      stage.army({ x: 39, z: -6, cols: 10, rows: 4, turn: -Math.PI / 2, cloth: "#e9e2d2", flags: 4 }),
    ];
    stage.army({ x: 0, z: -26, cols: 26, rows: 2, gap: 1.8, cloth: "#2f5fa8", foe: "#e9e2d2", flags: 5, mode: "fight" });
    stage.army({ x: -25, z: 12, cols: 5, rows: 4, gap: 1.8, turn: 1.9, cloth: "#2f5fa8", foe: "#e9e2d2", flags: 1, mode: "fight" });
    stage.army({ x: 25, z: 12, cols: 5, rows: 4, gap: 1.8, turn: -1.9, cloth: "#e9e2d2", foe: "#2f5fa8", flags: 1, mode: "fight" });
    stage.puffs({ kind: "dust", at: [0, 0.3, -24], spread: [24, 0.4, 5], rate: 16, size: 4.5, alpha: 0.09, wind: [2, 0, 0] });
    root.add(strew(THREE, { count: 90, at: [0, -6], spread: [30, 13], keep: (p) => (p.z < -11 || p.z > 0) && !(p.z > 1 && Math.abs(p.x) < 21) }), strew(THREE, { count: 34, at: [0, 7], spread: [16, 6], keep: (p) => Math.abs(p.x) > 5.5 }));

    const blue = createSparks(THREE), water = createSparks(THREE), light = new THREE.PointLight("#9cc8ff", 0, 34, 1.1), bolts = createBolts(THREE), middle = v(0, 3, (LANES[0] + LANES[1]) / 2), shots = createShots(stage, 12, "#8fd0ff", { long: 3, wide: 0.02, opacity: 0.8 });
    blue.mesh.material.uniforms.uHot.value.set("#ffffff"); blue.mesh.material.uniforms.uCold.value.set("#2f7dff");
    water.mesh.material.uniforms.uHot.value.set("#d8f6ff"); water.mesh.material.uniforms.uCold.value.set("#2aa3c9");
    light.position.copy(middle);
    root.add(blue.mesh, water.mesh, light, bolts.mesh);
    let clock = 0, power = 0;
    const loose = () => [arjuna, bhishma].forEach((archer, i) => {
      for (const drop of [-0.35, 0, 0.35]) shots.fire(archer.at("hand_L"), middle.clone().add(v(0, drop, drop * (i ? 1 : -1))), { long: 0.36, high: 0.15, wait: Math.abs(drop) * 0.15 });
    });
    const clash = (force) => {
      power = force;
      blue.burst(middle, 420 * force, 8); water.burst(middle, 480 * force, 6.5, [0, 1.1, 0]);
      stage.blast({ at: middle.toArray(), size: 2 * force, kind: "lightning" });
      stage.blast({ at: [0, 0.3, middle.z], size: 1.7 * force, kind: "water" });
      hosts.forEach((h) => (h.cheer = 1));
    };
    stage.each((dt, now) => {
      if (now > 0) clock += dt;
      cars.forEach((car, i) => {
        steer(car, paths[i], clock);
        if (clock === 0) car.speed = 0;
        trails[i].at.copy(car.root.position).setY(0.2);
        trails[i].rate = 2 + car.speed * 5;
      });
      track[0](dt, cars[1].root.position);
      track[1](dt, cars[0].root.position);
      const bow = smoothstep(now, 2.8, 4) * (1 - smoothstep(now, 6, 7.2)), bless = smoothstep(now, 6, 7.4) * (1 - smoothstep(now, 9.8, 11.2)), awe = smoothstep(now, 17.4, 19);
      arjuna.bend("spine", 0.26 * bow, 0, 0).bend("chest", 0.1 * bow + 0.012 * Math.sin(now * 1.7), 0, 0).bend("head", 0.24 * bow, 0, 0);
      bhishma.bend("spine", -0.05 * bless, 0, 0).bend("chest", 0.012 * Math.sin(now * 1.5 + 1), 0, 0).bend("head", 0.12 * bless - 0.08 * awe, 0, 0);
      if (bless > 0.01) {
        bhishma.root.updateWorldMatrix(true, true);
        blessing.keep();
        blessing.palm("R", v(-0.3, 1.5 + 0.02 * Math.sin(now * 2), 0.42), v(-0.05, 1, 0.12), v(1, 0, 0.1), v(-1, -0.5, 0.1), 0.08);
        blessing.ease(bless);
      }
      shots.update(dt);
      blue.update(dt); water.update(dt);
      power *= Math.exp(-dt * 2.6);
      light.intensity = 130 * power * (0.75 + 0.25 * Math.random());
      bolts.draw(middle, power);
      hosts.forEach((h, i) => {
        h.cheer += ((now > CHARGE ? 0.5 : 0.1) - h.cheer) * (1 - Math.exp(-dt * 0.5));
        if (i < 2) h.march = 0.6 * smoothstep(now, CHARGE, CHARGE + 1.5) * (1 - smoothstep(now, 19.8, 21.2));
      });
    });

    const both = (clip, options) => () => [arjuna, bhishma].forEach((archer) => archer.play(clip, options));
    this.beats = [
      [0, () => { arjuna.feel("grief", 0.6); bhishma.feel("serene"); cars[0].driver.feel("calm"); }],
      [6.3, () => arjuna.feel("resolve", 0.7)],
      [SHOTS[0] - 2.35, both("shoot", { fade: 0.5 })],
      [12.5, () => { arjuna.feel("anger", 0.8); bhishma.feel("resolve"); cars[0].driver.feel("resolve"); }],
      [SHOTS[0] + MEET, () => clash(1)],
      [SHOTS[0] + 0.42, both("shoot", { at: 1.17, fade: 0.35 })],
      [SHOTS[1], loose], [SHOTS[1] + 0.36, () => clash(1.25)],
      [SHOTS[1] + 0.9, both("ride", { fade: 0.8 })],
      [17, () => { arjuna.feel("awe"); bhishma.feel("joy"); cars[0].driver.feel("serene"); }],
    ];
    const bolt = stage.arrow({ from: { bones: { chest: arjuna.bones.hand_L } }, to: middle, start: SHOTS[0], seconds: MEET, kind: "lightning", arc: 0.2 });
    stage.arrow({ from: { bones: { chest: bhishma.bones.hand_L } }, to: middle, start: SHOTS[0], seconds: MEET, kind: "water", arc: 0.2 });
    stage.slow(SHOTS[0] + 0.5, SHOTS[0] + MEET + 0.05, 0.25);
    const field = [0, 2.6, -6];
    stage.shots([
      { t: 0, move: "crane", on: field, angle: [0.1, 0], reach: [20, 16], rise: [7, -0.6], fov: 58, ease: "soft" },
      { t: 2, move: "track", join: "whip", on: cars[0], offset: [[-5, -3.8], 1.5, [6, 4]], fov: 46 },
      { t: 6.5, move: "track", join: "whip", on: cars[1], offset: [[5.4, 4], 1.4, [7, 4.4]], fov: 46 },
      { t: 12.6, move: "hooves", join: "whip", on: cars[0], hand: 0.8 },
      { t: 13.5, move: "duel", join: "cut", on: cars[0], to: cars[1], reach: [0.7, 0.6], slide: [-0.04, 0.02], rise: -0.9, fov: 62 },
      { t: SHOTS[0] + 0.06, move: "arrow", join: "cut", on: bolt, reach: [1.1, 2.6] },
      { t: SHOTS[0] + MEET + 0.12, move: "over", join: "cut", on: bhishma, to: arjuna, hand: 0.6 },
      { t: SHOTS[1] + 0.05, move: "orbit", join: "whip", on: field, angle: [-0.16, 0.14], reach: [13, 10.5], rise: [-1.5, -1.3], fov: 60, hand: 0.7 },
      { t: 17.7, move: "push", join: "whip", on: bhishma, high: 1.75, angle: -0.45, reach: [3.4, 2.5], rise: 0, fov: 32, ease: "out", hand: 0.2 },
      { t: 19.4, move: "crane", on: [0, 2.6, -3], angle: [-0.05, 0.03], reach: [20, 25], rise: [-0.8, 2.6], fov: 58, ease: "soft", hand: 0.15 },
    ]);
  },
  update(seconds) {
    playBeats(this.beats, seconds);
  },
};
