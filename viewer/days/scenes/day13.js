// Day 13: Abhimanyu's chariot bursts into the turning Chakravyuha and breaks; on foot he fights with its wheel while Drona and Duryodhana circle him.
// Art: assets/day10-18.png, frame 3.
import { createGlow, createMace, createPoser, createSparks, createVolley, follow, looseWheel, strew } from "../mace.js";
import { steady } from "../props.js";

const SIZE = 0.56, RIM = 0.85 * SIZE;
const FEET = { L: [0.3, 0.09, 0.3], R: [-0.32, 0.09, -0.26] };
const GUARD = { ...FEET, at: [0.02, 1.02, 0.46], face: [0.05, 0.3, 1], aL: -20, aR: 200, sink: 0.26, turn: -0.35, lean: 0.12, look: 0 };
const ALOFT = { ...FEET, at: [-0.02, 2.32, 0.16], face: [0.1, -0.3, 1], aL: -58, aR: 238, sink: 0.05, turn: 0.15, lean: -0.08, look: -0.1 };
const RIGHT = { ...FEET, at: [-0.48, 1.86, 0.3], face: [-0.3, 0.05, 1], aL: -38, aR: 262, sink: 0.2, turn: 0.55, lean: 0.05, look: 0.1 };
const LEFT = { ...FEET, at: [0.36, 1.76, 0.33], face: [0.35, 0.05, 1], aL: -72, aR: 236, sink: 0.15, turn: -0.75, lean: 0.06, look: -0.1 };
const SHIFT = 4.6, BREAK = 2.5, LEAP = 3.1, LAND = 4, KEYS = [
  { t: 0, ...GUARD }, { t: 1.4, ...GUARD, sink: 0.3 }, { t: 2.9, ...RIGHT }, { t: 4.2, ...RIGHT, turn: 0.75 }, { t: 5.1, ...LEFT }, { t: 6.4, ...LEFT, sink: 0.18 }, { t: 7.2, ...GUARD, sink: 0.33, turn: 0 },
  { t: 8, ...GUARD, sink: 0.33, turn: 0 }, { t: 9.5, ...RIGHT, at: [-0.5, 1.5, 0.3], turn: 6.7 }, { t: 14.1, ...RIGHT, sink: 0.14, turn: 6.5 }, { t: 15.4, ...ALOFT, turn: 6.35 }, { t: 21, ...ALOFT, turn: 6.2 },
];
const HITS = [2.6, 3.0, 3.35, 3.7, 4.0, 4.9, 5.3, 5.6, 5.9, 6.2, 7.0, 7.2, 7.45, 7.6, 7.8];
const RINGS = [[19.6, 14, 0.045], [23, 15, -0.035]], RAIDERS = 15, ENTRY = 1.15;
const GREY = { top: "#6d7480", low: "#b3a797", sun: "#ffeed6", at: [-0.45, 0.75, 0.6], power: 2.7, fill: 0.68, glow: 0.35, cloud: 1, fog: [13, 58], mist: 0.35, wind: 0.6 };
const arrival = (t) => { const k = Math.min(1, Math.max(0, (t - 2) / 1.7)); return 26 - 9 * Math.min(t, 2) - 7.65 * (2 * k - k * k); };

