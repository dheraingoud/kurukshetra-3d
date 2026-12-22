// Day 9: that night Arjuna comes unarmed to Bhishma's fire, kneels to the man whose lap he played in, and Bhishma tells him how he can be killed.
// From the Bhishma Parva; it leads straight into the fall on day 10. Krishna's charge belongs to day 3 only.
import { createGlow, createPoser, follow, strew } from "../mace.js";
import { beats, ease, pose } from "../props.js";

const KNEEL = { thigh_L: [-0.12, 0, 0.08], shin_L: [1.66, 0, 0], foot_L: [0.8, 0, 0], thigh_R: [-0.12, 0, -0.08], shin_R: [1.66, 0, 0], foot_R: [0.8, 0, 0] };
const DOWN = 9.2, SECRET = 11.2, BLESS = 18.2, GAP = 1.06;
const FIRES = [[-0.25, -3.6, 0.85], [-9, -8, 1.3], [10.5, -10, 1.4], [-3.5, -17, 1.6], [6.5, 6.5, 0.9]];
const ELDER = [
  { t: 0, hand: [-0.3, 0.96, 0.16], lean: 0.02, head: 0.06 }, { t: 9, hand: [-0.3, 0.96, 0.16], lean: 0.05, head: 0.18 },
  { t: 11.4, hand: [-0.12, 1.24, 0.24], lean: 0.06, head: 0.3 }, { t: 17, hand: [-0.12, 1.24, 0.24], lean: 0.08, head: 0.32 },
  { t: 19, hand: [-0.09, 1.2, 0.5], lean: 0.2, head: 0.34 }, { t: 26, hand: [-0.09, 1.2, 0.5], lean: 0.2, head: 0.3 },
];

