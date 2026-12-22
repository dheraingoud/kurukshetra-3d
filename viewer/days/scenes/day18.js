// Day 18: Bhima and Duryodhana fight the last duel with golden maces; one leap, one blow, then dawn breaks over the lake and the silent armies.
// Art: assets/day10-18.png, frames 7 and 8.
import { createGlow, createMace, createPoser, createSparks, createTornFlag, follow, looseWheel, strew } from "../mace.js";

const CLASH = 0.17, FALL = 15.1, LEAP = 13.45, LIGHT = 17.4, LAKE = -32;
const MISTY = { top: "#56616c", low: "#a3aaad", sun: "#f3e6d6", at: [-0.35, 0.5, 0.75], power: 2.3, fill: 0.7, glow: 0.12, cloud: 1, fog: [10, 58], mist: 0.9, wind: 0.75 };
const BREAKING = { ...MISTY, top: "#5b7796", low: "#f0b98a", sun: "#ffcf96", at: [0.12, 0.14, -0.98], power: 2.7, fill: 0.85, glow: 1.5, cloud: 0.7, fog: [24, 130], mist: 0.45, wind: 0.35 };
const STANCE = { near: [-0.27, 0.09, -0.36], far: [0.2, 0.09, 0.42], heel: 0, bow: 0 };
const KNEEL = { near: [-0.2, 0.11, -0.5], far: [0.2, 0.09, 0.4], heel: 0.95, bow: 0.42 };
const REST = { ...STANCE, grip: [-0.12, 1.14, 0.36], dir: [-0.3, 0.8, 0.45], twist: 0, ahead: 0, sink: 0.15 };
const TAUNT = { ...STANCE, grip: [-0.3, 0.9, 0.3], dir: [-0.42, -0.5, 0.72], twist: 0.1, ahead: 0.04, sink: 0.1 };
const HIGH = { ...STANCE, grip: [-0.34, 1.5, 0.05], dir: [-0.45, 0.72, -0.55], twist: -0.45, ahead: -0.14, sink: 0.13 };
const LOW = { ...STANCE, grip: [-0.34, 1.16, 0.16], dir: [-0.72, 0.1, -0.62], twist: -0.6, ahead: -0.12, sink: 0.24 };
const SPENT = { ...KNEEL, grip: [-0.05, 0.66, 0.4], dir: [-0.1, -0.52, 0.85], twist: 0, ahead: 0, sink: 0.42 };
const STILL = { ...STANCE, near: [-0.2, 0.09, -0.14], far: [0.17, 0.09, 0.14], bow: 0.3, grip: [-0.08, 0.86, 0.32], dir: [-0.12, -0.84, 0.5], twist: 0, ahead: -0.06, sink: 0.03 };
const BLOWS = [
  { t: 9, from: HIGH, y: 1.56, dir: [0.12, 0.34, 0.88], force: 0.7 },
  { t: 10.6, from: LOW, y: 1.24, dir: [0.2, 0.1, 0.95], force: 0.7 },
  { t: 12, from: HIGH, y: 1.6, dir: [0.05, 0.36, 0.88], force: 0.85 },
  { t: 14.3, from: LOW, x: 0.6, y: 0.84, dir: [0.25, -0.2, 0.95], force: 1.2 },
];

function keysFor(blow, ball) {
  const n = Math.hypot(...blow.dir), dir = blow.dir.map((c) => c / n), at = [ball.x, ball.y, ball.z];
  const hit = { ...STANCE, dir, grip: at.map((c, i) => c - dir[i] * 0.66), twist: 0.35, ahead: 0.16, sink: 0.24 };
  const back = { ...hit, grip: hit.grip.map((c, i) => c * 0.7 + REST.grip[i] * 0.3), dir: [dir[0] - 0.25, dir[1] + 0.7, dir[2] * 0.5], twist: 0.05, ahead: -0.02 };
  return [{ t: blow.t - 0.95, ...REST }, { t: blow.t - 0.42, ...blow.from }, { t: blow.t, strike: true, ...hit }, { t: blow.t + 0.05, ...hit }, { t: blow.t + 0.4, ...back }];
}

