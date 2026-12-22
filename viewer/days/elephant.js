// War elephant, 3.2 m at the shoulder, facing +Z: one smooth skinned body from blended volumes, with caparison, tusks and howdah.
// createElephant(THREE) returns { root, howdah, raise, update(dt, walkSpeed) }; update animates the gait only, move root yourself; raise 0..1 lifts the trunk.
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const TRUNK = [[2.78, 2.4, 0.31], [2.4, 2.62, 0.25], [2, 2.71, 0.205], [1.6, 2.72, 0.175], [1.2, 2.69, 0.15], [0.82, 2.65, 0.127], [0.48, 2.67, 0.105], [0.25, 2.8, 0.088], [0.22, 2.97, 0.07]];
const JOINTS = {
  body: [null, 0, 2.2, 0],
  head: ["body", 0, 2.75, 1.6],
  ...Object.fromEntries(TRUNK.slice(0, -1).map(([y, z], i) => [`trunk${i}`, [i ? `trunk${i - 1}` : "head", 0, y, z]])),
  ...Object.fromEntries([["L", 1], ["R", -1]].flatMap(([s, k]) => [
    [`foreUp${s}`, ["body", k * 0.5, 2.05, 1.02]], [`foreLow${s}`, [`foreUp${s}`, k * 0.5, 0.95, 1.04]], [`foreFoot${s}`, [`foreLow${s}`, k * 0.5, 0.3, 1.03]],
    [`hindUp${s}`, ["body", k * 0.48, 1.95, -1.15]], [`hindLow${s}`, [`hindUp${s}`, k * 0.48, 0.92, -1.2]], [`hindFoot${s}`, [`hindLow${s}`, k * 0.48, 0.3, -1.29]],
  ])),
};
const NAMES = Object.keys(JOINTS);
const egg = (bone, k, x, y, z, a, b, c) => ({ bone, k, x, y, z, a, b, c });
const limb = (bone, k, p, q) => ({ bone, k, p, q });
const VOLUMES = [
  egg("body", 0.1, 0, 2.3, -0.1, 0.84, 0.9, 1.6),
  egg("body", 0.3, 0, 2.72, -0.25, 0.5, 0.56, 1.15),
  egg("body", 0.3, 0, 2.2, -1.12, 0.7, 0.82, 0.68),
  egg("body", 0.3, 0, 2.3, 1.05, 0.64, 0.84, 0.6),
  egg("body", 0.3, 0, 1.88, 0, 0.74, 0.6, 1.2),
  egg("foreUp", 0.22, 0.46, 2.05, 1.02, 0.34, 0.74, 0.42),
  egg("hindUp", 0.22, 0.46, 1.88, -1.16, 0.35, 0.74, 0.5),
  limb("foreUp", 0.14, [0.5, 1.75, 1.04, 0.31], [0.5, 0.95, 1.04, 0.225]),
  limb("foreLow", 0.08, [0.5, 0.95, 1.04, 0.225], [0.5, 0.3, 1.03, 0.215]),
  egg("foreFoot", 0.12, 0.5, 0.13, 1.08, 0.285, 0.2, 0.3),
  limb("hindUp", 0.14, [0.48, 1.6, -1.14, 0.36], [0.48, 0.92, -1.2, 0.235]),
  limb("hindLow", 0.08, [0.48, 0.92, -1.2, 0.235], [0.48, 0.3, -1.29, 0.2]),
  egg("hindFoot", 0.12, 0.48, 0.12, -1.23, 0.265, 0.19, 0.29),
  limb("body", 0.3, [0, 2.6, 1.15, 0.6], [0, 2.76, 1.7, 0.46]),
  egg("head", 0.2, 0, 2.9, 1.98, 0.47, 0.56, 0.48),
  egg("head", 0.12, 0.19, 3.3, 1.92, 0.25, 0.3, 0.34),
  egg("head", 0.2, 0, 2.95, 2.26, 0.32, 0.4, 0.24),
  egg("head", 0.16, 0.3, 2.55, 2, 0.21, 0.36, 0.3),
  egg("head", 0.08, 0.35, 2.93, 2.23, 0.1, 0.08, 0.14),
  limb("head", 0.12, [0.17, 2.5, 2.3, 0.16], [0.235, 2.14, 2.46, 0.115]),
  limb("head", 0.14, [0, 2.36, 1.88, 0.25], [0, 2.04, 2.32, 0.09]),
  ...TRUNK.slice(0, -1).map(([y, z, r], i) => limb(`trunk${i}`, i ? 0.05 : 0.2, [0, y, z, r], [0, ...TRUNK[i + 1]])),
];

