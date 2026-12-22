// Living weather around the camera: soil with grass, ruts, puddles and moving cloud shadows, wind-blown grass, rain with splashes, ground mist and lightning.
// createWeather({ scene, camera, renderer, ground }) -> { set({ rain, mist, wind, grass }), update(dt), flash, onThunder }.
import * as THREE from "three";
import { createPuffs } from "./puffs.js";

export const NOISE = `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }
`;
const MEADOW = "float meadow(vec2 p) { return smoothstep(0.42, 0.66, fbm(p * 0.055) * 0.75 + noise(p * 0.4) * 0.28); }";

function soil(ground, share) {
  const m = ground.material;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, share);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLand;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vLand = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLand; uniform float uTime, uRain, uGrass; float wet, pool; ${NOISE} ${MEADOW}
        float bumps(vec2 p) { float clods = fbm(p * 2.3) * 0.045 + noise(p * 11.0) * 0.016; float lane = p.x + sin(p.y * 0.045) * 6.0; float rut = 0.0; for (int k = 0; k < 2; k++) { float d = abs(mod(lane + float(k) * 2.24, 17.0) - 8.0); rut -= 0.05 * smoothstep(0.24, 0.05, d) * smoothstep(0.35, 0.6, noise(p * 0.07 + float(k))); } return clods + rut; }`)
      .replace("#include <map_fragment>", `
        vec2 land = vLand.xz; float away = length(vLand - cameraPosition), near = smoothstep(60.0, 8.0, away);
        float wide = fbm(land * 0.021), mid = fbm(land * 0.19 + 9.0), fine = noise(land * 7.0) * 0.6 + noise(land * 23.0) * 0.4, green = meadow(land) * uGrass;
        vec3 clay = mix(vec3(0.15, 0.088, 0.046), vec3(0.37, 0.245, 0.135), clamp(wide * 1.5 + mid * 0.8 - 0.75, 0.0, 1.0));
        clay *= 0.7 + 0.6 * mix(0.5, fine, near);
        clay = mix(clay, vec3(0.2, 0.14, 0.09) * (0.8 + 0.4 * fine), smoothstep(0.62, 0.78, noise(land * 1.7)) * 0.35 * near);
        clay = mix(clay, mix(vec3(0.21, 0.185, 0.075), vec3(0.36, 0.3, 0.13), mid) * (0.75 + 0.45 * fine), green * 0.72);
        pool = uRain * smoothstep(0.57, 0.63, fbm(land * 0.16 + 4.0)); wet = uRain * 0.75;
        clay *= 1.0 - 0.5 * wet; clay = mix(clay, vec3(0.05, 0.042, 0.035), pool * 0.75);
        diffuseColor.rgb = clay * diffuse;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(0.97, 0.55, wet), 0.05, pool);")
      .replace("#include <normal_fragment_maps>", `
        { float e = 0.035 + away * 0.0015, h = bumps(vLand.xz); vec2 grade = vec2(bumps(vLand.xz + vec2(e, 0.0)) - h, bumps(vLand.xz + vec2(0.0, e)) - h) / e * smoothstep(75.0, 6.0, away) * (1.0 - pool);
          float ripple = pool * uRain; grade += ripple * 0.05 * vec2(sin(noise(vLand.xz * 9.0 + uTime * 4.0) * 20.0), cos(noise(vLand.zx * 9.0 - uTime * 4.0) * 20.0));
          normal = normalize((viewMatrix * vec4(normalize(vec3(-grade.x, 1.0, -grade.y)), 0.0)).xyz); }`)
      .replace("#include <lights_fragment_begin>", "#include <lights_fragment_begin>\n float shade = smoothstep(0.42, 0.68, fbm(vLand.xz * 0.013 + uTime * vec2(0.022, 0.008))); reflectedLight.directDiffuse *= 1.0 - 0.45 * shade;");
  };
}

