// Every warrior's own chariot: metals, wood, canopy, banner emblem, crest, curtains and horse coats, after assets/war-vehicles&cavalry.png.
// dressChariot(car, owner) and dressHorse(animal, owner) restyle the shared models; LIVERIES[owner].horses is 4 for heroes, 2 for ordinary cars.
import * as THREE from "three";

const HORSE = {
  white: { coat: "#ffffff", points: "#ffffff" }, silver: { coat: "#c3c9d2", points: "#6f7680" }, red: { coat: "#74301a", points: "#4a1d10" }, cream: { coat: "#e9c27c", points: "#f4e2bd" },
  black: { coat: "#2b2624", points: "#141211" }, tawny: { coat: "#b9834a", points: "#4a2e1b" }, bear: { coat: "#4b3527", points: "#1c1512" }, slate: { coat: "#5c6166", points: "#26282b" }, bay: { coat: "#7a4526", points: "#1f1512" }, brown: { coat: "#6a4630", points: "#35241a" },
};

export const LIVERIES = {
  arjuna: { horses: 4, coat: "white", curtain: "#8c1420" },
  bhishma: { horses: 4, coat: "silver", metal: ["#7f868e", "#f7f7f2"], wood: "#d9d3c4", banner: "#e9e6dc", thread: "#b98a35", emblem: "palm", curtain: "#dfe4ea", cloth: "#5f7488", dome: [1.3, 0.94] },
  drona: { horses: 4, coat: "red", metal: ["#4a2a17", "#c98a57"], wood: "#6d4128", banner: "#d9701c", thread: "#ffe2a0", emblem: "pot", curtain: "#dc7a22", cloth: "#c8651a", dome: [0.72, 1.04] },
  karna: { horses: 4, coat: "cream", metal: ["#a5690a", "#ffd34f"], wood: "#a8791f", banner: "#c01f14", thread: "#ffd34f", emblem: "sun", curtain: "#e2571a", cloth: "#d8461a", dome: [1.0, 1.0], disc: true },
  duryodhana: { horses: 4, coat: "black", metal: ["#2a1c12", "#a37a45"], wood: "#33211a", banner: "#651020", thread: "#e2b455", emblem: "cobra", curtain: "#5c0f22", cloth: "#5c0f22", dome: [1.12, 1.0], hood: true },
  ashwatthama: { horses: 4, coat: "slate", metal: ["#26301f", "#8f9a63"], wood: "#2d3322", banner: "#24482f", thread: "#d9e59a", emblem: "tail", curtain: "#2c5a38", cloth: "#2f6a3f", dome: [0.86, 0.96] },
  bhima: { horses: 4, coat: "bear", metal: ["#2f2a27", "#a08b6d"], wood: "#5b3a22", banner: "#1f4a33", thread: "#f0c45c", emblem: "lion", cloth: "#245a3a", open: true, spikes: true },
  abhimanyu: { horses: 4, coat: "tawny", metal: ["#6f7f95", "#eef4fb"], wood: "#2f4a72", banner: "#1f3f8a", thread: "#f4e7b8", emblem: "moon", cloth: "#244a9a", open: true },
  pandava: { horses: 2, coat: "bay", metal: ["#6b4a1f", "#caa04f"], wood: "#6a4526", banner: "#1f4a8a", thread: "#e9c15a", emblem: "star", cloth: "#23508f", open: true },
  kaurava: { horses: 2, coat: "brown", metal: ["#26262a", "#7c7c80"], wood: "#4a2f20", banner: "#8a1522", thread: "#dba94a", emblem: "star", cloth: "#7a1420", open: true, spikes: true },
};

