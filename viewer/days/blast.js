// Impacts for every crash, arrow strike and burst: flash, ground ring, sparks, flying clods and rolling dust, reused from a small pool.
// createBlasts({ scene, renderer }) -> { fire({ at: Vector3, size, kind }), update(dt) }; kinds dust, fire, gold, green, lightning, water.
import * as THREE from "three";

const KINDS = {
  dust: { hot: "#ffe2b0", spark: "#ffc070", cloud: ["#c79a66", "#7d5a3a"], flash: 0.35, sparks: 0.35, fall: 7 },
  fire: { hot: "#ffc04a", spark: "#ff7a1c", cloud: ["#6b3a1e", "#1d1816"], flash: 1.3, sparks: 1, fall: 3, flame: 1 },
  gold: { hot: "#ffe08a", spark: "#ffc53d", cloud: ["#d8b06a", "#8f6b3a"], flash: 1.2, sparks: 1, fall: 1 },
  green: { hot: "#b6ff9a", spark: "#7dff6a", cloud: ["#8fbf78", "#4a5a3c"], flash: 1.2, sparks: 1, fall: 1 },
  lightning: { hot: "#bfe0ff", spark: "#4f9dff", cloud: ["#8a8794", "#4c4650"], flash: 1.4, sparks: 0.9, fall: 5 },
  water: { hot: "#cfdadf", spark: "#8fa6b2", cloud: ["#98a5aa", "#636e74"], flash: 0.2, sparks: 0.8, fall: 9 },
};
const LIFE = 3.4, CLODS = 22;
const NOISE = "float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }";

function cloudOf(count, vertex, fragment, uniforms, add) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("seed", new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute vec4 seed; uniform float uAge, uSize, uView, uFall, uShare, uFlame; varying vec4 vSeed; varying float vLeft; void main() { vSeed = seed; vec3 p; float wide; ${vertex} vec4 eye = viewMatrix * modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * eye; gl_PointSize = vLeft > 0.0 ? min(wide * uView / -eye.z, 1100.0) : 0.0; }`,
    fragmentShader: `uniform vec3 uHot, uSpark, uNear, uLate; uniform float uAge, uFlame; varying vec4 vSeed; varying float vLeft; ${NOISE} void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q); ${fragment} \n#include <colorspace_fragment>\n }`,
  }));
  points.frustumCulled = false;
  return points;
}

