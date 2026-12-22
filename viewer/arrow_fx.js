// Elemental arrows: blue lightning, flowing water, fire or gold astra light that wakes as the fingers touch an arrow, grows with the draw and chases the shot.
// createArrowEffect(scene, archer, kind, { flies, onLoose }) returns update(dt, clip, seconds); with flies off the scene's own arrow takes over at release, wearing createWake(scene, kind).
import * as THREE from "three";

const FPS = 30;
const TOUCH = [16, 22];
const NOCKED = [30, 46];
const DRAWN = [47, 63];
const LOOSE = 70.5;
const GONE = 80;
const LENGTH = 0.86;

const KINDS = {
  lightning: { strands: 6, wide: 0.03, trailWide: 0.09, light: "#4f9dff", glow: "#2f7dff", blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, drops: 260, spawn: 90, burst: [1.7, 3.4], fall: 1.5, life: [0.12, 0.3], size: 0.02, fade: 0.22 },
  water: { strands: 4, wide: 0.017, trailWide: 0.05, light: "#6fd0ff", glow: "#1c86c9", blending: THREE.NormalBlending, drops: 260, spawn: 130, burst: [1.3, 2.2], fall: 7, life: [0.3, 0.6], size: 0.02, fade: 0.5 },
  fire: { strands: 5, wide: 0.05, trailWide: 0.17, light: "#ff8a2a", glow: "#ff6a10", blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, drops: 1700, spawn: 300, bow: 1500, burst: [0.9, 1.8], fall: -1.6, life: [0.16, 0.42], size: 0.085, fade: 0.4 },
  astra: { strands: 4, wide: 0.022, trailWide: 0.12, light: "#ffe08a", glow: "#ffd25e", blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, drops: 360, spawn: 150, rings: 3, burst: [1.1, 2.4], fall: -0.5, life: [0.4, 0.9], size: 0.022, fade: 0.6 },
  green: { strands: 5, wide: 0.026, trailWide: 0.13, light: "#8dff7a", glow: "#6cf05a", blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, drops: 900, spawn: 170, rings: 2, bow: 330, inks: ["#eaffd8", "#62e04e"], burst: [1.1, 2.4], fall: -0.5, life: [0.4, 0.9], size: 0.024, fade: 0.6 },
};

const BLEND = (kind) => (({ blending, blendSrc, blendDst }) => (blendSrc ? { blending, blendSrc, blendDst } : { blending }))(KINDS[kind]);

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float zigzag(float x, float seed) { float i = floor(x); return mix(hash(vec2(i, seed)), hash(vec2(i + 1.0, seed)), fract(x)) * 2.0 - 1.0; }
`;

const PATHS = {
  lightning: `
    vec3 path(float t) {
      float beat = floor(uTime * 22.0 + id * 0.37) + id * 17.0;
      float reach = mix(0.012, 0.085, pow(hash(vec2(id, beat)), 2.0)) * uSpread * (0.35 + 0.65 * uPower);
      float pin = uTrail > 0.5 ? 1.0 : smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.86, t);
      float steps = 13.0 * uTurns;
      float x = zigzag(t * steps, beat) + 0.5 * zigzag(t * steps * 2.7, beat + 3.0);
      float y = zigzag(t * steps, beat + 7.0) + 0.5 * zigzag(t * steps * 2.7, beat + 11.0);
      return mix(uTail, uTip, t) + (sideA * x + sideB * y) * reach * pin;
    }`,
  water: `
    vec3 path(float t) {
      float angle = t * 11.0 * uTurns - uTime * 9.0 + id * 1.2566;
      float swell = noise(vec2(t * 7.0 * uTurns - uTime * 3.0, id * 5.0));
      float reach = (0.018 + 0.03 * swell) * uSpread * (0.5 + 0.5 * uPower) * mix(1.0, 1.7 - t, uTrail);
      vec3 sag = vec3(0, -0.12, 0) * uTrail * (1.0 - t) * (0.4 + swell);
      return mix(uTail, uTip, t) + (sideA * cos(angle) + sideB * sin(angle)) * reach + sag;
    }`,
};

PATHS.fire = `
    vec3 path(float t) {
      float angle = t * 6.0 * uTurns - uTime * 7.0 + id * 1.2566;
      float swell = noise(vec2(t * 9.0 * uTurns - uTime * 6.0, id * 5.0));
      float reach = 0.03 * swell * uSpread * (0.5 + 0.5 * uPower);
      vec3 rise = vec3(0, 0.05 + 0.25 * uTrail * (1.0 - t), 0) * noise(vec2(t * 6.0 * uTurns - uTime * 5.0, id * 7.0 + 3.0));
      return mix(uTail, uTip, t) + (sideA * cos(angle) + sideB * sin(angle)) * reach + rise;
    }`;

PATHS.astra = `
    vec3 path(float t) {
      float angle = t * 14.0 * uTurns - uTime * 6.0 + id * 1.5708;
      float reach = (0.022 + 0.012 * sin(t * 20.0 * uTurns - uTime * 5.0)) * uSpread * (0.6 + 0.4 * uPower);
      return mix(uTail, uTip, t) + (sideA * cos(angle) + sideB * sin(angle)) * reach;
    }`;

PATHS.green = PATHS.astra;

const HEAT = `
  vec3 heat(float h) { return mix(mix(vec3(0.55, 0.03, 0.0), vec3(1.0, 0.22, 0.01), smoothstep(0.1, 0.4, h)), mix(vec3(1.0, 0.55, 0.06), vec3(1.0, 0.93, 0.6), smoothstep(0.68, 1.0, h)), smoothstep(0.35, 0.72, h)); }