const EMBLEMS = {
  sun(g) {
    for (let i = 0; i < 24; i++) {
      g.save(); g.rotate((i * Math.PI) / 12); g.beginPath(); g.moveTo(-17, -104); g.quadraticCurveTo(i % 2 ? 24 : -8, -150, 0, i % 2 ? -178 : -214); g.quadraticCurveTo(i % 2 ? 2 : 14, -150, 17, -104); g.fill(); g.restore();
    }
    ring(g, 96, 9); g.beginPath(); g.arc(0, 0, 82, 0, 7); g.fill(); g.globalCompositeOperation = "destination-out";
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 28, -14, 15, 7, 0, 0, 7); g.fill(); g.lineWidth = 6; g.beginPath(); g.arc(s * 28, -24, 22, 3.6, 5.8); g.stroke(); }
    g.beginPath(); g.moveTo(0, -12); g.lineTo(-7, 18); g.lineTo(7, 18); g.fill(); g.beginPath(); g.arc(0, 26, 26, 0.35, 2.8); g.stroke(); g.globalCompositeOperation = "source-over";
  },
  palm(g) {
    g.lineWidth = 26; g.beginPath(); g.moveTo(-6, 205); g.quadraticCurveTo(-26, 60, 4, -58); g.stroke();
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + (i - 5) * 0.4, l = 150 - Math.abs(i - 5) * 5, x = Math.cos(a) * l, y = Math.sin(a) * l * 0.75 + Math.abs(i - 5) * 13;
      g.lineWidth = 7; g.beginPath(); g.moveTo(4, -58); g.quadraticCurveTo(4 + x * 0.6, -92 + y * 0.8, 4 + x, -58 + y); g.stroke();
      for (let k = 2; k < 10; k++) for (const s of [-1, 1]) { const t = k / 10, px = 4 + x * t * (1.1 - 0.1 * t), py = -58 + (y - 34 * (1 - t)) * t; g.lineWidth = 5; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a + s * 0.8) * 30, py + Math.sin(a + s * 0.8) * 30 + 8); g.stroke(); }
    }
    [[-150, 60], [-100, 150], [120, 150], [165, 60], [70, 70]].forEach(([x, y]) => star(g, x, y, 26));
  },
  pot(g) {
    g.beginPath(); g.moveTo(-34, -120); g.lineTo(34, -120); g.lineTo(26, -92); g.bezierCurveTo(130, -60, 120, 90, 40, 112); g.lineTo(-40, 112); g.bezierCurveTo(-120, 90, -130, -60, -26, -92); g.fill();
    for (let i = -2; i <= 2; i++) { g.save(); g.translate(i * 14, -118); g.rotate(i * 0.62); g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(-34, -50, 0, -104); g.quadraticCurveTo(34, -50, 10, 0); g.fill(); g.restore(); }
    for (let i = -4; i <= 4; i++) { g.beginPath(); g.ellipse(i * 34, 158 - Math.abs(i) * 5, 15, 38, i * 0.2, 0, 7); g.fill(); }
    g.lineWidth = 11; g.beginPath(); g.arc(-40, 0, 205, 1.9, 4.4); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(-106, -194); g.lineTo(-106, 194); g.stroke();
  },
  cobra(g) {
    g.lineWidth = 44; g.beginPath(); g.moveTo(150, 190); g.bezierCurveTo(-60, 230, -190, 170, -110, 110); g.bezierCurveTo(-20, 50, 130, 150, 60, 60); g.bezierCurveTo(30, 20, 0, 10, 0, -50); g.stroke();
    g.beginPath(); g.moveTo(0, 60); g.bezierCurveTo(-120, 0, -118, -120, -46, -176); g.quadraticCurveTo(0, -226, 46, -176); g.bezierCurveTo(118, -120, 120, 0, 0, 60); g.fill();
    g.globalCompositeOperation = "destination-out"; g.lineWidth = 9;
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 36, -78, 20, 0, 7); g.stroke(); g.beginPath(); g.ellipse(s * 18, -168, 7, 11, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 4; i++) { g.lineWidth = 5; g.beginPath(); g.moveTo(-22 + i * 3, -36 + i * 20); g.quadraticCurveTo(0, -26 + i * 20, 22 - i * 3, -36 + i * 20); g.stroke(); }
    g.globalCompositeOperation = "source-over"; g.lineWidth = 6; g.beginPath(); g.moveTo(0, -200); g.lineTo(0, -232); g.moveTo(0, -228); g.lineTo(-12, -246); g.moveTo(0, -228); g.lineTo(12, -246); g.stroke();
  },
  lion(g) {
    for (const [n, r, w] of [[22, 206, 30], [18, 168, 30]]) for (let i = 0; i < n; i++) { g.save(); g.rotate((i * 6.283) / n + n); g.beginPath(); g.moveTo(-w, -96); g.quadraticCurveTo(-w * 0.2, -r * 0.9, 18, -r); g.quadraticCurveTo(w, -r * 0.7, w, -96); g.fill(); g.restore(); }
    g.beginPath(); g.ellipse(0, 6, 104, 118, 0, 0, 7); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 88, -92, 32, 0, 7); g.fill(); }
    g.globalCompositeOperation = "destination-out"; g.lineWidth = 8;
    g.beginPath(); g.arc(0, 8, 118, 2.5, 7.1); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 20, -20); g.lineTo(s * 66, -38); g.lineTo(s * 54, -12); g.fill(); g.beginPath(); g.moveTo(s * 14, -34); g.quadraticCurveTo(s * 40, -66, s * 78, -56); g.stroke(); g.beginPath(); g.moveTo(0, 58); g.quadraticCurveTo(s * 30, 82, s * 54, 58); g.stroke(); g.lineWidth = 4; for (const y of [36, 48, 60]) { g.beginPath(); g.moveTo(s * 40, y); g.lineTo(s * 94, y - 8); g.stroke(); } g.lineWidth = 8; }
    g.beginPath(); g.moveTo(-28, 26); g.lineTo(28, 26); g.lineTo(0, 56); g.fill(); g.beginPath(); g.ellipse(0, 92, 34, 15, 0, 0, 3.15); g.fill(); g.globalCompositeOperation = "source-over";
  },
  moon(g) {
    g.beginPath(); g.arc(0, 0, 190, 0.35, 5.93); g.arc(58, 0, 150, 5.6, 0.68, true); g.fill();
    star(g, 76, 0, 74, 8); for (let i = 0; i < 7; i++) star(g, -165 + i * 4, -160 + i * 54, 9 + (i % 2) * 6);
  },
  tail(g) {
    g.lineWidth = 30; g.beginPath(); g.moveTo(-90, 210); g.bezierCurveTo(130, 190, 150, 40, 10, 20); g.bezierCurveTo(-140, 0, -120, -120, 20, -110); g.stroke();
    for (let i = 0; i < 9; i++) { const a = -0.95 + i * 0.22; g.save(); g.translate(16, -110); g.rotate(a); g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(70, -46, 158 - Math.abs(i - 4) * 14, 0); g.quadraticCurveTo(70, 26, 0, 20); g.fill(); g.restore(); }
    star(g, -120, -170, 34, 8);
  },
  star(g) { star(g, 0, 0, 200, 8); g.globalCompositeOperation = "destination-out"; ring(g, 82, 8); g.globalCompositeOperation = "source-over"; },
};

