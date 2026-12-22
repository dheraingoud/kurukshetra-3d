// Day 9: under a gathering storm the chariots charge and trade arrows; then Krishna leaps down and runs at Bhishma with a chariot wheel raised, until Arjuna clings to his feet.
// Art: assets/day1-9.png, frame 8.
import { createPoser, looseWheel, strew } from "../mace.js";
import { aimAt, beats, createShawl, createShots, ease, glide, pose, steer, stride } from "../props.js";

const SIZE = 0.62, RIM = 0.85 * SIZE, STEP = 0.98, LEAP = 5.3;
const FROM = [-3.6, 0.9], TO = [2.9, 1.1], CLING = 18;
const KNEEL = { thigh_L: [-0.12, 0, 0.08], shin_L: [1.66, 0, 0], foot_L: [0.8, 0, 0], thigh_R: [-0.12, 0, -0.08], shin_R: [1.66, 0, 0], foot_R: [0.8, 0, 0] };

export default {
  title: "Krishna breaks his vow",
  line: "He swore he would lift no weapon in this war. Then he saw Arjuna failing.",
  mood: "smoke",
  length: 27.5,
  cues: [6.7, 10.4, 17.4],
  frames: [null, null, null],
  async build(stage) {
    const { THREE, root } = stage, vec = (...a) => new THREE.Vector3(...a), up = vec(0, 1, 0);
    const storm = { top: "#262b38", low: "#8a7468", sun: "#ffcf9a", at: [-0.45, 0.4, 0.62], power: 2.7, fill: 0.85, cloud: 1, glow: 0.7, fog: [16, 95], wind: 0.75, rain: 0.2, mist: 0.15 };
    const golden = { top: "#4a3a52", low: "#f0a352", sun: "#ffc566", at: [-0.5, 0.26, 0.6], power: 4, fill: 1.1, cloud: 0.85, glow: 1.7, fog: [20, 105], wind: 0.5, rain: 0, mist: 0.1 };
    stage.mood("smoke", storm);
    const car = await stage.chariot({ owner: "arjuna", driver: "krishna" }), reins = root.parent.children[root.parent.children.indexOf(root) + 1].children.slice();
    const rival = await stage.chariot({ owner: "bhishma" }), wheel = await looseWheel(stage), shawl = createShawl(THREE);
    const krishna = car.driver, arjuna = (await stage.hero("arjuna", { parent: car.archer, clip: "ride" })).element("lightning"), bhishma = (await stage.hero("bhishma", { parent: rival.archer, clip: "ride" })).element("water");
    krishna.element("gold");
    krishna.power = 0;
    wheel.scale.setScalar(SIZE);
    root.add(wheel, shawl.cloth, strew(THREE, { count: 90, at: [0, 0], spread: [15, 9], keep: (p) => Math.abs(p.z - 1) > 1.4 && !(p.z > 2 && Math.abs(p.x) < 5) && p.z > -1 }));
    const chase = glide(THREE, [[-31, -15], [-24, -7.5], [-14, -6], [-4.6, -2.6]], 5.8), lead = glide(THREE, [[34, -7], [27, -10.5], [19.5, -6], [11.3, -2]], 5.8);
    stage.army({ x: 1, z: -14, cols: 22, rows: 6, cloth: "#31518a", foe: "#7a1f18", flags: 6, mode: "fight" });
    stage.army({ x: 24, z: 10, cols: 11, rows: 5, turn: -1.4, cloth: "#7a1f18", foe: "#31518a", flags: 3, mode: "fight" });
    stage.army({ x: -18.5, z: 9, cols: 10, rows: 6, turn: 1.4, cloth: "#31518a", foe: "#7a1f18", flags: 4, mode: "fight" });
    stage.puffs({ kind: "ember", at: [0, 0.8, -1], spread: [9, 1.2, 5], rate: 22 });
    const dust = stage.puffs({ kind: "dust", at: [0, 0.1, 0], spread: [0.3, 0.05, 0.3], rate: 4, size: 1, alpha: 0.2 }), wake = stage.puffs({ kind: "dust", at: [0, 0.2, 0], spread: [0.8, 0.1, 0.8], rate: 4, size: 1.8, alpha: 0.2 });
    const bolts = createShots(stage, 6, "#6fb4ff", { long: 6, wide: 0.07, opacity: 0.85 }), waves = createShots(stage, 12, "#4fb4e8", { long: 3.2, wide: 0.03, opacity: 0.6 });
    const run = createPoser(THREE, krishna, root), plea = createPoser(THREE, arjuna, arjuna.root), homage = createPoser(THREE, bhishma, bhishma.root);
    krishna.play("hold", { fade: 0 });
    arjuna.play("ride", { fade: 0 }).feel("grief", 0.6);
    bhishma.play("ride", { fade: 0 }).feel("resolve");
    krishna.feel("resolve", 0.7);

    const way = vec(TO[0] - FROM[0], 0, TO[1] - FROM[1]), length = way.length(), heading = Math.atan2(way.x, way.z), front = way.normalize(), left = vec().crossVectors(up, front);
    const pathAt = (d, side = 0, y = 0) => vec(FROM[0], y, FROM[1]).addScaledVector(front, d).addScaledVector(left, side);
    const lift0 = vec();
    const story = beats([
      [0.85, () => arjuna.play("shoot", { fade: 0.3 })],
      [1.8, () => bhishma.play("shoot", { fade: 0.3 })],
      [3.2, () => bolts.fire(arjuna.at("hand_L"), lead(3.6).add(vec(-3.5, 0.2, 2)), { long: 0.4, high: 0.3, blast: { size: 1.6, kind: "lightning" } })],
      [3.4, () => arjuna.play("ride", { fade: 0.5 }).feel("resolve")],
      [4.15, () => { for (let i = 0; i < 12; i++) waves.fire(bhishma.at("hand_L"), chase(4.8).add(vec(Math.random() * 3 - 1.5, 0.3 + Math.random() * 1.4, -2 - Math.random() * 2.4)), { long: 0.55 + Math.random() * 0.2, high: 0.8, wait: Math.random() * 0.2, blast: i % 5 === 1 && { size: 1.3, kind: "water" } }); }],
      [4.75, () => (arjuna.show("bow", false).show("arrow", false).play("stand", { fade: 0.5 }).feel("pain"), krishna.feel("anger"))],
      [LEAP, () => (arjuna.feel("fear"), bhishma.play("stand", { fade: 0.8 }).show("arrow", false).feel("awe"))],
      [8.7, () => stage.mood("sunset", golden, 2.6)],
      [15, () => bhishma.show("bow", false).feel("awe", 0.8)],
      [16.9, () => (krishna.feel("anger", 0.6), arjuna.feel("grief"))],
      [CLING, () => {
        clinging = true;
        root.attach(arjuna.root);
        arjuna.root.position.copy(pathAt(length - 0.78, 0.05, -0.4));
        arjuna.root.rotation.set(0, heading, 0);
        arjuna.show("quiver_arrows", false).feel("grief");
      }],
      [20.4, () => (krishna.feel("serene"), arjuna.feel("awe", 0.7))],
      [21.4, () => bhishma.feel("serene")],
    ]);
    let clock = 0, leapt = false, clinging = false, landed = false, stopped = false;
    stage.each((dt, time) => {
      clock += dt;
      steer(car, chase, time);
      steer(rival, lead, time);
      wake.at.copy(car.root.position).setY(0.2);
      wake.rate = Math.min(36, car.speed * 5);
      bolts.update(dt);
      waves.update(dt);
      story(time);
      if (!clinging) aimAt(arjuna, car, leapt ? krishna.root.position : rival.root.position, dt, { reach: 0.8 });
      aimAt(bhishma, rival, leapt ? krishna.root.position : car.root.position, dt, { reach: 0.8 });
      const hit = ease(time, 4.7, 4.95) * (1 - ease(time, 5.1, 6.4));
      if (!leapt) arjuna.bend("spine", -0.22 * hit, 0, 0).bend("chest", -0.12 * hit, 0.2 * hit, 0).bend("head", -0.12 * hit, 0, 0);
      if (time > LEAP && !leapt) {
        leapt = true;
        root.attach(krishna.root);
        lift0.copy(krishna.root.position);
        reins.forEach((o) => (o.visible = false));
        krishna.play("hold", { fade: 0.2 });
      }
      wheel.visible = shawl.cloth.visible = leapt;
      if (!leapt) return;
      const now = time - LEAP, jump = THREE.MathUtils.clamp(now / 0.95, 0, 1);
      if (jump >= 1 && !landed) {
        landed = true;
        stage.blast({ at: [FROM[0], 0.1, FROM[1]], size: 0.7, kind: "gold" });
      }
      const go = THREE.MathUtils.clamp((now - 9) / 2.6, 0, 1), d = length * THREE.MathUtils.lerp(go, go * go * (3 - 2 * go), 0.7);
      const moving = ease(now, 9, 9.5) * (1 - ease(now, 11.2, 11.8)), lift = ease(now, 1.1, 2.9), yield_ = ease(now, 14.6, 17), breath = Math.sin(clock * 3) * 0.008;
      krishna.power = lift * (1 - 0.6 * yield_);
      const feet = stride(d, STEP), stand = [[0.24, 0.16], [-0.3, -0.16]], bob = Math.abs(Math.sin((d / STEP) * Math.PI)) * 0.06, crouch = 0.22 * ease(now, 0.6, 1) * (1 - ease(now, 1.2, 2.2));
      const ground = pathAt(d, 0, -0.12 * (1 - moving) + 0.06 * yield_ + (bob - 0.1) * moving + breath - crouch);
      krishna.root.position.copy(lift0).lerp(ground, THREE.MathUtils.smoothstep(jump, 0, 1)).addScaledVector(up, 1.7 * jump * (1 - jump));
      krishna.root.rotation.set(0, THREE.MathUtils.lerp(car.root.rotation.y, heading, jump), 0);
      krishna.bend("hips", 0.06 + 0.1 * moving + crouch, 0, 0).bend("spine", 0.1 * moving + 0.05 + crouch, -0.12, 0).bend("chest", 0.04 - 0.06 * lift, 0.2 * lift, -0.06 * lift).bend("neck", -0.06, 0.06, 0).bend("head", -0.1 + 0.16 * yield_, 0.1, 0);
      run.keep();
      for (const [i, side] of ["L", "R"].entries()) {
        const still = stand[i], foot = feet[i], along = THREE.MathUtils.lerp(d + still[0], foot.along, moving), step = pathAt(along, still[1] * (1 - 0.35 * moving), 0.09 + foot.lift * moving);
        step.add(krishna.root.position).sub(ground).setY(Math.max(step.y, krishna.root.position.y + 0.12));
        run.step(side, step, i ? -0.3 * (1 - moving) : 0.15, front.clone().addScaledVector(left, i ? -0.25 : 0.25).setY(0.1), foot.pitch * moving);
      }
      const sway = Math.sin((d / STEP) * Math.PI) * 0.04 * moving, low = pathAt(d + 0.3, -0.62, 0.62), high = pathAt(d + 0.04 + sway, -0.3, 1.93 + bob * moving - 0.16 * yield_ + breath), fist = low.lerp(high, lift);
      const axle = vec(0.4, 0.25 + 0.12 * lift, 0.88).normalize(), hang = up.clone().addScaledVector(axle, -axle.y).applyAxisAngle(axle, 0.5 - 0.35 * lift).normalize(), tangent = vec().crossVectors(axle, hang);
      wheel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(axle, hang, tangent));
      run.grip("R", fist, tangent.clone().multiplyScalar(tangent.dot(front) > 0 ? 1 : -1), left.clone().multiplyScalar(-1).addScaledVector(up, -0.3).addScaledVector(front, 0.25));
      const swing = Math.sin((d / STEP) * Math.PI) * 0.12 * moving;
      run.palm("L", pathAt(d + 0.34 + swing, 0.52, 1.28 + swing * 0.4 - 0.22 * yield_), front.clone().addScaledVector(up, 0.25).addScaledVector(left, 0.25), up.clone().addScaledVector(front, -0.4), left.clone().addScaledVector(up, -0.7).addScaledVector(front, -0.4), 0.2);
      run.ease(ease(now, 0.55, 1.05));
      if (now > 0.95) wheel.position.copy(krishna.at("grip_R")).addScaledVector(hang, RIM);
      else wheel.position.copy(low).addScaledVector(hang, RIM);
      shawl.update(clock, krishna.at("clavicle_L").addScaledVector(front, -0.08).addScaledVector(left, 0.03).add(vec(0, 0.06, 0)), front.clone().multiplyScalar(-1).addScaledVector(up, 0.12).normalize(), left, 0.45 + 0.55 * moving);
      dust.at.copy(krishna.root.position).setY(0.1);
      dust.rate = 3 + 26 * moving;
      if (now > 11.5 && !stopped) {
        stopped = true;
        stage.blast({ at: [TO[0] + 0.4, 0.1, TO[1]], size: 0.7, kind: "dust" });
      }

      const cry = ease(now, 4.2, 5.4), sink = ease(now, 10, 13), sob = Math.sin(clock * 2.2) * 0.02, hunch = ease(now, 0.6, 2.4);
      arjuna.bend("spine", 0.12 * hunch - 0.22 * hit + 0.2 * cry - 0.08 * sink, 0, 0).bend("chest", 0.05 * hunch - 0.12 * hit + 0.08 * cry, 0.2 * hit, 0).bend("head", -0.12 * hit - 0.1 * cry + 0.2 * sink, 0, 0);
      plea.keep();
      plea.palm("R", vec(-0.26, 1.16 + 0.24 * cry - 0.2 * sink + sob, 0.3 + 0.32 * cry), vec(0.1, 0.12, 1), vec(0.35, 1, 0), vec(-0.7, -0.7, -0.2), 0.12);
      plea.palm("L", vec(0.26, 1.12 + 0.2 * cry - 0.2 * sink - sob, 0.3 + 0.36 * cry), vec(-0.1, 0.15, 1), vec(-0.35, 1, 0), vec(0.7, -0.7, -0.2), 0.12);
      plea.ease(ease(now, 1, 2.4));
      if (clinging) {
        plea.dropBow();
        pose(arjuna, { ...KNEEL, spine: [0.6 + sob, 0, 0], chest: [0.3 + sob, 0, 0], neck: [0.1, 0, 0], head: [0.2 - 0.5 * ease(now, 15.6, 17.4), 0, 0] });
        plea.palm("R", vec(-0.13, 0.66, 0.72), vec(0.25, -0.1, 1), vec(0.2, 1, 0), vec(-0.8, -0.3, 0), 0.4);
        plea.palm("L", vec(0.13, 0.7, 0.72), vec(-0.25, -0.1, 1), vec(-0.2, 1, 0), vec(0.8, -0.3, 0), 0.4);
      }
      const greet = ease(now, 12.1, 13.6);
      bhishma.bend("spine", 0.08 * greet, 0, 0).bend("neck", 0.05 * greet, 0, 0).bend("head", 0.12 * greet + 0.12 * ease(now, 15, 16.5), 0, 0);
      homage.keep();
      homage.palm("R", vec(-0.045, 1.27, 0.3), vec(0, 1, 0.3), vec(0, 0, -1), vec(-0.8, -0.6, 0), 0.05);
      homage.palm("L", vec(0.045, 1.27, 0.3), vec(0, 1, 0.3), vec(0, 0, -1), vec(0.8, -0.6, 0), 0.05);
      homage.ease(greet);
    });
    stage.shots([
      { t: 0, move: "track", on: car, offset: [[-6.6, -5.2], [0.9, 1.4], [5.4, 3]], look: [0, 1.9, 0.8], fov: 50, hand: 0.6 },
      { t: 1.5, move: "hooves", join: "whip", on: rival, offset: [[2.2, 3], [0.5, 0.8], [8.8, 7.4]], look: [0, 1.6, 0] },
      { t: 2.6, move: "over", join: "whip", on: arjuna, to: bhishma, side: [0.4, 0.34], reach: [1.25, 1.05], fov: [50, 42] },
      { t: 3.6, move: "duel", join: "cut", on: car, to: rival, reach: [0.7, 0.6], rise: [0, 0.8], fov: 60, hand: 0.6 },
      { t: 4.7, move: "push", join: "whip", on: arjuna, high: 1.5, reach: [3, 2.3], angle: [-0.75, -0.65], rise: 0.05, fov: 32, hand: 0.7 },
      { t: LEAP, move: "orbit", join: "cut", on: krishna, high: 1.2, angle: [-1.1, -0.6], reach: [5, 3.8], rise: [-0.8, -0.4], fov: 44, hand: 0.3 },
      { t: 6.45, move: "push", on: krishna, high: 1.5, angle: [-0.65, -0.45], reach: [3.4, 2.3], rise: 0, fov: 33, hand: 0.15 },
      { t: 10.1, move: "push", join: "cut", on: arjuna, high: 1.5, angle: [0.6, 0.42], reach: [3.2, 2.4], rise: 0.05, fov: 32, hand: 0.15 },
      { t: 14.35, move: "track", join: "cut", on: krishna, world: true, offset: [[3.4, 3], [0.6, 0.8], [4.4, 4]], look: [0.2, 1.65, 0], fov: 46, hand: 0.8 },
      { t: 16.1, move: "over", join: "cut", on: krishna, to: bhishma, side: [1, 0.85], reach: [2.6, 2.4], rise: 0.1, fov: [44, 40], hand: 0.3 },
      { t: 17, move: "push", join: "cut", on: bhishma, high: 1.55, angle: [0.55, 0.42], reach: [3.1, 2.3], rise: 0.05, ease: "out", fov: 31, hand: 0.1 },
      { t: 21.5, move: "path", join: "cut", from: [[4.6, 1, 5], [4, 1.1, 4.4]], look: [[2.4, 1.15, 1.1], [2.35, 1.2, 1.1]], fov: 40, hand: 0.15 },
      { t: 24.2, move: "crane", on: [3.6, 1.4, 0], world: true, angle: [0.35, 0.1], reach: [5.4, 13], rise: [0.2, 4.2], ease: "soft", fov: [42, 48], hand: 0.15 },
    ]);
    stage.slow(LEAP + 0.05, 5.95, 0.3);
  },
};