export default {
  title: "Abhimanyu in the wheel",
  line: "He knew the way in. Sixteen years old, and the ring has closed behind him.",
  mood: "dust",
  length: 25.5,
  cues: [13.9],
  async build(stage) {
    const { THREE, root } = stage, vec = (a) => new THREE.Vector3(...a), up = vec([0, 1, 0]);
    stage.mood("dust", GREY);
    const inward = new THREE.Quaternion().setFromAxisAngle(up, ENTRY), way = (x, y, z) => vec([x, y, z]).applyQuaternion(inward);
    const car = await stage.chariot({ owner: "abhimanyu", x: way(3.6, 0, 26).x, z: way(3.6, 0, 26).z, turn: ENTRY + Math.PI }), hero = await stage.hero("abhimanyu", { clip: "stand" });
    const raiders = await Promise.all(["drona", "duryodhana"].map((owner) => stage.chariot({ owner })));
    const [drona, prince] = await Promise.all([stage.hero("drona", { parent: raiders[0].archer, clip: "ride" }), stage.hero("duryodhana", { parent: raiders[1].archer })]);
    steady(drona).feel("grief");
    prince.feel("anger");
    hero.show("bow", false).show("arrow", false).show("quiver", false).feel("resolve");
    const club = createMace(THREE), swing = createPoser(THREE, prince, prince.root);
    prince.root.add(club);
    const poser = createPoser(THREE, hero, root), wheel = await looseWheel(stage), sparks = createSparks(THREE), flash = createGlow(THREE, "#ffd9a0");
    wheel.scale.setScalar(SIZE);
    root.add(wheel, sparks.mesh, flash, strew(THREE, { count: 80, spread: [10, 10], keep: (p) => { const r = Math.hypot(p.x, p.z); return r > 2.4 && r < 13 && !(p.z > 1 && Math.abs(p.x) < 3.4); } }));

    const rings = RINGS.map(([radius, count, speed], n) => ({ radius, speed, spin: n * 0.2, blocks: Array.from({ length: count }, (_, i) => stage.army({ cols: 6, rows: 2, gap: 1.35, flags: i % 3 ? 0 : 1, cloth: n ? "#4c4a45" : "#7a3420", march: n ? 0 : 0.4 })) }));

    const volley = createVolley(THREE, HITS.length * 3), flights = HITS.flatMap((t, i) => [0, 1, 2].map((j) => ({ t: t + j * 0.05, from: vec([Math.sin(i * 2.4 + j * 0.2) * 16, 2.2 + j * 0.3, Math.cos(i * 2.4 + j * 0.2) * 16]), spread: vec([(Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, 0]), hit: null, spin: Math.random() * 6 })));
    root.add(volley.group);
    const dust = stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [3, 0.1, 3], rate: 10, size: 1.5, alpha: 0.1 });
    stage.puffs({ kind: "dust", at: [0, 0.7, 0], spread: [15, 0.5, 15], rate: 26, size: 4, alpha: 0.1 });
    for (const [x, z] of [[-13, -20], [17, -15], [-19, 9]]) stage.puffs({ kind: "smoke", at: [x, 1, z], spread: [1, 0.3, 1], rate: 6, size: 3, alpha: 0.34, wind: [1.1, 0.3, 0] });
    stage.puffs({ kind: "ember", at: [0, 1.5, 0], spread: [6, 1.5, 6], rate: 10 });
    const dusts = raiders.map(() => stage.puffs({ kind: "dust", at: [0, 0.3, 12], spread: [0.8, 0.2, 0.8], rate: 30, size: 1.7, alpha: 0.16 }));
    let clock = 0, press = 0, shine = 0, blast = false, broken = false, landed = false, mood = 0;
    const lost = car.root.getObjectByName("wheel_L__wood").parent, seat = new THREE.Vector3(), rolled = new THREE.Vector3(), away = new THREE.Vector3(), tilt = new THREE.Quaternion();

    stage.each((dt, real) => {
      const now = Math.max(0, real - SHIFT);
      clock += dt;
      sparks.update(dt);
      const p = follow(THREE, KEYS, now), breath = Math.sin(clock * 3.6) * 0.012, turn = new THREE.Quaternion().setFromAxisAngle(up, p.turn), world = (a) => vec(a).applyQuaternion(turn);
      const FEELS = [[2.4, "fear"], [4.6, "anger"], [9.6, "pain"], [12.8, "fury"], [18.8, "fury"]];
      if (mood < FEELS.length && real > FEELS[mood][0]) hero.feel(FEELS[mood++][1]);
      const skid = THREE.MathUtils.smootherstep(real, 2, 3.7), z = arrival(real), aboard = 1 - THREE.MathUtils.smootherstep(real, LEAP, LAND), arms = THREE.MathUtils.smootherstep(real, LAND - 0.3, SHIFT);
      car.speed = real ? 9 * (1 - THREE.MathUtils.smoothstep(real, 2, 3.7)) : 0;
      car.root.position.copy(way(3.6 + skid * 0.9, -0.16 * skid, z));
      car.root.rotation.set(0, ENTRY + Math.PI - 0.6 * skid, -0.2 * skid);
      if (real > BREAK && !broken) {
        broken = true;
        away.copy(stage.local(lost.getWorldPosition(new THREE.Vector3())));
        lost.visible = false;
        stage.blast({ at: [away.x, 0.4, away.z], size: 1.3, kind: "dust" });
      }
      if (real > LAND - 0.1 && !landed) {
        landed = true;
        stage.blast({ at: [0, 0.05, 0], size: 0.6, kind: "dust" });
      }
      car.root.updateMatrixWorld(true);
      seat.copy(stage.local(car.archer.getWorldPosition(new THREE.Vector3())));
      hero.root.position.set(0, breath - p.sink, 0).lerp(seat, aboard).y += Math.sin(aboard * Math.PI) * 0.9;
      hero.root.rotation.y = p.turn + (Math.atan2(Math.sin(car.root.rotation.y - p.turn), Math.cos(car.root.rotation.y - p.turn))) * aboard;
      hero.bend("spine", p.lean, 0, 0).bend("chest", p.lean + breath * 2, p.look * 0.5, 0).bend("head", -0.1, p.look, 0);
      hero.root.updateWorldMatrix(true, true);
      poser.keep();
      const pace = now > 8 && now < 9.5 ? Math.abs(Math.sin(p.turn * 3)) * 0.12 : 0;
      poser.step("L", world([p.L[0], p.L[1] + pace, p.L[2]]), 0.15, world([0.35, 0, 1]));
      poser.step("R", world([p.R[0], p.R[1] + (pace && 0.12 - pace), p.R[2]]), -0.6, world([-0.7, 0, 0.8]));
      const middle = world([p.at[0], p.at[1] + breath - 0, p.at[2]]), face = world(p.face).normalize(), right = up.clone().cross(face).normalize(), top = face.clone().cross(right);
      wheel.position.copy(middle);
      wheel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(face, top, right.clone().negate()));
      for (const [side, angle, sign] of [["L", p.aL, 1], ["R", p.aR, -1]]) {
        const a = THREE.MathUtils.degToRad(angle), at = middle.clone().addScaledVector(right, Math.cos(a) * RIM).addScaledVector(top, Math.sin(a) * RIM);
        poser.grip(side, at, right.clone().multiplyScalar(-Math.sin(a) * sign).addScaledVector(top, Math.cos(a) * sign), world([sign * 0.8, -1, -0.1]));
      }
      poser.ease(arms);
      wheel.visible = real > BREAK;
      if (arms < 1) {
        const k = THREE.MathUtils.smoothstep(real, BREAK, SHIFT);
        rolled.copy(away).lerp(middle, k).y += Math.abs(Math.sin(k * 9)) * 0.35 * (1 - k);
        wheel.position.copy(rolled);
        wheel.quaternion.slerp(tilt.setFromEuler(new THREE.Euler(k * 14, 0.5, 0.2)), 1 - arms);
        wheel.scale.setScalar(THREE.MathUtils.lerp(1, SIZE, k));
      }

      flights.forEach((f, i) => {
        const age = now - f.t + 0.5;
        if (age < 0 || now < 0.6) return volley.set(i, f.from, up, 0);
        const goal = f.hit ?? middle.clone().addScaledVector(face, 0.08).addScaledVector(right, f.spread.x).addScaledVector(top, f.spread.y), way = goal.clone().sub(f.from).normalize();
        if (age < 0.5) return volley.set(i, f.from.clone().lerp(goal, age * 2).addScaledVector(way, -0.9).add(vec([0, Math.sin(age * 6.28) * 0.7, 0])), way);
        if (!f.hit) {
          f.hit = goal;
          if (i % 3 === 0) {
            stage.sound("thunk", goal, 1.2);
            sparks.burst(goal, 34, 2.1, [face.x, 0.6, face.z]);
            flash.position.copy(goal).addScaledVector(face, 0.1);
            shine = 0.5;
            stage.shake(0.1);
          }
        }
        const late = age - 0.5, y = Math.max(0.03, f.hit.y + late * 1.6 - 4.9 * late * late), out = Math.min(late, 0.8);
        const lying = vec([Math.cos(f.spin), y > 0.04 ? Math.sin(late * 9) : 0.03, Math.sin(f.spin)]);
        volley.set(i, f.hit.clone().addScaledVector(way, -out * 1.5).add(vec([Math.cos(f.spin) * out, 0, Math.sin(f.spin) * out])).setY(y), lying);
      });
      shine *= Math.exp(-dt * 9);
      flash.material.opacity = shine;
      flash.scale.setScalar(0.5 + shine);
      if (now > 8.9 && !blast) {
        blast = true;
        stage.blast({ at: middle.toArray(), size: 1.4, kind: "dust" });
        stage.shake(0.6);
        sparks.burst(middle, 120, 3.6);
      }
      dust.rate = now > 8.2 && now < 9.8 ? 110 : 12;

      const shut = THREE.MathUtils.smootherstep(real, 2.4, 6), recoil = blast ? 2.4 * Math.exp(-(now - 8.9) * 0.55) * (1 - Math.exp(-(now - 8.9) * 5)) : 0;
      press = THREE.MathUtils.lerp(press, now > 5 && now < 8.6 ? 1 : 0, 1 - Math.exp(-dt * 1.5));
      rings.forEach((ring, n) => {
        ring.spin += ring.speed * dt * (1 + press);
        const gap = 0.5 * (1 - shut), count = ring.blocks.length, r = ring.radius + recoil * (1 - n * 0.3) - press * 0.8;
        ring.blocks.forEach((block, i) => {
          const part = (((i / count + ring.spin / 6.2832) % 1) + 1) % 1, angle = ENTRY + gap + (part + 0.5 / count) * (Math.PI * 2 - 2 * gap);
          block.root.position.set(Math.sin(angle) * r, 0, Math.cos(angle) * r);
          block.root.rotation.y = angle + Math.PI;
        });
      });
      raiders.forEach((raider, i) => {
        const angle = -1.6 + i * Math.PI + clock * 0.62, r = RAIDERS + recoil * 1.2;
        raider.speed = 7.6;
        raider.root.position.set(Math.sin(angle) * r, 0, Math.cos(angle) * r);
        raider.root.rotation.y = angle + Math.PI / 2;
        dusts[i].at.copy(raider.root.position).setY(0.3);
      });
      const rage = 0.5 + 0.5 * Math.sin(clock * 2.3), shaft = vec([-0.35, 0.9, 0.1 + 0.5 * rage]).normalize(), fist = vec([-0.42, 1.5 + 0.12 * rage, 0.12 + 0.12 * rage]);
      club.position.copy(fist);
      club.quaternion.setFromUnitVectors(up, shaft);
      prince.bend("chest", 0.05, 0.35, 0).bend("head", 0, 0.75, 0);
      drona.bend("chest", 0, 0.25, 0).bend("head", 0.1, 0.8, 0);
      prince.root.updateWorldMatrix(true, true);
      swing.grip("R", fist, shaft, vec([-0.9, -0.5, -0.2]));
    });

    stage.slow(LEAP + 0.25, LEAP + 0.6, 0.35);
    stage.slow(19.5, 19.95, 0.25);
    stage.shots([
      { t: 0, move: "path", from: [[1.6, 1.5, 9.5], [0.4, 1, 7]], look: [[14, 1.8, 3.4], [7, 1.7, 0]], fov: 44, hand: 0.4 },
      { t: 0.95, move: "hooves", join: "whip", on: car, offset: [[2, 1], [0.5, 0.7], [8.8, 7.8]], hand: 0.8 },
      { t: 1.75, move: "wheel", join: "whip", on: car, hand: 0.9 },
      { t: BREAK - 0.12, move: "path", join: "cut", from: [[-2.6, 0.9, 5.6], [-0.8, 0.9, 5]], look: [[3.4, 1.6, -3.4], [0.2, 1.4, -0.3]], fov: 48, hand: 0.7 },
      { t: 4.7, move: "orbit", join: "whip", on: hero, world: true, angle: [-0.8, 0.55], reach: [4.6, 3.6], rise: [0.1, -0.35], hand: 0.5 },
      { t: 7.3, move: "track", join: "whip", on: raiders[1], offset: [[4.4, 3.4], 1.1, [4.5, 0.5]], look: [0, 1.9, 0.6], hand: 0.7 },
      { t: 8.9, move: "push", join: "cut", on: hero, world: true, angle: [0.55, 0.3], reach: [4.4, 2.9], rise: -0.25, hand: 0.6 },
      { t: 10.8, move: "track", join: "whip", on: raiders[0], offset: [[-3.4, -3], [2.6, 2.3], [-1, 1.5]], look: [4, 1.4, 1], hand: 0.7 },
      { t: 12, move: "path", join: "cut", from: [[1.7, 0.5, 3.9], [1.2, 0.6, 4.6]], look: [[0, 1.2, 0], [0, 1.4, 0]], fov: 46, hand: 0.7 },
      { t: 14.2, move: "push", on: hero, high: 1.5, angle: 0.25, reach: [3.4, 2.6], hand: 0.15 },
      { t: 18.9, move: "orbit", join: "cut", on: hero, high: 1.7, world: true, angle: [0.7, -0.3], reach: [3.3, 3.7], rise: [-0.9, -1.1], fov: [44, 48], ease: "soft" },
      { t: 21, move: "crane", on: [0, 1.4, 0], world: true, angle: [-0.3, -0.05], reach: [4, 13], rise: [-0.2, 16], fov: [48, 54], ease: "soft", hand: 0.1 },
    ]);
  },
};