function ring(g, r, w) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
function star(g, x, y, r, n = 5) { g.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, q = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }

function stitched(emblem, thread) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }), g = canvas.getContext("2d");
  g.translate(256, 256); g.lineCap = g.lineJoin = "round"; g.fillStyle = g.strokeStyle = thread;
  EMBLEMS[emblem](g);
  g.globalCompositeOperation = "source-atop";
  const light = g.createLinearGradient(-200, -200, 200, 200);
  light.addColorStop(0, "#ffffff70"); light.addColorStop(0.5, "#ffffff00"); light.addColorStop(1, "#00000070");
  g.fillStyle = light; g.fillRect(-256, -256, 512, 512);
  g.strokeStyle = "#00000030"; g.lineWidth = 1.4;
  for (let i = -512; i < 512; i += 5) { g.beginPath(); g.moveTo(i, -256); g.lineTo(i + 180, 256); g.stroke(); }
  return canvas;
}

function textured(canvas) {
  const map = new THREE.CanvasTexture(canvas);
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8, flipY: false });
  return map;
}

function bannerMap({ banner, thread, emblem }) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 1024, height: 768 }), g = canvas.getContext("2d");
  g.fillStyle = banner; g.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 60; i++) { const x = Math.random() * 1024, y = Math.random() * 768, r = 60 + Math.random() * 160, f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, i % 2 ? "#00000022" : "#ffffff10"); f.addColorStop(1, "#00000000"); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.strokeStyle = g.fillStyle = thread;
  for (const [inset, wide] of [[14, 9], [50, 4]]) { g.lineWidth = wide; g.beginPath(); g.moveTo(1024, inset); g.lineTo(inset, inset); g.lineTo(inset, 768 - inset); g.lineTo(1024, 768 - inset); g.stroke(); const k = 635 - inset * 1.1; g.beginPath(); g.moveTo(1024, 38 + inset * 1.3); g.lineTo(k, 384); g.lineTo(1024, 730 - inset * 1.3); g.stroke(); }
  for (let x = 40; x < 1000; x += 34) for (const y of [32, 736]) star(g, x, y, 9, 6);
  g.shadowColor = "#00000090"; g.shadowBlur = 8; g.shadowOffsetY = 5;
  g.drawImage(stitched(emblem, thread), 68, 124, 520, 520);
  return textured(canvas);
}

