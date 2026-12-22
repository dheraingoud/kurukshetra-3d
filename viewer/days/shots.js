// Action-film camera: a shot list of named moves, joined by glide, whip pan or cut, that follow live heroes and chariots. See SHOTLIST.md.
// createShots(THREE, stage) -> { set(list), at(seconds, end), arrow({ from, to, start, seconds, kind }) }; places are stage-local, subjects are heroes, chariots or points.
import { createWake } from "../arrow_fx.js";

const JOIN = { glide: 0.95, whip: 0.32, cut: 0 };
const GLOW = { lightning: "#5aa8ff", water: "#6fd0ff", fire: "#ff7a1c", astra: "#ffd25e", green: "#7dff6a", plain: "#fff0cf" };

export function createShots(THREE, stage) {
  const { lerp, clamp, smoothstep, smootherstep } = THREE.MathUtils, up = new THREE.Vector3(0, 1, 0), v = (...a) => new THREE.Vector3(...a), arrows = [];
  let list = [];

  function spot(subject, high) {
    if (Array.isArray(subject)) return v(...subject);
    if (subject.isVector3) return subject.clone();
    if (subject.bones) return stage.local(subject.bones.chest.getWorldPosition(v())).add(v(0, (high ?? 1.35) - 1.35, 0));
    if (subject.place) return subject.place.clone();
    const root = subject.root ?? subject;
    return stage.local(root.getWorldPosition(v())).add(v(0, high ?? 1.7, 0));
  }

  function heading(subject) {
    const root = subject.root ?? subject;
    if (!root.isObject3D) return 0;
    const ahead = v(0, 0, 1).transformDirection(root.matrixWorld), here = stage.root.rotation.y;
    return Math.atan2(ahead.x, ahead.z) - here;
  }

  const around = (centre, angle, reach, rise) => centre.clone().add(v(Math.sin(angle) * reach, rise, Math.cos(angle) * reach));
  const span = (range, k) => (Array.isArray(range) ? lerp(range[0], range[1], k) : range);
  const face = (s) => (s.world ? 0 : heading(s.on));

  const MOVES = {
    orbit: (s, k) => { const c = spot(s.on, s.high); return { position: around(c, face(s) + span(s.angle ?? [0.6, -0.6], k), span(s.reach ?? 4, k), span(s.rise ?? 0.3, k)), look: c, fov: span(s.fov ?? 36, k) }; },
    push: (s, k) => { const c = spot(s.on, s.high), reach = span(s.reach ?? [6, 2.4], k); return { position: around(c, face(s) + span(s.angle ?? 0.35, k), reach, span(s.rise ?? 0.15, k)), look: c, fov: s.vertigo ? THREE.MathUtils.radToDeg(2 * Math.atan(s.vertigo / reach)) : span(s.fov ?? 34, k) }; },
    crane: (s, k) => { const c = spot(s.on, s.high); return { position: around(c, face(s) + span(s.angle ?? 0.5, k), span(s.reach ?? [5, 13], k), span(s.rise ?? [0.2, 9], k)), look: c, fov: span(s.fov ?? 44, k) }; },
    track: (s, k) => {
      const c = spot(s.on, 0), turn = face(s), [side, rise, along] = [0, 1, 2].map((i) => span((s.offset ?? [[4.5, 3.6], 1.3, [2, -1]])[i], k));
      return { position: c.clone().add(v(side, rise, along).applyAxisAngle(up, turn)), look: c.clone().add(v(...(s.look ?? [0, 1.6, 0.6])).applyAxisAngle(up, turn)), fov: span(s.fov ?? 48, k) };
    },
    wheel: (s, k) => MOVES.track({ offset: [[2.3, 2.0], [0.5, 0.42], [-1.5, 0.2]], look: [0.7, 0.85, 4.4], fov: 62, ...s }, k),
    hooves: (s, k) => MOVES.track({ offset: [[1.6, -1.2], [0.42, 0.6], [8.6, 7.4]], look: [0, 1.5, 0], fov: 56, ...s }, k),
    over: (s, k) => {
      const a = spot(s.on, s.high ?? 1.62), b = spot(s.to), line = b.clone().sub(a).setY(0).normalize(), side = v().crossVectors(line, up).multiplyScalar(span(s.side ?? [0.62, 0.45], k));
      return { position: a.clone().addScaledVector(line, -span(s.reach ?? [1.7, 1.35], k)).add(side).add(v(0, span(s.rise ?? 0.28, k), 0)), look: b, fov: span(s.fov ?? [40, 34], k) };
    },
    duel: (s, k) => {
      const a = spot(s.on), b = spot(s.to), mid = a.clone().lerp(b, 0.5), line = b.clone().sub(a).setY(0), gap = Math.max(3, line.length()), side = v().crossVectors(line.normalize(), up);
      return { position: mid.clone().addScaledVector(side, (s.flip ? -1 : 1) * gap * span(s.reach ?? [0.95, 0.72], k)).addScaledVector(line, gap * span(s.slide ?? [-0.18, 0.18], k)).add(v(0, span(s.rise ?? [0.1, 0.5], k), 0)), look: mid, fov: span(s.fov ?? 48, k) };
    },
    arrow: (s, k, now) => {
      const a = s.on, back = a.way.clone().multiplyScalar(-span(s.reach ?? [0.75, 1.25], k)), side = v().crossVectors(a.way, up).normalize().multiplyScalar(s.side ?? 0.24), here = a.point(now);
      return { position: here.clone().add(back).add(side).add(v(0, s.rise ?? 0.16, 0)), look: here.clone().addScaledVector(a.way, 6), fov: span(s.fov ?? [58, 74], k), roll: 0.12 * Math.sin(k * 5) };
    },
    path: (s, k) => {
      const curve = (key) => new THREE.CatmullRomCurve3(s[key].map((p, i) => v(...p).addScalar(i * 1e-5)), false, "centripetal").getPoint(k), ride = s.on ? spot(s.on, 0) : v();
      return { position: curve("from").add(ride), look: curve("look").add(ride), fov: span(s.fov ?? 42, k) };
    },
  };

  const EASES = { out: (k) => 1 - (1 - k) ** 2.4, in: (k) => k ** 2.2, soft: (k) => smootherstep(k, 0, 1), even: (k) => k };

  function film(i, seconds, end) {
    const shot = list[i], last = list[i + 1]?.t ?? end, k = clamp((seconds - shot.t) / Math.max(0.01, last - shot.t), 0, 1);
    return { roll: 0, ...MOVES[shot.move](shot, EASES[shot.ease ?? "even"](k), seconds), hand: shot.hand ?? 0.35, ...(shot.roll !== undefined && { roll: span(shot.roll, k) }) };
  }

  return {
    get ready() { return list.length > 0; },
    set(shots) { list = shots; },
    at(seconds, end) {
      const i = Math.max(0, list.findLastIndex((s) => s.t <= seconds)), now = film(i, seconds, end), join = list[i].join ?? "glide", since = seconds - list[i].t;
      if (i && since < JOIN[join]) {
        const before = film(i - 1, seconds, end), k = join === "whip" ? smoothstep(since, 0, JOIN.whip) : smootherstep(since, 0, JOIN.glide);
        const from = before.look.clone().sub(before.position), to = now.look.clone().sub(now.position);
        const way = from.clone().normalize().lerp(to.clone().normalize(), k).normalize().multiplyScalar(lerp(from.length(), to.length(), k));
        now.position.lerpVectors(before.position, now.position, k);
        now.look.copy(now.position).add(way);
        now.fov = lerp(before.fov, now.fov, k) + (join === "whip" ? 16 * Math.sin(Math.PI * k) : 0);
        now.roll = lerp(before.roll, now.roll, k) + (join === "whip" ? 0.14 * Math.sin(Math.PI * k) : 0);
      }
      stage.root.localToWorld(now.position);
      stage.root.localToWorld(now.look);
      return now;
    },
    arrow({ from, to, start, seconds = 1.6, kind = "plain", arc = 0.6 }) {
      const ink = new THREE.Color(GLOW[kind]), body = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: "#5a3420", roughness: 0.6 }), steel = new THREE.MeshStandardMaterial({ color: "#d9dde2", metalness: 0.9, roughness: 0.25, emissive: ink, emissiveIntensity: 0.7 }), quill = new THREE.MeshStandardMaterial({ color: "#f3efe4", side: THREE.DoubleSide });
      body.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.86, 8).rotateX(Math.PI / 2), wood), new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.09, 4).rotateX(Math.PI / 2).translate(0, 0, 0.47), steel));
      for (let i = 0; i < 3; i++) body.add(new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.15).rotateX(Math.PI / 2).translate(0.024, 0, -0.33).rotateZ((i * Math.PI * 2) / 3), quill));
      const wakes = [0, 1, 2].map((i) => new THREE.Mesh(new THREE.PlaneGeometry(0.16 + 0.1 * i, 1, 1, 24).rotateX(Math.PI / 2).translate(0, 0, -0.5).rotateZ((i * Math.PI) / 3), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uInk: { value: ink }, uTime: { value: 0 } },
        vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform vec3 uInk; uniform float uTime; varying vec2 vAt; void main() { float mid = abs(vAt.x - 0.5) * 2.0, along = vAt.y, wave = 0.65 + 0.35 * sin(along * 26.0 + uTime * 34.0 + mid * 4.0); float glow = (exp(-mid * mid * 9.0) * wave + exp(-mid * mid * 90.0)) * pow(along, 1.7); gl_FragColor = vec4(mix(uInk, vec3(1.0), exp(-mid * mid * 60.0) * 0.7), glow * 0.8); \n#include <colorspace_fragment>\n }",
      })));
      if (kind === "plain") body.add(...wakes);
      const wake = kind !== "plain" && createWake(stage.root, kind), tail = v(), tip = v(), origin = v();
      body.traverse((o) => (o.frustumCulled = false));
      body.visible = false;
      stage.root.add(body);
      let a = null, b = null, sent = false, landed = false;
      const flight = {
        way: v(0, 0, 1), place: v(),
        point(now) {
          if (!a || now < start) a = from.bones?.hand_L ? stage.local(from.bones.hand_L.getWorldPosition(v())) : spot(from);
          b = spot(to);
          const k = clamp((now - start) / seconds, 0, 1);
          flight.way.copy(b).sub(a).add(v(0, arc * 4 * (1 - 2 * k), 0)).normalize();
          return flight.place.copy(a).lerp(b, k).add(v(0, arc * 4 * k * (1 - k), 0));
        },
      };
      stage.each((dt, now) => {
        body.visible = now >= start && now < start + seconds;
        body.position.copy(flight.point(now));
        if (body.visible && !sent) sent = true, stage.sound("whoosh", body.position, 1.2);
        if (now >= start + seconds && sent && !landed) landed = true, stage.sound("thunk", body.position, 1.2);
        body.lookAt(stage.root.localToWorld(body.position.clone().add(flight.way)));
        body.updateMatrixWorld(true);
        body.children.slice(0, 5).forEach((o) => (o.rotation.z += dt * 14));
        if (wake) {
          stage.root.localToWorld(origin.copy(a));
          body.localToWorld(tail.set(0, 0, -0.4));
          body.localToWorld(tip.set(0, 0, 0.5));
          wake(dt, origin, tail, tip, body.visible);
        }
        wakes.forEach((w) => { w.material.uniforms.uTime.value = now; w.scale.z = Math.min(2.2, 0.2 + Math.max(0, now - start) * 9); });
      });
      arrows.push(flight);
      return flight;
    },
  };
}