function distance(v, x, y, z) {
  if (v.a) {
    const dx = x - v.x, dy = y - v.y, dz = z - v.z;
    const near = Math.hypot(dx / v.a, dy / v.b, dz / v.c), slope = Math.hypot(dx / v.a ** 2, dy / v.b ** 2, dz / v.c ** 2);
    return slope ? (near * (near - 1)) / slope : -Math.min(v.a, v.b, v.c);
  }
  const { p, q } = v, ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2];
  const t = Math.min(1, Math.max(0, ((x - p[0]) * ax + (y - p[1]) * ay + (z - p[2]) * az) / (ax * ax + ay * ay + az * az)));
  return Math.hypot(x - p[0] - ax * t, y - p[1] - ay * t, z - p[2] - az * t) - p[3] - (q[3] - p[3]) * t;
}

function skinAt(x, y, z) {
  let d = 9;
  for (const v of VOLUMES) {
    const e = distance(v, Math.abs(x), y, z), h = Math.max(v.k - Math.abs(d - e), 0) / v.k;
    d = Math.min(d, e) - h * h * h * v.k / 6;
  }
  return Math.max(d, 0.012 - y);
}

function slopeAt(x, y, z) {
  const e = 0.012, g = [skinAt(x + e, y, z) - skinAt(x - e, y, z), skinAt(x, y + e, z) - skinAt(x, y - e, z), skinAt(x, y, z + e) - skinAt(x, y, z - e)], n = Math.hypot(...g) || 1;
  return g.map((c) => c / n);
}

