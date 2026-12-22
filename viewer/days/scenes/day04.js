// Day 4: war elephants come out of the rain and Bhima breaks their charge with his golden mace.
// Art: assets/days1-9.png, frame 5.
import { createElephant } from "../elephant.js";
import { createGlow, createMace, createPoser, createSparks, follow, strew } from "../mace.js";
import { createShots, steady, steer } from "../props.js";
import { playBeats, trackFoe } from "./day02.js";

const READY = { grip: [-0.2, 1.22, 0.32], dir: [-0.42, 0.84, -0.12], twist: -0.12, sink: 0.17, lean: 0.12, head: -0.12, turn: 1.12 };
const KEYS = [
  { t: 0, ...READY }, { t: 1.6, ...READY, sink: 0.22, grip: [-0.24, 1.2, 0.28] }, { t: 3, ...READY, turn: 1.2, sink: 0.18 },
  { t: 4.15, ...READY, turn: 1.2, grip: [-0.36, 1.5, 0.02], dir: [-0.5, 0.6, -0.62], twist: -0.55, sink: 0.26 },
  { t: 4.6, strike: true, turn: 1.2, grip: [-0.04, 1.62, 0.52], dir: [0.12, 0.62, 0.78], twist: 0.3, sink: 0.12, lean: 0.14, head: -0.1 },
  { t: 5.1, turn: 1.15, grip: [0.24, 1.32, 0.44], dir: [0.72, 0.4, 0.55], twist: 0.55, sink: 0.2, lean: 0.16, head: -0.1 },
  { t: 6.4, ...READY, turn: 0.7 },
  { t: 7.6, turn: -1.2, grip: [-0.05, 1.86, 0.08], dir: [-0.1, 0.72, -0.68], twist: -0.1, sink: 0.05, lean: -0.1, head: -0.15 },
  { t: 8.1, strike: true, turn: -1.25, grip: [0, 0.98, 0.5], dir: [0.05, -0.72, 0.69], twist: 0.05, sink: 0.4, lean: 0.5, head: 0 },
  { t: 9, turn: -1.1, grip: [0, 1.02, 0.48], dir: [0.05, -0.7, 0.7], twist: 0.05, sink: 0.38, lean: 0.46, head: -0.25 },
  { t: 10.1, turn: 0.1, grip: [-0.3, 1.36, 0.27], dir: [-0.55, 0.8, -0.2], twist: -0.12, sink: 0.1, lean: 0.02, head: -0.1 },
  { t: 13, turn: 0.15, grip: [-0.3, 1.38, 0.28], dir: [-0.5, 0.84, -0.18], twist: -0.05, sink: 0.08, lean: 0, head: -0.12 },
  { t: 14, turn: 0.2, grip: [-0.12, 1.9, 0.16], dir: [-0.16, 0.98, 0], twist: 0, sink: 0.05, lean: -0.1, head: -0.24 },
  { t: 17, turn: 0.2, grip: [-0.12, 1.92, 0.15], dir: [-0.12, 0.98, 0], twist: 0, sink: 0.05, lean: -0.12, head: -0.26 },
];
const HERDS = [
  { from: [12, -9.6], to: [3.5, -2.2], turn: -1.08, stop: 4.6, back: 3.2, tail: 0.5 },
  { from: [-18, 3.6], to: [-5.1, 1.7], turn: 1.6, stop: 8.1, back: 3.2, tail: -0.5 },
  { from: [2.5, -26], to: [0.6, -13], turn: -0.1, stop: 10, back: 1, tail: 0.3 },
];

