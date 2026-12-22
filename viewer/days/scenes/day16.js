// Day 16: battle by night; Karna vows with his burning bow raised and sets the sky aflame, then his chariot and Bhima's charge at each other.
// Bhima beats the burning arrow aside with his mace. Karna follows assets/karna.png; elephants from elephant.js.
import { createElephant } from "../elephant.js";
import { createGlow, createMace, createPoser, createRain, createSparks, follow } from "../mace.js";
import { ease } from "../props.js";

const FROM = -7.5, WALK = 5.4, PACE = 1.42, SHOT = 11.6, RELEASE = SHOT + 2.35, CHARGE = 14.6, LANE = -3.1, PASS = -6.3, PACE_CAR = 9, LOOSE = 18.6, STRIKE = LOOSE + 0.42;
const NIGHT = { top: "#070d1e", low: "#2b3149", sun: "#b4c6ff", at: [0.35, 0.7, 0.62], power: 1.9, fill: 0.62, glow: 0.5, cloud: 0.6, fog: [15, 82], stars: 1, mist: 0.35, wind: 0.35 };
const AFLAME = { ...NIGHT, top: "#1b1220", low: "#7a4328", sun: "#ffc08a", power: 2.4, fill: 0.75, glow: 0.7, cloud: 0.9 };
const READY = { grip: [-0.3, 1.42, 0.1], dir: [-0.45, 0.78, -0.4], twist: -0.4 }, GUARD = { grip: [-0.08, 1.42, 0.42], dir: [0.12, 0.72, 0.6], twist: 0.35 }, WIDE = { grip: [0.18, 1.3, 0.36], dir: [0.8, 0.25, 0.45], twist: 0.7 };
const SWINGS = [{ t: 0, ...READY }, { t: STRIKE - 0.45, ...READY }, { t: STRIKE, ...GUARD, strike: 1 }, { t: STRIKE + 0.35, ...WIDE }, { t: STRIKE + 1.6, ...READY }];
const FIRES = [[-7.5, -1.2, 1.2], [7.8, -1.6, 1.3], [-14, -8.6, 1.5], [13, -9, 1.5], [-7.6, 7.4, 1], [7.8, 8.2, 1]];
const DOWN = { point: [0.36, 0.95, 0.14], up: [0.04, 1, 0.1], hold: 0, heart: 0, head: 0 };
const RAISED = { point: [0.36, 1.98, 0.16], up: [-0.16, 1, 0.08], hold: 1, heart: 0, head: -0.26 };
const ARMS = [{ t: 0, ...DOWN }, { t: WALK, ...DOWN }, { t: WALK + 1.1, ...RAISED }, { t: 6.9, ...RAISED }, { t: 7.7, ...RAISED, heart: 1, head: -0.12 }, { t: 10.8, ...RAISED, heart: 1, head: -0.05 }, { t: 11.6, ...DOWN }];

function gait(gone, offset, stride) {
  const phase = gone / stride + offset, n = Math.floor(phase), k = phase - n, plant = (i) => (i - offset + 0.3) * stride;
  if (k < 0.6) return { z: plant(n), y: 0.09 + Math.max(0, k - 0.45) * 0.35, pitch: Math.max(0, k - 0.42) * 2.6 };
  const s = (k - 0.6) / 0.4, e = s * s * (3 - 2 * s);
  return { z: plant(n) + stride * e, y: 0.12 + Math.sin(s * Math.PI) * 0.09, pitch: 0.45 * (1 - e) - Math.sin(s * Math.PI) * 0.25 };
}

