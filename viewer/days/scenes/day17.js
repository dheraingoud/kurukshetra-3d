// Day 17: after the rain Arjuna and Karna charge at each other, lightning meets fire, the mud takes Karna's wheel and one last arrow flies.
// Both archers face along their own chariot; Karna climbs down to the wheel in front of the camera. Art: assets/day10-18.png, frame 6.
import { createGlow, createPoser, createSparks, createVolley, strew } from "../mace.js";
import { ease, facing, steady } from "../props.js";

const START = 40, REST = 8, SPEED = 6.6, WAKE = 1, BRAKE = 2, STOP = (START - REST) / SPEED + (WAKE + BRAKE) / 2;
const DRAW = 3.55, RELEASE = DRAW + 2.35, SINK = 7.2, DOWN = 8.5, LAND = 9.4, LAST = 19.6, SENT = LAST + 2.35, HIT = SENT + 0.7, MEET = RELEASE + 0.6, PLEA = 11.2, ANSWER = 16.4;
const LANE = 1.5, KNEEL = 0.44;
const STRIKES = [[1.3, -21, 5], [1.9, 23, -5], [2.6, -12, -6], [3.1, 14, 4.5], [4.2, -4, -7], [4.9, 6, -8]];
const RAINY = { top: "#4f5b6b", low: "#b4a48e", sun: "#ffe0b4", at: [-0.3, 0.5, 0.8], power: 2.5, fill: 0.7, glow: 0.4, cloud: 1, fog: [18, 95], rain: 0.35, mist: 0.35, wind: 0.45 };
const CLEAR = { ...RAINY, top: "#6f86a3", low: "#f0bd7c", sun: "#ffd394", power: 3.5, fill: 0.8, glow: 1.2, cloud: 0.6, fog: [24, 125], rain: 0.12, mist: 0.2, wind: 0.3 };

const goneBy = (t) => {
  const slow = Math.min(BRAKE, Math.max(0, t - STOP + BRAKE)), run = Math.min(t, STOP);
  return SPEED * ((run < WAKE ? (run * run) / (2 * WAKE) : run - WAKE / 2) - (slow * slow) / (2 * BRAKE));
};
const paceAt = (t) => SPEED * Math.min(1, Math.max(0, t) / WAKE, Math.max(0, (STOP - t) / BRAKE));