export default {
  title: "The grandsire's secret",
  line: "No one could defeat him. So Arjuna walked into his camp that night, and asked him how.",
  mood: "night",
  length: 26,
  cues: [3.4, SECRET, BLESS + 0.9],
  frames: [null, null, null],
  calm: true,
  async build(stage) {
    const { THREE, root } = stage, vec = (...a) => new THREE.Vector3(...a);
    stage.mood("night", { top: "#0a1228", low: "#33405f", sun: "#bccbff", at: [-0.45, 0.55, 0.6], power: 1.9, fill: 0.6, glow: 0.7, cloud: 0.45, fog: [18, 88], stars: 1, mist: 0.4, wind: 0.2 });
    const car = await stage.chariot({ owner: "bhishma", x: 7.6, z: -7.4, turn: -0.75 });
    const bhishma = await stage.hero("bhishma", { x: GAP / 2, turn: -Math.PI / 2, clip: "stand" }), elder = createPoser(THREE, bhishma, bhishma.root);
    const arjuna = await stage.hero("arjuna", { x: -GAP / 2, turn: Math.PI / 2, clip: "stand" }), plea = createPoser(THREE, arjuna, arjuna.root);
    const krishna = await stage.hero("krishna", { x: -2.9, z: -1.5, turn: 1.15, clip: "hold" });
    for (const hero of [bhishma, arjuna]) hero.show("bow", false).show("arrow", false).show("quiver", false);
    root.add(strew(THREE, { count: 120, at: [0, -3], spread: [17, 12], keep: (p) => Math.abs(p.x) > 2.6 || p.z < -3.6 || p.z > 6 }));
    stage.army({ x: -13, z: -21, cols: 13, rows: 3, gap: 1.9, turn: 0.5, cloth: "#c9c2b0", flags: 5 });
    stage.army({ x: 14, z: -22, cols: 13, rows: 3, gap: 1.9, turn: -0.5, cloth: "#c9c2b0", flags: 5 });
    const wood = new THREE.MeshStandardMaterial({ color: "#2c1a10", roughness: 1 }), stick = new THREE.CylinderGeometry(0.055, 0.065, 0.95, 8);
    const lights = FIRES.map(([x, z, size], n) => {
      for (let i = 0; i < 7; i++) {
        const log = new THREE.Mesh(stick, wood);
        log.rotation.set(1.2, i * 0.9, 0, "YXZ");
        log.position.set(x + Math.sin(i * 0.9) * 0.22, 0.14, z + Math.cos(i * 0.9) * 0.22);
        root.add(log);
      }
      stage.puffs({ kind: "fire", at: [x, 0.25, z], spread: [0.24 * size, 0.05, 0.24 * size], rate: 34, size: 0.6 * size, alpha: 0.34 });
      stage.puffs({ kind: "smoke", at: [x, 1.7, z], spread: [0.2, 0.2, 0.2], rate: 3, size: 1.5, alpha: 0.16 });
      const glow = createGlow(THREE, "#ff8a3a", [[0, 0.5], [0.3, 0.2], [1, 0]]), lamp = new THREE.PointLight("#ff9444", 0, 14, 1.3);
      glow.position.set(x, 0.6 * size, z);
      lamp.position.set(x, n ? 1 : 1.5, z + (n ? 0 : 0.9));
      root.add(glow, lamp);
      return { glow, lamp, size };
    });
    const warm = new THREE.PointLight("#ffb173", 5, 8, 1.3);
    warm.position.set(0, 1.5, 2.6);
    root.add(warm);
    stage.puffs({ kind: "ember", at: [0, 1.2, -2.2], spread: [3.5, 1.2, 1.6], rate: 26, wind: [0.2, 0.5, 0] });

    const story = beats([
      [0.01, () => (arjuna.feel("grief"), bhishma.feel("calm"), krishna.feel("serene"))],
      [SECRET - 0.6, () => (bhishma.feel("serene"), arjuna.feel("pain"))],
      [BLESS - 1.6, () => arjuna.feel("grief")],
      [BLESS + 0.6, () => bhishma.feel("joy", 0.7)],
    ]);
    let clock = 0;
    stage.each((dt, now) => {
      clock += dt;
      story(now);
      lights.forEach(({ glow, lamp, size }, i) => {
        const flicker = 0.86 + 0.09 * Math.sin(clock * 9 + i * 2) + 0.05 * Math.sin(clock * 23 + i);
        lamp.intensity = (i ? 13 * size : 17) * flicker;
        glow.scale.setScalar(3 * size * flicker);
        glow.material.opacity = 0.32;
      });
      const down = ease(now, DOWN, DOWN + 2), sob = Math.sin(clock * 2.4) * 0.014 * ease(now, 3, 6), bow = 0.14 + 0.1 * ease(now, 4, 8), breath = Math.sin(clock * 1.4) * 0.01;
      const lift = ease(now, SECRET + 0.6, SECRET + 2) * (1 - ease(now, BLESS - 1.6, BLESS));
      arjuna.root.position.y = (-0.4 * (1 - Math.cos(1.66 * down))) / 1.09;
      pose(arjuna, Object.fromEntries(Object.entries(KNEEL).map(([bone, bend]) => [bone, bend.map((v) => v * down)])));
      pose(arjuna, { spine: [bow * 0.7 + 0.2 * down * (1 - lift) + sob, 0, 0], chest: [bow * 0.4 + sob, 0, 0], neck: [0.1 * (1 - lift), 0, 0], head: [0.3 - 0.62 * lift * down, 0, 0] });
      arjuna.root.updateWorldMatrix(true, true);
      plea.keep();
      plea.palm("R", vec(-0.045, 1.24, 0.31), vec(0, 1, 0.3), vec(0, 0, -1), vec(-0.8, -0.6, 0), 0.05);
      plea.palm("L", vec(0.045, 1.24, 0.31), vec(0, 1, 0.3), vec(0, 0, -1), vec(0.8, -0.6, 0), 0.05);

      const p = follow(THREE, ELDER, now), bless = ease(now, BLESS - 1.2, BLESS + 0.6), heart = ease(now, 9.4, 11.2) * (1 - bless);
      bhishma.bend("spine", p.lean, 0, 0).bend("chest", p.lean * 0.5 + breath, 0, 0).bend("neck", p.head * 0.35, 0, 0).bend("head", p.head * 0.65, 0, 0);
      bhishma.root.updateWorldMatrix(true, true);
      elder.keep();
      elder.palm("R", vec(...p.hand), vec(0.75 * heart, -0.7 + 1.2 * heart + 0.45 * bless, 0.35 + 0.65 * bless), vec(0.9 - 1.2 * heart, 0.6 * heart + 0.1, 0.2 - 0.6 * heart), vec(-0.9, -0.6, -0.1), 0.18);
      elder.ease(ease(now, 9, 10.6));
      krishna.bend("chest", breath, 0, 0).bend("head", 0.06 + 0.02 * Math.sin(clock * 0.7), 0, 0);
    });
    stage.shots([
      { t: 0, move: "path", from: [[-7, 8.5, 13], [-3.2, 4, 9], [-0.9, 1.9, 5.4]], look: [[1.5, 1.2, -9], [0.6, 1.4, -3], [0, 1.4, 0]], fov: [50, 42], ease: "soft", hand: 0.1 },
      { t: 3.3, move: "push", on: arjuna, high: 1.5, angle: [-0.78, -0.62], reach: [2.5, 1.9], rise: 0, fov: 31, hand: 0.12 },
      { t: 8.6, move: "path", join: "cut", from: [[0.4, 0.95, 4.6], [0.2, 1.05, 3.9]], look: [[0, 1.12, 0], [0, 1.1, 0]], fov: 41, hand: 0.1 },
      { t: SECRET - 0.1, move: "push", join: "cut", on: bhishma, high: 1.6, angle: [0.66, 0.5], reach: [2.5, 1.8], rise: -0.12, fov: 31, hand: 0.1 },
      { t: 16.1, move: "push", join: "cut", on: arjuna, high: 1.42, angle: [-0.62, -0.5], reach: [2.1, 1.7], rise: 0.12, fov: 32, hand: 0.1 },
      { t: BLESS + 0.2, move: "path", join: "cut", from: [[-0.5, 0.9, 3.7], [0.1, 1.1, 3.2]], look: [[0.02, 1.2, 0], [0.06, 1.24, 0]], fov: 38, hand: 0.1 },
      { t: 21.4, move: "crane", on: [0, 1.2, -0.6], world: true, angle: [0.1, 0.45], reach: [4.4, 14], rise: [0.3, 6.5], fov: [40, 50], ease: "soft", hand: 0.1 },
    ]);
  },
};
