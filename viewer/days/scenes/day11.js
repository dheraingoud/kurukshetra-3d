// Day 11: on a bright clear morning Drona takes command from his chariot; Karna and Duryodhana charge beside him and his golden astra turns Arjuna back.
// Art: assets/day10-18.png, frame 2.
import { createGlow, createMace, createPoser } from "../mace.js";
import { aimAt, beats, createBanner, createShots, createStreaks, ease, glide, steer } from "../props.js";

const DRAW = 9.6, LOOSE = DRAW + 2.35, LAST = LOOSE + 0.45;

export default {
  title: "Drona takes command",
  line: "The teacher of both armies must now lead one of them against the other.",
  mood: "morning",
  length: 20,
  cues: [4.4],
  frames: [null],
  async build(stage) {
    const { THREE, root } = stage, vec = (...a) => new THREE.Vector3(...a), up = vec(0, 1, 0);
    stage.mood("morning", { top: "#4f94d6", low: "#f1e6cc", sun: "#fff0cc", at: [0.35, 0.5, 0.75], power: 4, fill: 0.85, cloud: 0.28, glow: 1, fog: [30, 135], wind: 0.45 });
    const lane = glide(THREE, [[-4, -3], [4, -2.6], [13, -1], [20, 1]], 8, 9), away = glide(THREE, [[42, 11], [35, 7], [27, 2], [20.5, -4], [24, -11], [32, -12]], 9.5, 7.4);
    const beside = (x, z, late) => (t) => lane(t - late).add(vec(x, 0, z));
    const cars = [["drona", lane], ["karna", beside(-5.5, -7, 0.35)], ["duryodhana", beside(-9, 5.6, 0.6)]].map(([owner, path]) => ({ owner, path }));
    for (const one of cars) {
      one.car = await stage.chariot({ owner: one.owner, turn: 1.52 });
      one.man = await stage.hero(one.owner, { parent: one.car.archer, clip: "stand" });
      one.poser = createPoser(THREE, one.man, one.man.root);
      one.wake = stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [0.9, 0.1, 0.9], rate: 0, size: 1.8, alpha: 0.16 });
    }
    const [{ man: drona, car: throne }, { man: karna, car: gold }, { man: king }] = cars, mace = createMace(THREE);
    drona.element("astra").feel("resolve");
    karna.element("fire").feel("resolve");
    king.feel("joy", 0.5);
    king.root.add(mace);
    const rival = await stage.chariot({ owner: "arjuna", driver: "krishna", turn: -2.09 }), arjuna = (await stage.hero("arjuna", { parent: rival.archer, clip: "ride" })).element("lightning").feel("resolve");

    const banners = [[-14, 1.5, 6.4, "#9c1f1a"], [9, -9.5, 6.2, "#c77a1c"], [-3, -12.5, 7, "#9c1f1a"], [3.4, -12, 7.2, "#7c1c3c"], [-11, -13, 6.6, "#7c1c3c"], [9.5, -12.8, 6.6, "#9c1f1a"], [-8.6, 9.6, 4.8, "#c77a1c"]].map(([x, z, height, color]) => {
      const banner = createBanner(THREE, { cloth: color, height });
      banner.pole.position.set(x, 0, z);
      banner.pole.rotation.set((Math.random() - 0.5) * 0.06, -0.15, (Math.random() - 0.5) * 0.06);
      root.add(banner.pole);
      return banner;
    });
    const host = [
      stage.army({ x: -2, z: -14, cols: 22, rows: 6, cloth: "#a3231d", flags: 8 }),
      stage.army({ x: -20, z: -1, cols: 13, rows: 6, turn: 1.35, cloth: "#c9a05a", flags: 4 }),
      stage.army({ x: -13, z: 8.5, cols: 5, rows: 3, turn: 2.2, cloth: "#a3231d", flags: 1 }),
      stage.army({ x: 14, z: 15, cols: 9, rows: 4, turn: 2.9, cloth: "#a3231d", foe: "#3b5f9a", flags: 2, mode: "fight" }),
    ], foes = stage.army({ x: 37, z: -4, cols: 14, rows: 5, turn: -1.5, cloth: "#3b5f9a", flags: 5 });
    stage.puffs({ kind: "dust", at: [0, 0.2, -10], spread: [14, 0.3, 3], rate: 8, size: 4, alpha: 0.05 });

    const bolts = createShots(stage, 2, "#6fb4ff", { long: 6, wide: 0.06, opacity: 0.85 }), flames = createShots(stage, 6, "#ff8a2a", { long: 3.5, wide: 0.05, opacity: 0.8 });
    const flare = createGlow(THREE, "#ffd070"), shards = createStreaks(THREE, 48, "#ffcf66", { long: 3, wide: 0.05, opacity: 0.8 }), mark = away(LAST).add(vec(-1.6, 0.6, 2.2));
    root.add(shards.mesh, flare);
    const ways = Array.from({ length: 48 }, (_, i) => vec(Math.sin(i * 2.4) * (0.3 + Math.random()), 0.9 + Math.random() * 1.3, Math.cos(i * 2.4) * (0.3 + Math.random())).multiplyScalar(6));
    const astra = stage.arrow({ from: drona, to: mark, start: LOOSE, seconds: LAST - LOOSE, kind: "astra", arc: 0.2 });
    const story = beats([
      [8.9, () => (drona.feel("anger", 0.8), arjuna.play("shoot", { fade: 0.4 }))],
      [DRAW, () => drona.play("shoot", { fade: 0.4 })],
      [10.3, () => karna.play("shoot", { fade: 0.4 })],
      [11.25, () => bolts.fire(arjuna.at("hand_L"), lane(11.7).add(vec(5.5, 0.1, 3.4)), { long: 0.45, high: 0.3, blast: { size: 1.5, kind: "lightning" } })],
      [11.5, () => (arjuna.play("ride", { fade: 0.5 }).feel("awe"), drona.feel("resolve"))],
      [LOOSE, () => (stage.shake(0.3))],
      [LAST, () => (stage.blast({ at: mark.toArray(), size: 2.4, kind: "gold" }), arjuna.feel("pain"), rival.driver.feel("resolve"))],
      [12.65, () => { for (let i = 0; i < 6; i++) flames.fire(karna.at("hand_L"), away(13.2).add(vec(Math.random() * 3 - 4, 0.2, 1.5 + Math.random() * 2)), { long: 0.5, high: 0.5, wait: i * 0.05, blast: i === 2 && { size: 1.4, kind: "fire" } }); }],
      [13.2, () => (drona.play("stand", { fade: 0.7 }).feel("joy", 0.6), karna.play("stand", { fade: 0.8 }).feel("joy", 0.7), king.feel("joy"))],
      [15.5, () => (arjuna.feel("resolve"), drona.feel("resolve"))],
      [15.6, () => host.slice(0, 2).forEach((h) => (h.march = 0.9))],
    ]);
    let clock = 0;
    stage.each((dt, now) => {
      clock += dt;
      story(now);
      banners.forEach((b) => b.update(clock));
      const raise = ease(now, 4.1, 5.2) * (1 - ease(now, 8.3, 9.4)) + ease(now, 13.6, 14.6), join = ease(now, 5.6, 6.8) * (1 - ease(now, 9, 10)) + ease(now, 13.8, 14.8), breath = Math.sin(clock * 1.8), beat = Math.sin(clock * 3.1) * 0.02 * raise;
      const roar = Math.max(0.12, join * 0.9, ease(now, 12.6, 13.2)) * (now > 0 ? 1 : 0.5);
      host.forEach((c) => (c.cheer = roar));
      foes.cheer = 0.3 * ease(now, 7, 8) * (1 - ease(now, 12.4, 13));

      cars.forEach(({ car, path, wake }) => {
        steer(car, path, now);
        wake.at.copy(car.root.position).setY(0.2);
        wake.rate = Math.min(30, car.speed * 6);
      });
      steer(rival, away, now);
      const greet = now < 8.6 ? throne.root.position.clone().add(vec(2.6, 0, 6)) : now < 13 ? rival.root.position : throne.root.position.clone().add(vec(9, 0, 3));
      aimAt(drona, throne, greet, dt, { pace: 3.5 });
      aimAt(karna, gold, now < 8.6 ? gold.root.position.clone().add(vec(4, 0, 5)) : rival.root.position, dt, { pace: 3.5 });
      aimAt(king, cars[2].car, cars[2].car.root.position.clone().add(vec(6, 0, 3.4)), dt, { pace: 3.5 });
      aimAt(arjuna, rival, throne.root.position, dt);

      drona.bend("spine", -0.05 * raise, 0, 0).bend("chest", -0.08 * raise + 0.008 * breath, 0.12 * raise, 0).bend("head", -0.12 * raise, -0.1 * raise, 0);
      const [{ poser: lead }, { poser: ally }, { poser: third }] = cars;
      if (raise > 0.001) {
        lead.keep();
        lead.palm("R", vec(-0.34, 2.02 + beat, 0.16), vec(-0.1, 1, 0.1), vec(0.8, 0, 0.5), vec(-0.9, 0.1, 0.1), 0.15);
        lead.ease(raise);
      }
      [karna, king].forEach((man, i) => man.bend("head", -0.06 - 0.12 * join, (i ? 1 : -1) * -0.2 * (1 - join), 0).bend("chest", breath * 0.008 - 0.06 * join, 0, 0));
      if (join > 0.001) {
        ally.keep();
        ally.grip("R", vec(-0.36, 1.95 + Math.sin(clock * 5) * 0.04, 0.2), vec(0.2, 1, 0.1), vec(-1, -0.1, 0.1));
        ally.ease(join);
      }
      const shaft = vec(-0.12 - 0.1 * join, 0.75 + 0.25 * join, 0.6 - 0.45 * join).normalize();
      mace.position.set(-0.34, 1.12, 0.3).lerp(vec(-0.36, 1.92 + Math.sin(clock * 5) * 0.04, 0.2), join);
      mace.quaternion.setFromUnitVectors(up, shaft);
      third.grip("R", mace.position, shaft, vec(-0.9, -0.5, -0.1));

      const struck = ease(now, LAST, LAST + 0.25) * (1 - ease(now, LAST + 0.5, LAST + 2.2)), flown = now - LOOSE;
      arjuna.bend("spine", -0.24 * struck, 0, 0).bend("chest", -0.14 * struck, 0.2 * struck, 0).bend("head", -0.12 * struck, 0, 0);
      [bolts, flames].forEach((shots) => shots.update(dt));
      ways.forEach((way, i) => {
        const age = flown - 0.45;
        if (age < 0 || age > 1.9) return shards.set(i, up, up, 0);
        shards.set(i, mark.clone().addScaledVector(way, age).add(vec(0, -4.6 * age * age, 0)), way.clone().add(vec(0, -9.2 * age, 0)), Math.min(1, age * 4) * (1 - age / 2));
      });
      const flash = flown > 0 ? Math.exp(-flown * 2.6) : 0;
      flare.position.copy(drona.at("hand_L")).add(vec(0.3, 0, 0));
      flare.material.opacity = flash;
      flare.scale.setScalar(0.4 + 3.4 * flash);
    });
    stage.shots([
      { t: 0, move: "crane", on: drona, high: 2.2, world: true, angle: [0.95, 0.75], reach: [13, 6.4], rise: [3.4, 0.2], ease: "out", fov: 44, hand: 0.2 },
      { t: 2.4, move: "path", on: throne, from: [[0.2, 0.7, 4.4], [0.4, 1.7, 3.7], [0.7, 2.6, 3.2]], look: [[-0.2, 1.2, 0], [-0.2, 2, 0], [-0.2, 2.6, 0]], ease: "soft", fov: 42, hand: 0.15 },
      { t: 4.3, move: "push", on: drona, high: 1.5, angle: [0.46, 0.34], reach: [3, 2.3], rise: 0, fov: 32, hand: 0.12 },
      { t: 8.9, move: "track", on: throne, offset: [[-5.4, -5], [1.1, 1.5], [6.4, 4]], look: [0, 1.9, 0.8], fov: 50, hand: 0.5 },
      { t: 10.1, move: "hooves", join: "whip", on: rival, offset: [[2, -1.6], [0.5, 0.7], [9, 7.6]] },
      { t: 11, move: "over", join: "cut", on: drona, to: rival, side: [0.75, 0.6], reach: [2, 1.6], fov: [44, 38] },
      { t: LOOSE + 0.16, move: "arrow", join: "cut", on: astra },
      { t: LAST, move: "track", join: "cut", on: rival, offset: [[7.5, 6.5], [1.2, 1.8], [5, 4]], look: [0, 1.9, 0], fov: 50, hand: 0.8 },
      { t: 14, move: "orbit", join: "cut", on: drona, high: 1.7, angle: [-0.9, 0.3], reach: [4.8, 4.2], rise: [-0.5, 0], fov: 42, hand: 0.25 },
      { t: 16, move: "crane", on: throne, world: true, angle: [0.7, 0.35], reach: [7, 14.5], rise: [0.6, 5], ease: "soft", fov: [46, 52], hand: 0.15 },
    ]);
    stage.slow(LOOSE, LAST - 0.05, 0.3);
  },
};