const recolour = (material, code, uniforms) => {
  const own = material.clone();
  own.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vRest = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRest; uniform vec3 uA, uB, uC;`).replace("#include <map_fragment>", `#include <map_fragment>\n ${code}`);
  };
  own.customProgramCacheKey = () => code;
  return own;
};
const tone = (hex) => ({ value: new THREE.Color(hex) });
const METAL = "float shine = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)) * 1.9, 0.0, 1.0); diffuseColor.rgb = mix(uA, uB, shine);";
const WOOD = "diffuseColor.rgb = uA * clamp(dot(diffuseColor.rgb, vec3(0.4, 0.45, 0.15)) * 9.0, 0.25, 1.5);";
const COAT = `
  vec3 raw = sqrt(diffuseColor.rgb); float top = max(raw.r, max(raw.g, raw.b)), low = min(raw.r, min(raw.g, raw.b)), sat = (top - low) / (top + 0.001);
  float hide = 1.0 - smoothstep(0.2, 0.36, sat), cloth = smoothstep(0.62, 0.74, sat) * smoothstep(1.7, 2.6, raw.r / (raw.g + 0.02));
  vec3 fur = mix(uB, uA, smoothstep(0.35, 0.8, vHigh)) * pow(clamp(top * 1.12, 0.0, 1.0), 1.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, fur, hide); diffuseColor.rgb = mix(diffuseColor.rgb, uC * top * 1.5, cloth);`;

const cache = {};
function kit(owner) {
  if (cache[owner]) return cache[owner];
  const spec = LIVERIES[owner], made = (cache[owner] = { spec, swaps: new Map() });
  if (spec.emblem) {
    made.banner = bannerMap(spec);
    const disc = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }), g = disc.getContext("2d");
    g.fillStyle = spec.banner; g.fillRect(0, 0, 512, 512); g.shadowColor = "#000"; g.shadowBlur = 10; g.drawImage(stitched(spec.emblem, spec.thread), 56, 56, 400, 400);
    made.crest = new THREE.MeshStandardMaterial({ map: Object.assign(textured(disc), { flipY: true }), metalness: 0.55, roughness: 0.42 });
    made.metal = new THREE.MeshStandardMaterial({ color: spec.metal[1], metalness: 0.9, roughness: 0.32 });
  }
  if (spec.curtain) made.silk = new THREE.MeshPhysicalMaterial({ color: spec.curtain, side: THREE.DoubleSide, roughness: 0.55, sheen: 1, sheenColor: new THREE.Color(spec.curtain).lerp(new THREE.Color("#ffffff"), 0.4) });
  return made;
}