function meadowGrass(share) {
  const blades = [], random = (a, b) => a + Math.random() * (b - a);
  const place = [], tip = [], index = [];
  for (let i = 0; i < 9; i++) {
    const a = random(0, 6.3), x = random(-0.13, 0.13), z = random(-0.13, 0.13), h = random(0.45, 1), w = random(0.006, 0.012), lean = random(0.1, 0.4), n = place.length / 3;
    for (let k = 0; k <= 3; k++) { const t = k / 3, half = w * (1 - t * 0.92), out = lean * t * t * h; for (const s of [-1, 1]) { place.push(x + Math.cos(a) * half * s + Math.sin(a) * out, h * t, z - Math.sin(a) * half * s + Math.cos(a) * out); tip.push(t); } }
    for (let k = 0; k < 3; k++) { const b = n + k * 2; index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    blades.push(a);
  }
  const shape = new THREE.InstancedBufferGeometry(), count = 9500;
  shape.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  shape.setAttribute("tip", new THREE.Float32BufferAttribute(tip, 1));
  shape.setAttribute("seed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4));
  shape.setIndex(index);
  shape.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...share },
    vertexShader: `
      attribute float tip; attribute vec4 seed; uniform float uTime, uWind, uGrass; varying float vTip, vTone; ${NOISE} ${MEADOW}
      #include <fog_pars_vertex>
      void main() {
        const float SPAN = 46.0;
        vec2 base = mod(seed.xy * SPAN - cameraPosition.xz, SPAN) - SPAN * 0.5 + cameraPosition.xz;
        float away = length(base - cameraPosition.xz), lush = meadow(base) * uGrass, grow = smoothstep(seed.z * 0.8, seed.z * 0.8 + 0.2, lush + 0.06) * smoothstep(23.0, 15.0, away) * smoothstep(0.5, 1.6, away);
        float a = seed.w * 6.283; vec3 p = position; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz; p *= vec3(1.25, 0.16 + 0.3 * seed.z * seed.z, 1.25) * grow;
        float gust = noise(base * 0.12 + uTime * vec2(0.9, 0.25) * (0.5 + uWind)) * (0.4 + 1.6 * uWind);
        p.x += tip * tip * (gust * 0.14 + 0.025 * sin(uTime * 7.0 + seed.w * 40.0)) * grow;
        vTip = tip; vTone = seed.z;
        vec4 mvPosition = viewMatrix * vec4(p + vec3(base.x, 0.0, base.y), 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uSunInk, uSkyInk; varying float vTip, vTone;
      #include <fog_pars_fragment>
      void main() {
        vec3 blade = mix(vec3(0.1, 0.095, 0.03), mix(vec3(0.36, 0.33, 0.11), vec3(0.55, 0.44, 0.2), vTone), vTip);
        gl_FragColor = vec4(blade * (uSunInk * (0.35 + 0.65 * vTip) + uSkyInk), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(shape, material);
  mesh.frustumCulled = false;
  return mesh;
}

function rainfall(share) {
  const drops = 2600, seeds = new Float32Array(drops * 2 * 4), end = new Float32Array(drops * 2);
  for (let i = 0; i < drops; i++) { const s = [Math.random(), Math.random(), Math.random(), Math.random()]; seeds.set([...s, ...s], i * 8); end[i * 2 + 1] = 1; }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(drops * 6), 3));
  shape.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  shape.setAttribute("end", new THREE.BufferAttribute(end, 1));
  const lines = new THREE.LineSegments(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: share,
    vertexShader: `attribute vec4 seed; attribute float end; uniform float uTime, uRain, uWind; varying float vEnd; void main() { vec3 box = vec3(24.0, 13.0, 24.0), fall = vec3(1.5 + 4.0 * uWind, -15.0 - 4.0 * seed.w, 0.8); vec3 p = seed.xyz * box + fall * uTime; p = mod(p - cameraPosition, box) - box * 0.5 + cameraPosition; p -= normalize(fall) * end * (0.32 + 0.3 * seed.w); vEnd = step(seed.w, uRain) * (1.0 - end * 0.8) * step(0.0, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: "varying float vEnd; void main() { if (vEnd < 0.01) discard; gl_FragColor = vec4(0.72, 0.78, 0.86, 0.3 * vEnd); }",
  }));
  const splash = new THREE.BufferGeometry(), marks = 700;
  splash.setAttribute("position", new THREE.BufferAttribute(new Float32Array(marks * 3), 3));
  splash.setAttribute("seed", new THREE.BufferAttribute(Float32Array.from({ length: marks * 4 }, Math.random), 4));
  const rings = new THREE.Points(splash, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: share,
    vertexShader: `attribute vec4 seed; uniform float uTime, uRain, uView; varying float vAge; ${NOISE} void main() { float t = uTime * 2.4 + seed.w * 9.0, turn = floor(t); vAge = fract(t); vec2 at = vec2(hash(seed.xy * 91.0 + turn), hash(seed.yz * 57.0 + turn)) * 26.0; at = mod(at - cameraPosition.xz, 26.0) - 13.0 + cameraPosition.xz; vec4 p = viewMatrix * vec4(at.x, 0.03, at.y, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = step(seed.z, uRain) * (0.03 + 0.11 * vAge) * uView / -p.z; }`,
    fragmentShader: "varying float vAge; void main() { vec2 q = (gl_PointCoord * 2.0 - 1.0) * vec2(1.0, 2.6); float r = length(q); float band = smoothstep(1.0, 0.85, r) * smoothstep(0.55, 0.8, r); if (band < 0.02) discard; gl_FragColor = vec4(0.85, 0.9, 0.95, band * (1.0 - vAge) * 0.5); }",
  }));
  lines.frustumCulled = rings.frustumCulled = false;
  return [lines, rings];
}

export function createWeather({ scene, camera, renderer, ground }) {
  const value = (v) => ({ value: v }), share = { uTime: value(0), uRain: value(0), uWind: value(0.3), uGrass: value(1), uView: value(1), uSunInk: value(new THREE.Color()), uSkyInk: value(new THREE.Color()) };
  soil(ground, share);
  const grass = meadowGrass(share), rain = rainfall(share);
  const fog = createPuffs(renderer, { kind: "mist", spread: [30, 0.4, 30], rate: 9, size: 13, alpha: 0.16, wind: [0.7, 0, 0.2] });
  scene.add(grass, ...rain, fog.mesh);
  let wait = 3;
  const weather = {
    flash: 0, onThunder: null,
    set({ rain = 0, mist = 0, wind = 0.3, grass = 1 }) {
      share.uRain.value = rain; share.uWind.value = wind; share.uGrass.value = grass;
      fog.rate = 9 * mist; fog.mesh.visible = mist > 0.01;
    },
    light(sun, sky, power, fill) { share.uSunInk.value.copy(sun).multiplyScalar(power * 0.42); share.uSkyInk.value.copy(sky).multiplyScalar(fill * 0.7); },
    update(dt) {
      share.uTime.value += dt;
      share.uView.value = renderer.domElement.height * camera.projectionMatrix.elements[5] * 0.5;
      rain.forEach((o) => (o.visible = share.uRain.value > 0.02));
      fog.at.set(camera.position.x, 0.7, camera.position.z);
      fog.update(dt);
      weather.flash *= Math.exp(-dt * 6);
      if (share.uRain.value > 0.5 && (wait -= dt) < 0) {
        wait = 4 + Math.random() * 6;
        weather.flash = 1;
        weather.onThunder?.();
      }
    },
  };
  return weather;
}
