// Day 12: in a dust gale King Bhagadatta hurls the weapon of Vishnu from his war elephant; Krishna rises before Arjuna and it becomes a garland on his chest.
// The stage has no Bhagadatta model, so Karna's figure is re-dressed in dark bronze and kept at a distance.
import { createElephant } from "../elephant.js";
import { createGlow, createPoser, createSparks } from "../mace.js";
import { aimAt, beats, createFallers, createGarland, createShots, createStreaks, ease, glide, steer, troops } from "../props.js";

const CAR = [-3.6, -0.6, 1.32], THROW = 4.2, HIT = 8.4;

export default {
  title: "The garland",
  line: "No shield in the world could stop that weapon. So Krishna stood up in its way.",
  mood: "dust",
  length: 20,
  cues: [1, 11],
  frames: [null, { size: "bust", side: -0.35 }],
  async build(stage) {
    const { THREE, root } = stage, vec = (...a) => new THREE.Vector3(...a), up = vec(0, 1, 0);
    const gale = { top: "#6e4d33", low: "#c2925f", sun: "#ffd7a0", at: [0.5, 0.45, 0.7], power: 3, fill: 0.75, cloud: 1, glow: 0.6, fog: [9, 58], wind: 1, grass: 0.6 };
    stage.mood("dust", gale);
    const car = await stage.chariot({ owner: "arjuna", driver: "krishna", x: CAR[0], z: CAR[1], turn: CAR[2] }), reins = root.parent.children[root.parent.children.indexOf(root) + 1].children.slice(), race = glide(THREE, [[-29, -17], [-19, -11.5], [-10.5, -3.6], [CAR[0], CAR[1]]], 4.6);
    const krishna = car.driver, arjuna = (await stage.hero("arjuna", { parent: car.archer, clip: "ride" })).element("lightning");
    krishna.element("gold");
    krishna.power = 0;
    const garland = createGarland(stage, krishna), rise = createPoser(THREE, krishna, krishna.root), soldiers = await troops();
    const beast = createElephant(THREE), king = await stage.hero("karna", { parent: beast.root });
    beast.root.rotation.y = -1.5;
    root.add(beast.root);
    king.show("bow", false).show("arrow", false).show("quiver", false);
    king.root.traverse((o) => o.isMesh && (o.material = o.material.clone()).color.set("#8c8478"));
    king.root.position.set(0, 2.62, 1.02);
    const rider = createPoser(THREE, king, king.root);

    const weapon = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: "#ffc24a", metalness: 0.8, roughness: 0.25, emissive: "#ff9a1a", emissiveIntensity: 0.9 });
    weapon.add(new THREE.Mesh(new THREE.LatheGeometry([[0.001, -0.6], [0.03, -0.56], [0.018, -0.5], [0.018, 0.35], [0.034, 0.38], [0.02, 0.43], [0.05, 0.5], [0.075, 0.6], [0.035, 0.78], [0.001, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 20), gold));
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.017, 10, 28, 3.7), gold);
    hook.position.set(0.11, 0.42, 0);
    weapon.add(hook);
    const tail = createStreaks(THREE, 3, "#ffc65a", { long: 6, wide: 0.034, opacity: 0.7 }), halo = createGlow(THREE, "#ffb84a"), light = new THREE.PointLight("#ffc56a", 0, 14, 1.5), burst = createGlow(THREE, "#ffdc8a"), sparks = createSparks(THREE);
    root.add(weapon, tail.mesh, halo, light, burst, sparks.mesh);
    const motes = stage.puffs({ kind: "gold", at: [0, -5, 0], spread: [0.12, 0.12, 0.12], rate: 0, size: 0.07, prewarm: 0 });
    const petals = stage.puffs({ kind: "gold", at: [0, -5, 0], spread: [1.1, 1, 1], rate: 0, size: 0.08, prewarm: 0 });

    const foes = [
      stage.army({ x: 2, z: -12, cols: 25, rows: 5, cloth: "#4b2a5a", foe: "#c9b27a", flags: 6, mode: "fight" }),
      stage.army({ x: 24, z: 0, cols: 13, rows: 6, turn: -1.5, cloth: "#4b2a5a", flags: 4 }),
      stage.army({ x: -13.5, z: 13, cols: 10, rows: 5, turn: 2.6, cloth: "#c9b27a", flags: 3 }),
      stage.army({ x: 15, z: 17, cols: 8, rows: 4, turn: 2.8, cloth: "#c9b27a", foe: "#4b2a5a", flags: 2, mode: "fight" }),
    ];
    const swept = createFallers(root, soldiers, Array.from({ length: 12 }, (_, i) => ({ x: 9.4 + (i % 4) * 0.7 + Math.random() * 0.4, z: -2 + Math.floor(i / 4) * 2 + Math.random() * 0.6, turn: 1.57, dye: "#c9b27a" })), vec(13.6, 0, 0.2));
    const bolts = createShots(stage, 1, "#6fb4ff", { long: 6, wide: 0.07, opacity: 0.85 });
    stage.puffs({ kind: "dust", at: [2, 0.4, -5], spread: [15, 0.5, 3], rate: 22, size: 4, alpha: 0.1, wind: [-4, 0.1, 0.4] });
    stage.puffs({ kind: "dust", at: [2, 1.2, 5], spread: [16, 1, 2], rate: 14, size: 3.4, alpha: 0.07, wind: [-6, 0.1, 0.3] });
    const trample = stage.puffs({ kind: "dust", at: [8, 0.2, 0], spread: [1.2, 0.1, 1.2], rate: 8, size: 1.6, alpha: 0.16 });

    const flight = { way: vec(-1, 0, 0), point: () => weapon.position.clone() };
    arjuna.feel("resolve");
    krishna.feel("calm");
    king.feel("fury");
    const story = beats([
      [0.3, () => arjuna.play("shoot", { fade: 0.3 })],
      [1.5, () => stage.blast({ at: [11.4, 0.1, 0.4], size: 1.3, kind: "dust" })],
      [2.65, () => bolts.fire(arjuna.at("hand_L"), beast.root.position.clone().add(vec(-3, 0.3, 1.8)), { long: 0.4, high: 0.2, blast: { size: 1.4, kind: "lightning" } })],
      [3.1, () => arjuna.play("ride", { fade: 0.6 })],
      [THROW, () => (stage.shake(0.4), arjuna.feel("fear"))],
      [5.4, () => (reins.forEach((o) => (o.visible = false)), krishna.feel("serene"), king.feel("joy", 0.6))],
      [HIT, () => (arjuna.feel("awe"), king.feel("awe"))],
      [15.3, () => (krishna.feel("serene"), arjuna.feel("grief", 0.4))],
    ]);
    let clock = 0, walked = 0, struck = false, bright = 0;
    const from = vec();
    stage.each((dt, now) => {
      clock += dt;
      sparks.update(dt);
      bolts.update(dt);
      soldiers.tick(dt);
      swept(now - 1.5, dt, stage.pose(now));
      const breath = Math.sin(clock * 1.7), walk = now <= 0 ? 0.35 : 1.1 * (1 - ease(now, 2.6, 4));
      if (now > 0) walked += walk * dt;
      beast.root.position.set(14.6 - walked, 0, 0.2);
      steer(car, race, now);
      story(now);
      aimAt(arjuna, car, beast.root.position, dt);
      beast.raise = ease(now, 0.4, 2) * (1 - 0.7 * ease(now, 5, 7)) * (0.85 + 0.15 * Math.sin(clock * 5));
      beast.update(dt, now <= 0 ? 0 : walk);
      trample.at.copy(beast.root.position).setY(0.2);

      const wind = ease(now, 1.8, 3.6), cast = ease(now, THROW - 0.45, THROW + 0.12), after = ease(now, THROW + 0.6, THROW + 2);
      king.bend("thigh_L", -1.05, 0, 0.75).bend("thigh_R", -1.05, 0, -0.75).bend("shin_L", 0.95, 0, -0.25).bend("shin_R", 0.95, 0, 0.25);
      king.bend("spine", -0.08 * wind + 0.3 * cast - 0.15 * after, 0, 0).bend("chest", -0.1 * wind + 0.15 * cast, -0.45 * wind * (1 - cast) + 0.35 * cast, 0).bend("head", 0.1, 0, 0);
      const hold = vec(-0.32, 1.3, 0.2).lerp(vec(-0.42, 1.78, -0.28), wind).lerp(vec(-0.2, 1.5, 0.62), cast).lerp(vec(-0.28, 1.1, 0.3), after);
      rider.keep();
      rider.grip("R", hold, vec(0, 0.35 + 0.5 * (1 - wind), 1), vec(-0.9, 0.1, -0.3));
      rider.palm("L", vec(0.24, 0.98, 0.34), vec(-0.2, -0.3, 1), vec(-1, 0.2, 0), vec(0.9, -0.4, -0.2), 0.5);
      king.root.updateWorldMatrix(true, true);

      const lift = ease(now, 5.4, 7.4), calm = ease(now, 10, 12.4), recoil = now > HIT ? Math.exp(-(now - HIT) * 2.4) : 0;
      krishna.root.position.set(0.2 - 0.2 * lift, 0.42 * lift, -0.3 * lift);
      krishna.bend("spine", -0.05 * lift - 0.05 * recoil, 0, 0).bend("chest", -0.1 * lift + breath * 0.01 - 0.08 * recoil, 0, 0).bend("head", 0.06 * lift - 0.1 * (1 - calm) * lift + 0.1 * calm, 0.45 * calm, 0);
      rise.keep();
      const open = lift * (1 - calm);
      rise.palm("R", vec(-0.3 - 0.42 * open, 1.02 + 0.32 * open + 0.02 * breath * open, 0.24 + 0.05 * open), vec(-0.55 * open - 0.05, 0.25 * open - 0.5 * (1 - open), 0.7), vec(-0.1, 1, 0.1), vec(-0.5, -1, -0.3), 0.1);
      rise.palm("L", vec(0.3 + 0.42 * open, 1.02 + 0.32 * open - 0.02 * breath * open + 0.24 * calm, 0.24 + 0.05 * open + 0.06 * calm), vec(0.55 * open + 0.05, 0.25 * open + 0.9 * calm, 0.7 * (1 - calm) + 0.1), vec(-0.6 * calm + 0.1, 1 - calm, 0.1), vec(0.5, -1, -0.3), 0.1);
      rise.ease(lift);
      const awe = ease(now, 5.8, 8);
      arjuna.root.position.z = -0.12 * awe;
      arjuna.bend("spine", -0.06 * awe, 0, 0).bend("head", -0.08 * awe, 0.12 * awe, 0);

      const chest = krishna.at("chest").add(vec(Math.sin(car.root.rotation.y), 0.02, Math.cos(car.root.rotation.y)).multiplyScalar(0.3));
      const k = THREE.MathUtils.clamp((now - THROW) / (HIT - THROW), 0, 1), path = (n) => from.clone().lerp(chest, n).add(vec(0, Math.sin(n * Math.PI) * 0.9, 0));
      const hand = king.at("hand_R");
      if (k <= 0) from.copy(hand);
      const inHand = k <= 0, at = inHand ? hand : path(k ** 1.25), heading = inHand ? vec(-1, 0.35 + 0.5 * (1 - wind), 0) : path(Math.min(1, k ** 1.25 + 0.02)).sub(path(k ** 1.25 - 0.001));
      const alive = k < 1, power = inHand ? wind : 1;
      weapon.visible = alive;
      weapon.position.copy(at);
      weapon.quaternion.setFromUnitVectors(up, heading.normalize());
      if (!inHand) weapon.rotateY(clock * 9);
      for (let i = 0; i < 3; i++) {
        const curl = vec(0, Math.sin(clock * 9 + i * 2.1), Math.cos(clock * 9 + i * 2.1)).multiplyScalar(0.12);
        tail.set(i, at.clone().add(curl), heading, alive && !inHand ? Math.min(1, k * 7) * (1 - i * 0.15) : 0);
      }
      halo.position.copy(at);
      halo.material.opacity = alive ? 0.75 * power : 0;
      halo.scale.setScalar((0.9 + 0.12 * Math.sin(clock * 13)) * (0.6 + 1.3 * power));
      motes.at.copy(at);
      motes.rate = alive ? 20 * power + (inHand ? 0 : 70) : 0;
      if (!alive && !struck) {
        struck = true;
        bright = 1;
        sparks.burst(chest, 260, 4.2);
        stage.blast({ at: chest.toArray(), size: 1.2, kind: "gold" });
        stage.mood("dust", { ...gale, top: "#7f8f98", low: "#f3cf8a", sun: "#ffe6ad", power: 3.2, fill: 0.8, cloud: 0.7, glow: 1.3, fog: [16, 90], wind: 0.35 }, 4);
      }
      if (now < HIT) struck = false;
      bright *= Math.exp(-dt * 0.9);
      burst.position.copy(chest);
      burst.material.opacity = struck ? 0.85 * bright : 0;
      burst.scale.setScalar(1.5 + 5.5 * Math.sqrt(bright));
      light.position.copy(alive ? at : chest).add(vec(0.4, 0.2, 0.5));
      light.intensity = alive ? 9 * power : 2.5 + 30 * bright;
      petals.at.copy(chest);
      petals.rate = struck ? 12 + 60 * bright : 0;
      krishna.power = lift;
      garland.bloom(ease(now, HIT, HIT + 1.6));
      foes.forEach((f) => (f.cheer = 0.1 + 0.25 * wind * (1 - after)));
    });
    stage.shots([
      { t: 0, move: "track", on: car, offset: [[-6.4, -5], [0.9, 1.4], [5.6, 3.4]], look: [0, 1.9, 0.8], fov: 50, hand: 0.7 },
      { t: 1.35, move: "track", join: "whip", on: beast, offset: [[3.4, 2.6], [0.5, 0.7], [7.6, 6]], look: [0, 2.6, 0], fov: 60, hand: 0.9 },
      { t: 2.75, move: "push", join: "whip", on: king, high: 1.45, angle: [0.6, 0.4], reach: [5, 3], rise: [-0.6, -0.2], fov: 36, hand: 0.35 },
      { t: THROW + 0.12, move: "arrow", join: "cut", on: flight, reach: [1.6, 2.6], rise: 0.35, side: 0.5 },
      { t: 5.5, move: "orbit", join: "whip", on: krishna, high: 1.5, angle: [-0.95, -0.35], reach: [4.6, 3.6], rise: [-0.7, -0.1], fov: 40, hand: 0.25 },
      { t: 7.35, move: "arrow", join: "cut", on: flight, reach: [2.8, 1.7], rise: 0.3, side: 0.55, fov: [62, 48] },
      { t: HIT - 0.12, move: "orbit", join: "cut", on: krishna, high: 1.4, angle: [-0.75, -0.2], reach: [3.4, 2.9], rise: [-0.15, 0.1], fov: 36, hand: 0.1 },
      { t: 15.6, move: "crane", on: [2.6, 2, -0.2], world: true, angle: [-0.15, 0.2], reach: [8.5, 16], rise: [0.4, 4.6], ease: "soft", fov: [40, 50], hand: 0.15 },
    ]);
    stage.slow(HIT - 0.1, HIT + 0.75, 0.25);
  },
};
