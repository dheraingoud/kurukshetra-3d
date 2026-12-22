// Soft billboard particles for the day scenes: dust, smoke, fire, embers and golden motes.
// createPuffs(renderer, { kind, at, spread, rate, size, wind }) returns { mesh, update(dt), rate, at }.
import * as THREE from "three";

const KINDS = {
  dust: { inks: ["#d3a36c", "#a87b4d"], life: [2.5, 5], size: 2.6, rise: 0.25, grow: 1.6, alpha: 0.2, rate: 26 },
  smoke: { inks: ["#4a443f", "#17161a"], life: [4, 8], size: 2.4, rise: 1.7, grow: 2.6, alpha: 0.42, rate: 14 },
  mist: { inks: ["#e4e6e6", "#c9ced2"], life: [7, 12], size: 11, rise: 0.05, grow: 0.5, alpha: 0.14, rate: 8 },
  fire: { inks: ["#ffd36a", "#ff4a0a"], life: [0.4, 1], size: 0.8, rise: 2.1, grow: -0.7, alpha: 0.9, rate: 70, add: true },
  ember: { inks: ["#ffd98a", "#ff6a1a"], life: [1.5, 4], size: 0.055, rise: 1.1, grow: 0, alpha: 1, rate: 40, add: true, wild: 1 },
  gold: { inks: ["#fff3c2", "#ffb52e"], life: [1.5, 4], size: 0.07, rise: 0.5, grow: 0, alpha: 1, rate: 60, add: true, wild: 0.6 },
};

export function createPuffs(renderer, { kind = "dust", at = [0, 0, 0], spread = [1, 0.2, 1], rate, size, alpha, wind = [0.3, 0, 0], prewarm = 4 } = {}) {
  const spec = KINDS[kind], count = Math.ceil((rate ?? spec.rate) * spec.life[1]) + 8;
  const place = new Float32Array(count * 3), info = new Float32Array(count * 4), speed = new Float32Array(count * 3), life = new Float32Array(count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(place, 3));
  geometry.setAttribute("info", new THREE.BufferAttribute(info, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: spec.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uHot: { value: new THREE.Color(spec.inks[0]) }, uCold: { value: new THREE.Color(spec.inks[1]) }, uView: { value: 1 }, uAlpha: { value: alpha ?? spec.alpha }, uSoft: { value: spec.wild ? 1 : 0 } },
    vertexShader: "attribute vec4 info; uniform float uView; varying vec4 vInfo; void main() { vInfo = info; vec4 p = viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = info.x > 0.0 ? min(info.y * uView / -p.z, 900.0) : 0.0; }",
    fragmentShader: `
      uniform vec3 uHot, uCold; uniform float uAlpha, uSoft; varying vec4 vInfo;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r = length(p), age = 1.0 - vInfo.x;
        float body = mix(clamp((1.0 - r) * 1.3 - 0.55 + 0.75 * noise(p * 2.3 + vInfo.z * 40.0 + age * 1.5), 0.0, 1.0) * smoothstep(1.0, 0.55, r), exp(-r * r * 5.0) * (1.0 - r), uSoft);
        float show = body * uAlpha * smoothstep(0.0, 0.15, age) * smoothstep(0.0, 0.45, vInfo.x);
        if (show < 0.004) discard;
        gl_FragColor = vec4(mix(uHot, uCold, age), show);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Points(geometry, material);
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (_, __, camera) => (material.uniforms.uView.value = renderer.domElement.height * camera.projectionMatrix.elements[5] * 0.5);
  const puffs = { mesh, at: new THREE.Vector3(...at), rate: rate ?? spec.rate, update };
  let owed = 0, next = 0;

  function spawn() {
    const i = next++ % count, jitter = () => Math.random() * 2 - 1, wild = spec.wild ?? 0.25;
    [puffs.at.x, puffs.at.y, puffs.at.z].forEach((c, k) => {
      place[i * 3 + k] = c + jitter() * spread[k];
      speed[i * 3 + k] = wind[k] + jitter() * wild + (k === 1 ? spec.rise * (0.6 + Math.random() * 0.8) : 0);
    });
    life[i] = THREE.MathUtils.lerp(...spec.life, Math.random());
    info.set([1, (size ?? spec.size) * (0.6 + Math.random() * 0.8), Math.random(), 0], i * 4);
  }

  function update(dt) {
    for (owed += puffs.rate * dt; owed > 1; owed--) spawn();
    for (let i = 0; i < count; i++) {
      if (info[i * 4] <= 0) continue;
      info[i * 4] -= dt / life[i];
      info[i * 4 + 1] = Math.max(0, info[i * 4 + 1] * (1 + (spec.grow * dt) / life[i] / 1.6));
      for (let k = 0; k < 3; k++) place[i * 3 + k] += speed[i * 3 + k] * dt;
    }
    geometry.attributes.position.needsUpdate = geometry.attributes.info.needsUpdate = true;
  }
  for (let t = 0; t < prewarm; t += 0.1) update(0.1);
  return puffs;
}
