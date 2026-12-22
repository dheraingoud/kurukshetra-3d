// Day 10: in a red, windy dusk the chariots charge each other; Bhishma lowers his bow, Arjuna begs forgiveness and shoots, and the wind dies over the bed of arrows.
// Art: assets/day10-18.png, frame 1.
import { createPoser, createVolley } from "../mace.js";
import { aimAt, arrowAt, arrowBed, beats, bowHeads, copies, ease, flattenBack, createShots, glide, pose, steady, steer } from "../props.js";

const SHOT = 8.45, HIT = 9.05, VEIL = 11, SHIFT = VEIL - 2.5;
const KNEEL = { thigh_L: [-0.12, 0, 0.08], shin_L: [1.66, 0, 0], foot_L: [0.8, 0, 0], thigh_R: [-0.12, 0, -0.08], shin_R: [1.66, 0, 0], foot_R: [0.8, 0, 0] };
const REST = { upperarm_R: [0.2, 0, 0], forearm_R: [0.1, 0, 0], upperarm_L: [0.2, 0, 0], forearm_L: [0.1, 0, 0], foot_L: [0.5, 0, 0], foot_R: [0.5, 0, 0], head: [0.05, -0.3, 0] };

export default {
  title: "The bed of arrows",
  line: "He may choose the hour of his death. He chooses to wait, and to watch.",
  mood: "sunset",
  length: 27,
  calm: true,
  cues: [3.45, 16.8],
  frames: [null, null],
  async build(stage) {
    const { THREE, root } = stage, vec = (...a) => new THREE.Vector3(...a);
    const BATTLE = { top: "#53303a", low: "#d4683e", sun: "#ffa864", at: [-0.5, 0.24, 0.6], power: 3.5, fill: 1.05, cloud: 0.85, glow: 1.3, fog: [18, 85], wind: 0.8 };
    const dusk = { top: "#54384c", low: "#d97a4a", sun: "#ffab6a", at: [-0.8, 0.24, 0.32], power: 3.4, fill: 0.85, cloud: 0.8, glow: 1.3, fog: [9, 55], wind: 0.15, mist: 0.15 };
    stage.mood("sunset", BATTLE);
    const mine = await stage.chariot({ owner: "arjuna", driver: "krishna" }), his = await stage.chariot({ owner: "bhishma" }), archer = (await stage.hero("arjuna", { parent: mine.archer, clip: "ride" })).element("lightning");
    const bhishma = steady(await stage.hero("bhishma")), krishna = await stage.hero("krishna", { x: -0.28, y: -0.4, z: -0.74 }), arjuna = await stage.hero("arjuna", { x: 0.52, y: -0.4, z: -0.76 });
    const drona = await stage.hero("drona", { x: -2.1, z: -1.7, turn: 0.65 }), karna = await stage.hero("karna", { x: 2.5, z: -1.9, turn: -0.75 });
    flattenBack(bhishma, "bhishma", 0.13, 1.5);
    bhishma.show("bow", false).show("arrow", false).show("quiver_arrows", false);
    bhishma.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(vec(0, 0, -1), vec(-1, 0, 0), vec(0, 1, 0)));
    bhishma.root.position.set(0.95, 0.68, 0);
    pose(bhishma, REST);
    bhishma.update(0.001);
    const bed = arrowBed(stage, bhishma, arjuna, { height: 0.6, from: -1.16, to: 1.1, wide: 0.46 });
    const spent = Array.from({ length: 54 }, (_, i) => {
      const a = i * 2.4, r = 1.5 + Math.random() * 3.6, lean = vec((Math.random() - 0.5) * 0.9, 1, (Math.random() - 0.5) * 0.9).normalize();
      const at = vec(Math.cos(a) * r * 1.25, -0.07, Math.sin(a) * r).addScaledVector(lean, 0.8);
      return Math.abs(at.x) < 3 && at.z > -2.6 && at.z < 0 ? null : arrowAt(at, lean.negate(), 0.95);
    }).filter(Boolean);
    const relics = [bed, copies(stage, arjuna, "arrow", spent), copies(stage, bhishma, "bow", [new THREE.Matrix4().compose(vec(0.35, 0.05, 1.05), new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), vec(0.98, 0, 0.18).normalize()), vec(1, 1, 1))])];

    const mourners = [krishna, arjuna, drona, karna], posers = mourners.map((h) => createPoser(THREE, h, root));
    [arjuna, drona, karna].forEach((h) => h.show("bow", false).show("arrow", false));
    const sides = [{ x: 0, z: -13, cols: 19, rows: 7, cloth: "#8a6a3c", flags: 5 }, { x: -16, z: -8, cols: 9, rows: 6, turn: 1.05, cloth: "#6f3a2c", flags: 2 }, { x: 16, z: -8, cols: 9, rows: 6, turn: -1.05, cloth: "#435066", flags: 2 }];
    const fighters = [{ x: 0, z: -15, cols: 26, rows: 5, cloth: "#8a6a3c", foe: "#435066", flags: 7 }, { x: -20, z: 19, cols: 9, rows: 3, cloth: "#6f3a2c", foe: "#c9b27a", flags: 2 }, { x: 17, z: 12, cols: 8, rows: 5, cloth: "#435066", foe: "#8a6a3c", flags: 2 }].map((side) => stage.army({ gap: 1.2, mode: "fight", ...side }));
    const hosts = sides.map((side) => stage.army({ gap: 1.15, ...side }));
    hosts.forEach((h) => (bowHeads(h, 0.6), (h.root.visible = false)));
    stage.puffs({ kind: "dust", at: [0, 0.2, -6], spread: [13, 0.3, 3], rate: 12, size: 4, alpha: 0.09 });
    stage.puffs({ kind: "gold", at: [0, 0.8, 0], spread: [4, 0.8, 3], rate: 7, size: 0.035, wind: [0.12, 0, 0] });

    const elder = (await stage.hero("bhishma", { parent: his.archer, clip: "ride" })).element("water");
    const pursue = glide(THREE, [[-42, 8.5], [-31, 10], [-18, 9], [-9, 5], [-5, 3]], 9.6), meet = glide(THREE, [[42, -9], [31, -10.5], [18, -9], [11, -5], [7, -2.5]], 9.6);
    const bolts = createShots(stage, 60, "#7fc0ff", { long: 3.4, wide: 0.03, opacity: 0.6 }), waves = createShots(stage, 12, "#4fb4e8", { long: 3.2, wide: 0.03, opacity: 0.6 }), later = [...relics, ...mourners.map((h) => h.root), bhishma.root];
    const wake = [mine, his].map(() => stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [0.9, 0.1, 0.9], rate: 4, size: 1.8, alpha: 0.2 }));
    later.forEach((o) => (o.visible = false));
    const scatter = (wide) => (Math.random() - 0.5) * wide;
    const loose = (shots, bow, goal, count, wide, blasts) => {
      for (let i = 0; i < count; i++) shots.fire(bow.at("hand_L").add(vec(scatter(0.6), Math.random() * 0.5, scatter(0.6))), goal.clone().add(vec(scatter(wide), 0.3 + Math.random() * 2, scatter(wide))), { long: 0.62, high: 0.5 + Math.random() * 1.2, wait: Math.random() * 0.25, blast: blasts[i] });
    };
    const pierced = createVolley(THREE, 9);
    elder.root.add(pierced.group);
    for (let i = 0; i < 9; i++) {
      const way = vec(scatter(0.5), -0.1 + scatter(0.4), -1).normalize();
      pierced.set(i, vec(scatter(0.26), 1.05 + (i / 9) * 0.42, 0.08).addScaledVector(way, -0.78), way, 1);
    }
    elder.bones.chest.attach(pierced.group);
    pierced.group.visible = false;
    const arrow = stage.arrow({ from: archer, to: elder, start: SHOT, seconds: HIT - SHOT, kind: "lightning", arc: 0.25 });
    const drop = { from: vec(), back: vec(), turn: 0 };
    const fall = () => {
      later.forEach((o) => (o.visible = true));
      elder.root.visible = false;
      his.root.position.set(-8.5, 0, -7.5);
      his.root.rotation.y = 0.9;
      mine.root.position.set(12, 0, -33);
      his.speed = mine.speed = 0;
      wake.forEach((w) => (w.rate = 0));
      hosts.forEach((h) => (h.root.visible = true));
      fighters.forEach((h) => (h.root.visible = false));
    };
    archer.feel("resolve");
    elder.feel("resolve");
    krishna.feel("grief", 0.5);
    [arjuna, drona, karna].forEach((h) => h.feel("grief"));
    bhishma.feel("pain", 0.7);
    const story = beats([
      [0.05, () => (archer.play("shoot", { fade: 0.2 }), elder.play("shoot", { fade: 0.2, at: 0.15 }))],
      [2.25, () => loose(waves, elder, pursue(2.9).add(vec(3, 0, 3)), 10, 3, [{ size: 1.4, kind: "water" }])],
      [2.4, () => loose(bolts, archer, meet(3).add(vec(-4, 0, 3)), 10, 3, [{ size: 1.4, kind: "lightning" }])],
      [2.7, () => (archer.play("stand", { fade: 0.9 }).feel("grief"), elder.play("aim", { fade: 0.6 }))],
      [6.6, () => (elder.play("stand", { fade: 1 }).show("arrow", false).feel("serene"))],
      [7.3, () => (archer.play("aim", { fade: 0.7 }), mine.driver.feel("grief", 0.5))],
      [SHOT - 0.45, () => archer.play("shoot", { fade: 0.15, at: 1.9 }).feel("grief")],
      [SHOT + 0.1, () => loose(bolts, archer, meet(HIT + 0.2).add(vec(0, 0.4, 0)), 34, 1.6, [])],
      [HIT, () => {
        pierced.group.visible = true;
        elder.feel("pain");
        stage.blast({ at: elder.at("chest").toArray(), size: 0.9, kind: "lightning" });
        root.attach(elder.root);
        drop.from.copy(elder.root.position);
        drop.turn = his.root.rotation.y + 0.0001;
        drop.back.set(-Math.sin(drop.turn), 0, -Math.cos(drop.turn));
      }],
      [VEIL - 1.05, () => {
        stage.blast({ at: elder.root.position.clone().setY(0.1).toArray(), size: 2.4, kind: "dust" });
        stage.mood("sunset", { top: "#b87a58", low: "#b87a58", sun: "#ffb074", at: [-0.8, 0.24, 0.32], power: 1.5, fill: 1.2, cloud: 0, glow: 0, fog: [0.1, 2.2], wind: 0.5 }, 0.9);
      }],
      [VEIL, () => ((fallen = true), fall())],
      [VEIL + 0.2, () => stage.mood("sunset", dusk, 2.6)],
      [16, () => (bhishma.feel("serene"), karna.feel("awe", 0.6))],
      [21, () => stage.mood("sunset", { ...dusk, top: "#4a2f4e", low: "#dc6a40", at: [-0.3, 0.1, -0.95], power: 3, fill: 1.05, glow: 1.9, wind: 0, mist: 0.3 }, 5)],
      [21.4, () => (bhishma.feel("serene"), arjuna.feel("grief", 0.7), krishna.feel("serene"))],
    ]);
    let clock = 0, fallen = false;
    stage.each((dt, time) => {
      clock += dt;
      bolts.update(dt);
      waves.update(dt);
      if (!fallen) {
        [[mine, pursue, archer, elder], [his, meet, elder, archer]].forEach(([car, path, man, foe], i) => {
          steer(car, path, time);
          if (man === archer || time < HIT) aimAt(man, car, foe.at("hips"), dt);
          wake[i].at.copy(car.root.position).setY(0.2);
          wake[i].rate = Math.min(36, 4 + car.speed * 5);
        });
        const struck = ease(time, HIT, HIT + 0.5), tip = THREE.MathUtils.clamp((time - HIT - 0.1) / 1.5, 0, 1), gone = tip * tip;
        elder.bend("spine", -0.22 * struck, 0, 0).bend("chest", -0.18 * struck, 0, 0).bend("head", -0.3 * struck, 0, 0).bend("upperarm_R", -0.5 * struck, 0, -0.5 * struck).bend("upperarm_L", -0.4 * struck, 0, 0.5 * struck).bend("thigh_L", -0.35 * tip, 0, 0).bend("shin_L", 0.6 * tip, 0, 0).bend("shin_R", 0.35 * tip, 0, 0);
        if (time >= HIT) {
          elder.root.position.copy(drop.from).addScaledVector(drop.back, 0.5 * struck + 1.9 * tip).setY(drop.from.y + 0.25 * tip * (1 - tip) * 4 - 0.75 * gone);
          elder.root.rotation.set(-1.25 * ease(tip, 0, 1), elder.root.rotation.y, 0, "YXZ");
        }
      }
      story(time);
      const now = time - SHIFT;
      const breath = Math.sin(clock * 1.5), reach = ease(now, 2.4, 4), hear = ease(now, 7.6, 9.2), bow = ease(now, 13.2, 15.5);
      bhishma.bend("head", 0.05 - 0.05 * hear, -0.3 + 0.55 * hear, 0).bend("chest", 0.012 * breath, 0, 0);
      pose(krishna, { ...KNEEL, spine: [0.12 + 0.06 * bow, 0, 0], chest: [0.1 + breath * 0.01, 0.12, 0], neck: [0.15, 0, 0], head: [0.2 + 0.08 * bow, 0.25, 0] });
      pose(arjuna, { ...KNEEL, spine: [0.16 + 0.1 * reach, 0, 0], chest: [0.14 + 0.08 * reach + breath * 0.015, -0.1, 0], neck: [0.22 - 0.12 * hear + 0.12 * bow, 0, 0], head: [0.34 - 0.22 * hear + 0.18 * bow, -0.15 - 0.1 * hear, 0] });
      posers[0].palm("R", vec(-0.44, 0.92 + breath * 0.004, -0.27), vec(-0.1, -0.2, 1), vec(0.9, 0.1, 0.2), vec(-0.7, -0.5, -0.3), 0.25);
      posers[0].palm("L", vec(-0.02, 0.9, -0.3), vec(-0.3, -0.12, 1), vec(-0.9, 0.2, 0), vec(0.7, -0.6, -0.3), 0.25);
      const fold = 1 - reach;
      posers[1].palm("R", vec(0.475, 0, 0).setY(1.06).setZ(-0.42).lerp(vec(0.3, 0.9, -0.3), reach), vec(-0.2 * reach, fold + 0.02, 0.35 + 0.65 * reach), vec(0.5 * reach, 0.2 * reach, -fold - 0.01), vec(-0.8, -0.6, -0.1), 0.15 + 0.2 * reach);
      posers[1].palm("L", vec(0.565, 0, 0).setY(1.06).setZ(-0.42).lerp(vec(0.55, 0.92, -0.3), reach), vec(-0.35 * reach, fold + 0.02, 0.35 + 0.65 * reach), vec(-0.5 * reach, 0.2 * reach, -fold - 0.01), vec(0.8, -0.6, -0.1), 0.15 + 0.2 * reach);
      [drona, karna].forEach((h, i) => {
        h.bend("spine", 0.08, 0, 0).bend("neck", 0.18 + 0.08 * bow, 0, 0).bend("head", 0.3 + 0.12 * bow + breath * 0.01, 0, 0);
        const turn = new THREE.Quaternion().setFromEuler(h.root.rotation), here = (x, y, z) => vec(x, y, z).applyQuaternion(turn), at = (x, y, z) => here(x, y, z).add(h.root.position), side = (n) => here(n, 0, 0);
        const y = 1.26 + breath * 0.006;
        posers[i + 2].palm("R", at(-0.045, y, 0.3), here(0, 1, 0.3), here(0, 0, -1), side(-0.8).setY(-0.6), 0.05);
        posers[i + 2].palm("L", at(0.045, y, 0.3), here(0, 1, 0.3), here(0, 0, -1), side(0.8).setY(-0.6), 0.05);
      });
    });
    stage.shots([
      { t: 0, move: "track", on: mine, offset: [[-6.4, -5], [1, 1.5], [6, 3.4]], look: [0, 2, 0.6], fov: 48, hand: 0.5 },
      { t: 1.6, move: "hooves", join: "whip", on: his, offset: [[2.4, 3.4], [0.7, 0.9], [9, 7.6]], look: [0, 1.7, 0] },
      { t: 3.2, move: "push", join: "whip", on: archer, high: 1.55, reach: [2.9, 2.2], angle: [-0.75, -0.6], rise: 0.05, fov: 30, hand: 0.12 },
      { t: 7.35, move: "push", join: "cut", on: elder, high: 1.5, reach: [3.6, 2.5], angle: [0.7, 0.5], rise: 0.1, fov: 30, hand: 0.12 },
      { t: 8.25, move: "over", join: "cut", on: archer, to: elder, side: [0.7, 0.55], reach: [1.9, 1.7], fov: [44, 38] },
      { t: SHOT + 0.12, move: "arrow", join: "cut", on: arrow },
      { t: HIT, move: "orbit", join: "cut", on: elder, world: true, angle: [0.35, 1.05], reach: [4.6, 3.8], rise: [0.1, 0.4], fov: 44, hand: 0.3 },
      { t: VEIL - 0.1, move: "path", from: [[3.4, 0.5, 4.4], [2.4, 0.75, 3], [1.2, 1.1, 2.3]], look: [[0.4, 0.7, 0], [0.42, 0.95, -0.3], [0.42, 1.02, -0.4]], fov: 40, hand: 0.15 },
      { t: 14.2, move: "path", from: [[0.9, 1.15, 2.1], [-0.4, 1.3, 2.1], [-1.4, 1.35, 1.8]], look: [[0.4, 1, -0.4], [0.1, 0.95, -0.3], [-0.45, 0.85, -0.1]], fov: 38, hand: 0.12 },
      { t: 16.4, move: "path", from: [[-1.45, 1.35, 1.8], [-1.9, 1.4, 1.7]], look: [[-0.45, 0.85, -0.1], [-0.4, 0.88, -0.15]], fov: 38, hand: 0.1 },
      { t: 21.2, move: "crane", on: [0, 0.9, -0.5], angle: [-0.5, 0.06], reach: [3.6, 10.5], rise: [0.7, 3.8], fov: [40, 44], ease: "soft", hand: 0.1 },
    ]);
    stage.slow(SHOT + 0.1, HIT - 0.08, 0.35);
    stage.slow(HIT + 0.2, VEIL - 1.1, 0.35);
  },
};
