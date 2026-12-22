// Day 14: a chariot chase through a dust gale; Krishna veils the sun, the enemy rejoices, then the light breaks out and the arrow flies.
// Jayadratha has no model of his own: Karna's figure in dark metal, kept 16 m away on a plain car. Art: assets/day10-18.png, frame 4.
import { createGlow, createPoser, strew } from "../mace.js";
import { ease, facing, steady } from "../props.js";

const RADIUS = 21, SPEED = 7.2, SIDE = 12.2, LEAD = 0.8, CENTRE = [0, 0, -14], SUN = [5, 8.2, -59], SHOT = 16.55, RELEASE = SHOT + 2.35, LAND = RELEASE + 0.75;
const LOW = { top: "#54415e", low: "#f08a45", sun: "#ffa660", at: [0.08, 0.17, -0.98], power: 3, fill: 0.95, glow: 0.07, cloud: 0.9, fog: [11, 62], wind: 1, mist: 0.25 };
const VEILED = { top: "#141629", low: "#4a3348", sun: "#a58ab8", at: [0.08, 0.17, -0.98], power: 0.8, fill: 0.72, glow: 0.05, cloud: 1, fog: [12, 66], stars: 0.5, wind: 0.6, mist: 0.4 };
const BLAZE = { ...LOW, top: "#6d5a6c", low: "#ffad5a", sun: "#ffc27a", power: 4.2, fill: 1.05, glow: 0.12, cloud: 0.7, fog: [22, 120], wind: 0.45, mist: 0.1 };
const heading = (t) => Math.PI / 2 + (SPEED / RADIUS) * ((t < 1 ? (t * t) / 2 : t - 0.5) - SIDE);

