// Day 15: Drona lays down his bow and lets his spirit rise in golden light; his son charges in and looses the green Narayanastra into the clouds.
// Art: assets/day10-18.png, frame 5.
import { createGlow, createPoser, createRain, createTornFlag, follow, strew } from "../mace.js";
import { ease as ramp, facing, steady } from "../props.js";

const STAND = { sink: 0, bow: 0.12, L: [0.13, 0.09, 0.05], R: [-0.13, 0.09, 0.02], heel: 0, open: 0, bowAt: [0.4, 0.86, 0.16], bowUp: [0.06, 1, 0.05], left: [0.4, 0.86, 0.16], right: [-0.36, 0.8, 0.12], point: [0, -1, 0.15], thumb: [0.2, 0, 1], pray: 0 };
const LOWER = { ...STAND, sink: 0.4, bow: 0.34, L: [0.14, 0.09, 0.2], R: [-0.13, 0.14, -0.38], heel: 0.9, bowAt: [0.52, 0.3, 0.42], bowUp: [0.35, 0.18, 1], left: [0.52, 0.3, 0.42], right: [-0.3, 0.66, 0.28], point: [0.1, -0.6, 1] };
const LAID = { ...LOWER, sink: 0.62, bow: 0.42, L: [0.12, 0.12, -0.3], R: [-0.12, 0.12, -0.32], heel: 1.5, bowAt: [0.56, 0.06, 0.4], bowUp: [0.3, 0, 1], left: [0.52, 0.17, 0.42], right: [-0.15, 0.55, 0.3], point: [0.2, -0.3, 1], open: 1 };
const PRAY = { ...LAID, sink: 0.64, bow: 0.2, left: [0.022, 0.72, 0.24], right: [-0.022, 0.72, 0.24], point: [0, 1, 0.35], thumb: [0, 0.35, -1], pray: 1 };
const KEYS = [{ t: 0, ...STAND }, { t: 2.4, ...STAND, bow: 0.3 }, { t: 4.6, ...LOWER }, { t: 6.2, ...LAID }, { t: 6.6, ...LAID }, { t: 8.4, ...PRAY }, { t: 23, ...PRAY, bow: 0.1 }];

const SHOT = 17.2, RELEASE = SHOT + 2.35, BURST = RELEASE + 1.4, SKY = [-3, 13, -12], ROAD = { from: 38, to: 8.6, z: -4.6, start: 9.9, stop: 15.1 };
const DAWN = { top: "#5f7078", low: "#a9b0b0", sun: "#ffe6c8", at: [0.5, 0.5, 0.7], power: 1.9, fill: 0.62, glow: 0.25, cloud: 1, fog: [9, 46], mist: 1, wind: 0.15 };
const BLESSED = { ...DAWN, top: "#77766a", low: "#c9ab7c", sun: "#ffe2a8", power: 2.4, fog: [11, 55], mist: 0.8 };
const GREEN = { ...DAWN, top: "#1c3a2c", low: "#6b8f6c", sun: "#d4ffbe", power: 1.9, glow: 0.7, fog: [12, 62], mist: 0.5, wind: 0.7 };