export default {
  title: "Arjuna against Karna",
  line: "Two brothers who never knew it, and one arrow left to settle everything.",
  mood: "sunset",
  length: 28,
  cues: [PLEA, ANSWER],
  frames: [{ side: 0.5 }, null],
  async build(stage) {
    const { THREE, root } = stage, { smoothstep, lerp } = THREE.MathUtils, vec = (...a) => new THREE.Vector3(...a);
    stage.mood("sunset", RAINY);
    const [left, right] = await Promise.all([stage.chariot({ owner: "arjuna", x: -START, z: LANE, turn: Math.PI / 2, driver: "krishna" }), stage.chariot({ owner: "karna", x: START, z: -LANE, turn: -Math.PI / 2 })]);
    const krishna = left.driver.element("gold");
    steady(krishna).power = 0;
    const arjuna = (await stage.hero("arjuna", { parent: left.archer, clip: "aim" })).element("lightning");
    const karna = (await stage.hero("karna", { parent: right.archer, clip: "aim" })).element("fire");
    createPoser(THREE, arjuna, root);
    const body = createPoser(THREE, karna, root);
    arjuna.play("aim", { fade: 0 }).feel("resolve");
    karna.play("aim", { fade: 0, at: 0.7 }).feel("anger");
    krishna.feel("calm");
    arjuna.root.rotation.order = "YXZ";

    for (const side of [-1, 1]) for (const [x, z, turn] of [[27, -11.5, -Math.PI / 2], [13.6, 7.6, -2.8]]) stage.army({ x: side * x, z, cols: 10, rows: 5, turn: side * turn, cloth: side < 0 ? "#2b4c86" : "#93301f", flags: 3 });
    stage.army({ x: 0, z: -12, cols: 18, rows: 4, cloth: "#93301f", foe: "#2b4c86", flags: 6, mode: "fight" });
    root.add(strew(THREE, { count: 80, at: [0, -6], spread: [22, 8], keep: (p) => Math.abs(p.z) > 3.6 }));

    const wheels = [left, right].map((car) => ({ car, puffs: stage.puffs({ kind: "dust", at: [car.root.position.x, 0.2, car.root.position.z], spread: [0.5, 0.1, 1.1], rate: 30, size: 1.2, alpha: 0.13 }) }));
    const rain = createVolley(THREE, 70), shafts = Array.from({ length: 70 }, (_, i) => ({ side: i % 2 ? 1 : -1, late: Math.random() * 2.2, z: -13 + Math.random() * 17, high: 6 + Math.random() * 4 }));
    const sparks = createSparks(THREE), blue = createGlow(THREE, "#5aa2ff"), gold = createGlow(THREE, "#ffb04a"), burst = new THREE.PointLight("#ffe0b0", 0, 26, 1.2);
    root.add(rain.group, sparks.mesh, blue, gold, burst);

    const mud = new THREE.MeshStandardMaterial({ color: "#3d2a1a", roughness: 0.45 }), clods = Array.from({ length: 30 }, () => {
      const clod = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1 + Math.random() * 0.13, 2), mud), a = Math.random() * 6.3;
      clod.userData.at = vec(Math.cos(a) * (0.5 + Math.random() * 0.35), 0, Math.sin(a) * (0.16 + Math.random() * 0.12));
      clod.scale.set(1.3, 0.55, 1.2);
      clod.castShadow = clod.receiveShadow = true;
      root.add(clod);
      return clod;
    });

    const between = [0, 2.95, 0], bolt = stage.arrow({ from: arjuna, to: between, start: RELEASE, seconds: MEET - RELEASE, kind: "lightning", arc: 0.1 });
    stage.arrow({ from: karna, to: between, start: RELEASE, seconds: MEET - RELEASE, kind: "fire", arc: 0.1 });
    const last = stage.arrow({ from: arjuna, to: karna, start: SENT, seconds: HIT - SENT, kind: "lightning", arc: 0.95 });
    stage.slow(RELEASE + 0.05, MEET - 0.1, 0.25);
    stage.slow(SENT + 0.04, SENT + 0.4, 0.2);

    const rim = right.root.getObjectByName("wheel_L__wood").parent, hub = vec(), centre = vec(), start = vec(), stand = vec(), turned = new THREE.Quaternion(), goal = new THREE.Quaternion(), up = vec(0, 1, 0);
    let clock = 0, cleared = false, shine = 0, hits = 0, moved = "";
    const once = (name, when, act) => when && !moved.includes(name) && ((moved += name), act());
    stage.each((dt, now) => {
      clock += dt;
      sparks.update(dt);
      const x = START - goneBy(now), pace = paceAt(now), jolt = Math.sin(clock * 9) * 0.008 * (pace / SPEED);
      const strain = ease(now, 10, 10.8) * (1 - ease(now, 20.4, 21.6)), heave = strain * Math.max(0, Math.sin((now - 10) * 2.6)) ** 2 * (now > PLEA - 0.3 && now < PLEA + 4.6 ? 0.25 : 1);
      const sunk = ease(now, SINK, SINK + 0.7) * 0.75 + 0.25 * ease(now, SINK + 0.7, SINK + 2) - 0.14 * heave, roll = -0.17 * sunk;
      left.speed = right.speed = pace;
      left.root.position.set(-x, 0, LANE);
      left.root.rotation.set(0, Math.PI / 2, jolt);
      right.root.position.set(x, -0.2 * sunk, -LANE);
      right.root.rotation.set(0, -Math.PI / 2, roll - jolt);
      right.team.forEach(({ animal }, i) => {
        animal.rotation.set(-0.07 * heave, 0, -roll);
        animal.position.y = 0.2 * sunk - animal.parent.position.x * roll + 0.02 * heave * Math.sin(clock * 14 + i);
      });
      wheels.forEach(({ car, puffs }) => (puffs.at.set(car.root.position.x, 0.2, car.root.position.z), (puffs.rate = 3 + pace * 6)));

      once("a", now > DRAW, () => [arjuna, karna].forEach((h) => h.play("shoot", { fade: 0.25 }).feel("fury")));
      once("b", now > RELEASE, () => [arjuna, karna].forEach((h) => h.show("arrow", false).play("shoot", { at: 2.7, fade: 0 })));
      once("c", now > MEET, () => {
        centre.set(...between);
        shine = 1;
        stage.blast({ at: centre.toArray(), size: 2.4, kind: "lightning" });
        stage.blast({ at: [centre.x + 0.4, centre.y, centre.z], size: 1.8, kind: "fire" });
        sparks.burst(centre, 520, 7.5, [0, 0.35, 0.2]);
        blue.position.copy(centre).x -= 0.35;
        gold.position.copy(centre).x += 0.35;
        burst.position.copy(centre).z += 1.2;
      });
      once("d", now > RELEASE + 1.5, () => arjuna.play("ride", { fade: 1.1 }).feel("awe"));
      once("e", now > SINK, () => karna.play("ride", { fade: 0.5 }).feel("fear"));
      if (hits < STRIKES.length && now > STRIKES[hits][0]) stage.blast({ at: [STRIKES[hits][1], 0.1, STRIKES[hits++][2]], size: 1.2, kind: "dust" });

      shine *= Math.exp(-dt * 2.4);
      blue.material.opacity = gold.material.opacity = Math.min(1, shine * 1.2);
      blue.scale.setScalar(2 + 5 * shine);
      gold.scale.setScalar(2 + 5.5 * shine);
      burst.intensity = 150 * shine;
      shafts.forEach((s, i) => {
        const t = (((now + s.late) / 2.2) % 1 + 1) % 1, flying = now + s.late > 2.2 && now - t * 2.2 < 5 && now > 0;
        rain.set(i, vec(lerp(-s.side * 25, s.side * 22, t), 1.7 + s.high * 4 * t * (1 - t), s.z), vec(s.side * 47, 4 * s.high * (1 - 2 * t), 0), flying ? 1.15 : 0);
      });

      right.root.updateMatrixWorld(true);
      hub.copy(stage.local(rim.getWorldPosition(vec())));
      once("f", now > SINK + 0.25, () => {
        stage.blast({ at: [hub.x, 0.1, hub.z], size: 1.3, kind: "dust" });
      });
      clods.forEach((c) => (c.position.copy(c.userData.at).add(hub).setY(-0.3 + 0.36 * sunk), (c.visible = sunk > 0.02)));

      const bow = karna.root.parent === root;
      if (!bow) karna.root.rotation.y = THREE.MathUtils.clamp(facing(right.root.position, left.root.position) + Math.PI / 2, -0.4, 0.4);
      const struck = ease(now, HIT + 0.15, HIT + 1.8);
      const final = ease(now, LAST - 0.6, LAST + 0.9);
      arjuna.root.rotation.set(0.125 * final, THREE.MathUtils.clamp(Math.atan2(right.root.position.x - left.root.position.x, -2 * LANE) - Math.PI / 2, -0.4, 0.4) * (1 - final) + 0.02 * final, 0);
      const doubt = ease(now, PLEA + 1, PLEA + 2.2) * (1 - ease(now, ANSWER + 2, ANSWER + 3));
      arjuna.bend("head", 0.24 * doubt, -0.3 * ease(now, ANSWER, ANSWER + 1) * (1 - final), 0).bend("chest", 0.1 * doubt + Math.sin(clock * 2) * 0.01, 0, 0);
      krishna.power = 0.7 * ease(now, ANSWER - 0.6, ANSWER + 0.6);
      krishna.bend("chest", 0.03 * Math.sin(clock * 1.6), 0.1 * ease(now, ANSWER, ANSWER + 1), 0);

      once("g", now > DOWN, () => {
        root.attach(karna.root);
        start.copy(karna.root.position);
        turned.copy(karna.root.quaternion);
        karna.play("stand", { fade: 0.5 }).show("arrow", false).feel("pain");
      });
      if (now > DOWN) {
        const fall = smoothstep(now, DOWN, LAND), down = ease(now, LAND - 0.15, 10.1), yaw = -Math.PI / 2 - 0.12, breath = Math.sin(clock * 3.2) * 0.012;
        const turn = goal.setFromAxisAngle(up, yaw), spot = vec(hub.x + 1.02 + 0.07 * heave, 0, hub.z + 0.5), world = (a) => vec(...a).applyQuaternion(turn).add(spot);
        const sink = KNEEL * down - 0.1 * heave + 0.05 * struck;
        stand.copy(spot).setY(breath - sink);
        karna.root.position.lerpVectors(start, stand, fall).y += Math.sin(fall * Math.PI) * 0.55;
        karna.root.quaternion.slerpQuaternions(turned, turn, fall);
        const plea = ease(now, PLEA - 0.7, PLEA + 0.4) * (1 - ease(now, PLEA + 3.9, PLEA + 5));
        karna.bend("spine", 0.24 * down - 0.26 * heave + 0.16 * struck, 0, 0).bend("chest", 0.14 * down - 0.16 * heave - 0.12 * plea + breath * 2 + 0.12 * struck, 0.1 * plea, 0).bend("head", 0.1 * down - 0.22 * plea + 0.45 * struck, 0.12 * plea, 0);
        karna.root.updateWorldMatrix(true, true);
        body.keep();
        body.step("L", world([0.2, 0.09, 0.3]), 0.1, vec(-1, 0, 0.35));
        body.step("R", world([-0.14, 0.1 + 0.03 * down, -0.12 - 0.34 * down]), 0, vec(-1, -0.5 * down, -0.2), 0.95 * down);
        const lay = ease(now, LAND, 10.1);
        body.carryBow(karna.at("hand_L").lerp(vec(hub.x + 1.5, 0.07, hub.z + 1.35), lay), vec(-0.25 * (1 - lay) - 0.9 * lay, 1 - 0.98 * lay, 0.45 * lay), vec(-0.95, 0, 0).lerp(vec(0, -1, 0.1), lay));
        const hold = (angle) => [vec(hub.x + Math.cos(angle) * 0.84, hub.y + Math.sin(angle) * 0.84, hub.z + 0.05), vec(-Math.sin(angle), Math.cos(angle), 0)];
        body.grip("R", ...hold(1.05), vec(0.5, -0.4, -0.7));
        body.grip("L", ...hold(0.35), vec(0.5, -0.6, 0.8));
        body.ease(ease(now, LAND - 0.1, 10.2));
        if (plea > 0) {
          body.keep();
          body.palm("L", karna.at("upperarm_L").add(vec(-0.43, 0.06 + 0.03 * Math.sin(clock * 2.1), 0.14)), vec(-0.6, 0.85, 0.1), vec(0.1, 0.2, -1), vec(0.2, -1, 0.5), 0.12);
          body.ease(plea);
        }
      }
      once("h", now > PLEA + 1.4, () => arjuna.feel("grief"));
      once("i", now > PLEA + 4.5, () => karna.feel("pain"));
      once("j", now > LAST, () => arjuna.show("arrow", true).play("shoot", { fade: 0.5 }).feel("resolve"));
      once("m", now > SENT, () => arjuna.show("arrow", false).play("shoot", { at: 2.7, fade: 0 }));
      once("k", now > HIT - 1.4, () => (karna.feel("serene"), krishna.feel("grief", 0.6)));
      once("l", now > HIT, () => {
        const heart = karna.at("chest");
        stage.blast({ at: [heart.x + 0.5, heart.y, heart.z - 0.4], size: 1.6, kind: "gold" });
        gold.position.copy(heart).x -= 0.3;
        burst.position.copy(heart).z += 1;
        shine = 0.55;
        arjuna.feel("grief");
      });
      if (!cleared && now > ANSWER + 2.5) (stage.mood("sunset", CLEAR, 5), (cleared = true));
    });

    stage.shots([
      { t: 0, move: "path", from: [[3.4, 0.8, 9.5], [0, 1.2, 11]], look: [[-26, 2, 1], [-20, 2, 1]], fov: 36 },
      { t: 1.1, move: "hooves", join: "whip", on: left, offset: [[-1.8, -1], [0.45, 0.65], [8.8, 7.8]], hand: 0.7 },
      { t: 2.2, move: "hooves", join: "whip", on: right, offset: [[1.8, 1], [0.45, 0.65], [8.8, 7.8]], hand: 0.7 },
      { t: 3.3, move: "push", join: "cut", on: arjuna, angle: [-0.6, -0.45], reach: [3.3, 2.4], hand: 0.5 },
      { t: 4.5, move: "push", join: "cut", on: karna, angle: [0.6, 0.45], reach: [3.3, 2.4], hand: 0.5 },
      { t: 5.2, move: "duel", join: "cut", on: left, to: right, reach: [0.78, 0.74], rise: [-0.6, -0.2], fov: 50 },
      { t: RELEASE + 0.12, move: "arrow", join: "cut", on: bolt, hand: 0.5 },
      { t: MEET - 0.04, move: "duel", join: "cut", on: left, to: right, reach: [0.72, 0.85], rise: [-0.4, 0.4], fov: 50, hand: 0.7 },
      { t: SINK - 0.15, move: "wheel", join: "whip", on: right, offset: [[2.7, 3], [0.5, 0.6], [-1.9, -1.4]], look: [0.4, 0.8, 1.4], fov: 52, hand: 0.7 },
      { t: 8.4, move: "path", from: [[5, 1.3, 6], [6, 1.2, 4.2]], look: [[8, 1.5, -0.6], [8.8, 1, 0]], fov: 42 },
      { t: 15.2, move: "over", join: "cut", on: karna, to: krishna, high: 1.5, side: [-0.98, -0.88], reach: [2.7, 2.3], rise: 0.25, fov: [34, 29] },
      { t: ANSWER + 0.7, move: "push", join: "cut", on: krishna, high: 1.55, angle: [-0.55, -0.4], reach: [3, 2.1], ease: "soft", hand: 0.1 },
      { t: 20.3, move: "push", on: arjuna, angle: [-0.7, -0.5], reach: [3.6, 2.6], ease: "soft" },
      { t: SENT + 0.1, move: "arrow", join: "cut", on: last, hand: 0.5 },
      { t: HIT - 0.32, move: "push", join: "cut", on: karna, high: 1.3, angle: [0.75, 0.5], reach: [3.8, 2.9], ease: "out", hand: 0.2 },
      { t: 24.6, move: "crane", on: [2, 1.4, 0], world: true, angle: [0.1, -0.05], reach: [9, 20], rise: [1, 9], fov: 50, ease: "soft", hand: 0.1 },
    ]);
  },
};
