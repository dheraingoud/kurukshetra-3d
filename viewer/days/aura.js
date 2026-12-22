// Power that surrounds a hero while he fights: Bhima's dusty whirling wind and Krishna's golden glow.
// createAura(renderer, root, hero, kind) returns update(dt); hero.power (0..1) sets the strength live.
import * as THREE from "three";
import { createPuffs } from "./puffs.js";

const KINDS = {
  wind: { bands: 7, inks: ["#ecd2a4", "#a37a4c"], low: 0.1, tall: 2.3, wide: [0.75, 1.5], rate: 5.5, add: false, alpha: 0.5 },
  gold: { bands: 4, inks: ["#fff0b8", "#ffb02e"], low: 0.05, tall: 2.2, wide: [0.55, 0.8], rate: 2.2, add: true, alpha: 0.75 },
};

function whirl(spec) {
  const steps = 60, along = [], edge = [], id = [], index = [];
  for (let b = 0; b < spec.bands; b++) {
    for (let i = 0; i <= steps; i++) for (const e of [-1, 1]) along.push(i / steps), edge.push(e), id.push(b);
    for (let i = 0; i < steps; i++) { const a = (b * (steps + 1) + i) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(along.length * 3), 3));
  for (const [name, list] of Object.entries({ along, edge, id })) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, 1));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: spec.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uHot: { value: new THREE.Color(spec.inks[0]) }, uCold: { value: new THREE.Color(spec.inks[1]) } },
    vertexShader: `
      attribute float along, edge, id; uniform float uTime, uPower; varying vec3 vAt;
      void main() {
        float seed = fract(id * 0.618), turn = along * (3.4 + seed * 2.0) + id * 2.4 + uTime * ${spec.rate.toFixed(1)} * (0.7 + 0.6 * seed);
        float climb = fract(seed + uTime * (0.12 + 0.1 * seed)), high = ${spec.low.toFixed(2)} + ${spec.tall.toFixed(2)} * climb + along * 0.45;
        float reach = mix(${spec.wide[0].toFixed(2)}, ${spec.wide[1].toFixed(2)}, seed) * (0.75 + 0.35 * high / 2.3) * (0.8 + 0.4 * uPower);
        vec3 p = vec3(cos(turn) * reach, high + edge * ${spec.add ? "0.03" : "0.16"} * (0.4 + seed), sin(turn) * reach);
        vAt = vec3(along, edge, id + climb);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uHot, uCold; uniform float uTime, uPower; varying vec3 vAt;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float climb = fract(vAt.z), streak = noise(vec2(vAt.x * 9.0 - uTime * 3.0, vAt.y * 3.5 + floor(vAt.z) * 9.0));
        float show = ${spec.add ? "exp(-vAt.y * vAt.y * 5.0)" : "smoothstep(0.35, 0.85, streak) * (1.0 - vAt.y * vAt.y)"} * smoothstep(0.0, 0.35, vAt.x) * smoothstep(1.0, 0.6, vAt.x) * smoothstep(0.0, 0.15, climb) * smoothstep(1.0, 0.7, climb);
        gl_FragColor = vec4(mix(uCold, uHot, streak), show * uPower * ${spec.alpha.toFixed(2)});
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

function halo() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uPower: { value: 0 } },
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy; p.z -= 0.55; gl_Position = projectionMatrix * p; }",
    fragmentShader: `
      uniform float uTime, uPower; varying vec2 vAt;
      void main() {
        float r = length(vAt), a = atan(vAt.y, vAt.x);
        float rays = pow(0.5 + 0.5 * sin(a * 9.0 + uTime * 0.5), 3.0) * 0.6 + pow(0.5 + 0.5 * sin(a * 14.0 - uTime * 0.8), 4.0) * 0.5;
        float glow = exp(-r * 3.4) * 0.75 + exp(-r * 2.6) * rays * 0.55;
        gl_FragColor = vec4(mix(vec3(1.0, 0.42, 0.04), vec3(1.0, 0.86, 0.45), exp(-r * 3.0)), glow * smoothstep(1.0, 0.55, r) * uPower * (0.92 + 0.08 * sin(uTime * 5.0)));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.position.y = 1.35;
  return mesh;
}

export function createAura(renderer, root, hero, kind) {
  const spec = KINDS[kind], group = new THREE.Group(), band = whirl(spec), parts = [band];
  if (kind === "gold") parts.push(halo());
  group.add(...parts);
  root.add(group);
  const low = createPuffs(renderer, kind === "wind" ? { kind: "dust", spread: [0.9, 0.1, 0.9], rate: 34, size: 1.5, alpha: 0.2, wind: [1.5, 0.3, 0] } : { kind: "gold", spread: [0.6, 0.9, 0.6], rate: 46, wind: [0, 0.35, 0] });
  const rate = low.rate, spot = new THREE.Vector3();
  root.add(low.mesh);
  hero.power ??= kind === "wind" ? 0.5 : 0.6;
  let now = 0;
  return (dt) => {
    now += (hero.power - now) * (1 - Math.exp(-dt * 5));
    root.worldToLocal(hero.bones.hips.getWorldPosition(spot));
    group.position.set(spot.x, spot.y - 1, spot.z);
    low.at.set(spot.x, spot.y - (kind === "wind" ? 0.85 : 0.1), spot.z);
    low.rate = rate * now;
    low.update(dt);
    for (const { material } of parts) {
      material.uniforms.uTime.value += dt;
      material.uniforms.uPower.value = now;
    }
  };
}