export default {
  title: "Karna takes command",
  line: "Night falls and nobody stops fighting. The son of the Sun leads them, for the one friend who stood by him.",
  mood: "night",
  length: 25,
  cues: [6.7],
  async build(stage) {
    const { THREE, root } = stage, { smoothstep, smootherstep, clamp } = THREE.MathUtils, vec = (a) => new THREE.Vector3(...a);
    stage.mood("night", NIGHT);
    const karna = (await stage.hero("karna", { z: FROM, clip: "stand" })).element("fire").feel("calm"), poser = createPoser(THREE, karna, root);
    const crowds = [stage.army({ x: 0, z: -16, cols: 22, rows: 4, gap: 1.2, cloth: "#9c2f18", flags: 8 }), stage.army({ x: -19, z: -14, cols: 10, rows: 5, turn: 0.6, cloth: "#d08a26", flags: 4 }), stage.army({ x: 19, z: -14, cols: 10, rows: 5, turn: -0.6, cloth: "#d08a26", flags: 4 }), stage.army({ x: -29, z: 5, cols: 8, rows: 4, turn: Math.PI / 2, cloth: "#9c2f18", flags: 3 })];
    for (const side of [-1, 1]) stage.army({ x: side * 13.4, z: 9.5, cols: 6, rows: 4, cloth: "#9c2f18", foe: "#23508f", flags: 2, mode: "fight" });
    const horde = stage.army({ x: 29, z: 5, cols: 8, rows: 4, turn: -Math.PI / 2, cloth: "#23508f", flags: 3 });
    const beasts = [[-8.6, -11.4, 0.4, 0], [8.8, -11.8, -0.42, 1.4]].map(([x, z, turn, late]) => {
      const beast = createElephant(THREE);
      beast.root.position.set(x, 0, z);
      beast.root.rotation.y = turn;
      root.add(beast.root);
      return { beast, late };
    });
    const [car, rival] = await Promise.all([stage.chariot({ owner: "karna", x: -40, z: LANE, turn: Math.PI / 2 }), stage.chariot({ owner: "bhima", x: 40, z: PASS, turn: -Math.PI / 2 })]);
    const rider = (await stage.hero("karna", { parent: car.archer, clip: "aim" })).element("fire").feel("fury");
    const bhima = (await stage.hero("bhima", { parent: rival.archer })).element("wind").feel("anger"), arms = createPoser(THREE, bhima, bhima.root), mace = createMace(THREE);
    bhima.root.add(mace);
    rider.root.visible = false;
    const dart = stage.arrow({ from: rider, to: bhima, start: LOOSE, seconds: STRIKE - LOOSE, kind: "fire", arc: 0.15 });
    stage.slow(LOOSE + 0.03, LOOSE + 0.33, 0.22);
    const lamps = FIRES.map(([x, z, size], n) => {
      for (let i = 0; i < 7; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1, 8), new THREE.MeshStandardMaterial({ color: "#1d1410", roughness: 1 }));
        log.rotation.set(1.2, i * 0.9, 0, "YXZ");
        log.position.set(x + Math.sin(i * 0.9) * 0.22, 0.14, z + Math.cos(i * 0.9) * 0.22);
        root.add(log);
      }
      stage.puffs({ kind: "fire", at: [x, 0.25, z], spread: [0.22 * size, 0.05, 0.22 * size], rate: 46, size: 0.6 * size, alpha: 0.5 });
      stage.puffs({ kind: "smoke", at: [x, 1.6, z], spread: [0.2, 0.2, 0.2], rate: 3, size: 1.4, alpha: 0.2 });
      if (n > 3) return null;
      const lamp = new THREE.PointLight("#ff8a35", 0, 13, 1.4);
      lamp.position.set(x, 1, z);
      root.add(lamp);
      return lamp;
    });
    const wake = [car, rival].map(() => stage.puffs({ kind: "dust", at: [0, 0.3, -40], spread: [0.8, 0.2, 0.9], rate: 0, size: 1.9, alpha: 0.18 }));
    const steps = stage.puffs({ kind: "dust", at: [0, 0.08, FROM], spread: [0.25, 0.03, 0.2], rate: 14, size: 0.7, alpha: 0.2 });
    stage.puffs({ kind: "dust", at: [0, 0.4, -10], spread: [16, 0.3, 4], rate: 10, size: 4, alpha: 0.08 });
    stage.puffs({ kind: "ember", at: [0, 1.6, -4], spread: [13, 1.6, 8], rate: 46 });

    const crown = createGlow(THREE, "#ffe9b0", [[0, 1], [0.05, 0.8], [0.18, 0.2], [0.6, 0.05], [1, 0]]), comet = createGlow(THREE, "#ff7a1c"), burst = createGlow(THREE, "#ff8a30"), flakes = createSparks(THREE), rays = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uLevel: { value: 0 } },
      vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        uniform float uTime, uLevel; varying vec2 vAt;
        void main() {
          float r = length(vAt), a = atan(vAt.y, vAt.x);
          float beam = pow(abs(sin(a * 8.0 + uTime * 0.12)), 14.0) + 0.6 * pow(abs(sin(a * 13.0 - uTime * 0.09)), 22.0);
          gl_FragColor = vec4(1.0, 0.72, 0.3, beam * smoothstep(1.0, 0.2, r) * smoothstep(0.05, 0.16, r) * uLevel * 0.06);
          #include <colorspace_fragment>
        }`,
    }));
    const fire = stage.puffs({ kind: "fire", at: [0, -5, 0], spread: [0.08, 0.08, 0.08], rate: 0, size: 0.9, wind: [0, -1.6, 0] }), sparks = stage.puffs({ kind: "ember", at: [0, -5, 0], spread: [0.2, 0.2, 0.2], rate: 0, size: 0.1 });
    root.add(crown, comet, burst, rays, flakes.mesh);

    const rain = createRain(THREE);
    root.add(rain.group);

    let clock = 0, shot = false, from = null, boom = false, loosed = false, sent = false, struck = false, vowed = false;
    stage.each((dt, now) => {
      clock += dt;
      flakes.update(dt);
      lamps.forEach((lamp, i) => lamp && (lamp.intensity = 13 + 4 * Math.sin(clock * 11 + i * 2) + 2.5 * Math.sin(clock * 23 + i)));
      if (!vowed && now > 11.3) {
        vowed = true;
        karna.feel("anger");
      }
      const time = Math.min(now, WALK), soft = 0.9, gone = PACE * (time - (time > WALK - soft ? (time - WALK + soft) ** 2 / (2 * soft) : 0)), total = PACE * (WALK - soft / 2);
      const z = FROM + gone, moving = smoothstep(now, 0, 0.5) * (1 - smoothstep(now, WALK - 0.9, WALK)), stride = 1.36;
      const p = follow(THREE, ARMS, now), breath = Math.sin(clock * 2.2) * 0.01, swing = Math.sin((gone / stride) * Math.PI * 2);
      const clip = smootherstep(now, SHOT - 0.1, SHOT + 0.5);
      if (now > SHOT && !shot) {
        shot = true;
        karna.play("shoot", { fade: 0.5 });
      }
      karna.root.position.set(0, -0.035 * moving * (1 + Math.cos((gone / stride) * Math.PI * 4)) * 0.5, z);
      karna.root.rotation.y = 0.24 * smootherstep(now, SHOT - 1, SHOT + 0.6);
      karna.bend("chest", breath - 0.05 * p.hold, 0.09 * swing * moving, 0).bend("spine", -0.03 * p.hold, -0.05 * swing * moving, 0).bend("head", p.head * (1 - clip), -0.05 * swing * moving, 0);
      if (clip < 1) {
        karna.root.updateWorldMatrix(true, true);
        poser.keep();
        const settle = smootherstep(now, WALK - 0.7, WALK + 0.1), home = FROM + total;
        for (const [side, offset, x] of [["L", 0, 0.12], ["R", 0.5, -0.12]]) {
          const f = gait(gone, offset, stride), rest = side === "L" ? 0.12 : -0.1;
          poser.step(side, vec([x * (1 + 0.35 * settle), THREE.MathUtils.lerp(f.y, 0.09, settle), THREE.MathUtils.lerp(FROM + f.z, home + rest, settle)]), 0.1 * Math.sign(x) * settle, vec([x * 0.6, 0, 1]), f.pitch * (1 - settle));
        }
        const at = vec(p.point).add(vec([0, breath, z])), up = vec(p.up).normalize();
        if (p.hold > 0.001) {
          const aim = vec([0.1, 0.1, 1]);
          poser.carryBow(at, up, aim.addScaledVector(up, -aim.dot(up)).normalize());
          poser.grip("L", at, up, vec([0.8, -0.6, -0.3]));
        } else poser.dropBow();
        const lazy = vec([-0.34, 0.82 + 0.03 * Math.abs(swing) * moving, 0.1 - 0.26 * swing * moving]), heart = vec([-0.1, 1.27 + breath, 0.27]);
        poser.palm("R", lazy.lerp(heart, p.heart).add(vec([0, 0, z])), vec([0.05, -1, 0.12 - 0.35 * swing * moving]).lerp(vec([1, 0.22, 0.06]), p.heart), vec([0.35, 0, 1]).lerp(vec([0, 1, 0.1]), p.heart), vec([-0.8, -0.35 - 0.3 * p.heart, -0.5]), 0.35 - 0.2 * p.heart);
        poser.ease(1 - clip);
      } else poser.dropBow();
      steps.at.set(0, 0.08, z);
      steps.rate = moving * 22;

      const glory = smoothstep(now, WALK + 0.5, WALK + 1.5) * (1 - smoothstep(now, 10.6, 11.6)), head = karna.at("head");
      crown.position.copy(head).add(vec([0.03, 0.24, 0.16]));
      crown.scale.setScalar(0.6 + 1.1 * glory + 0.1 * Math.sin(clock * 9));
      crown.material.opacity = 0.18 + 0.75 * glory;
      rays.position.copy(head).add(vec([0, 0.2, -0.6]));
      rays.material.uniforms.uTime.value = clock;
      rays.material.uniforms.uLevel.value = glory;
      const joy = 0.12 + 0.88 * smoothstep(now, 5.8, 6.4) * (1 - 0.75 * smoothstep(now, 6.9, 7.4)) + 0.7 * smoothstep(now, RELEASE + 0.6, RELEASE + 1.2);
      crowds.forEach((c) => (c.cheer = Math.min(1, joy)));
      crowds[3].march = horde.march = 1.2 * smoothstep(now, RELEASE + 1.2, RELEASE + 2.4) * (1 - smoothstep(now, 23, 24.5));
      beasts.forEach(({ beast, late }) => {
        beast.raise = smoothstep(now, 5.9 + late * 0.3, 7 + late * 0.3) * (1 - smoothstep(now, 9.4, 10.6)) + smoothstep(now, RELEASE + 0.5, RELEASE + 1.6);
        beast.update(dt, 0);
      });

      if (now > RELEASE && !from) {
        from = karna.at("arrow");
        stage.shake(0.4);
      }
      if (from) {
        const t = clamp((now - RELEASE) / 1.1, 0, 1), spot = from.clone().add(vec([0.9 * t, 5.6 * t - 1.3 * t * t, 1 - 9 * t * t]).add(vec([0, 0, -1 + t])));
        comet.position.copy(spot);
        fire.at.copy(spot);
        sparks.at.copy(spot);
        comet.material.opacity = t < 1 ? 1 : 0;
        comet.scale.setScalar(1.1);
        fire.rate = t < 1 ? 240 : 0;
        sparks.rate = t < 1 ? 120 : 0;
        if (t >= 1 && !boom) {
          boom = true;
          burst.position.copy(spot);
          flakes.burst(spot, 600, 9, [0, 0.3, 0.3]);
          stage.blast({ at: spot.toArray(), size: 2.4, kind: "fire" });
          stage.mood("night", AFLAME, 1.2);
        }
        const age = Math.max(0, now - RELEASE - 1.1);
        rain.fall(boom ? burst.position : null, age);
        burst.material.opacity = boom ? 0.8 * Math.exp(-age * 1.8) : 0;
        burst.scale.setScalar(1.5 + 5 * (1 - Math.exp(-age * 3)));
      } else comet.material.opacity = burst.material.opacity = 0;
      if (now > 15.8) {
        karna.root.position.y = -40;
        rider.root.visible = true;
      }
      const ran = Math.max(0, now - CHARGE), brake = clamp(now - 19.9, 0, 1.73), run = PACE_CAR * (ran < 1 ? (ran * ran) / 2 : ran - 0.5) - 2.6 * brake * brake - 9 * Math.max(0, now - 21.63), swerve = ease(now, STRIKE, STRIKE + 1.4);
      car.speed = rival.speed = Math.max(0, PACE_CAR * Math.min(1, ran) - 5.2 * brake);
      car.root.position.set(-40 + run, 0, LANE);
      car.root.rotation.set(0, Math.PI / 2, 0);
      rival.root.position.set(40 - run, 0, PASS - 0.9 * swerve);
      rival.root.rotation.set(0, 0.22 * swerve * (1 - ease(now, STRIKE + 1.2, STRIKE + 2.4)) - Math.PI / 2, 0.06 * Math.sin(swerve * Math.PI));
      [car, rival].forEach((c, i) => (wake[i].at.copy(c.root.position).setY(0.3), (wake[i].rate = c.speed * 6)));
      rider.root.rotation.y = now < LOOSE + 0.4 ? clamp(Math.atan2(PASS - LANE, 80 - 2 * run) * -1, 0, 0.6) : rider.root.rotation.y * Math.exp(-dt * 2);
      const m = follow(THREE, SWINGS, now), dir = vec(m.dir).normalize(), grip = vec(m.grip).setY(m.grip[1] + 0.012 * Math.sin(clock * 3));
      bhima.power = 0.5 + 0.5 * ease(now, STRIKE - 1, STRIKE);
      bhima.bend("spine", 0.06, m.twist * 0.45, 0).bend("chest", 0.05, m.twist * 0.5, 0).bend("head", 0, -m.twist * 0.8, 0);
      bhima.root.updateWorldMatrix(true, true);
      mace.position.copy(grip);
      mace.quaternion.setFromUnitVectors(vec([0, 1, 0]), dir);
      arms.grip("R", grip.clone().addScaledVector(dir, 0.13), dir, vec([-0.9, -0.55, -0.2]));
      arms.grip("L", grip.clone().addScaledVector(dir, -0.05), dir, vec([0.7, -1, 0.1]));
      if (now > LOOSE - 2.35 && !loosed) {
        loosed = true;
        rider.play("shoot", { fade: 0.3 });
      }
      if (now > LOOSE && !sent) {
        sent = true;
        rider.show("arrow", false).play("shoot", { at: 2.7, fade: 0 });
      }
      if (now > STRIKE && !struck) {
        struck = true;
        const at = stage.local(mace.localToWorld(vec([0, mace.userData.head, 0])));
        stage.sound("clang", at, 1.2);
        stage.blast({ at: at.toArray(), size: 1.5, kind: "fire" });
        stage.blast({ at: [at.x, 0.1, at.z + 0.6], size: 1.5, kind: "dust" });
        flakes.burst(at, 260, 6, [-0.6, 0.5, 0.3]);
        bhima.feel("fury");
      }
    });

    stage.shots([
      { t: 0, move: "path", from: [[8.2, 0.9, 1.6], [4.6, 0.7, 2.4], [1.2, 0.6, 2.6]], look: [[3, 1.4, -8], [0.6, 1.4, -6.5], [0, 1.4, -4.5]], fov: 40, ease: "out" },
      { t: 2.9, move: "push", on: karna, angle: [-0.4, -0.15], reach: [4.4, 3], rise: -0.5, ease: "soft" },
      { t: 5.2, move: "orbit", on: karna, angle: [0.7, -0.1], reach: [2.9, 2.6], rise: -0.3, high: 1.5 },
      { t: 11.8, move: "push", on: karna, angle: [0.55, 0.2], reach: [3.8, 3.1], rise: -0.45, high: 1.5 },
      { t: RELEASE + 0.05, move: "path", join: "whip", from: [[-1.2, 0.9, 4.6], [-1, 1.2, 6]], look: [[0.1, 3.4, -1.6], [0, 7.4, -3]], fov: 52, hand: 0.6 },
      { t: 16, move: "wheel", join: "whip", on: car, offset: [[-2.4, -2.1], [0.5, 0.42], [-1.5, 0.2]], look: [-0.6, 0.95, 4.4], hand: 0.8 },
      { t: 16.9, move: "hooves", join: "whip", on: rival, offset: [[1.6, -1], [0.5, 0.7], [8.8, 7.8]], look: [0, 1.9, 0], hand: 0.7 },
      { t: 17.7, move: "duel", join: "cut", on: car, to: rival, reach: [0.72, 0.7], rise: [-0.4, 0], fov: 50, hand: 0.5 },
      { t: LOOSE + 0.07, move: "arrow", join: "cut", on: dart, hand: 0.6 },
      { t: STRIKE - 0.03, move: "path", join: "cut", from: [[0.8, 1.7, 7.4], [-0.6, 1.9, 9]], look: [[3.2, 2.4, -5.5], [-2.4, 2.3, -5]], fov: 50, hand: 0.8 },
      { t: STRIKE + 1.1, move: "push", join: "whip", on: bhima, angle: [0.65, 0.4], reach: [5.4, 4.2], fov: 38, hand: 0.6 },
      { t: STRIKE + 2.7, move: "crane", on: [0, 1.4, -6], world: true, angle: [-0.08, 0.05], reach: [14, 26], rise: [1.6, 9], fov: 52, ease: "soft", hand: 0.15 },
    ]);
  },
};