function reshape(mesh, car, { open, dome }) {
  const g = mesh.geometry.clone(), from = g.attributes.position, place = new THREE.Float32BufferAttribute(from.count * 3, 3), toCar = new THREE.Matrix4().copy(car.matrixWorld).invert().multiply(mesh.matrixWorld), back = toCar.clone().invert(), p = new THREE.Vector3(), high = [];
  for (let i = 0; i < from.count; i++) {
    p.fromBufferAttribute(from, i).applyMatrix4(toCar);
    high.push(p.y);
    if (!open && dome && p.y > 3.55) { p.y = 3.55 + (p.y - 3.55) * dome[0]; p.x *= dome[1]; p.z *= dome[1]; }
    p.applyMatrix4(back);
    place.setXYZ(i, p.x, p.y, p.z);
  }
  g.setAttribute("position", place);
  if (open) {
    const keep = [], index = g.index;
    for (let i = 0; i < index.count; i += 3) { const t = [0, 1, 2].map((k) => index.getX(i + k)); if ((high[t[0]] + high[t[1]] + high[t[2]]) / 3 < 1.86) keep.push(...t); }
    g.setIndex(keep);
  }
  mesh.geometry = g;
}

function curtains(silk) {
  const drapes = [];
  for (const [x, z] of [[1, -1], [-1, -1]]) {
    const shape = new THREE.PlaneGeometry(0.4, 1.25, 16, 16), q = shape.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const v = 0.5 - q.getY(i) / 1.25, u = q.getX(i) / 0.4 + 0.5, tie = 1 - 0.78 * Math.exp(-(((v - 0.62) / 0.2) ** 2)) - 0.15 * v;
      q.setX(i, -z * u * 0.4 * tie);
      q.setZ(i, 0.028 * Math.sin(u * 22) * (0.5 + 0.5 * tie));
    }
    shape.computeVertexNormals();
    const drape = new THREE.Mesh(shape, silk);
    drape.position.set(x * 0.7, 2.72, z * 0.72);
    drape.rotation.y = Math.PI / 2;
    drapes.push(drape);
  }
  return drapes;
}

function cobraHood(metal) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.05, -0.5); shape.bezierCurveTo(-0.07, -0.3, -0.2, -0.16, -0.17, 0.08); shape.quadraticCurveTo(-0.15, 0.26, 0, 0.3); shape.quadraticCurveTo(0.15, 0.26, 0.17, 0.08); shape.bezierCurveTo(0.2, -0.16, 0.07, -0.3, 0.05, -0.5);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 16 }), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.35 * p.getX(i) ** 2 * 3 + 0.35 * Math.max(0, p.getY(i)) ** 2);
  g.computeVertexNormals();
  const hoods = new THREE.Group();
  [-1.36, -0.68, 0, 0.68, 1.36].forEach((a, i) => { const h = new THREE.Mesh(g, metal); const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10).scale(0.85, 0.62, 1.35), metal); head.position.set(0, 0.24, 0.16); h.add(head); for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshStandardMaterial({ color: "#ff2a18", emissive: "#ff1a08", emissiveIntensity: 1.6 })); eye.position.set(s * 0.05, 0.26, 0.24); h.add(eye); } h.position.set(Math.sin(a) * 0.6, Math.cos(a) * 0.52 - 0.3, -0.05 * Math.abs(i - 2)); h.rotation.z = -a * 0.8; h.scale.setScalar(1 - Math.abs(a) * 0.22); hoods.add(h); });
  return hoods;
}