`;

const THICK = { astra: "1.0", green: "1.0", fire: "(0.5 + 1.1 * noise(vec2(along * 8.0 * uTurns - uTime * 6.0, id * 3.0 + 20.0)))", lightning: "1.0", water: "(0.35 + 1.3 * noise(vec2(along * 9.0 * uTurns - uTime * 4.0, id * 3.0 + 40.0)))" };

const RIBBON = (kind) => `
  attribute float along, edge, id;
  uniform vec3 uTail, uTip;
  uniform float uTime, uPower, uWide, uSpread, uTurns, uTrail;
  varying float vAlong, vEdge, vId;
  vec3 sideA, sideB;
  ${NOISE}
  ${PATHS[kind]}
  void main() {
    vec3 line = normalize(uTip - uTail + vec3(1e-5));
    sideA = normalize(cross(line, abs(line.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0)));
    sideB = cross(line, sideA);
    vec4 here = viewMatrix * vec4(path(along), 1.0);
    vec4 next = viewMatrix * vec4(path(along + 0.012), 1.0);
    vec2 run = normalize(next.xy - here.xy + vec2(1e-5));
    here.xy += vec2(-run.y, run.x) * edge * uWide * (0.55 + 0.45 * uPower) * ${THICK[kind]} * smoothstep(0.1, 1.6 + 2.4 * uTrail, -here.z);
    vAlong = along; vEdge = edge; vId = id;
    gl_Position = projectionMatrix * here;
  }`;

const INKS = {
  lightning: `
    float flicker = step(0.22, hash(vec2(vId, floor(uTime * 22.0 + vId * 0.37))));
    float core = exp(-vEdge * vEdge * 120.0), halo = exp(-abs(vEdge) * 4.0) * (1.0 - vEdge * vEdge);
    float ends = uTrail > 0.5 ? smoothstep(0.0, 0.5, vAlong) : 1.0;
    float on = flicker * uLevel * ends;
    vec3 ink = mix(vec3(0.02, 0.2, 1.0) * halo, vec3(0.72, 0.9, 1.0), core);
    gl_FragColor = vec4(ink * on, max(core, halo * 0.5) * on);`,
  water: `
    float flow = noise(vec2(vAlong * 34.0 * uTurns - uTime * 11.0, vEdge * 1.6 + vId * 9.0));
    float fine = noise(vec2(vAlong * 90.0 * uTurns - uTime * 19.0, vEdge * 4.0 + vId * 3.0));
    float bulge = sqrt(max(0.0, 1.0 - vEdge * vEdge));
    vec3 ink = mix(vec3(0.01, 0.13, 0.34), vec3(0.09, 0.52, 0.82), flow * 0.7 + bulge * 0.3);
    float foam = smoothstep(0.6, 0.92, abs(vEdge) * 0.55 + fine * 0.62);
    float shine = pow(max(0.0, 1.0 - abs(vEdge + 0.35 - 0.3 * flow) * 2.2), 5.0);
    ink = mix(ink, vec3(0.86, 0.96, 1.0), clamp(foam * 0.85 + shine, 0.0, 1.0));
    float ends = uTrail > 0.5 ? smoothstep(0.0, 0.7, vAlong) : smoothstep(0.0, 0.06, vAlong) * smoothstep(1.0, 0.92, vAlong);
    float torn = mix(1.0, smoothstep(0.25, 0.6, flow + 0.35 * uLevel), uTrail);
    gl_FragColor = vec4(ink, (0.32 + 0.4 * flow + foam * 0.35 + shine) * smoothstep(0.0, 0.35, bulge) * uLevel * ends * torn);`,
};

INKS.astra = `
    float core = exp(-vEdge * vEdge * 60.0), halo = exp(-abs(vEdge) * 3.2) * (1.0 - vEdge * vEdge);
    float pulse = 0.65 + 0.35 * sin(vAlong * 30.0 * uTurns - uTime * 14.0 + vId);
    float on = uLevel * pulse * (uTrail > 0.5 ? smoothstep(0.0, 0.7, vAlong) : 1.0);
    gl_FragColor = vec4(mix(vec3(1.0, 0.6, 0.06) * halo, vec3(1.0, 0.97, 0.8), core) * on, max(core, halo * 0.6) * on);`;

INKS.green = INKS.astra.replace("vec3(1.0, 0.6, 0.06)", "vec3(0.16, 0.85, 0.1)").replace("vec3(1.0, 0.97, 0.8)", "vec3(0.85, 1.0, 0.75)");

INKS.fire = `
    float lick = noise(vec2(vAlong * 16.0 * uTurns - uTime * 9.0, vEdge * 2.2 + vId * 7.0)) * 0.65 + noise(vec2(vAlong * 38.0 * uTurns - uTime * 16.0, vEdge * 5.0 + vId * 3.0)) * 0.35;
    float ends = uTrail > 0.5 ? smoothstep(0.0, 0.8, vAlong) : smoothstep(0.0, 0.08, vAlong) * smoothstep(1.0, 0.9, vAlong);
    float h = clamp((1.0 - abs(vEdge)) * 0.95 + lick * 0.95 - 0.62, 0.0, 1.0) * ends * uLevel;
    float on = smoothstep(0.02, 0.28, h);
    gl_FragColor = vec4(heat(h) * on, on * 0.8);`;

function ribbons(kind, strands, steps) {
  const along = [], edge = [], id = [], index = [];
  for (let s = 0; s < strands; s++) {
    for (let i = 0; i <= steps; i++) {
      for (const e of [-1, 1]) along.push(i / steps), edge.push(e), id.push(s);
      const a = (s * (steps + 1) + i) * 2;
      if (i < steps) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(along.length * 3), 3));
  for (const [name, list] of Object.entries({ along, edge, id })) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, 1));
  geometry.setIndex(index);
  const numbers = Object.fromEntries(["uTime", "uPower", "uLevel", "uWide", "uSpread", "uTurns", "uTrail"].map((n) => [n, { value: 1 }]));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTail: { value: new THREE.Vector3() }, uTip: { value: new THREE.Vector3() }, ...numbers },
    vertexShader: RIBBON(kind),
    fragmentShader: `uniform float uTime, uLevel, uTurns, uTrail; varying float vAlong, vEdge, vId; ${NOISE} ${HEAT} void main() { ${INKS[kind]} \n#include <colorspace_fragment>\n }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, ...BLEND(kind),
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

function droplets(kind) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(KINDS[kind].drops * 3), 3));
  geometry.setAttribute("left", new THREE.BufferAttribute(new Float32Array(KINDS[kind].drops), 1));
  const flame = "vec2 q = vec2(p.x * (1.75 + 1.3 * p.y), p.y * 0.85 + 0.2); float lick = noise(p * 2.2 + vec2(vSeed * 40.0, vSeed * 17.0 - (1.0 - vLeft) * 5.0)); float h = clamp((1.0 - length(q)) * 1.25 + lick * 0.75 - 0.5 - (1.0 - vLeft) * 0.55, 0.0, 1.0); float on = smoothstep(0.0, 0.3, h) * min(1.0, (1.0 - vLeft) * 8.0); gl_FragColor = vec4(heat(h * 1.15 * (0.45 + 0.55 * vLeft)) * on, on * 0.55);";
  const look = kind === "fire" ? flame : kind === "water"
    ? "float lit = pow(max(0.0, 1.0 - length(p - vec2(-0.3, 0.35)) * 1.5), 3.0); gl_FragColor = vec4(mix(vec3(0.08, 0.42, 0.72), vec3(0.95, 1.0, 1.0), lit + smoothstep(0.55, 1.0, r) * 0.45), smoothstep(1.0, 0.8, r) * 0.85 * min(1.0, vLeft * 3.0));"
    : kind === "astra" || kind === "green" ? `float core = exp(-r * r * 18.0), rim = exp(-r * 3.5) * (1.0 - r); gl_FragColor = vec4((${kind === "green" ? "vec3(0.85, 1.0, 0.75) * core + vec3(0.14, 0.85, 0.1)" : "vec3(1.0, 0.97, 0.8) * core + vec3(1.0, 0.55, 0.05)"} * rim) * vLeft, max(core, rim * 0.8) * vLeft);`
    : "float core = exp(-r * r * 22.0), rim = exp(-r * 4.0) * (1.0 - r); gl_FragColor = vec4((vec3(0.8, 0.94, 1.0) * core + vec3(0.03, 0.25, 1.0) * rim) * vLeft, max(core, rim) * vLeft);";
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { uSize: { value: KINDS[kind].size }, uView: { value: 1 } },
    vertexShader: `attribute float left; uniform float uSize, uView; varying float vLeft, vSeed; void main() { vLeft = left; vSeed = fract(float(gl_VertexID) * 0.618034); vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = left > 0.0 ? min(uSize * (0.5 + 0.7 * vSeed) * uView / -p.z, uView * ${kind === "fire" ? "0.3" : "0.02"}) : 0.0; }`,
    fragmentShader: `varying float vLeft, vSeed; ${NOISE} ${HEAT} void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y; float r = length(p); if (r > 1.0) discard; ${look} \n#include <colorspace_fragment>\n }`,
    transparent: true, depthWrite: false, ...BLEND(kind),
  }));
  points.frustumCulled = false;
  points.onBeforeRender = (renderer, _, camera) => (points.material.uniforms.uView.value = renderer.domElement.height * camera.projectionMatrix.elements[5] * 0.5);
  return points;
}