export default {
  title: "Before the sun sets",
  line: "If Jayadratha lives past sunset, Arjuna has sworn to walk into the fire himself.",
  mood: "sunset",
  length: 25.5,
  cues: [1.2, 12.9],
  frames: [{ side: -0.5 }, { side: 0.45 }],
  async build(stage) {
    const { THREE, root } = stage, { smoothstep, smootherstep } = THREE.MathUtils, vec = (a) => new THREE.Vector3(...a);
    stage.mood("sunset", LOW);
    const track = (a, r = RADIUS) => vec([CENTRE[0] - Math.cos(a) * r, 0, CENTRE[2] + Math.sin(a) * r]);
    const [car, rival] = await Promise.all([stage.chariot({ driver: "krishna", owner: "arjuna" }), stage.chariot({ owner: "kaurava" })]);
    const arjuna = (await stage.hero("arjuna", { parent: car.archer, clip: "aim" })).element("lightning"), krishna = car.driver.element("gold");
    krishna.power = 0;
    createPoser(THREE, arjuna, root);
    const arm = createPoser(THREE, krishna, root);
    arjuna.play("aim", { fade: 0 }).feel("resolve");
    const prey = (await stage.hero("karna", { parent: rival.archer, clip: "ride" })).feel("fear");
    steady(prey).root.traverse((o) => o.isMesh && (o.material = o.material.clone()).color.multiplyScalar(0.45));

    const enemies = [stage.army({ x: 0, z: -41, cols: 20, rows: 3, cloth: "#4b2230", flags: 7 }), stage.army({ x: 31, z: -14, cols: 14, rows: 4, turn: -Math.PI / 2, cloth: "#59301f", flags: 4 }), stage.army({ x: -4, z: -18, cols: 12, rows: 4, gap: 1.5, cloth: "#4b2230", flags: 2, mode: "fight" }), stage.army({ x: -14, z: 19, cols: 9, rows: 4, turn: Math.PI - 0.3, cloth: "#59301f", flags: 3 })];
    stage.army({ x: -5, z: -9.5, cols: 12, rows: 4, gap: 1.5, turn: Math.PI, cloth: "#36546e", flags: 2, mode: "fight" });
    stage.army({ x: -31, z: -14, cols: 14, rows: 4, turn: Math.PI / 2, cloth: "#36546e", flags: 4 });
    root.add(strew(THREE, { count: 70, at: [0, -14], spread: [27, 25], keep: (p) => Math.abs(Math.hypot(p.x, p.z + 14) - RADIUS) > 3 && Math.hypot(p.x, p.z + 14) < 28 }));

    const sun = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uVeil: { value: 0 }, uFlare: { value: 0 }, uTime: { value: 0 } },
      vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        uniform float uVeil, uFlare, uTime; varying vec2 vAt;
        void main() {
          float r = length(vAt) / 0.27, a = atan(vAt.y, vAt.x);
          vec2 moon = vAt - vec2(0.66, 0.2) * (1.0 - uVeil);
          float m = length(moon) / 0.285, dark = smoothstep(1.0, 0.97, m) * smoothstep(0.0, 0.25, uVeil), disc = smoothstep(1.0, 0.97, r);
          float rays = 0.7 + 0.3 * sin(a * 9.0 + uTime * 0.6) * sin(a * 5.0 - uTime * 0.4), fade = smoothstep(1.0, 0.45, length(vAt));
          vec3 body = mix(vec3(1.0, 0.9, 0.55), vec3(1.0, 0.55, 0.2), smoothstep(-0.27, 0.27, -vAt.y)) + vec3(0.12, 0.3, 0.35) * uFlare;
          vec3 ink = body * disc * (1.0 - dark);
          float air = exp(-max(r - 1.0, 0.0) * 1.7) * fade * (1.0 - disc) * (1.0 - dark);
          ink += vec3(1.0, 0.5, 0.2) * air * mix(0.55, 0.32, uVeil) * mix(1.0, rays * 1.8, uVeil);
          ink += vec3(1.0, 0.72, 0.34) * smoothstep(0.075, 0.0, abs(m - 1.0)) * uVeil * (0.75 + 0.25 * sin(a * 24.0 + uTime * 5.0));
          ink += vec3(1.0, 0.74, 0.4) * exp(-r * 0.75) * fade * (0.45 + pow(abs(sin(a * 6.0 + uTime * 0.15)), 6.0) * smoothstep(0.95, 1.7, r)) * uFlare;
          float cover = max(disc, dark * smoothstep(0.35, 0.95, uVeil));
          gl_FragColor = vec4(ink, cover * 0.97);
          #include <colorspace_fragment>
        }`,
    }));
    sun.scale.setScalar(1.75);
    sun.renderOrder = -0.5;
    root.add(sun);

    const trail = stage.puffs({ kind: "dust", at: [0, 0.25, -34], spread: [0.9, 0.15, 0.9], rate: 20, size: 1.8, alpha: 0.16 });
    const wheels = stage.puffs({ kind: "dust", at: [0, 0.25, -34], spread: [0.9, 0.15, 0.9], rate: 20, size: 1.6, alpha: 0.18, wind: [-0.8, 0.3, 0.2] });
    stage.puffs({ kind: "smoke", at: [-24, 1, -38], spread: [1.5, 0.3, 1], rate: 7, size: 3, alpha: 0.36, wind: [0.7, 0.4, 0] });
    stage.puffs({ kind: "ember", at: [0, 1.4, -6], spread: [20, 1.4, 16], rate: 40 });
    stage.puffs({ kind: "dust", at: [0, 0.4, -16], spread: [22, 0.3, 16], rate: 10, size: 4, alpha: 0.09 });
    const gale = stage.puffs({ kind: "dust", at: [0, 1.6, -34], spread: [13, 1.8, 11], rate: 46, size: 4.5, alpha: 0.13, wind: [-6.5, 0.2, 0.6] });
    const face = new THREE.PointLight("#ffc79a", 6, 9, 1.3), hit = createGlow(THREE, "#a9d0ff");
    root.add(face, hit);

    let clock = 0, step = 0, shine = 0;
    stage.each((dt, now) => {
      clock += dt;
      const beat = now - 2.6, pace = SPEED * Math.min(1, now), a = heading(now), late = Math.max(0, now - LAND), slew = smoothstep(late, 0, 1.6), lead = a + LEAD - 0.12 * slew;
      car.speed = pace;
      rival.speed = pace * (1 - 0.4 * slew);
      car.root.position.copy(track(a));
      car.root.rotation.set(0, a, Math.sin(clock * 8) * 0.008);
      rival.root.position.copy(track(lead, RADIUS + 3 * slew));
      rival.root.rotation.set(0, lead - 0.5 * slew, 0.1 * slew);
      wheels.at.copy(car.root.position).setY(0.25);
      trail.at.copy(rival.root.position).setY(0.25);
      wheels.rate = trail.rate = 4 + pace * 8;
      gale.at.copy(car.root.position).setY(1.6);
      gale.rate = 46 - 34 * smoothstep(beat, 10.4, 13);
      const bearing = facing(car.root.position, rival.root.position) - a, aiming = 1 - ease(beat, 6.2, 7.4) + ease(now, SHOT - 0.4, SHOT + 0.8);
      if (now < LAND) arjuna.root.rotation.y = THREE.MathUtils.clamp(Math.atan2(Math.sin(bearing), Math.cos(bearing)), -0.7, 0.7) * aiming;
      if (step === 0 && beat > 6.4) step = arjuna.play("ride", { fade: 1.1 }).feel("grief") && 1;
      if (step === 1 && beat > 10.9) step = arjuna.feel("awe") && prey.feel("joy") && 2;
      if (step === 2 && now > SHOT) step = arjuna.show("arrow", true).play("shoot", { fade: 0.4 }).feel("fury") && prey.feel("fear") && 3;
      if (step === 3 && now > RELEASE) step = arjuna.show("arrow", false).play("shoot", { at: 2.7, fade: 0 }) && 4;
      if (step === 4 && now > LAND + 1.2) step = arjuna.play("ride", { fade: 1 }).feel("calm") && krishna.feel("serene") && 5;
      const fell = ease(late, 0, 1.3), glance = 0.5 + 0.5 * Math.sin(now * 1.1), boast = ease(beat, 7.4, 8.4) * (1 - ease(beat, 10.8, 11.6));
      prey.root.position.y = -0.25 * fell;
      prey.bend("spine", 0.45 * fell - 0.1 * boast, 0, 0.1 * fell).bend("chest", 0.35 * fell - 0.08 * boast, 0.5 * glance * (1 - fell), 0).bend("head", 0.5 * fell - 0.2 * boast, 0.7 * glance * (1 - fell), 0);
      krishna.power = 0.75 * ease(beat, 9.6, 10.8) * (1 - ease(beat, 15, 17));

      sun.position.copy(car.root.position).add(vec(SUN));
      sun.lookAt(root.localToWorld(car.root.position.clone().setY(3)));
      const veil = smootherstep(beat, 6, 8.8) * (1 - smootherstep(beat, 10.4, 11.9)), flare = smoothstep(beat, 10.7, 11.8) * (0.75 + 0.25 * Math.sin(clock * 1.3)) * (1 - 0.45 * smoothstep(beat, 13, 15.5));
      Object.assign(sun.material.uniforms.uVeil, { value: veil });
      sun.material.uniforms.uFlare.value = flare;
      sun.material.uniforms.uTime.value = clock;
      face.position.copy(car.root.position).add(vec([1.6, 3, 2.9]));
      face.intensity = 15 - 7 * veil + 5 * flare;

      const grief = smootherstep(beat, 6.6, 8.4) * (1 - smootherstep(beat, 10.9, 12));
      arjuna.bend("head", 0.5 * grief, 0, 0).bend("chest", 0.16 * grief + Math.sin(clock * 2.2) * 0.012, 0, 0);
      const point = smootherstep(beat, 10.2, 11.1) * (1 - smootherstep(beat, 14, 15.2));
      krishna.bend("head", 0, -0.75 * smoothstep(beat, 9.5, 10.3) * (1 - smoothstep(beat, 12, 13)), 0).bend("chest", 0, -0.2 * point, 0);
      if (point > 0) {
        arm.keep();
        const goal = krishna.at("upperarm_L"), way = vec(SUN).normalize().add(vec([0, 0.6, 0])).normalize();
        arm.palm("L", goal.addScaledVector(way, 0.52), way, vec([0.4, 0.7, 0.8]), vec([0.3, -1, -0.3]), 0.12);
        arm.ease(point);
      }
      const joy = smoothstep(beat, 7.6, 8.6) * (1 - smoothstep(beat, 10.8, 11.6));
      enemies.forEach((e) => (e.cheer = joy));

      if (now > LAND && !shine) {
        shine = 1;
        hit.position.copy(rival.root.position).setY(2.6);
        stage.blast({ at: hit.position.toArray(), size: 2, kind: "lightning" });
        stage.blast({ at: [hit.position.x, 0.1, hit.position.z], size: 1.4, kind: "dust" });
      }
      const age = Math.max(0, now - LAND);
      hit.material.opacity = shine ? Math.exp(-age * 1.5) : 0;
      hit.scale.setScalar(2 + 5 * (1 - Math.exp(-age * 4)));
    });

    const bolt = stage.arrow({ from: arjuna, to: prey, start: RELEASE, seconds: LAND - RELEASE, kind: "lightning", arc: 0.35 });
    stage.shots([
      { t: 0, move: "path", on: car, from: [[-4, 1, 7.5], [-5, 1.2, 8]], look: [[-1.5, 2, 0], [0, 2.2, 0]], fov: 46 },
      { t: 6.1, move: "track", on: car, offset: [[-4.8, -3.9], [1.1, 1.4], [3.4, -1.6]], look: [0, 1.7, 0.8], ease: "soft" },
      { t: 7.6, move: "wheel", join: "whip", on: car, offset: [[-2.3, -2.1], [0.5, 0.42], [-1.6, 0.1]], look: [-0.6, 0.95, 4.4], hand: 0.7 },
      { t: 8.9, move: "hooves", join: "whip", on: car, offset: [[-1.6, 1.3], [0.42, 0.6], [8.6, 7.4]], hand: 0.6 },
      { t: 10, move: "push", join: "cut", on: prey, angle: [-0.6, -0.4], reach: [5.6, 4.4], fov: 38 },
      { t: 11.3, move: "path", on: car, from: [[3, 1.3, 9], [2.6, 1.4, 8.4]], look: [[1, 3, -3], [1.2, 3.1, -3]], fov: 48, hand: 0.1 },
      { t: 17.4, move: "over", on: arjuna, to: prey, side: [0.75, 0.6], rise: 0.35, ease: "soft" },
      { t: RELEASE + 0.1, move: "arrow", join: "cut", on: bolt, hand: 0.6 },
      { t: LAND - 0.12, move: "path", join: "cut", on: car, from: [[2.2, 3.2, 8], [1.4, 3.8, 9]], look: [[-5.6, 2.4, -8], [-5, 2.4, -8]], fov: 48, hand: 0.6 },
      { t: LAND + 2, move: "crane", on: car, world: true, angle: [0.15, 0], reach: [9.5, 18], rise: [2.6, 8], high: 2.4, fov: [48, 52], ease: "soft", hand: 0.15 },
    ]);
    stage.slow(RELEASE + 0.05, RELEASE + 0.45, 0.25);
    this.beat = 0;
  },
  update(seconds, dt, stage) {
    if (this.beat === 0 && seconds > 8.6) stage.mood("sunset", VEILED, 3), (this.beat = 1);
    if (this.beat === 1 && seconds > 13) stage.mood("sunset", BLAZE, 1.4), (this.beat = 2);
  },
};