function* bodySteps(T) {
  const cell = 0.042, nx = 54, ny = 92, nz = 122, ox = -cell * (nx - 1) / 2, oy = -0.06, oz = -2, field = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) {
    yield;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx / 2; i++) field[id(i, j, k)] = field[id(nx - 1 - i, j, k)] = skinAt(ox + i * cell, oy + j * cell, oz + k * cell);
  }
  const place = [], normal = [], faces = [], bones = [], weights = [], seat = new Int32Array(field.length).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (!i && j % 23 === 0) yield;
    let hits = 0, sx = 0, sy = 0, sz = 0;
    const cross = (a, b, c, d, e, f) => {
      const p = field[id(i + a, j + b, k + c)], q = field[id(i + d, j + e, k + f)];
      if (p < 0 === q < 0) return;
      const t = p / (p - q);
      hits++; sx += a + (d - a) * t; sy += b + (e - b) * t; sz += c + (f - c) * t;
    };
    for (const a of [0, 1]) for (const b of [0, 1]) { cross(0, a, b, 1, a, b); cross(a, 0, b, a, 1, b); cross(a, b, 0, a, b, 1); }
    if (!hits) continue;
    let p = [ox + (i + sx / hits) * cell, oy + (j + sy / hits) * cell, oz + (k + sz / hits) * cell], n;
    for (let s = 0; s < 2; s++) { n = slopeAt(...p); const d = skinAt(...p); p = p.map((c, a) => c - n[a] * d * 0.9); }
    seat[id(i, j, k)] = place.length / 3;
    place.push(...p); normal.push(...n);
    const pull = {};
    for (const v of VOLUMES) {
      const name = NAMES.includes(v.bone) ? v.bone : v.bone + (p[0] > 0 ? "L" : "R");
      pull[name] = Math.max(pull[name] ?? 0, Math.exp(-Math.max(distance(v, Math.abs(p[0]), p[1], p[2]) + 0.05, 0) * 13));
    }
    const best = Object.entries(pull).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((s, b) => s + b[1], 0);
    best.forEach(([name, w]) => { bones.push(NAMES.indexOf(name)); weights.push(w / sum); });
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = field[id(i, j, k)] < 0;
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach(([a, b, c], axis) => {
      if (inside === field[id(i + a, j + b, k + c)] < 0) return;
      const u = [[0, 1, 0], [0, 0, 1], [1, 0, 0]][axis], v = [[0, 0, 1], [1, 0, 0], [0, 1, 0]][axis];
      const at = (s, t) => seat[id(i - u[0] * s - v[0] * t, j - u[1] * s - v[1] * t, k - u[2] * s - v[2] * t)];
      const [p, q, r, s] = [at(1, 1), at(0, 1), at(0, 0), at(1, 0)];
      faces.push(...(inside ? [p, q, r, p, r, s] : [p, r, q, p, s, r]));
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(place, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(bones, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  g.setIndex(faces);
  return g;
}

function hideMaterial(T) {
  const material = new T.MeshStandardMaterial({ color: "#6f6a66", roughness: 0.88, envMapIntensity: 0.6, side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vRest;
      float hash3(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float crease(vec3 p) { return smoothstep(0.0, 0.16, abs(noise3(p) - 0.5)); }
      float hide(vec3 p) {
        vec3 q = p + 0.12 * vec3(noise3(p * 3.0), noise3(p * 3.0 + 9.0), noise3(p * 3.0 + 17.0));
        float ring = smoothstep(2.3, 2.6, p.z);
        return 0.5 * crease(q * vec3(6.0, 9.0, 6.0)) + 0.3 * crease(q * 19.0) + 0.55 * ring * crease(vec3(p.x * 2.0, p.y * 21.0, p.z * 5.0));
      }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      float fine = 1.0 - smoothstep(0.02, 0.09, length(fwidth(vRest)));
      float relief = hide(vRest);
      diffuseColor.rgb *= mix(1.0, 0.62 + 0.42 * relief, 0.35 + 0.65 * fine) * (0.8 + 0.4 * noise3(vRest * 1.7));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.29, 0.18), (0.55 * smoothstep(1.3, 0.0, vRest.y) + 0.25 * smoothstep(2.9, 3.4, vRest.y)) * noise3(vRest * 4.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.3, 0.25), 0.4 * smoothstep(2.3, 2.7, vRest.z) * smoothstep(0.5, 0.75, noise3(vRest * 11.0)));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        vec3 grad = sign(det) * ((hide(vRest + dFdx(vRest)) - relief) * r1 + (hide(vRest + dFdy(vRest)) - relief) * r2) * 0.011 * fine;
        normal = normalize(abs(det) * normal - grad); }`);
  };
  return material;
}

function clothTexture(T, wide, tall, scallops, medallions) {
  const canvas = document.createElement("canvas");
  canvas.width = wide; canvas.height = tall;
  const g = canvas.getContext("2d"), gold = "#e0ad4c";
  g.fillStyle = "#8c1218"; g.fillRect(0, 0, wide, tall);
  g.globalAlpha = 0.16;
  for (let i = 0; i < tall; i += 3) { g.fillStyle = i % 2 ? "#000" : "#ff5040"; g.fillRect(0, i, wide, 1); }
  g.globalAlpha = 0.8;
  g.fillStyle = gold;
  for (let y = 40, row = 0; y < tall; y += 40, row++) for (let x = row % 2 ? 40 : 20; x < wide; x += 40) for (let a = 0; a < 4; a++) {
    g.save(); g.translate(x, y); g.rotate(a * Math.PI / 2); g.beginPath(); g.ellipse(0, -5, 1.8, 4, 0, 0, 7); g.fill(); g.restore();
  }
  g.globalAlpha = 1;
  const flower = (x, y, r) => {
    g.fillStyle = "#5c0a10"; g.beginPath(); g.arc(x, y, r * 1.12, 0, 7); g.fill();
    g.strokeStyle = gold; g.lineWidth = r * 0.07; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
    for (const [n, long, thin, tint] of [[16, 0.86, 0.13, gold], [8, 0.62, 0.15, "#f6d88c"], [8, 0.34, 0.1, "#8c1218"]]) for (let i = 0; i < n; i++) {
      g.save(); g.translate(x, y); g.rotate((i / n) * Math.PI * 2); g.fillStyle = tint; g.beginPath(); g.ellipse(0, -r * long * 0.6, r * thin, r * long * 0.4, 0, 0, 7); g.fill(); g.restore();
    }
  };
  medallions.forEach(([x, y, r]) => flower(x * wide, y * tall, r * tall));
  for (const edge of [0, 1]) {
    g.save();
    if (edge) { g.translate(0, tall); g.scale(1, -1); }
    g.fillStyle = "#3d0a1e"; g.fillRect(0, 0, wide, tall * 0.1);
    g.fillStyle = gold; g.fillRect(0, 0, wide, tall * 0.022); g.fillRect(0, tall * 0.09, wide, tall * 0.014);
    for (let i = 0; i < scallops; i++) { g.beginPath(); g.arc((i + 0.5) * wide / scallops, tall * 0.055, tall * 0.021, 0, 7); g.fill(); }
    g.restore();
  }
  for (const x of [0, wide * 0.94]) {
    g.fillStyle = "#3d0a1e"; g.fillRect(x, 0, wide * 0.06, tall);
    g.fillStyle = gold; g.fillRect(x + (x ? 0 : wide * 0.054), 0, wide * 0.008, tall); g.fillRect(x ? wide * 0.988 : 0, 0, wide * 0.012, tall);
    for (let y = 0; y < tall; y += tall / 36) { g.beginPath(); g.arc(x + wide * 0.03, y, wide * 0.011, 0, 7); g.fill(); }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function outward(z, angle, lift, y0 = 2.3) {
  let r = 1.5;
  for (let i = 0; i < 40; i++) {
    const d = skinAt(Math.sin(angle) * r, y0 + Math.cos(angle) * r, z) - lift;
    r -= d * 0.8;
    if (Math.abs(d) < 0.001) break;
  }
  return [Math.sin(angle) * r, y0 + Math.cos(angle) * r, z];
}

function sheet(T, rows) {
  const g = new T.BufferGeometry(), n = rows.length, m = rows[0].length, index = [];
  g.setAttribute("position", new T.Float32BufferAttribute(rows.flat(2), 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(rows.flatMap((row, i) => row.flatMap((_, j) => [i / (n - 1), j / (m - 1)])), 2));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * m + j, b = a + m;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function resample(line, count) {
  const steps = line.slice(1).map((p, i) => Math.hypot(...p.map((c, a) => c - line[i][a]))), total = steps.reduce((a, b) => a + b);
  return Array.from({ length: count }, (_, n) => {
    let left = (n / (count - 1)) * total * 0.99999, i = 0;
    while (left > steps[i]) left -= steps[i++];
    return line[i].map((c, a) => c + (line[i + 1][a] - c) * (left / steps[i]));
  });
}

function saddleCloth(T) {
  const rows = [], hems = [];
  for (let i = 0; i <= 60; i++) {
    const s = i / 60, z = -1.42 + s * 2.25, side = [];
    for (let a = 0; a <= 26; a++) side.push(outward(z, (a / 26) * 1.62, 0.05));
    const widest = side.reduce((k, p, n) => (p[0] > side[k][0] ? n : k), 0), top = side.slice(0, widest + 1), edge = top.at(-1);
    const hem = 1.22 + 0.05 * Math.abs(Math.sin(s * Math.PI * 9));
    for (let h = 1; h <= 10; h++) {
      const f = h / 10;
      top.push([edge[0] + f * (0.03 + 0.035 * Math.sin(z * 15) + 0.012 * Math.sin(z * 31)), edge[1] + (hem - edge[1]) * f, z + 0.02 * f * Math.sin(z * 9)]);
    }
    hems.push(top.at(-1));
    rows.push(resample([...top.slice(1).reverse().map(([x, y, w]) => [-x, y, w]), ...top], 64));
  }
  return { geometry: sheet(T, rows), hems };
}

function faceCloth(T) {
  const rows = [];
  for (let i = 0; i <= 24; i++) {
    const u = (i / 24) * 2 - 1, row = [];
    for (let j = 0; j <= 30; j++) {
      const v = j / 30, half = 0.36 * (1 - v ** 1.7) * (0.8 + 0.2 * Math.cos(v * 3)) + 0.035, x = u * half, y = 3.4 - v * (1.35 - 0.12 * Math.abs(u));
      let z = 3.2;
      for (let s = 0; s < 40; s++) z -= (skinAt(x, y, z) - 0.028) * 0.75;
      row.push([x, y, z]);
    }
    rows.push(row.reverse());
  }
  return sheet(T, rows.reverse());
}

function band(T, z, wide) {
  return sheet(T, [0, 0.5, 1].map((s) => Array.from({ length: 73 }, (_, a) => outward(z + (s - 0.5) * wide, (a / 72) * Math.PI * 2, 0.03 + 0.012 * Math.sin(s * Math.PI)))));
}

function earGeometry(T) {
  const rim = new T.CatmullRomCurve3([[0, 0.34], [0.22, 0.5], [0.58, 0.46], [0.86, 0.16], [0.86, -0.24], [0.66, -0.6], [0.44, -0.86], [0.26, -0.62], [0.06, -0.3]].map(([x, y]) => new T.Vector3(x, y, 0)), true).getPoints(56);
  const wall = (side) => {
    const rows = [];
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      rows.push(rim.map((p, k) => {
        const x = 0.36 + (p.x - 0.36) * s, y = -0.06 + (p.y + 0.06) * s, a = (k / 56) * Math.PI * 2;
        const cup = 0.14 * (x - 0.36) ** 2 + 0.05 * s ** 3 * Math.sin(a * 5 + 1) + 0.11 * s ** 5 * Math.max(0, Math.sin(a * 0.9 + 0.2));
        return [x, y, cup + side * 0.022 * Math.sqrt(1 - s ** 4)];
      }));
    }
    return sheet(T, side > 0 ? rows : rows.reverse());
  };
  return mergeGeometries([wall(1), wall(-1)]);
}

function taperedTube(T, points, radii, around = 14) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), n = 28, frames = curve.computeFrenetFrames(n), rows = [];
  for (let i = 0; i <= n; i++) {
    const c = curve.getPoint(i / n), s = (i / n) * (radii.length - 1), k = Math.min(Math.floor(s), radii.length - 2), r = radii[k] + (radii[k + 1] - radii[k]) * (s - k);
    rows.push(Array.from({ length: around + 1 }, (_, a) => c.clone().addScaledVector(frames.normals[i], Math.cos((a / around) * 6.28319) * r).addScaledVector(frames.binormals[i], Math.sin((a / around) * 6.28319) * r).toArray()));
  }
  return sheet(T, rows);
}

function howdahParts(T) {
  const lathe = (points, around = 14) => new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y)), around);
  const plate = (w, l, r, h, bevel) => {
    const s = new T.Shape(), a = w / 2, b = l / 2;
    s.moveTo(-a + r, -b).lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b).lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
    return new T.ExtrudeGeometry(s, { depth: h, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 8 }).rotateX(-Math.PI / 2);
  };
  const rail = (y, w, l, thick) => {
    const pts = [];
    for (let i = 0; i < 80; i++) { const a = (i / 80) * Math.PI * 2, p = (v) => Math.sign(v) * Math.abs(v) ** 0.32; pts.push(new T.Vector3((p(Math.cos(a)) * w) / 2, y, (p(Math.sin(a)) * l) / 2)); }
    return new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 120, thick, 8, true);
  };
  const gold = [plate(1.32, 1.86, 0.18, 0.05, 0.035).translate(0, 0.1, 0), rail(0.62, 1.32, 1.86, 0.038), rail(0.26, 1.32, 1.86, 0.026)], wood = [plate(1.2, 1.72, 0.16, 0.12, 0.03).translate(0, -0.06, 0)], cloth = [plate(1.12, 1.64, 0.2, 0.05, 0.05).translate(0, 0.17, 0)];
  const baluster = lathe([[0.012, 0], [0.032, 0.03], [0.018, 0.08], [0.036, 0.17], [0.016, 0.27], [0.03, 0.33], [0.012, 0.36]], 8);
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2, p = (v) => Math.sign(v) * Math.abs(v) ** 0.32;
    gold.push(baluster.clone().translate(p(Math.cos(a)) * 0.66, 0.26, p(Math.sin(a)) * 0.93));
  }
  const post = lathe([[0.06, 0], [0.07, 0.05], [0.04, 0.1], [0.055, 0.5], [0.065, 0.56], [0.035, 0.62], [0.03, 1.2], [0.05, 1.34], [0.07, 1.4], [0.075, 1.46]]);
  for (const x of [-0.58, 0.58]) for (const z of [-0.84, 0.84]) wood.push(post.clone().translate(x, 0.2, z));
  const ribbed = lathe([[1.02, 0], [1.05, 0.03], [0.98, 0.08], [0.9, 0.13], [0.86, 0.25], [0.72, 0.42], [0.5, 0.56], [0.26, 0.66], [0.13, 0.76], [0.1, 0.83]], 64), p = ribbed.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = 1 + 0.022 * Math.cos(Math.atan2(p.getX(i), p.getZ(i)) * 16); p.setXYZ(i, p.getX(i) * f * 0.82, p.getY(i), p.getZ(i) * f * 1.12); }
  ribbed.computeVertexNormals();
  gold.push(ribbed.translate(0, 1.66, 0), lathe([[0.11, 0], [0.16, 0.04], [0.09, 0.09], [0.13, 0.19], [0.06, 0.29], [0.07, 0.33], [0.018, 0.52], [0.014, 1.2], [0, 1.22]]).translate(0, 2.46, 0));
  const valance = sheet(T, Array.from({ length: 161 }, (_, i) => {
    const a = (i / 160) * Math.PI * 2, w = 1 + 0.012 * Math.sin(a * 40), low = 0.2 + 0.05 * Math.abs(Math.sin(a * 12));
    return [1, 0.5, 0].map((h) => [Math.cos(a) * 0.83 * w, 1.7 - (1 - h) * low, Math.sin(a) * 1.13 * w]);
  }));
  cloth.push(valance);
  const flat = (list) => mergeGeometries(list.map((g) => { const f = g.index ? g.toNonIndexed() : g; for (const k in f.attributes) if (!["position", "normal", "uv"].includes(k)) f.deleteAttribute(k); return f; }));
  return { gold: flat(gold), wood: flat(wood), cloth: flat(cloth) };
}

let shared = null, steps = null, body = null;

function bodyGeometry(T) {
  steps ??= bodySteps(T);
  while (!body) {
    const { value, done } = steps.next();
    if (done) body = value;
  }
  return body;
}

export async function prepareElephant(T) {
  steps ??= bodySteps(T);
  while (!body) {
    await new Promise((r) => setTimeout(r, 12));
    for (const end = performance.now() + 5; !body && performance.now() < end;) {
      const { value, done } = steps.next();
      if (done) body = value;
    }
  }
}

function build(T) {
  const { geometry: saddle, hems } = saddleCloth(T), howdah = howdahParts(T), tassels = [], bell = new T.LatheGeometry([[0.004, 0.05], [0.022, 0.03], [0.03, 0], [0.014, -0.02], [0.034, -0.1], [0.026, -0.12]].map(([x, y]) => new T.Vector2(x, y)), 8);
  hems.forEach(([x, y, z], i) => i % 3 === 0 && tassels.push(bell.clone().translate(x, y - 0.03, z), bell.clone().translate(-x, y - 0.03, z)));
  const tusk = taperedTube(T, [[0.225, 2.24, 2.42], [0.28, 2.0, 2.62], [0.34, 1.86, 2.95], [0.36, 1.92, 3.32], [0.3, 2.14, 3.62]], [0.086, 0.084, 0.074, 0.052, 0.006]);
  const cap = (at, thick) => new T.TorusGeometry(thick, 0.02, 8, 20).rotateY(0.1).rotateX(0.42).translate(...at);
  const mirror = (g) => { const m = g.clone().scale(-1, 1, 1), a = m.index?.array; if (a) for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]; return m; };
  const nail = (x, z, a, r) => new T.SphereGeometry(0.058, 10, 8).scale(1, 1.05, 0.5).translate(0, 0.085, r).rotateY(a).translate(x, 0, z);
  const ear = earGeometry(T);
  const std = (o) => new T.MeshStandardMaterial(o);
  return {
    body: bodyGeometry(T), saddle, tassels: mergeGeometries(tassels), howdah, face: faceCloth(T), bands: mergeGeometries([band(T, -0.72, 0.13), band(T, 0.42, 0.13)]),
    pennant: sheet(T, Array.from({ length: 13 }, (_, i) => [0, 1].map((h) => [0, (h ? 0.2 : -0.2) * (1 - i / 12.5), -i / 11]))),
    ears: { L: ear, R: mirror(ear) },
    tusks: mergeGeometries([tusk, mirror(tusk)]), caps: mergeGeometries([cap([0.293, 1.965, 2.68], 0.083), cap([0.33, 1.885, 2.86], 0.078)].flatMap((g) => [g, mirror(g)])),
    nails: { fore: mergeGeometries([-0.75, -0.38, 0, 0.38, 0.75].map((a) => nail(0, 1.08, a, 0.285))), hind: mergeGeometries([-0.6, -0.2, 0.2, 0.6].map((a) => nail(0, -1.23, a, 0.27))) },
    tail: taperedTube(T, [[0, 0, 0], [0, -0.3, -0.13], [0, -0.75, -0.16], [0, -1.15, -0.12]], [0.075, 0.045, 0.032, 0.022], 8), tuft: new T.ConeGeometry(0.055, 0.34, 9).rotateX(Math.PI).translate(0, -1.27, -0.12),
    hide: hideMaterial(T), eye: std({ color: "#1d0f08", roughness: 0.12 }), ivory: std({ color: "#eadfc4", roughness: 0.38 }), horn: std({ color: "#8f8272", roughness: 0.6 }), hair: std({ color: "#191512", roughness: 0.9 }),
    gold: std({ color: "#d09a3e", metalness: 0.85, roughness: 0.36, side: T.DoubleSide }), wood: std({ color: "#5b3417", roughness: 0.5 }), red: std({ color: "#8c1218", roughness: 0.8, side: T.DoubleSide }),
    rug: std({ map: clothTexture(T, 768, 1024, 30, [[0.5, 0.2, 0.09], [0.24, 0.24, 0.05], [0.76, 0.24, 0.05], [0.5, 0.8, 0.09], [0.24, 0.76, 0.05], [0.76, 0.76, 0.05]]), roughness: 0.78, side: T.DoubleSide }),
    mask: std({ map: clothTexture(T, 256, 512, 9, [[0.5, 0.72, 0.14], [0.5, 0.42, 0.08], [0.5, 0.24, 0.05]]), roughness: 0.6, side: T.DoubleSide }),
  };
}

export function createElephant(THREE) {
  const s = (shared ??= build(THREE)), root = new THREE.Group(), bones = {}, world = {};
  for (const name of NAMES) {
    const [parent, x, y, z] = JOINTS[name], bone = (bones[name] = Object.assign(new THREE.Bone(), { name }));
    world[name] = new THREE.Vector3(x, y, z);
    bone.position.copy(world[name]).sub(parent ? world[parent] : new THREE.Vector3());
    (parent ? bones[parent] : root).add(bone);
  }
  const skin = new THREE.SkinnedMesh(s.body, s.hide);
  root.add(skin);
  root.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(NAMES.map((n) => bones[n])));
  skin.frustumCulled = false;
  const fix = (bone, geometry, material) => { const m = new THREE.Mesh(geometry, material); m.position.copy(world[bone]).negate(); bones[bone].add(m); return m; };
  fix("body", s.saddle, s.rug);
  fix("body", s.tassels, s.gold);
  fix("body", s.bands, s.red);
  fix("head", s.face, s.mask);
  fix("head", s.tusks, s.ivory);
  fix("head", s.caps, s.gold);
  for (const k of [1, -1]) {
    const side = k > 0 ? "L" : "R", eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), s.eye);
    eye.position.set(k * 0.405, 2.855, 2.265).sub(world.head);
    bones.head.add(eye);
    fix(`foreFoot${side}`, s.nails.fore, s.horn).position.x = 0;
    fix(`hindFoot${side}`, s.nails.hind, s.horn).position.x = 0;
  }
  const ears = [1, -1].map((k) => {
    const pivot = new THREE.Group();
    pivot.position.set(k * 0.4, 2.98, 1.83).sub(world.head);
    pivot.add(new THREE.Mesh(s.ears[k > 0 ? "L" : "R"], s.hide));
    bones.head.add(pivot);
    return pivot;
  });
  const tail = new THREE.Group();
  tail.position.set(0, 2.62, -1.72).sub(world.body);
  tail.add(new THREE.Mesh(s.tail, s.hide), new THREE.Mesh(s.tuft, s.hair));
  bones.body.add(tail);
  const howdah = new THREE.Group();
  howdah.position.set(0, 3.36, -0.3).sub(world.body);
  for (const part of ["gold", "wood"]) howdah.add(new THREE.Mesh(s.howdah[part], s[part]));
  howdah.add(new THREE.Mesh(s.howdah.cloth, s.red));
  const pennant = new THREE.Mesh(s.pennant.clone(), s.red);
  pennant.position.y = 3.42;
  howdah.add(pennant);
  bones.body.add(howdah);
  root.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));

  let phase = Math.random() * 6, time = Math.random() * 20;
  const elephant = { root, howdah, raise: 0, update };
  function update(dt, walkSpeed = 0) {
    time += dt;
    phase += (dt * walkSpeed * Math.PI * 2) / 2.5;
    const effort = Math.min(1, Math.abs(walkSpeed) / 1.2), up = elephant.raise;
    [["hind", "L", 0], ["fore", "L", 1.6], ["hind", "R", Math.PI], ["fore", "R", Math.PI + 1.6]].forEach(([limbName, side, lag]) => {
      const swing = Math.sin(phase + lag) * 0.34 * effort, lift = Math.max(0, Math.cos(phase + lag)) * effort, fold = limbName === "fore" ? 0.75 : 0.6;
      bones[`${limbName}Up${side}`].rotation.x = -swing - lift * 0.12;
      bones[`${limbName}Low${side}`].rotation.x = lift * fold;
      bones[`${limbName}Foot${side}`].rotation.x = swing * 0.6 - lift * 0.1;
    });
    bones.body.position.y = 2.2 + Math.cos(phase * 2) * 0.025 * effort + Math.sin(time * 1.1) * 0.006;
    bones.body.rotation.z = Math.sin(phase) * 0.025 * effort;
    bones.head.rotation.set(Math.sin(phase * 2 + 0.6) * 0.035 * effort + Math.sin(time * 0.7) * 0.02 - 0.2 * up, Math.sin(time * 0.43) * 0.07, 0);
    TRUNK.slice(0, -1).forEach((_, i) => {
      const reach = [-0.1, -0.42, -0.5, -0.46, -0.3, -0.1, 0.2, 0.3][i] * up;
      bones[`trunk${i}`].rotation.set(reach + Math.sin(time * 1.3 - i * 0.55) * 0.028 * (1 + i * 0.35), 0, Math.sin(time * 0.9 - i * 0.45) * 0.035 * (1 + i * 0.3));
    });
    ears.forEach((ear, i) => (ear.rotation.y = (i ? -1 : 1) * (0.72 - 0.4 * up + 0.16 * Math.sin(time * 1.9 + i * 0.7) * Math.sin(time * 0.6))));
    const wave = pennant.geometry.attributes.position;
    for (let i = 0; i < wave.count; i++) wave.setX(i, Math.sin(wave.getZ(i) * 5 + time * 5) * 0.1 * -wave.getZ(i));
    wave.needsUpdate = true;
    tail.rotation.set(0.08 + Math.sin(time * 1.4) * 0.05, 0, Math.sin(time * 1.9) * 0.16);
  }
  update(0, 0);
  return elephant;
}