function blast(renderer) {
  const color = () => ({ value: new THREE.Color() }), number = () => ({ value: 0 });
  const uniforms = { uAge: number(), uSize: number(), uView: number(), uFall: number(), uShare: number(), uFlame: number(), uHot: color(), uSpark: color(), uNear: color(), uLate: color() };
  const dust = cloudOf(46, `
    float a = seed.x * 6.283, out1 = 1.0 - exp(-uAge * (1.6 + seed.y * 1.6)), up = step(0.62, seed.z);
    p = vec3(cos(a), 0.0, sin(a)) * out1 * mix(1.5 + seed.y * 1.3, 0.5 * seed.y, up) * uSize;
    p.y = (0.22 + up * out1 * (0.9 + 1.7 * seed.w) + uAge * 0.16) * uSize;
    vLeft = 1.0 - uAge / (1.5 + 1.9 * seed.w);
    wide = uSize * (0.7 + 1.5 * out1 + 0.5 * seed.y);`, `
    float body = clamp((1.0 - r) * 1.4 - 0.6 + 0.85 * noise(q * 2.4 + vSeed.xy * 30.0 + uAge * 0.5), 0.0, 1.0) * smoothstep(1.0, 0.5, r);
    float heat = uFlame * smoothstep(0.55, 0.1, uAge) * step(0.3, vSeed.y);
    gl_FragColor = vec4(mix(mix(uNear, uLate, clamp(uAge * 0.8, 0.0, 1.0)), mix(uSpark, uHot, body) * 1.6, heat), body * mix(0.42, 0.85, heat) * smoothstep(0.0, 0.5, vLeft) * smoothstep(0.0, 0.05, uAge));`, uniforms, false);
  const sparks = cloudOf(130, `
    float a = seed.x * 6.283, tilt = 0.25 + seed.y * 1.2, power = (3.0 + 7.0 * seed.z * seed.z) * sqrt(uSize), slow = (1.0 - exp(-uAge * 2.2)) / 2.2;
    p = vec3(cos(a) * cos(tilt), sin(tilt), sin(a) * cos(tilt)) * power * slow - vec3(0.0, uFall * uAge * uAge * 0.5, 0.0);
    p.y = max(p.y + 0.15, 0.03);
    vLeft = (1.0 - uAge / (0.35 + 1.1 * seed.w)) * step(seed.y * 0.999, uShare);
    wide = (0.05 + 0.07 * seed.z) * sqrt(uSize) * (0.4 + 0.6 * vLeft);`, `
    float core = exp(-r * r * 14.0), rim = exp(-r * 3.2) * (1.0 - r);
    gl_FragColor = vec4(uHot * core * 1.6 + uSpark * rim * 1.3, (core + rim) * vLeft);`, uniforms, true);
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uHot, uSpark; uniform float uAge; varying vec2 vAt; ${NOISE} void main() { float r = length(vAt), front = 1.0 - exp(-uAge * 5.0), torn = noise(vAt * 9.0 + uAge); float band = smoothstep(front - 0.22, front - 0.02, r) * smoothstep(front, front - 0.03, r); gl_FragColor = vec4(mix(uSpark, uHot, band), band * (0.45 + 0.55 * torn) * smoothstep(0.55, 0.0, uAge) * 0.8); \n#include <colorspace_fragment>\n }`,
  }));
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * p; }",
    fragmentShader: "uniform vec3 uHot, uSpark; uniform float uAge; varying vec2 vAt; void main() { float r = length(vAt), a = atan(vAt.y, vAt.x), rays = 0.6 + 0.4 * sin(a * 7.0 + 1.3) * sin(a * 11.0); float glow = exp(-r * r * 26.0) * 1.4 + exp(-r * 4.2) * rays * (1.0 - r); gl_FragColor = vec4(mix(uSpark, uHot, exp(-r * 5.0)) * 1.3, max(glow, 0.0) * smoothstep(0.32, 0.0, uAge) * step(r, 1.0)); \n#include <colorspace_fragment>\n }",
  }));
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: "#6a4c30", roughness: 1 }), CLODS);
  clods.castShadow = true;
  [ring, flash, clods].forEach((o) => (o.frustumCulled = false));
  dust.onBeforeRender = (_, __, camera) => (uniforms.uView.value = renderer.domElement.height * camera.projectionMatrix.elements[5] * 0.5);
  sparks.onBeforeRender = dust.onBeforeRender;
  const root = new THREE.Group(), dummy = new THREE.Object3D();
  root.add(dust, sparks, ring, flash, clods);
  root.visible = false;
  ring.position.y = 0.06;
  let seeds = [];

  return {
    root, age: LIFE,
    start(at, size, kind) {
      const spec = KINDS[kind] ?? KINDS.dust;
      uniforms.uHot.value.set(spec.hot); uniforms.uSpark.value.set(spec.spark); uniforms.uNear.value.set(spec.cloud[0]); uniforms.uLate.value.set(spec.cloud[1]);
      Object.entries({ uSize: size, uFall: spec.fall, uShare: spec.sparks, uFlame: spec.flame ?? 0 }).forEach(([name, value]) => (uniforms[name].value = value));
      root.position.copy(at);
      ring.scale.setScalar(4.2 * size);
      ring.visible = at.y < 1.5;
      flash.scale.setScalar(2.6 * size * spec.flash);
      flash.position.y = 0.4 * size;
      seeds = Array.from({ length: CLODS }, () => ({ a: Math.random() * 6.3, v: (1 + Math.random() * 3.4) * Math.sqrt(size), up: (2.5 + Math.random() * 4.5) * Math.sqrt(size), s: (0.3 + Math.random() ** 2 * 1.5) * Math.min(size, 2), spin: Math.random() * 12 }));
      clods.visible = at.y < 1.5;
      this.age = 0;
      root.visible = true;
    },
    update(dt) {
      if (!root.visible) return;
      const t = (this.age += dt);
      uniforms.uAge.value = t;
      root.visible = t < LIFE;
      if (!clods.visible) return;
      seeds.forEach((c, i) => {
        const land = (2 * c.up) / 9.8, s = Math.min(t, land);
        dummy.position.set(Math.cos(c.a) * c.v * s, Math.max(0.02, c.up * s - 4.9 * s * s), Math.sin(c.a) * c.v * s);
        dummy.rotation.set(s * c.spin, s * c.spin * 0.7, c.a);
        dummy.scale.setScalar(c.s * THREE.MathUtils.smoothstep(LIFE - t, 0, 0.6));
        dummy.updateMatrix();
        clods.setMatrixAt(i, dummy.matrix);
      });
      clods.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createBlasts({ scene, renderer }) {
  const pool = Array.from({ length: 9 }, () => blast(renderer)), light = new THREE.PointLight("#ffffff", 0, 26, 1.7);
  let glow = 0;
  scene.add(light, ...pool.map((b) => b.root));
  return {
    fire({ at, size = 1, kind = "dust" }) {
      pool.reduce((a, b) => (b.age > a.age ? b : a)).start(at, size, kind);
      light.position.copy(at).setY(at.y + 1.2);
      light.color.set((KINDS[kind] ?? KINDS.dust).spark);
      glow = 60 * size * (KINDS[kind] ?? KINDS.dust).flash;
    },
    update(dt) {
      pool.forEach((b) => b.update(dt));
      light.intensity = glow *= Math.exp(-dt * 7);
    },
  };
}
