// Day 7: at a cool, misty dawn six rings of soldiers and elephants turn around Bhishma; Arjuna races along the rim, swings inward and drives through the gap his bolt has torn.
// The camera looks straight down on the wheel, dives to his chariot, rides with the arrow and rises again over the broken circle.
import { createElephant } from "../elephant.js";
import { aimAt, beats, createBanner, createFallers, createShots, ease, glide, steer, troops } from "../props.js";

const SHOT = 10.35, HIT = 11, GAP = 3.7;
const RINGS = [[5.4, 18, "#e9dcb4"], [8, 30, "#a3281f"], [10.8, 42, "#d08a24"], [15.4, 62, "#e9dcb4"], [18.2, 76, "#a3281f"], [21, 88, "#c77a1c"]];

export default {
  title: "The great circle",
  line: "Six rings of men and elephants, turning like a wheel. Arjuna rides at its rim.",
  mood: "morning",
  length: 20.5,
  cues: [0.7, 6.4],
  frames: [null, null],
  async build(stage) {
    const { THREE, root } = stage, vec = (...a) => new THREE.Vector3(...a), heart = vec(0, 0, -15), soldiers = await troops();
    const dawn = { top: "#7b9cc0", low: "#dadfdf", sun: "#ffe4c2", at: [0.55, 0.3, 0.75], power: 3, fill: 0.8, cloud: 0.4, glow: 1.2, fog: [22, 120], mist: 0.8, wind: 0.12 };
    stage.mood("morning", dawn);
    const path = glide(THREE, [[27, -22], [27.5, -8], [27.5, 5], [23.5, 15], [16.5, 15.5], [11.6, 6.6], [9, 1.7]], 12.5, 2.4);
    const wound = Math.atan2(10.6, 19), mark = heart.clone().add(vec(Math.sin(wound) * 20.6, 0.7, Math.cos(wound) * 20.6));
    const car = await stage.chariot({ owner: "arjuna", driver: "krishna", turn: 0.04 }), arjuna = (await stage.hero("arjuna", { parent: car.archer, clip: "ride" })).element("lightning");
    const lord = await stage.chariot({ owner: "bhishma", x: -0.4, z: heart.z - 1.6, turn: 0.35 }), bhishma = (await stage.hero("bhishma", { parent: lord.archer, clip: "ride" })).element("water");

    const formation = new THREE.Group();
    formation.position.copy(heart);
    root.add(formation);
    const rings = RINGS.map(([radius, count, dye], n) => {
      const spin = ((n % 2 ? -1 : 1) * 0.75) / radius, group = new THREE.Group(), hurt = wound - spin * HIT;
      const men = Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2).map((a) => ({ a, x: Math.sin(a) * radius, z: Math.cos(a) * radius, turn: a + (Math.sign(spin) * Math.PI) / 2, dye, clip: "march" }));
      const torn = ({ a }) => n > 2 && Math.abs(Math.atan2(Math.sin(a - hurt), Math.cos(a - hurt))) < GAP / radius;
      const crowd = soldiers.crowd(men.filter((m) => !torn(m))), fly = createFallers(group, soldiers, men.filter(torn), vec(Math.sin(hurt) * 23, 0, Math.cos(hurt) * 23));
      group.add(crowd.root);
      formation.add(group);
      return { crowd, fly, spin, group };
    });
    const flags = Array.from({ length: 16 }, (_, i) => {
      const outer = i < 10, angle = outer ? wound + ((i + 0.5) / 10) * Math.PI * 2 : ((i - 9.5) / 6) * Math.PI * 2, r = outer ? 19.6 : 9.4;
      const banner = createBanner(THREE, { cloth: ["#a3281f", "#d08a24", "#7c1c3c"][i % 3], height: outer ? 4.6 : 5.4, wide: 1.7, tall: 0.95 });
      banner.pole.position.set(Math.sin(angle) * r, 0, Math.cos(angle) * r);
      formation.add(banner.pole);
      return banner;
    });
    const elephants = Array.from({ length: 6 }, (_, i) => {
      const beast = createElephant(THREE);
      formation.add(beast.root);
      return { beast, angle: wound - (HIT * 0.75) / 13.1 + ((i + 0.5) / 6) * Math.PI * 2 };
    });
    const allies = [stage.army({ x: 31, z: 22, cols: 11, rows: 5, turn: -2.45, cloth: "#2f5a9a", flags: 4 }), stage.army({ x: -22, z: 20, cols: 9, rows: 3, turn: 2.5, cloth: "#2f5a9a", flags: 2 })];

    const bolt = stage.arrow({ from: arjuna, to: mark, start: SHOT, seconds: HIT - SHOT, kind: "lightning", arc: 0.15 }), waves = createShots(stage, 14, "#4fb4e8", { long: 3.2, wide: 0.03, opacity: 0.6 });
    stage.puffs({ kind: "dust", at: [0, 0.3, heart.z], spread: [22, 0.3, 22], rate: 20, size: 4, alpha: 0.05 });
    const wake = stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [0.9, 0.1, 0.9], rate: 2, size: 1.7, alpha: 0.18 });
    arjuna.feel("awe", 0.8);
    car.driver.feel("calm");
    bhishma.feel("calm");
    const story = beats([
      [5.6, () => arjuna.feel("resolve")],
      [9, () => arjuna.play("shoot", { fade: 0.35, at: 1 }).feel("anger")],
      [HIT, () => {
        stage.blast({ at: mark.toArray(), size: 2.6, kind: "lightning" });
        bhishma.feel("awe");
        car.driver.feel("joy", 0.6);
      }],
      [HIT + 0.25, () => stage.blast({ at: mark.clone().add(vec(-1.6, -0.5, -3.4)).toArray(), size: 1.5, kind: "dust" })],
      [11.6, () => (arjuna.play("ride", { fade: 0.5 }), allies.forEach((a) => (a.cheer = 0.8)))],
      [12.4, () => bhishma.play("shoot", { fade: 0.4 }).feel("resolve")],
      [13, () => (arjuna.play("aim", { fade: 0.8 }).feel("resolve"), stage.mood("morning", { ...dawn, sun: "#ffe9c4", power: 3.7, glow: 1.5, mist: 0.45 }, 5))],
      [14.75, () => { for (let i = 0; i < 12; i++) waves.fire(bhishma.at("hand_L"), car.root.position.clone().add(vec(1.6 + Math.random() * 3.4, 0.1, 1 - Math.random() * 6)), { long: 0.75, high: 1.2, wait: Math.random() * 0.2, blast: i % 5 === 1 && { size: 1.3, kind: "water" } }); }],
      [15.6, () => arjuna.feel("anger", 0.8)],
    ]);
    let clock = 0;
    stage.each((dt, now) => {
      clock += dt;
      soldiers.tick(dt);
      waves.update(dt);
      story(now);
      flags.forEach((f) => f.update(clock * 0.6));
      const view = stage.pose(now), late = Math.max(0, now - HIT), turning = Math.min(Math.max(now, 0), HIT) + 0.8 * (1 - Math.exp(-late / 0.8)), eye = { position: view.position.clone().setY(3), look: view.look };
      elephants.forEach(({ beast, angle }, i) => {
        const a = angle + (turning * 0.75) / 13.1;
        beast.root.position.set(Math.sin(a) * 13.1, 0, Math.cos(a) * 13.1);
        beast.root.rotation.y = a + Math.PI / 2;
        beast.raise = Math.max(0.35 + 0.35 * Math.sin(clock * 0.8 + i * 1.7), ease(now, HIT, HIT + 0.8));
        beast.update(dt, now > 0 ? 0.75 * Math.exp(-late / 0.8) : 0);
      });
      rings.forEach(({ crowd, fly, spin, group }) => {
        group.rotation.y = turning * spin;
        crowd.clip(now > HIT + 0.9 ? "fight" : now > 0 ? "march" : "stand");
        crowd.update(dt, lens(eye));
        fly(now - HIT, dt, eye);
      });
      steer(car, path, now);
      aimAt(arjuna, car, now < 13 ? mark : lord.root.position, dt);
      aimAt(bhishma, lord, car.root.position, dt, { pace: 3 });
      wake.at.copy(car.root.position).setY(0.15);
      wake.rate = Math.min(40, car.speed * 6);
    });
    const eyes = new THREE.PerspectiveCamera(170, 2);
    const lens = ({ position, look }) => (eyes.position.copy(position), eyes.lookAt(look), eyes.updateMatrixWorld(), eyes);
    stage.shots([
      { t: 0, move: "crane", on: [0, 0.5, -13], world: true, angle: [0.05, 0.5], reach: [27, 9], rise: [3, 30], ease: "soft", fov: [46, 56], hand: 0.1 },
      { t: 4.4, move: "track", on: car, offset: [[-9, -5.6], [7, 1.3], [8, 4]], look: [0, 1.7, 0.6], ease: "out", fov: [54, 48], hand: 0.5 },
      { t: 5.75, move: "push", join: "cut", on: arjuna, high: 1.5, angle: [-0.72, -0.5], reach: [3.3, 2.3], rise: 0.02, ease: "out", fov: 32, hand: 0.15 },
      { t: 9, move: "wheel", join: "whip", on: car, offset: [[-2.4, -2.1], [0.55, 0.45], [-1.8, -0.4]], look: [-0.5, 1, 4.6] },
      { t: 9.75, move: "over", join: "cut", on: arjuna, to: mark, side: [0.42, 0.36], reach: [1.3, 1.1], fov: [50, 42] },
      { t: SHOT + 0.12, move: "arrow", join: "cut", on: bolt },
      { t: HIT, move: "path", join: "cut", from: [[17.5, 1.2, 6.6], [16.4, 1.7, 7.6]], look: [[10.4, 1.2, 3.2], [9.6, 1.4, 2.6]], fov: 54, hand: 0.6 },
      { t: 12.6, move: "track", join: "cut", on: car, offset: [[3.6, 3], [2.4, 2.9], [-5.6, -4.6]], look: [-0.6, 1.9, 5], fov: 52, hand: 0.6 },
      { t: 14.1, move: "over", join: "whip", on: bhishma, to: arjuna, side: [0.5, 0.42], reach: [1.4, 1.2], fov: [44, 38], hand: 0.3 },
      { t: 15.4, move: "orbit", join: "cut", on: arjuna, high: 1.5, angle: [-0.9, -0.5], reach: [5, 4.2], rise: [-0.5, -0.2], fov: 42, hand: 0.5 },
      { t: 16.9, move: "crane", on: [5, 0.5, -7], world: true, angle: [0.75, 0.4], reach: [13, 21], rise: [2.5, 19], ease: "soft", fov: [48, 54], hand: 0.1 },
    ]);
    stage.slow(HIT + 0.15, HIT + 0.9, 0.3);
  },
};
