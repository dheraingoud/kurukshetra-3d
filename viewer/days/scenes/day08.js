// Day 8: under a blazing noon and a hard wind Bhishma alone races between two hosts, breaking their front ranks with arrows of water.
// Abhimanyu leads a wave of chariots at him; three arrows leave his bow as one and turn them all.
import { looseWheel, strew } from "../mace.js";
import { aimAt, beats, createFallers, createShots, ease, glide, oval, steer, troops } from "../props.js";

const SPEED = 8.4, FIRST = 3.2, LAST = 15.05, STRIKE = 15.75;

export default {
  title: "Bhishma holds the field",
  line: "One old man, one bow, and ten thousand warriors who cannot pass.",
  mood: "noon",
  length: 21.5,
  cues: [7.5],
  frames: [null],
  async build(stage) {
    const { THREE, root } = stage, vec = (...a) => new THREE.Vector3(...a), soldiers = await troops(), any = (wide) => (Math.random() - 0.5) * wide;
    stage.mood("noon", { top: "#3d86cc", low: "#ecd9b0", sun: "#fff3d8", at: [0.2, 0.8, 0.55], power: 4.3, fill: 0.85, cloud: 0.35, glow: 1.2, fog: [28, 125], wind: 1, grass: 0.7 });
    const track = oval(THREE, [0, -11.5], 17, 7.5), path = (t) => track(SPEED * Math.max(0, t));
    const car = await stage.chariot({ owner: "bhishma" }), bhishma = (await stage.hero("bhishma", { parent: car.archer, clip: "ride" })).element("water");
    const wave = [];
    for (const [owner, points] of [["abhimanyu", [[29, 5], [20, 3], [12, 1.5], [5, 5], [5, 13], [14, 17], [23, 17]]], ["pandava", [[32, 10], [23, 9], [14, 8], [9, 13], [13, 20], [22, 22]]], ["pandava", [[31, 0], [22, -3], [14.5, -8], [13, -16], [20, -21], [27, -22]]]]) {
      const one = { car: await stage.chariot({ owner, turn: Math.atan2(points[1][0] - points[0][0], points[1][1] - points[0][1]) }), path: glide(THREE, points, 11, 12), dust: stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [0.8, 0.1, 0.8], rate: 0, size: 1.7, alpha: 0.18 }) };
      if (owner === "pandava") {
        one.guard = soldiers.crowd([{ x: 0, z: 0, dye: "#23508f" }]);
        one.car.archer.add(one.guard.root);
      }
      wave.push(one);
    }
    const prince = await stage.hero("abhimanyu", { parent: wave[0].car.archer, clip: "ride" });

    const wheel = await looseWheel(stage), wrecks = [[-9, 0.1, 3.4, 1.4, 0.4, 0.8], [-13, 0.3, -26, 1.1, 2, 0.8], [-2.6, 0.1, 2.4, 1.42, 1.2, 0.9]].map(([x, y, z, tip, spin, size]) => {
      const one = wheel.clone();
      one.position.set(x, y, z);
      one.rotation.set(0, spin, tip, "YXZ");
      one.scale.setScalar(size);
      return one;
    });
    root.add(...wrecks, strew(THREE, { count: 130, at: [0, -5], spread: [26, 14], keep: (q) => Math.abs(q.z + 4) > 2 && Math.abs(q.z + 19) > 2 && !(q.z > 0 && q.x > 0) && !(q.z > 3 && Math.abs(q.x) < 5) }));

    const hosts = [
      stage.army({ x: 32, z: -7, cols: 13, rows: 5, turn: -1.57, cloth: "#2f6b66", flags: 5 }),
      stage.army({ x: -31, z: -14, cols: 13, rows: 5, turn: 1.57, cloth: "#40607a", flags: 5 }),
      stage.army({ x: -3, z: -9.2, cols: 11, rows: 4, cloth: "#8f2c22", foe: "#2f6b66", flags: 4, mode: "fight" }),
      stage.army({ x: 2, z: -29, cols: 24, rows: 3, cloth: "#8f2c22", foe: "#40607a", flags: 6, mode: "fight" }),
      stage.army({ x: -13.5, z: 11, cols: 11, rows: 4, turn: 2.8, cloth: "#8f2c22", flags: 4 }),
    ];
    const target = vec(28.6, 0.5, -5.5), ranks = Array.from({ length: 16 }, (_, i) => ({ x: 28.4 + Math.floor(i / 8) * 1.4 + any(0.4), z: -11 + (i % 8) * 1.35 + any(0.4), turn: -1.57, dye: "#2f6b66" })), broken = createFallers(root, soldiers, ranks, vec(26, 0, -5.5));
    stage.puffs({ kind: "dust", at: [0, 0.8, -20], spread: [26, 1, 5], rate: 22, size: 4.5, alpha: 0.08, wind: [-4.5, 0.1, 0.3] });
    stage.puffs({ kind: "dust", at: [6, 0.3, 4], spread: [20, 0.3, 3], rate: 14, size: 2.6, alpha: 0.08, wind: [-6, 0.1, 0.2] });
    const wake = stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [0.9, 0.1, 0.9], rate: 4, size: 1.8, alpha: 0.2 }), shots = createShots(stage, 60, "#4fb4e8", { long: 3.2, wide: 0.012, opacity: 0.6 }), sparks = createShots(stage, 4, "#ffd98a", { long: 3.4, wide: 0.03, opacity: 0.8 });
    const herald = stage.arrow({ from: bhishma, to: target, start: FIRST, seconds: 0.75, kind: "water", arc: 0.5 });
    const three = wave.map(({ car: foe }) => stage.arrow({ from: bhishma, to: foe, start: LAST, seconds: STRIKE - LAST, kind: "water", arc: 0.3 }));
    const volley = (count, goal, wide, long) => {
      for (let i = 0; i < count; i++) shots.fire(bhishma.at("hand_L").add(vec(any(0.5), any(0.4), any(0.9))), goal.clone().add(vec(any(3), -0.2, any(wide))), { long: long + Math.random() * 0.2, high: 0.6 + Math.random() * 1.6, wait: 0.16 + Math.random() * 0.14 });
    };
    bhishma.feel("resolve");
    prince.feel("resolve");
    const story = beats([
      [FIRST - 2.35, () => bhishma.play("shoot", { fade: 0.3 })],
      [FIRST, () => volley(22, target, 11, 0.72)],
      [FIRST + 0.75, () => stage.blast({ at: target.toArray(), size: 1.7, kind: "water" })],
      [FIRST + 0.95, () => stage.blast({ at: [29.4, 0.2, -8.6], size: 1.2, kind: "water" })],
      [4.3, () => bhishma.play("ride", { fade: 0.6 }).feel("calm")],
      [5.4, () => bhishma.play("stand", { fade: 0.8 }).feel("anger", 0.6)],
      [11.6, () => bhishma.play("ride", { fade: 0.7 }).feel("resolve")],
      [LAST - 2.75, () => prince.play("shoot", { fade: 0.4 }).feel("anger")],
      [LAST - 2.35, () => bhishma.play("shoot", { fade: 0.4 })],
      [LAST - 0.4, () => sparks.fire(prince.at("hand_L"), path(LAST + 0.05).add(vec(4.6, 0.1, 2.2)), { long: 0.5, high: 0.4, blast: { size: 1, kind: "dust" } })],
      [LAST, () => bhishma.feel("anger")],
      [STRIKE, () => {
        wave.forEach(({ car: foe }, i) => stage.blast({ at: foe.root.position.clone().add(vec(-2.2, 0.4, i ? 0 : -1.2)).toArray(), size: i ? 1.3 : 1.7, kind: "water" }));
        prince.play("ride", { fade: 0.5 }).feel("fear");
      }],
      [16.6, () => bhishma.play("ride", { fade: 0.7 }).feel("resolve")],
      [17.6, () => prince.feel("anger", 0.7)],
    ]);
    let clock = 0;
    stage.each((dt, now) => {
      clock += dt;
      soldiers.tick(dt);
      steer(car, path, now);
      if (now <= 0) car.speed = 0;
      story(now);
      wake.at.copy(path(now - 0.3)).setY(0.2);
      wake.rate = now > 0 ? 34 : 4;
      const jolt = Math.max(0, now - STRIKE), view = stage.pose(now), eye = eyes(view);
      wave.forEach(({ car: foe, path: way, dust, guard }, i) => {
        steer(foe, way, now);
        foe.root.rotation.z = (i % 2 ? -1 : 1) * 0.13 * Math.sin(jolt * 7) * Math.exp(-jolt * 2.2);
        dust.at.copy(foe.root.position).setY(0.2);
        dust.rate = Math.min(32, foe.speed * 5);
        guard?.update(dt, eye);
      });
      const ahead = car.root.position.clone().add(vec(Math.sin(car.root.rotation.y + 0.25), 0, Math.cos(car.root.rotation.y + 0.25)).multiplyScalar(12));
      aimAt(bhishma, car, now < 4 ? target : now > 12.6 && now < 16.4 ? wave[0].car.root.position : ahead, dt);
      aimAt(prince, wave[0].car, car.root.position, dt);
      bhishma.bend("chest", Math.sin(clock * 1.7) * 0.01, 0, 0);
      const flinch = ease(now, STRIKE, STRIKE + 0.2) * (1 - ease(now, STRIKE + 0.4, STRIKE + 2));
      prince.bend("spine", -0.25 * flinch, 0, 0).bend("chest", -0.12 * flinch, 0.25 * flinch, 0).bend("head", -0.15 * flinch, 0, 0);
      shots.update(dt);
      sparks.update(dt);
      broken(now - FIRST - 0.75, dt, view);
      hosts.forEach((h, i) => (h.cheer = i === 4 ? 0.6 * ease(now, FIRST + 1, FIRST + 2) : 0.1));
    });
    const lens = new THREE.PerspectiveCamera(170, 2), eyes = ({ position, look }) => (lens.position.copy(position), lens.lookAt(look), lens.updateMatrixWorld(), lens);
    stage.shots([
      { t: 0, move: "orbit", on: car, high: 2, angle: [-2.4, -0.5], reach: [8.2, 6.4], rise: [-0.9, 0.2], fov: 48, hand: 0.4 },
      { t: 2.35, move: "over", join: "cut", on: bhishma, to: target, side: [0.44, 0.36], reach: [1.35, 1.1], fov: [50, 42] },
      { t: FIRST + 0.1, move: "arrow", join: "cut", on: herald },
      { t: FIRST + 0.74, move: "path", join: "cut", from: [[25.4, 1.1, -1.7], [26.2, 1.4, -1.3]], look: [[29, 1.2, -6], [28.4, 1.2, -7]], fov: 54, hand: 0.8 },
      { t: 4.75, move: "hooves", join: "cut", on: car, offset: [[2.6, -1.4], [0.5, 0.7], [9.2, 7.8]] },
      { t: 6.7, move: "push", join: "cut", on: bhishma, high: 1.55, angle: [-0.95, -0.72], reach: [3.2, 2.2], rise: 0.02, ease: "out", fov: 31, hand: 0.12 },
      { t: 12, move: "hooves", join: "cut", on: wave[0].car, offset: [[3.2, 2.2], [0.5, 0.7], [9.4, 7.8]], fov: 60 },
      { t: 13.2, move: "over", join: "whip", on: prince, to: bhishma, side: [0.46, 0.38], reach: [1.7, 1.4], rise: 0.3, fov: [48, 40], hand: 0.5 },
      { t: 14.4, move: "push", join: "cut", on: bhishma, high: 1.5, angle: [-0.75, -0.6], reach: [3.1, 2.3], rise: 0.05, fov: 32, hand: 0.3 },
      { t: LAST + 0.12, move: "arrow", join: "cut", on: three[0], reach: [1.4, 2.4] },
      { t: STRIKE, move: "track", join: "cut", on: wave[0].car, offset: [[6.8, 5.8], [1.1, 1.8], [6, 4.4]], look: [0, 1.8, 0], fov: 54, hand: 0.9 },
      { t: 16.75, move: "track", join: "whip", on: car, offset: [[1.6, 2.6], [2.8, 3.4], [-7.4, -8.4]], look: [0, 1.8, 4], fov: 54, hand: 0.5 },
      { t: 18.6, move: "crane", on: car, high: 1.6, world: true, angle: [0.2, -0.25], reach: [9, 17], rise: [1.6, 6.4], ease: "soft", fov: [50, 52], hand: 0.15 },
    ]);
    stage.slow(LAST - 0.05, LAST + 0.4, 0.25);
  },
};