export function dressChariot(car, owner) {
  const made = kit(owner), { spec, swaps } = made, body = car.getObjectByName("body"), add = [];
  car.updateMatrixWorld(true);
  const swap = (material, build) => (swaps.has(material) || swaps.set(material, build(material)), swaps.get(material));
  car.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name === "flag__flag" && made.banner) o.material = swap(o.material, (m) => Object.assign(m.clone(), { map: made.banner, normalMap: null, color: new THREE.Color("#ffffff") }));
    else if (/gold/.test(o.name) && spec.metal) o.material = swap(o.material, (m) => recolour(m, METAL, { uA: tone(spec.metal[0]), uB: tone(spec.metal[1]), uC: tone("#fff") }));
    else if (/wood/.test(o.name) && spec.wood) o.material = swap(o.material, (m) => recolour(m, WOOD, { uA: tone(spec.wood), uB: tone("#fff"), uC: tone("#fff") }));
    if (spec.open && /^bell/.test(o.name)) o.visible = false;
    if (/^body__/.test(o.name) && (spec.open || spec.dome)) reshape(o, car, spec);
  });
  const mast = new THREE.Group(), drop = spec.open ? -1.5 : spec.dome ? (4.6 - 3.55) * (spec.dome[0] - 1) : 0;
  if (drop) {
    mast.position.set(0, drop, spec.open ? -0.98 : 0);
    body.add(mast);
    mast.add(car.getObjectByName("flag_1"));
  }
  if (spec.open) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 4.9, 10).translate(0, 2.45, -0.98), made.metal), tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8).translate(0, 5.05, -0.98), made.metal);
    add.push(pole, tip);
  }
  if (made.crest) {
    const badge = new THREE.Group(), size = spec.open ? 0.27 : 0.33;
    badge.add(new THREE.Mesh(new THREE.CircleGeometry(size, 40).translate(0, 0, 0.03), made.crest), new THREE.Mesh(new THREE.TorusGeometry(size, 0.035, 10, 44), made.metal), new THREE.Mesh(new THREE.CylinderGeometry(size, size, 0.05, 40).rotateX(Math.PI / 2), made.metal));
    badge.position.set(0, spec.open ? 0.62 : 2.72, spec.open ? 2.02 : 1.22);
    badge.rotation.x = spec.open ? -0.2 : 0;
    badge.name = "crest";
    add.push(badge);
  }
  if (spec.disc) {
    const rays = new THREE.Group();
    for (let i = 0; i < 32; i++) { const ray = new THREE.Mesh(new THREE.ConeGeometry(0.05, i % 2 ? 0.42 : 0.62, 4).translate(0, i % 2 ? 0.86 : 0.96, 0).scale(1, 1, 0.4), made.metal); ray.rotation.z = (i * Math.PI) / 16; rays.add(ray); }
    rays.add(new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.05, 10, 60), made.metal), new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 8, 60), made.metal));
    rays.position.set(0, 3.15, -1.12);
    add.push(rays);
  }
  if (spec.hood) { const hood = cobraHood(made.metal); hood.scale.setScalar(1.0); hood.position.set(0, 3.15, 1.12); add.push(hood); add.find((o) => o.name === "crest").visible = false; }
  if (made.silk && !spec.open) add.push(...curtains(made.silk).map((d) => (d.translateY(-0.85), d)));
  if (spec.spikes) for (const side of ["L", "R"]) {
    const wheel = car.getObjectByName(`wheel_${side}`), hub = side === "L" ? 1 : -1;
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 6), made.metal); spike.position.set(hub * 0.08, Math.cos(a) * 0.76, Math.sin(a) * 0.76); spike.rotation.z = -hub * Math.PI / 2; wheel.add(spike); }
    const boss = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 10), made.metal); boss.position.x = hub * 0.36; boss.rotation.z = -hub * Math.PI / 2; wheel.add(boss);
  }
  body.add(...add);
  add.forEach((o) => o.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true)));
}

export function dressHorse(animal, owner) {
  const { spec, swaps } = kit(owner), { coat, points } = HORSE[spec.coat];
  if (spec.coat === "white" && !spec.cloth) return;
  animal.traverse((o) => {
    if (!o.isMesh) return;
    if (!swaps.has(o.material)) {
      const own = recolour(o.material, COAT, { uA: tone(coat), uB: tone(points), uC: tone(spec.cloth ?? "#8c1420") }), base = own.onBeforeCompile;
      own.onBeforeCompile = (shader) => {
        base(shader);
        shader.vertexShader = shader.vertexShader.replace("varying vec3 vRest;", "varying vec3 vRest; varying float vHigh;").replace("#include <project_vertex>", "vHigh = (modelMatrix * vec4(transformed, 1.0)).y;\n#include <project_vertex>");
        shader.fragmentShader = shader.fragmentShader.replace("varying vec3 vRest;", "varying vec3 vRest; varying float vHigh;");
      };
      swaps.set(o.material, own);
    }
    o.material = swaps.get(o.material);
  });
}