export default {
  title: "Bhima breaks the elephants",
  line: "They sent the elephant corps against one man on foot. It was not enough.",
  mood: "smoke",
  length: 17.6,
  cues: [10.4],
  frames: [{ size: "bust", side: 0.3 }],
  async build(stage) {
    const { THREE, root } = stage, { smoothstep, lerp } = THREE.MathUtils, v = (...a) => new THREE.Vector3(...a), up = v(0, 1, 0);
    stage.mood("smoke", { top: "#4a545e", low: "#a3a9a8", sun: "#e4e9ea", at: [-0.3, 0.6, 0.75], power: 2, fill: 0.85, fog: [15, 75], cloud: 1, glow: 0.12, rain: 0.42, wind: 0.6, mist: 0.2 });
    const herd = HERDS.map((spec) => {
      const beast = createElephant(THREE), riders = stage.army({ cols: 1, rows: 2, gap: 0.75, flags: 0, cloth: "#4a2a5c" });
      riders.root.position.set(0, -0.42, 0.45);
      beast.howdah.add(riders.root);
      beast.root.position.set(spec.from[0], 0, spec.from[1]);
      beast.root.rotation.y = spec.turn;
      root.add(beast.root);
      const dust = stage.puffs({ kind: "mist", at: [spec.from[0], 0.2, spec.from[1]], spread: [1.1, 0.15, 1.3], rate: 8, size: 2.4, alpha: 0.12 });
      return { ...spec, beast, dust, pace: 0, tread: 0 };
    });
    stage.each((dt, now) => herd.forEach((h) => {
      const way = v(h.to[0] - h.from[0], 0, h.to[1] - h.from[1]), k = Math.min(1, now / h.stop), go = lerp(k, k * k, 0.35), away = smoothstep(now, h.stop, h.stop + 1.3), leave = smoothstep(now, h.stop + 1.6, h.stop + 7);
      const spot = v(h.from[0], 0, h.from[1]).addScaledVector(way, go).addScaledVector(way.clone().normalize(), -h.back * away - 2.2 * leave);
      const moved = spot.distanceTo(h.beast.root.position) / Math.max(dt, 1e-3);
      h.pace = lerp(h.pace, now > 0 ? Math.min(4, moved) * (now > h.stop ? -1 : 1) : 0, 1 - Math.exp(-dt * 6));
      h.beast.root.position.copy(spot);
      h.beast.root.rotation.set(-0.1 * Math.sin(Math.PI * smoothstep(now, h.stop, h.stop + 1.6)), h.turn + h.tail * leave, 0.13 * Math.sin(Math.max(0, now - h.stop) * 7) * Math.exp(-Math.max(0, now - h.stop) * 1.8));
      h.beast.raise = lerp(h.beast.raise, now > h.stop ? 1 - 0.7 * leave : 0.25 + 0.35 * Math.max(0, Math.sin(now * 1.3 + h.turn)), 1 - Math.exp(-dt * 5));
      h.beast.update(dt, h.pace);
      h.dust.at.copy(spot).setY(0.2);
      h.dust.rate = 1 + 2.4 * Math.abs(h.pace);
      h.tread += Math.abs(h.pace) * dt;
      if (h.tread > 2.5) {
        h.tread = 0;
        const foot = h.beast.root.localToWorld(v(Math.random() < 0.5 ? 0.5 : -0.5, 0.05, 1.3));
        stage.blast({ at: stage.local(foot).toArray(), size: 0.3, kind: "water" });
      }
    }));

    const bhima = await stage.hero(stage.has("bhima") ? "bhima" : "karna", { x: -0.7, z: 0.5, clip: null }), pose = createPoser(THREE, bhima, bhima.root), mace = createMace(THREE);
    ["bow", "arrow", "quiver", "string", "mace"].forEach((part) => bhima.show(part, false));
    bhima.root.add(mace);
    mace.scale.setScalar(1.2);
    bhima.element("wind");
    let clock = 0, turned = READY.turn;
    stage.each((dt, now) => {
      clock += dt;
      const p = follow(THREE, KEYS, now), breath = Math.sin(clock * 3) * 0.014, pivot = Math.min(1, Math.abs(p.turn - turned) / Math.max(dt, 1e-3) / 1.4);
      turned = p.turn;
      bhima.power = 0.22 + 0.7 * Math.max(...[4.6, 8.1].map((hit) => Math.exp(-(((now - hit) / 0.8) ** 2))));
      bhima.root.position.set(-0.7, breath * 0.5 - p.sink, 0.5);
      bhima.root.rotation.y = p.turn;
      bhima.bend("spine", p.lean * 0.6, p.twist * 0.5, 0).bend("chest", p.lean * 0.4 + breath, p.twist * 0.5, 0).bend("neck", p.head * 0.4, -p.twist * 0.4, 0).bend("head", p.head * 0.6 - p.lean * 0.6, -p.twist * 0.5, 0);
      bhima.root.updateWorldMatrix(true, true);
      pose.step("R", v(-0.3, 0.09 + p.sink + 0.1 * pivot * Math.max(0, Math.sin(clock * 9)), -0.34), -0.6, v(-0.55, 0, 0.8));
      pose.step("L", v(0.25, 0.09 + p.sink + 0.1 * pivot * Math.max(0, -Math.sin(clock * 9)), 0.4), 0.15, v(0.35, 0, 1));
      const dir = v(...p.dir).normalize(), grip = v(...p.grip);
      grip.y += breath;
      mace.position.copy(grip);
      mace.quaternion.setFromUnitVectors(up, dir);
      pose.grip("R", grip.clone().addScaledVector(dir, 0.14), dir, v(-0.9, -0.55, -0.2));
      pose.grip("L", grip.clone().addScaledVector(dir, -0.06), dir, v(0.8, -0.8, 0.1));
    });

    const sparks = createSparks(THREE), flash = createGlow(THREE, "#ffcf7a"), light = new THREE.PointLight("#ffc070", 0, 12, 1.3);
    root.add(sparks.mesh, flash, light);
    let shine = 0;
    this.strike = (force) => {
      const spot = root.worldToLocal(mace.localToWorld(v(0, mace.userData.head, 0)));
      shine = 1;
      flash.position.copy(spot); light.position.copy(spot);
      sparks.burst(spot, 320 * force, 5.5 * force, [0.3, 0.9, 0.2]);
      stage.sound("clang", spot, 1.3 * force);
      stage.blast({ at: spot.toArray(), size: 0.9 * force, kind: "gold" });
      stage.blast({ at: [spot.x, 0.1, spot.z], size: 0.6 * force, kind: "dust" });
      stage.shake(0.9 * force);
    };
    stage.each((dt, now) => {
      sparks.update(dt);
      shine *= Math.exp(-dt * 7);
      flash.scale.setScalar(0.6 + 3 * shine); flash.material.opacity = shine; light.intensity = 50 * shine;
    });
    const ours = stage.army({ x: -17, z: -22, cols: 12, rows: 5, turn: 0.7, cloth: "#46603a", flags: 4 });
    stage.army({ x: 11, z: -22, cols: 18, rows: 5, turn: -0.3, cloth: "#4a2a5c", flags: 6 });
    stage.army({ x: -25, z: -4, cols: 5, rows: 3, gap: 1.7, turn: 1.2, cloth: "#46603a", foe: "#4a2a5c", flags: 1, mode: "fight" });
    stage.army({ x: 11, z: 4, cols: 4, rows: 4, gap: 1.8, turn: -1.8, cloth: "#4a2a5c", foe: "#46603a", flags: 1, mode: "fight" });
    stage.army({ x: -14, z: 13, cols: 4, rows: 4, gap: 1.8, turn: 1.9, cloth: "#46603a", foe: "#4a2a5c", flags: 1, mode: "fight" });
    const car = await stage.chariot({ owner: "arjuna", driver: "krishna" }), arjuna = steady(await stage.hero("arjuna", { parent: car.archer, clip: "aim" })).element("lightning");
    const track = trackFoe(car, arjuna), shots = createShots(stage, 6, "#6db4ff", { long: 3, wide: 0.022, opacity: 0.85 }), wake = stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [0.8, 0.1, 0.8], rate: 20, size: 1.5, alpha: 0.12, prewarm: 0 });
    const road = (t) => v(-40 + 27 * (1 - (1 - THREE.MathUtils.clamp((t - 2.5) / 7.5, 0, 1)) ** 2), 0, -11.5);
    stage.each((dt, now) => {
      steer(car, road, now);
      if (now < 2.5) car.root.rotation.y = Math.PI / 2;
      track(dt, herd[2].beast.root.position);
      wake.at.copy(car.root.position).setY(0.2);
      wake.rate = car.speed * 3;
      shots.update(dt);
      ours.cheer += ((now > 10 ? 0.9 : 0.1) - ours.cheer) * (1 - Math.exp(-dt));
    });
    root.add(strew(THREE, { count: 60, at: [0, -5], spread: [12, 8], keep: (p) => Math.hypot(p.x + 0.7, p.z - 0.5) > 2 && !(p.z > 1 && Math.abs(p.x) < 4) }), strew(THREE, { count: 7, at: [-3.4, 2.4], spread: [1, 0.8] }));
    stage.puffs({ kind: "mist", at: [0, 0.6, -14], spread: [22, 0.8, 5], rate: 6, size: 9, alpha: 0.12, wind: [1.2, 0, 0.2] });
    stage.slow(4.5, 4.78, 0.25);
    stage.shots([
      { t: 0, move: "orbit", on: [0.6, 2.2, -3], world: true, angle: [-0.3, -0.1], reach: [11, 8.4], rise: [-1.5, -1.3], fov: 54 },
      { t: 1.4, move: "track", join: "whip", on: herd[0].beast.root, offset: [[4, 3.4], [0.5, 0.7], [4.6, 3.4]], look: [0, 1.7, 0.8], fov: 56, hand: 0.9 },
      { t: 2.9, move: "push", join: "whip", on: bhima, high: 1.6, angle: [-0.8, -0.6], reach: [5, 3.2], rise: -0.3, fov: 38 },
      { t: 4.1, move: "orbit", join: "whip", on: [0.5, 1.8, -0.3], world: true, angle: [0.12, -0.3], reach: [5.6, 5], rise: [-0.9, -0.6], fov: 52, hand: 0.6 },
      { t: 6.2, move: "track", join: "whip", on: car, offset: [[-5.4, -4.6], 1.3, [5, 3]], look: [0, 2, 0.6], hand: 0.7 },
      { t: 7.3, move: "path", join: "whip", from: [[-4.6, 0.7, 5], [-2.8, 0.7, 4.7], [-0.4, 0.9, 5.2]], look: [[-1.8, 2, 1], [-1.6, 1.8, 0.9], [-1.4, 1.7, 0.7]], fov: 52, hand: 0.6 },
      { t: 13, move: "crane", on: bhima, world: true, high: 1.7, angle: [0.15, -0.12], reach: [5.6, 15], rise: [-0.5, 4.6], fov: [42, 52], ease: "soft", hand: 0.2 },
    ]);
    this.beats = [
      [0, () => { bhima.feel("anger"); arjuna.feel("resolve"); }],
      [3.4, () => bhima.feel("fury")],
      [4.6, () => this.strike(1)],
      [6.2, () => { bhima.feel("anger"); arjuna.play("shoot", { fade: 0.4, at: 0.3 }); }],
      [7.2, () => bhima.feel("fury")],
      [8.1, () => this.strike(0.95)],
      [8.25, () => shots.fire(arjuna.at("hand_L"), herd[2].beast.root.position.clone().add(v(-2.6, 0.2, 1)), { long: 0.4, high: 0.4, blast: { size: 1.4, kind: "lightning" } })],
      [9.3, () => arjuna.play("aim", { fade: 0.6 })],
      [13.1, () => bhima.feel("joy", 0.8)],
    ];
  },
  update(seconds) {
    playBeats(this.beats, seconds);
  },
};