function mandala([ink, glow] = ["#fff2b8", "#ffb52e"]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d");
  g.translate(256, 256);
  g.strokeStyle = g.fillStyle = ink;
  g.shadowColor = glow;
  g.shadowBlur = 16;
  for (const [radius, width] of [[236, 7], [214, 3], [140, 4], [70, 5]]) {
    g.lineWidth = width;
    g.beginPath();
    g.arc(0, 0, radius, 0, 7);
    g.stroke();
  }
  g.lineWidth = 4;
  for (let i = 0; i < 24; i++) {
    g.rotate(Math.PI / 12);
    g.beginPath();
    g.moveTo(0, i % 2 ? -140 : -70);
    g.quadraticCurveTo(26, i % 2 ? -176 : -106, 0, i % 2 ? -212 : -138);
    g.quadraticCurveTo(-26, i % 2 ? -176 : -106, 0, i % 2 ? -140 : -70);
    g.stroke();
    g.beginPath();
    g.arc(0, -225, 4, 0, 7);
    g.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
}

function halo(color) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "#ffffff");
  fade.addColorStop(0.18, "#ffffff66");
  fade.addColorStop(1, "#ffffff00");
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
}

export function createWake(scene, kind) {
  const spec = KINDS[kind], trail = ribbons(kind, kind === "water" ? 5 : 4, 160), wrap = ribbons(kind, spec.strands, 72), glow = halo(spec.glow), u = trail.material.uniforms, w = wrap.material.uniforms;
  scene.add(trail, wrap, glow);
  let time = 0, level = 0;
  return function update(dt, start, tail, tip, flying) {
    time += dt;
    level = flying ? 1 : level * Math.exp(-dt / spec.fade);
    trail.visible = level > 0.01;
    wrap.visible = glow.visible = flying;
    if (!trail.visible) return;
    if (flying) u.uTail.value.copy(start).sub(tail).clampLength(0, 7).add(tail), u.uTip.value.copy(tail), w.uTail.value.copy(tail), w.uTip.value.copy(tip), glow.position.copy(tip);
    for (const [name, value] of Object.entries({ uTime: time, uPower: 1, uLevel: level, uWide: spec.trailWide * 0.55, uSpread: 0.9, uTurns: Math.max(1, u.uTail.value.distanceTo(u.uTip.value) / 2.2), uTrail: 1 })) u[name].value = value;
    for (const [name, value] of Object.entries({ uTime: time, uPower: 1, uLevel: level, uWide: spec.wide * 1.3, uSpread: 1.3, uTurns: 1, uTrail: 0 })) w[name].value = value;
    glow.scale.setScalar(0.5 + 0.1 * Math.sin(time * 31));
  };
}