export default {
  title: "The teacher lays down his bow",
  line: "Told that his son is dead, Drona puts away his weapons and closes his eyes to the war.",
  mood: "smoke",
  length: 27,
  cues: [0.9, 8.7, 15.6],
  frames: [{ side: 0.4 }, null, null],
  async build(stage) {
    const { THREE, root } = stage, vec = (a) => new THREE.Vector3(...a), up = vec([0, 1, 0]);
    stage.mood("smoke", DAWN);
    const TURN = -0.22, turn = new THREE.Quaternion().setFromAxisAngle(up, TURN), world = (a) => vec(a).applyQuaternion(turn);
    const drona = await stage.hero("drona", { turn: TURN, clip: "stand" });
    drona.show("arrow", false).show("quiver", false);
    const poser = createPoser(THREE, drona, root);

    drona.feel("grief");
    await stage.chariot({ owner: "drona", x: -4.8, z: -5, turn: -1.05 });
    stage.army({ x: -14, z: -13, cols: 12, rows: 5, turn: 0.5, cloth: "#c8651a", flags: 3 });
    stage.army({ x: 0, z: -15, cols: 14, rows: 5, cloth: "#5c4638", flags: 3 });
    stage.army({ x: 16, z: -14, cols: 12, rows: 5, turn: -0.5, cloth: "#33557a", flags: 3 });
    stage.army({ x: 26, z: 4.5, cols: 8, rows: 5, turn: -Math.PI / 2, cloth: "#2f6a3f", flags: 2 });
    stage.army({ x: -10.6, z: 6.5, cols: 9, rows: 4, turn: 2.1, cloth: "#33557a", flags: 2 });
    stage.army({ x: 10.6, z: 6.5, cols: 8, rows: 4, turn: -2.1, cloth: "#c8651a", flags: 2 });
    root.add(strew(THREE, { count: 46, at: [0, -2], spread: [8, 5], keep: (p) => Math.hypot(p.x, p.z) > 1.8 && !(Math.abs(p.x) < 4.5 && p.z > 0) && Math.hypot(p.x + 6, p.z + 4) > 5 && !(p.x > 1 && Math.abs(p.z + 4.6) < 2) }));
    const flag = createTornFlag(THREE, "#6e2019", 3.6);
    flag.pole.position.set(1.4, -0.1, -7.6);
    flag.pole.rotation.set(0.05, -0.4, -0.16);
    root.add(flag.pole);

    stage.puffs({ kind: "smoke", at: [5.5, 0.6, -10], spread: [0.8, 0.2, 0.8], rate: 8, size: 2.6, alpha: 0.4, wind: [0.5, 0.3, 0] });
    stage.puffs({ kind: "fire", at: [5.5, 0.3, -10], spread: [0.7, 0.1, 0.5], rate: 60, size: 0.9, alpha: 0.5 });
    stage.puffs({ kind: "ember", at: [0, 0.6, -1], spread: [6, 0.8, 4], rate: 16 });
    stage.puffs({ kind: "dust", at: [0, 0.2, -5], spread: [12, 0.2, 5], rate: 10, size: 4, alpha: 0.09 });

    const motes = stage.puffs({ kind: "gold", at: [0, 0.7, -0.1], spread: [0.42, 0.6, 0.35], rate: 0, size: 0.06, wind: [0, 0.75, 0] });
    const halo = createGlow(THREE, "#ffc25a", [[0, 0.5], [0.3, 0.3], [0.62, 0.09], [1, 0]]), soul = createGlow(THREE, "#fff0c0", [[0, 1], [0.07, 0.95], [0.16, 0.35], [0.45, 0.08], [1, 0]]), lamp = new THREE.PointLight("#ffc56a", 0, 8, 1.5);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.75, 15, 40, 1, true).translate(0, 7.5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uLevel: { value: 0 } },
      vertexShader: "varying vec2 vUv; varying float vFace; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vFace = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }",
      fragmentShader: `
        uniform float uTime, uLevel; varying vec2 vUv; varying float vFace;
        void main() {
          float a = vUv.x * 6.28318, rays = 0.6 + 0.25 * sin(a * 7.0 + uTime * 0.7) + 0.2 * sin(a * 13.0 - uTime * 1.1 + vUv.y * 5.0);
          float reach = smoothstep(0.0, 0.05, vUv.y) * pow(1.0 - vUv.y, 1.6) * smoothstep(vUv.y - 0.2, vUv.y + 0.1, uLevel * 1.2);
          gl_FragColor = vec4(1.0, 0.76, 0.36, pow(vFace, 2.2) * rays * reach * uLevel * 0.42);
          #include <colorspace_fragment>
        }`,
    }));
    beam.position.z = -0.05;
    root.add(halo, soul, lamp, beam);

    const mount = await stage.chariot({ owner: "ashwatthama", x: ROAD.from, z: ROAD.z, turn: -Math.PI / 2 }), son = (await stage.hero("ashwatthama", { parent: mount.archer, clip: "ride" })).element("green").feel("grief");
    steady(son);
    son.root.rotation.order = "YXZ";
    const bolt = stage.arrow({ from: son, to: SKY, start: RELEASE, seconds: BURST - RELEASE, kind: "green", arc: 0.1 });
    const riders = await Promise.all(["pandava", "kaurava"].map((owner) => stage.chariot({ owner })));
    const wake = stage.puffs({ kind: "dust", at: [ROAD.from, 0.2, ROAD.z], spread: [0.8, 0.1, 1], rate: 0, size: 1.6, alpha: 0.16 });
    const rain = createRain(THREE, { hot: "#8dff6a", cold: "#0f9a38", count: 54 }), sky = new THREE.Vector3(...SKY), green = new THREE.PointLight("#7dff90", 0, 16, 1.3);
    root.add(rain.group, green);
    let clock = 0, drawn = false, sent = false, burst = false, strikes = 0, healed = false;
    stage.each((dt, now) => {
      clock += dt;
      const p = follow(THREE, KEYS, now), calm = THREE.MathUtils.smoothstep(now, 7, 10), breath = Math.sin(clock * (2.4 - calm)) * 0.012;
      const lit = THREE.MathUtils.smootherstep(now, 7.4, 10) * (1 - 0.6 * THREE.MathUtils.smoothstep(now, 14, 17)), gone = THREE.MathUtils.smootherstep(now, 9.8, 14.4);
      drona.root.position.y = breath * (1 - calm * 0.6) - p.sink;
      drona.bend("spine", p.bow * 0.35, 0, 0).bend("chest", p.bow * 0.35 + breath * 2, 0, 0).bend("head", p.bow, p.sink < 0.5 ? p.sink * 0.35 : (0.64 - p.sink) * 1.2, 0);
      drona.root.updateWorldMatrix(true, true);
      poser.step("L", world(p.L), 0.1 * (1 - p.heel / 1.5), world([0.16, 0, 1]), p.heel);
      poser.step("R", world(p.R), -0.1 * (1 - p.heel / 1.5), world([-0.16, 0, 1]), p.heel);
      const front = world([-0.2, 0, 1]).normalize(), bowUp = world(p.bowUp).normalize();
      if (p.sink > 0.45) front.set(0, -1, 0).lerp(world([-0.9, 0.35, 0.2]), 0.9).normalize();
      poser.carryBow(world(p.bowAt), bowUp, front.addScaledVector(bowUp, -front.dot(bowUp)).normalize());
      const ease = THREE.MathUtils.smootherstep(now, 6.1, 6.7);
      if (ease < 1) poser.grip("L", world(p.left), bowUp, world([0.8, -0.4, -0.6]));
      poser.keep();
      if (ease > 0) poser.palm("L", world([p.left[0], p.left[1], p.left[2]]), world(p.point), world(p.thumb), world([0.9, -0.7, -0.2]), 0.08);
      poser.ease(ease);
      poser.palm("R", world(p.right), world(p.point), world(p.thumb), world([-0.9, -0.7, -0.2]), 0.3 - 0.22 * p.pray);

      motes.rate = lit * 90;
      lamp.position.set(0, 1.5 + gone * 2, 0.7);
      lamp.intensity = lit * (5 + Math.sin(clock * 3) * 0.5) * (1 - gone * 0.55);
      halo.position.set(0, 0.95 + gone, -0.55);
      halo.scale.setScalar(2.2 + lit * 1.3 + Math.sin(clock * 1.7) * 0.08);
      halo.material.opacity = lit * 0.75 * (1 - gone * 0.6);
      soul.position.set(Math.sin(now * 0.9) * 0.12 * gone, 1.15 + gone * 11, 0);
      soul.scale.setScalar(0.5 + gone * 1.5);
      soul.material.opacity = THREE.MathUtils.smoothstep(now, 9.2, 10) * (1 - THREE.MathUtils.smoothstep(now, 14, 15.5));
      beam.material.uniforms.uTime.value = clock;
      beam.material.uniforms.uLevel.value = lit;
      flag.update(clock * 0.6);

      riders.forEach((car, i) => {
        const a = clock * 0.4 + i * 2.8;
        car.speed = 7.6;
        car.root.position.set(Math.sin(a) * 20, 0, -29 - Math.cos(a) * 7);
        car.root.rotation.y = Math.atan2(Math.cos(a) * 20, Math.sin(a) * 7);
      });
      if (now > 8.4 && !healed) {
        healed = true;
        drona.feel("serene");
      }
      const k = THREE.MathUtils.clamp((now - ROAD.start) / (ROAD.stop - ROAD.start), 0, 1), driven = k < 0.6 ? k / 0.8 : 1 - ((1 - k) ** 2) / 0.32;
      mount.speed = now < ROAD.start ? 0 : ((ROAD.from - ROAD.to) / (ROAD.stop - ROAD.start)) * Math.min(1.25, (1 - k) / 0.32);
      mount.root.position.set(ROAD.from + (ROAD.to - ROAD.from) * Math.min(1, driven), 0, ROAD.z);
      mount.root.rotation.set(0, -Math.PI / 2, 0);
      wake.at.copy(mount.root.position).setY(0.2);
      wake.rate = mount.speed * 6;
      const draw = ramp(now, SHOT - 0.2, SHOT + 1.6) * (1 - ramp(now, RELEASE + 1.4, RELEASE + 3)), aside = THREE.MathUtils.clamp(facing(mount.root.position, sky) + Math.PI / 2, -0.8, 0.8);
      son.root.rotation.set(-0.16 * draw, aside * draw, 0);
      const bowed = ramp(now, 13.6, 15) * (1 - ramp(now, 15.3, 16));
      son.bend("head", 0.3 * bowed - 0.25 * draw, 0.35 * (1 - draw) * ramp(now, 13.6, 15), 0).bend("chest", 0.1 * bowed - 0.2 * draw + Math.sin(clock * 2.6) * 0.014, 0, 0);
      if (now > SHOT && !drawn) {
        drawn = true;
        son.play("shoot", { fade: 0.5 });
      }
      if (now > RELEASE && !sent) {
        sent = true;
        son.show("arrow", false).play("shoot", { at: 2.7, fade: 0 }).feel("fury");
        stage.mood("smoke", GREEN, 2.2);
      }
      const flight = (now - RELEASE) / (BURST - RELEASE);
      green.position.copy(sent && !burst ? bolt.place : sky);
      if (flight >= 1 && !burst) {
        burst = true;
        son.play("ride", { fade: 0.8 });
        stage.blast({ at: SKY, size: 3, kind: "green" });
      }
      const age = Math.max(0, now - BURST);
      green.intensity = sent ? (!burst ? 14 : 60 * Math.exp(-age * 1.2)) : 0;
      rain.fall(burst ? sky : null, age);
      if (strikes < 6 && age > 1.9 + strikes * 0.42) {
        stage.blast({ at: [[-3, 0.2, -11], [4, 0.2, -11.5], [-10, 0.2, -11], [11, 0.2, -10.5], [0.5, 0.2, -10], [15, 0.2, -9]][strikes], size: 1.6, kind: "green" });
        strikes++;
      }
    });

    stage.slow(5.95, 6.4, 0.3);
    stage.slow(RELEASE + 0.05, RELEASE + 0.4, 0.25);
    stage.shots([
      { t: 0, move: "push", on: drona, angle: [0.7, 0.45], reach: [5.6, 3], ease: "soft", hand: 0.15 },
      { t: 4.5, move: "orbit", on: drona, high: 1.25, world: true, angle: [0.95, 0.15], reach: [3.6, 3.1], rise: [0.1, -0.1], ease: "soft", hand: 0.15 },
      { t: 7.5, move: "push", on: drona, high: 1.45, world: true, angle: [0.1, -0.25], reach: [3.4, 2.5], ease: "out", hand: 0.08 },
      { t: 10.6, move: "path", from: [[-1.2, 0.8, 4.6], [-0.6, 0.6, 6.4]], look: [[0.1, 1.2, 0], [0.2, 3.6, -1]], fov: 44, ease: "soft", hand: 0.1 },
      { t: 13.75, move: "hooves", join: "whip", on: mount, offset: [[1.9, 1], [0.5, 0.7], [8.8, 7.8]], hand: 0.7 },
      { t: 14.75, move: "push", join: "cut", on: son, high: 1.5, angle: [-0.75, -0.55], reach: [3.4, 2.2], hand: 0.4 },
      { t: 18.7, move: "orbit", join: "cut", on: son, angle: [1.75, 1.5], reach: [3.3, 2.9], rise: -0.25 },
      { t: RELEASE + 0.1, move: "arrow", join: "cut", on: bolt, hand: 0.5 },
      { t: BURST - 0.05, move: "path", join: "cut", from: [[1.6, 0.9, 7], [1, 1.2, 9]], look: [[-1.5, 8.5, -11], [0, 4.6, -10]], fov: 56, hand: 0.6 },
      { t: 23.6, move: "crane", on: [1, 2.4, -7], world: true, angle: [0.12, 0], reach: [16, 25], rise: [0, 8], fov: 54, ease: "soft", hand: 0.12 },
    ]);
    this.glow = false;
  },
  update(seconds, dt, stage) {
    if (seconds < 7 || this.glow) return;
    this.glow = true;
    stage.mood("smoke", BLESSED, 6);
  },
};