export default {
  title: "The last duel",
  line: "Two maces and one old oath. By sunrise there is no one left to fight.",
  mood: "smoke",
  length: 29,
  cues: [0.8, 5, 18.6],
  frames: [{ side: 0.6 }, { side: -0.75 }, null],
  async build(stage) {
    const { THREE, root } = stage, vec = (a) => new THREE.Vector3(...a), up = vec([0, 1, 0]);
    stage.mood("smoke", MISTY);
    const spots = BLOWS.map((b) => new THREE.Vector3(b.x ?? 0, b.y, 0.12));

    const fighter = async (who, side, end) => {
      const turn = side * (Math.PI / 2 - 0.38), home = vec([-side * 1.02, 0, 0]);
      const hero = await stage.hero(who, { x: home.x, turn, clip: "stand" });
      hero.feel(side > 0 ? "anger" : "resolve");
      if (side > 0) hero.element("wind");
      const mace = createMace(THREE), poser = createPoser(THREE, hero, root), spin = new THREE.Quaternion().setFromAxisAngle(up, turn), undo = spin.clone().invert();
      root.add(mace);
      const world = (a) => vec([a[0] * side, a[1], a[2]]).applyQuaternion(spin);
      const local = (p) => ((p = p.clone().sub(home).applyQuaternion(undo)), (p.x *= side), p);
      const push = vec([-side * CLASH, 0, 0]);
      const blows = BLOWS.map((b, i) => keysFor(b, local(spots[i].clone().add(push))));
      const keys = [{ t: 0, ...TAUNT }, { t: 3.2, ...TAUNT }, { t: 5, ...TAUNT, ahead: 0.02 }, { t: 7.4, ...TAUNT, ahead: 0.1 }, ...blows.slice(0, 3).flat(), ...(side > 0 ? [...blows[3], { t: FALL, ...REST }, { t: FALL + 2.2, ...end }] : [{ t: 13.2, ...REST }, { t: 13.85, ...HIGH }, { t: 14.3, ...HIGH, twist: 0, sink: 0.2 }, { t: 14.62, ...SPENT, grip: [-0.1, 0.95, 0.42], sink: 0.3, bow: 0.7 }, { t: 15.5, ...end }])];
      const [near, far] = side > 0 ? ["R", "L"] : ["L", "R"];
      let clock = side;
      stage.each((dt, now) => {
        clock += dt;
        const p = follow(THREE, keys, now), breath = Math.sin(clock * (now > FALL ? 3.4 : 2.6)) * 0.013, twist = p.twist * side;
        const dir = world(p.dir).normalize(), grip = world(p.grip).add(home);
        const hop = side < 0 && now > LEAP && now < BLOWS[3].t ? Math.sin(((now - LEAP) / (BLOWS[3].t - LEAP)) * Math.PI) ** 0.8 * 0.5 : 0, lift = (a) => world(a).add(home).add(vec([0, hop, 0]));
        grip.y += breath + hop;
        if (side > 0) hero.power = now > FALL ? 0.12 : 0.15 + 0.6 * THREE.MathUtils.smoothstep(now, 7.8, 9);
        hero.root.position.copy(home).add(world([0, 0, p.ahead])).setY(breath - p.sink + hop);
        hero.bend("spine", 0.1 + p.bow * 0.3, twist * 0.45, 0).bend("chest", 0.08 + p.bow * 0.3 + breath, twist * 0.55, 0).bend("head", p.bow * 0.9 - 0.1, -twist * 0.8, 0);
        hero.root.updateWorldMatrix(true, true);
        poser.step(near, lift(p.near), -0.75 * side * (1 - p.heel), world([-0.5 + p.heel * 0.4, -p.heel, 0.8]), p.heel);
        poser.step(far, lift(p.far), 0.1 * side, world([0.25, 0, 1]));
        mace.position.copy(grip);
        mace.quaternion.setFromUnitVectors(up, dir);
        poser.grip(near, grip.clone().addScaledVector(dir, 0.13), dir, world([-0.9, -0.55, -0.2]));
        poser.grip(far, grip.clone().addScaledVector(dir, -0.05), dir, world([0.7, -1, 0.1]));
      });
      return hero;
    };
    const bhima = await fighter("bhima", 1, STILL), prince = await fighter("duryodhana", -1, SPENT);

    const [krishna, arjuna] = await Promise.all([stage.hero("krishna", { x: 3.9, z: -3.8, turn: -0.75, clip: "hold" }), stage.hero("arjuna", { x: 5.1, z: -4.2, turn: -0.85, clip: "stand" })]);
    krishna.feel("calm");
    arjuna.feel("fear", 0.6);
    stage.army({ x: -10.5, z: -9, cols: 14, rows: 5, turn: 0.4, cloth: "#23508f", flags: 4 });
    stage.army({ x: 12, z: -9, cols: 14, rows: 5, turn: -0.4, cloth: "#7a1420", flags: 4 });
    stage.army({ x: 0, z: -13, cols: 14, rows: 4, cloth: "#574632", flags: 3 });
    stage.army({ x: -19, z: 5, cols: 9, rows: 4, turn: 1.7, cloth: "#23508f", flags: 2 });
    stage.army({ x: 19, z: 5, cols: 9, rows: 4, turn: -1.7, cloth: "#7a1420", flags: 2 });

    const shore = document.createElement("canvas"), g = shore.getContext("2d"), depth = g.createRadialGradient(128, 128, 60, 128, 128, 126);
    shore.width = shore.height = 256;
    depth.addColorStop(0, "#fff");
    depth.addColorStop(1, "#000");
    g.fillStyle = "#000";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = depth;
    g.fillRect(0, 0, 256, 256);
    const lake = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshStandardMaterial({ color: "#6f8088", metalness: 0.75, roughness: 0.12, envMapIntensity: 1.2, transparent: true, alphaMap: new THREE.CanvasTexture(shore) })), edge = lake.geometry.attributes.position;
    for (let i = 1; i < edge.count; i++) {
      const a = Math.atan2(edge.getY(i), edge.getX(i)), wide = 0.86 + 0.09 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7);
      edge.setXY(i, Math.cos(a) * wide, Math.sin(a) * wide);
    }
    lake.geometry.rotateX(-Math.PI / 2);
    lake.position.set(0, 0.035, LAKE);
    lake.scale.set(32, 1, 12);
    root.add(lake);
    stage.puffs({ kind: "mist", at: [0, 0.8, LAKE + 8], spread: [30, 0.4, 7], rate: 7, size: 11, alpha: 0.16, wind: [1.4, 0, 0.1] });
    const sparks = createSparks(THREE), flash = createGlow(THREE, "#ffc26a"), blaze = new THREE.PointLight("#ffb055", 0, 9, 1.4);
    root.add(sparks.mesh, flash, blaze);
    const embers = stage.puffs({ kind: "ember", at: [0, 1.4, 0.1], spread: [0.3, 0.2, 0.2], rate: 6 });
    const dust = stage.puffs({ kind: "dust", at: [0, 0.15, 0], spread: [2.2, 0.1, 1.2], rate: 2, alpha: 0.08, size: 1.2 });
    const veil = stage.puffs({ kind: "dust", at: [0, 0.8, -9.5], spread: [17, 0.8, 3], rate: 26, size: 5, alpha: 0.08 });
    let next = 0, shine = 0, clock = 0, mood = 0;
    const TURNS = [[7.6, () => prince.feel("anger")], [8.4, () => bhima.feel("fury")], [LEAP, () => prince.feel("fury")], [14.35, () => (prince.feel("pain"), arjuna.feel("awe"), krishna.feel("grief", 0.5))], [16.2, () => bhima.feel("grief")], [17.6, () => prince.feel("calm")], [20, () => (bhima.feel("calm"), krishna.feel("serene"), arjuna.feel("calm"))]];

    const wreck = await stage.chariot({ x: -6.4, z: -3.6, turn: 2.3, horses: 0 });
    wreck.root.rotation.z = 0.36;
    wreck.root.position.y = -0.32;
    wreck.root.getObjectByName("wheel_R__wood").parent.visible = false;
    const wheel = await looseWheel(stage);
    wheel.position.set(2.7, 0.13, 3);
    wheel.rotation.set(0.08, 0.5, Math.PI / 2 - 0.09);
    wheel.scale.setScalar(0.92);
    root.add(wheel, strew(THREE, { count: 150, at: [0, -9], spread: [20, 16], keep: (p) => Math.hypot(p.x, p.z) > 2.9 && !(Math.abs(p.x) < 6 && p.z > 1) }), strew(THREE, { count: 9, at: [3.6, 2.4], spread: [1.6, 1.4] }));
    const flags = [[-3.6, -4.6, 0.14], [6.9, -2, -0.17], [9, -13, 0.1], [-1.4, -16, -0.12], [-13, -18, 0.2]].map(([x, z, lean], i) => {
      const flag = createTornFlag(THREE, i % 2 ? "#6b1c18" : "#7d3418", 3.7 + (i % 3) * 0.4);
      flag.pole.position.set(x, -0.1, z);
      flag.pole.rotation.set(lean * 0.6, i * 0.5 - 0.6, lean);
      root.add(flag.pole);
      return flag;
    });
    const bark = new THREE.MeshStandardMaterial({ color: "#1d1410", roughness: 1 });
    const fires = [[5.6, 0.4, 0.8], [-8.4, -11, 1.3], [8, -12.5, 1.1], [1, -19, 1.6]].map(([x, z, s], n) => {
      for (let i = 0; i < 7; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.95, 8), bark);
        log.rotation.set(1.25, i * 0.9, 0, "YXZ");
        log.position.set(x + Math.sin(i * 0.9) * 0.2, 0.12, z + Math.cos(i * 0.9) * 0.2);
        root.add(log);
      }
      stage.puffs({ kind: "fire", at: [x, 0.16, z], spread: [0.2 * s, 0.04, 0.2 * s], rate: 42, size: 0.5 * s, alpha: 0.4 });
      stage.puffs({ kind: "ember", at: [x, 0.5, z], spread: [0.3, 0.3, 0.3], rate: 9 });
      stage.puffs({ kind: "smoke", at: [x, 1.2, z], spread: [0.2, 0.2, 0.2], rate: 4, size: 1.2, alpha: 0.2 });
      if (n % 2) return null;
      const lamp = new THREE.PointLight("#ff8230", 0, 10, 1.5);
      lamp.position.set(x, 0.8, z);
      root.add(lamp);
      return lamp;
    });

    stage.each((dt, now) => {
      clock += dt;
      if (mood < TURNS.length && now > TURNS[mood][0]) TURNS[mood++][1]();
      sparks.update(dt);
      shine *= Math.exp(-dt * 7);
      if (next < BLOWS.length && now >= BLOWS[next].t) {
        const { force } = BLOWS[next], spot = spots[next++];
        sparks.burst(spot, 190 * force, 3.4 * force);
        flash.position.copy(spot).z += 0.25;
        blaze.position.copy(spot).z += 0.5;
        stage.sound("clang", spot, 1.4);
        stage.blast({ at: spot.toArray(), size: 1.5, kind: "dust" });
        shine = force;
      }
      flash.material.opacity = Math.min(1, shine * 1.1);
      flash.scale.setScalar(0.5 + 1.7 * shine);
      blaze.intensity = 20 * shine;
      embers.rate = 6 + 140 * shine;
      veil.rate = now < LIGHT ? 14 : 4;
      flags.forEach((flag) => flag.update(clock));
      fires.forEach((lamp, i) => lamp && (lamp.intensity = 7 + 2.4 * Math.sin(clock * 11 + i * 2) + 1.6 * Math.sin(clock * 23 + i)));
    });

    stage.slow(LEAP + 0.35, BLOWS[3].t + 0.04, 0.28);
    const ring = [0, 1.25, 0];
    stage.shots([
      { t: 0, move: "orbit", on: ring, world: true, angle: [0.75, 0.1], reach: [7, 4.6], rise: [-0.6, 0], fov: 38, hand: 0.3 },
      { t: 7.9, move: "orbit", on: ring, world: true, angle: [-0.65, 0.35], reach: [4.4, 3.6], rise: [0.3, 0], ease: "even", hand: 0.5 },
      { t: BLOWS[0].t + 0.12, move: "orbit", join: "whip", on: ring, world: true, angle: [0.75, 0.3], reach: [3.6, 3.3], rise: [-0.7, -0.5], fov: 42, hand: 0.6 },
      { t: BLOWS[1].t + 0.12, move: "orbit", join: "whip", on: ring, world: true, angle: [-0.7, -0.3], reach: [3.5, 3.2], rise: [0.8, 0.5], fov: 42, hand: 0.7 },
      { t: BLOWS[2].t + 0.12, move: "push", join: "cut", on: ring, world: true, angle: [0.1, 0], reach: [6.4, 5.4], rise: -0.3, fov: 38 },
      { t: LEAP - 0.1, move: "path", join: "cut", from: [[1.9, 0.4, 3.6], [1, 0.4, 4]], look: [[0.6, 1.35, 0], [0.2, 1.4, 0]], fov: 44, hand: 0.4 },
      { t: BLOWS[3].t + 0.08, move: "path", join: "cut", from: [[-0.9, 1.1, 4.4], [-0.8, 1.2, 5]], look: [[0, 1.05, 0], [0.1, 1, 0]], fov: 42, hand: 0.7 },
      { t: 16.4, move: "push", on: bhima, angle: [-0.35, -0.2], reach: [3.6, 2.7], ease: "soft", hand: 0.08 },
      { t: 18.4, move: "crane", on: [0.4, 1.2, -3], world: true, angle: [0.12, -0.04], reach: [8, 27], rise: [0.4, 13], fov: [42, 50], ease: "soft", hand: 0.08 },
    ]);
    this.light = false;
  },
  update(seconds, dt, stage) {
    if (seconds < LIGHT || this.light) return;
    this.light = true;
    stage.mood("dusk", BREAKING, 7);
  },
};