export function createArrowEffect(scene, archer, kind, { flies = true, onLoose } = {}) {
  const spec = KINDS[kind];
  let bone = null, bow = null;
  archer.traverse((o) => o.isBone && /^arrow(_\d+)?$/.test(o.name) && (bone = o));
  if (spec.bow) archer.traverse((o) => o.isMesh && !o.isSkinnedMesh && (o.name.startsWith("bow") || o.parent.name === "bow") && (bow ??= []).push(o));
  const wrap = ribbons(kind, spec.strands, 72), trail = ribbons(kind, kind === "water" ? 5 : 4, 160);
  const drops = droplets(kind), glow = halo(spec.glow), light = new THREE.PointLight(spec.light, 0, 3.5, 1.6);
  const group = new THREE.Group();
  group.add(wrap, trail, drops, glow, light);
  const rings = Array.from({ length: spec.rings ?? 0 }, () => mandala(spec.inks));
  if (rings.length) group.add(...rings);
  scene.add(group);
  const place = drops.geometry.attributes.position, left = drops.geometry.attributes.left;
  const speed = Array.from({ length: spec.drops }, () => new THREE.Vector3()), life = new Float32Array(spec.drops).fill(1);
  const tail = new THREE.Vector3(), line = new THREE.Vector3(), tip = new THREE.Vector3(), start = new THREE.Vector3(), end = new THREE.Vector3();
  const spot = new THREE.Vector3(), push = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
  const anchors = new Array(spec.drops).fill(null);
  let time = 0, level = 0, trailing = 0, owed = 0, cursor = 0, before = 0, burning = 0;
  const ember = new THREE.PointLight(spec.light, 0, 3, 1.6), last = new THREE.Vector3(), full = new THREE.Vector3();
  let gone = false;
  if (spec.bow) group.add(ember);

  function spawn(at, velocity, anchor = null) {
    const i = cursor++ % spec.drops;
    anchors[i] = anchor;
    place.setXYZ(i, at.x, at.y, at.z);
    speed[i].copy(velocity);
    life[i] = THREE.MathUtils.lerp(...spec.life, Math.random());
    left.setX(i, 1);
  }

  function burst(at, count, force) {
    for (let i = 0; i < count; i++) spawn(at, push.randomDirection().multiplyScalar(force * (0.3 + Math.random())).addScaledVector(line, force * 0.6));
  }

  function moveDrops(dt) {
    for (let i = 0; i < spec.drops; i++) {
      if (left.getX(i) <= 0) continue;
      speed[i].y -= spec.fall * dt;
      if (anchors[i]) {
        anchors[i].rise.addScaledVector(speed[i], dt);
        spot.copy(anchors[i].point).applyMatrix4(anchors[i].limb.matrixWorld).add(anchors[i].rise);
        place.setXYZ(i, spot.x, spot.y, spot.z);
      } else place.setXYZ(i, place.getX(i) + speed[i].x * dt, place.getY(i) + speed[i].y * dt, place.getZ(i) + speed[i].z * dt);
      left.setX(i, Math.max(0, left.getX(i) - dt / life[i]));
    }
    place.needsUpdate = left.needsUpdate = true;
  }

  function burnBow(dt, power) {
    burning += dt * spec.bow * (0.45 + 0.55 * power);
    for (; burning > 1; burning--) {
      const limb = bow[Math.floor(Math.random() * bow.length)], points = limb.geometry.attributes.position;
      const point = new THREE.Vector3().fromBufferAttribute(points, Math.floor(Math.random() * points.count));
      spawn(spot.copy(point).applyMatrix4(limb.matrixWorld), push.randomDirection().multiplyScalar(0.08).setY(0.12 + (0.2 + 0.35 * power) * Math.random()), { limb, point, rise: new THREE.Vector3() });
    }
  }

  return function update(dt, clip, seconds) {
    const frame = seconds * FPS;
    const shooting = clip === "shoot";
    const { smoothstep } = THREE.MathUtils;
    time += dt;
    if (gone && bone.scale.x === 1e-4) bone.scale.copy(full);
    bone.updateWorldMatrix(true, false);
    bone.matrixWorld.decompose(tail, turn, size);
    line.set(0, 1, 0).applyQuaternion(turn);
    tip.copy(tail).addScaledVector(line, LENGTH);
    const leaves = flies ? GONE : LOOSE, awake = clip === "aim" || (shooting && frame >= TOUCH[0] && frame < leaves);
    const goal = clip === "aim" ? 1 : awake ? smoothstep(frame, ...TOUCH) : 0;
    level = awake ? THREE.MathUtils.lerp(level, goal, 1 - Math.exp(-dt * 14)) : shooting && frame >= leaves ? 0 : level * Math.exp(-dt * 9);
    const power = clip === "aim" ? 1 : smoothstep(frame, ...DRAWN) * 0.7 + 0.3 * goal;
    const flying = shooting && frame >= LOOSE && frame < GONE;
    if (shooting && frame >= TOUCH[0] && before < TOUCH[0]) burst(tail, 80, spec.burst[0]);
    if (flying && before < LOOSE) {
      start.copy(tail).addScaledVector(line, 0.2);
      burst(tip, 70, spec.burst[1]);
      onLoose?.();
      last.copy(tail);
    }
    if (flying && flies) {
      end.copy(tail);
      for (let i = 0; spec.bow && i < 14; i++) spawn(spot.lerpVectors(last, tail, i / 14), push.randomDirection().multiplyScalar(0.3));
      last.copy(tail);
    }
    if (flies && shooting && before < GONE && frame >= GONE && before > LOOSE) burst(end, 90, 3);
    trailing = flying && flies ? 1 : trailing * Math.exp(-dt / spec.fade);
    before = shooting ? frame : 0;
    gone = flying && !flies;
    if (gone) full.copy(bone.scale), bone.scale.setScalar(1e-4);

    const nocked = clip === "aim" ? 1 : smoothstep(frame, ...NOCKED);
    const spread = THREE.MathUtils.lerp(kind === "water" ? 4 : 1.7, 1, nocked);
    spot.copy(tail).addScaledVector(line, -0.14 * (1 - nocked));
    const share = { uTime: time, uPower: power };
    for (const [mesh, from, to, extra] of [
      [wrap, spot, tip, { uLevel: level, uWide: spec.wide * Math.sqrt(spread), uSpread: spread, uTurns: 1, uTrail: 0 }],
      [trail, start, end, { uLevel: trailing, uWide: spec.trailWide, uSpread: kind === "water" ? 2.4 : 2.6, uTurns: Math.max(1, start.distanceTo(end) / 2.2), uTrail: 1 }],
    ]) {
      mesh.visible = extra.uLevel > 0.01;
      mesh.material.uniforms.uTail.value.copy(from);
      mesh.material.uniforms.uTip.value.copy(to);
      for (const [name, value] of Object.entries({ ...share, ...extra })) mesh.material.uniforms[name].value = value;
    }

    owed += awake ? dt * spec.spawn * level * (0.4 + power) : 0;
    for (; owed > 1; owed--) {
      spot.lerpVectors(tail, tip, Math.random());
      push.randomDirection().cross(line).multiplyScalar(kind !== "lightning" ? 0.2 + 0.4 * Math.random() : 0.5 + 1.6 * Math.random());
      spawn(spot, push);
    }
    if (bow && clip) {
      bow.forEach((limb) => limb.updateWorldMatrix(true, false));
      burnBow(dt, awake ? power : 0);
      ember.position.setFromMatrixPosition(bow[0].matrixWorld);
      ember.intensity = (1.1 + 1.6 * (awake ? power : 0)) * (0.8 + 0.2 * Math.random());
    }
    moveDrops(dt);

    rings.forEach((ring, i) => {
      ring.visible = level > 0.01;
      ring.position.lerpVectors(tail, tip, [0.98, 0.7, 0.4][i] * nocked + 0.04 * Math.sin(time * 2 + i));
      ring.quaternion.setFromUnitVectors(spot.set(0, 0, 1), line).multiply(turn.setFromAxisAngle(spot, time * (i % 2 ? -1.6 : 1.2)));
      ring.scale.setScalar([0.42, 0.3, 0.2][i] * (0.45 + 0.55 * power) * level * (1 + 0.05 * Math.sin(time * 6 + i)));
      ring.material.opacity = level * 0.95;
    });
    const flicker = kind === "water" || kind === "astra" || kind === "green" ? 0.9 + 0.1 * Math.sin(time * 7) : 0.55 + 0.45 * Math.random();
    glow.position.lerpVectors(tail, tip, 0.94 * nocked);
    glow.scale.setScalar((kind === "water" ? 0.2 : 0.3) * (0.5 + 0.5 * power + 1.3 * (1 - nocked)));
    glow.material.opacity = level * flicker * (kind === "water" ? 0.3 : 0.7);
    light.position.lerpVectors(tail, tip, 0.3);
    light.intensity = level * flicker * (kind === "water" ? 0.6 : 2.4) * (0.4 + 0.6 * power);
  };
}
