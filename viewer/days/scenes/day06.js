// Day 6: in the lamp-lit war tent Krishna lays out the crocodile formation on the map before Arjuna and his brothers.
// Art: assets/days1-9.png, frame 6.
import { createGlow, createPoser, follow } from "../mace.js";
import { hangShawl } from "./day03.js";
import { playBeats } from "./day02.js";

const TOP = 0.86, WIDE = 4.3, NEAR = 3.2, DEEP = -5.4, WALL = 2.5;

function canvasOf(THREE, w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext("2d"));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const weave = (g) => {
  g.fillStyle = "#a5723f"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { g.fillStyle = ["#c4935522", "#6b431f22", "#e0b87818"][i % 3]; g.fillRect(Math.random() * 512, Math.random() * 512, i % 2 ? 26 : 2, i % 2 ? 2 : 26); }
  g.fillStyle = "#6e1a1c"; g.fillRect(0, 0, 512, 46);
  g.fillStyle = "#d8a24a"; g.fillRect(0, 46, 512, 7); g.fillRect(0, 6, 512, 5);
  for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(i * 32 + 16, 28, 7, 11, 0, 0, 7); g.fill(); }
};

function parchment(g) {
  const fade = g.createRadialGradient(512, 320, 120, 512, 320, 640);
  fade.addColorStop(0, "#e9d3a0"); fade.addColorStop(1, "#a87b43");
  g.fillStyle = fade; g.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? "#7a4f2214" : "#fff3cf18"; g.beginPath(); g.arc(Math.random() * 1024, Math.random() * 640, Math.random() * 16, 0, 7); g.fill(); }
  g.lineCap = "round"; g.lineJoin = "round";
  const path = (ink, w, pts) => { g.strokeStyle = ink; g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); g.stroke(); };
  path("#4f7f92", 15, [[0, 90], [180, 60], [330, 140], [520, 90], [700, 40], [860, 110], [1024, 70]]);
  path("#8fb7bd", 5, [[0, 90], [180, 60], [330, 140], [520, 90], [700, 40], [860, 110], [1024, 70]]);
  g.strokeStyle = "#5a3413"; g.lineWidth = 4; g.strokeRect(36, 36, 952, 568);
  path("#8c1f1a", 9, [[180, 330], [300, 250], [430, 270], [560, 300], [700, 290], [840, 330], [700, 380], [560, 390], [430, 400], [300, 400], [180, 330], [180, 330]]);
  path("#8c1f1a", 6, [[820, 330], [900, 300], [960, 250], [960, 250]]); path("#8c1f1a", 6, [[360, 400], [330, 460], [300, 480], [300, 480]]); path("#8c1f1a", 6, [[600, 390], [620, 450], [660, 480], [660, 480]]);
  g.fillStyle = "#6b2016";
  for (let i = 0; i < 34; i++) { g.beginPath(); g.arc(250 + (i % 17) * 33, 318 + Math.floor(i / 17) * 40, 7, 0, 7); g.fill(); }
  g.fillStyle = "#2f3f63";
  for (let i = 0; i < 30; i++) { g.save(); g.translate(230 + (i % 15) * 40, 510 + Math.floor(i / 15) * 34); g.rotate(0.78); g.fillRect(-6, -6, 12, 12); g.restore(); }
}

function sheet(THREE, n, m, at, u = 1, v = 1) {
  const g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { p.setXYZ(i, ...at(uv.getX(i), uv.getY(i))); uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v); }
  g.computeVertexNormals();
  return g;
}

function buildTent(THREE) {
  const tent = new THREE.Group(), side = canvasOf(THREE, 512, 512, weave);
  side.wrapS = side.wrapT = THREE.RepeatWrapping;
  const cloth = new THREE.MeshStandardMaterial({ map: side, roughness: 0.95, side: THREE.DoubleSide, emissive: "#ff9a3c", emissiveMap: side, emissiveIntensity: 0.07 });
  const wood = new THREE.MeshStandardMaterial({ color: "#4a2a14", roughness: 0.55 }), brass = new THREE.MeshStandardMaterial({ color: "#c8923c", metalness: 0.85, roughness: 0.32 });
  const add = (g, m, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; tent.add(mesh); return mesh; };
  const lathe = (points, around) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), around);
  const mid = (NEAR + DEEP) / 2, half = (NEAR - DEEP) / 2;
  tent.userData.cloth = cloth;
  add(sheet(THREE, 60, 60, (a, b) => {
    const u = a * 2 - 1, w = b * 2 - 1, d = Math.max(Math.abs(u), Math.abs(w) * 0.92), sag = 0.12 * Math.sin(Math.PI * Math.min(1, d)) * Math.abs(Math.sin(Math.atan2(w, u) * 4));
    return [u * (WIDE + 0.35), WALL + 0.02 + 2.3 * (1 - Math.min(1, d)) ** 1.25 - sag, mid - w * (half + 0.35)];
  }, 5, 5), cloth);
  const folds = (s) => 0.07 * Math.sin(s * 46) + 0.04 * Math.sin(s * 101 + 1);
  const wall = (from, to) => add(sheet(THREE, 120, 10, (a, b) => {
    const nx = to[1] - from[1], nz = from[0] - to[0], n = Math.hypot(nx, nz), out = folds(a) * (1.2 - b);
    return [from[0] + (to[0] - from[0]) * a + (nx / n) * out, b * (WALL + 0.16), from[1] + (to[1] - from[1]) * a + (nz / n) * out];
  }, 4, 1), cloth);
  wall([-WIDE, NEAR], [-WIDE, DEEP]); wall([-WIDE, DEEP], [WIDE, DEEP]); wall([WIDE, DEEP], [WIDE, NEAR]);
  for (const k of [-1, 1]) add(sheet(THREE, 40, 24, (a, b) => {
    const tie = 1 - 0.62 * Math.exp(-(((b - 0.45) / 0.22) ** 2));
    return [k * (WIDE - a * 1.75 * tie * (0.7 + 0.3 * b)), b * (WALL + 0.02), NEAR + 0.06 * Math.sin(a * 24) + 0.02];
  }, 1.2, 1), cloth);
  const post = lathe([[0.1, 0], [0.11, 0.08], [0.06, 0.14], [0.075, 0.9], [0.055, 1.6], [0.07, 2.2], [0.1, 2.36], [0.06, 2.44], [0.05, 2.6]], 18);
  for (const [x, z] of [[-WIDE + 0.1, NEAR], [WIDE - 0.1, NEAR], [-WIDE + 0.15, DEEP + 0.15], [WIDE - 0.15, DEEP + 0.15], [-2.7, DEEP + 0.4], [2.7, DEEP + 0.4]]) add(post, wood, x, 0, z);
  const shield = [lathe([[0.42, 0], [0.4, 0.05], [0.26, 0.11], [0.1, 0.14]], 36), lathe([[0.13, 0.12], [0.11, 0.17], [0.05, 0.21], [0, 0.22]], 20), new THREE.TorusGeometry(0.42, 0.022, 8, 40).rotateX(Math.PI / 2)];
  const hide = new THREE.MeshStandardMaterial({ color: "#5a1d18", roughness: 0.6, side: THREE.DoubleSide });
  for (const [x, y] of [[-1.75, 1.75], [1.75, 1.75]]) shield.forEach((g, i) => (add(g, i ? brass : hide, x, y, DEEP + 0.2).rotation.x = Math.PI / 2));
  const shaft = new THREE.CylinderGeometry(0.018, 0.02, 2.5, 8), tip = lathe([[0, 1.62], [0.045, 1.4], [0.02, 1.3], [0.028, 1.24]], 10);
  [-3.7, -3.45, -3.2, 3.2, 3.45, 3.7].forEach((x, i) => { const spear = add(shaft, wood, x, 1.27, DEEP + 0.5); spear.rotation.set(-0.12, 0, (i % 3 - 1) * 0.05); spear.add(new THREE.Mesh(tip, brass)); });
  return { tent, wood, brass, add, lathe };
}

function buildTable(THREE, { wood, brass, add, lathe }) {
  const w = 1.62, d = 0.66, s = new THREE.Shape(), r = 0.12, z0 = -1.15;
  s.moveTo(-w + r, -d).lineTo(w - r, -d).quadraticCurveTo(w, -d, w, -d + r).lineTo(w, d - r).quadraticCurveTo(w, d, w - r, d).lineTo(-w + r, d).quadraticCurveTo(-w, d, -w, d - r).lineTo(-w, -d + r).quadraticCurveTo(-w, -d, -w + r, -d);
  const oak = new THREE.MeshStandardMaterial({ map: canvasOf(THREE, 512, 256, (g) => { g.fillStyle = "#5c3418"; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 420; i++) { g.fillStyle = ["#7a4a2440", "#3a1d0b40"][i % 2]; g.fillRect(Math.random() * 512 - 60, Math.random() * 256, 90 + Math.random() * 260, 1.4); } }), roughness: 0.45 });
  oak.map.wrapS = oak.map.wrapT = THREE.RepeatWrapping;
  oak.map.repeat.set(0.4, 0.8);
  add(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 4 }).rotateX(-Math.PI / 2), oak, 0, TOP - 0.07, z0);
  add(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelSize: 0.01, bevelThickness: 0.01 }).scale(0.92, 0.86, 1).rotateX(-Math.PI / 2), wood, 0, TOP - 0.17, z0);
  const leg = lathe([[0.05, 0], [0.08, 0.05], [0.05, 0.12], [0.075, 0.3], [0.045, 0.45], [0.08, 0.58], [0.06, 0.7]], 18);
  for (const x of [-1.4, 1.4]) for (const z of [-0.46, 0.46]) add(leg, wood, x, 0, z0 + z);
  const map = canvasOf(THREE, 1024, 640, parchment);
  add(sheet(THREE, 40, 24, (a, b) => { const e = Math.max(0, Math.abs(a - 0.5) - 0.44) / 0.06; return [(a - 0.5) * 2.1, TOP + 0.008 + 0.05 * e * e, z0 - (b - 0.5) * 1.12]; }), new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide }));
  const roll = new THREE.MeshStandardMaterial({ color: "#d9bd84", roughness: 0.9 });
  [[1.38, -1.38, 0.5], [1.42, -1.27, 0.62]].forEach(([x, z, turn]) => { const scroll = add(new THREE.CylinderGeometry(0.036, 0.036, 0.5, 18).rotateZ(Math.PI / 2), roll, x, TOP + 0.04, z); scroll.rotation.y = turn; for (const k of [-1, 1]) { const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), brass); knob.position.x = k * 0.27; scroll.add(knob); } });
  const pawn = lathe([[0.034, 0], [0.036, 0.012], [0.018, 0.026], [0.013, 0.06], [0.022, 0.066], [0.012, 0.074], [0.02, 0.09], [0.014, 0.106], [0, 0.112]], 20);
  const dark = new THREE.MeshStandardMaterial({ color: "#31415f", metalness: 0.5, roughness: 0.35 });
  [[0.62, -1.24], [0.44, -1.14], [0.25, -1.24], [0.06, -1.1]].forEach(([x, z]) => add(pawn, brass, x, TOP + 0.01, z));
  [[-0.5, -0.82], [-0.25, -0.76], [0, -0.79], [0.25, -0.75], [0.5, -0.82]].forEach(([x, z]) => add(pawn, dark, x, TOP + 0.01, z));
  return add(pawn, brass, -0.12, TOP + 0.01, -1.42);
}

function buildCamp(THREE, cloth, wood) {
  const camp = new THREE.Group(), canvas = cloth.clone(), roof = new THREE.LatheGeometry([[2.5, 0], [2.42, 1.35], [2.72, 1.42], [1.5, 2.25], [0.62, 3.1], [0.1, 3.8], [0.03, 4]].map(([x, y]) => new THREE.Vector2(x, y)), 14), uv = roof.attributes.uv, pole = new THREE.CylinderGeometry(0.03, 0.04, 1.5, 8).translate(0, 4.4, 0), flag = new THREE.PlaneGeometry(0.9, 0.4, 8, 1).translate(0.48, 4.9, 0);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 2);
  canvas.emissiveIntensity = 0.16;
  const red = new THREE.MeshStandardMaterial({ color: "#7a1c1c", side: THREE.DoubleSide, roughness: 0.9 });
  for (const [x, z, size, turn] of [[-11.5, 10, 1, 0.4], [11.5, 11, 1.1, 1], [-14, 1, 1.15, 0], [14, 0, 1, 2], [-13, 19, 1.1, 1.4], [13.5, 20, 1, 0.2], [-20, 8, 1.2, 0.7], [20, 9, 1.2, 2.2], [-8, -12, 1.1, 1.2], [8.5, -13, 1.15, 0.5], [0, -19, 1.2, 0], [-19, -9, 1.1, 2], [19, -10, 1.1, 1]]) {
    const one = new THREE.Group();
    one.add(new THREE.Mesh(roof, canvas), new THREE.Mesh(pole, wood), new THREE.Mesh(flag, red));
    one.position.set(x, 0, z);
    one.rotation.y = turn;
    one.scale.setScalar(size);
    one.traverse((o) => (o.castShadow = o.receiveShadow = true));
    camp.add(one);
  }
  return camp;
}

const LATE = 1.4, HAND = [{ t: 0, at: [-0.24, 1.0, -1.72], lean: 0.12, look: 0.12 }, { t: 5, at: [-0.24, 1.02, -1.72], lean: 0.16, look: 0.16 }, { t: 6.4, at: [-0.13, 1.03, -1.5], lean: 0.42, look: 0.2 }, { t: 8.6, at: [-0.36, 1.03, -1.33], lean: 0.5, look: 0.2 }, { t: 9.6, at: [-0.3, 1.14, -1.62], lean: 0.24, look: 0.1 }, { t: 11, at: [-0.26, 1.06, -1.72], lean: 0.1, look: -0.04 }, { t: 16, at: [-0.26, 1.04, -1.72], lean: 0.08, look: -0.04 }];

export default {
  title: "Night council",
  line: "When the fires burn low, the war is fought again on a sheet of parchment.",
  mood: "night",
  length: 22,
  cues: [3.4, 11.1],
  frames: [{ size: "bust", side: 0.35 }, { size: "bust", side: 0.3 }],
  async build(stage) {
    const { THREE, root } = stage, v = (...a) => new THREE.Vector3(...a), { smoothstep } = THREE.MathUtils;
    stage.mood("night", { top: "#060a18", low: "#1b2642", at: [-0.6, 0.55, 0.35], power: 1.1, fill: 0.26, fog: [16, 80], mist: 0.55, wind: 0.2, grass: 0 });
    const made = buildTent(THREE), moved = buildTable(THREE, made);
    root.add(made.tent, buildCamp(THREE, made.tent.userData.cloth, made.wood));
    const standing = made.lathe([[0.2, 0], [0.2, 0.03], [0.09, 0.08], [0.03, 0.16], [0.025, 0.7], [0.05, 0.76], [0.025, 0.82], [0.022, 1.42], [0.05, 1.48], [0.15, 1.56], [0.17, 1.6], [0.13, 1.58], [0.02, 1.53]], 28);
    const bowl = made.lathe([[0.05, 0], [0.055, 0.012], [0.02, 0.03], [0.03, 0.05], [0.075, 0.075], [0.085, 0.09], [0.06, 0.08], [0, 0.07]], 24);
    const fire = canvasOf(THREE, 64, 128, (g) => {
      for (const [ink, w, h] of [["#ff5a0a", 26, 112], ["#ffa52e", 19, 88], ["#ffe9a6", 11, 58]]) {
        g.filter = "blur(4px)"; g.fillStyle = ink; g.beginPath(); g.moveTo(32, 122 - h); g.bezierCurveTo(32 + w * 0.4, 122 - h * 0.55, 32 + w, 122 - h * 0.35, 32 + w * 0.6, 112); g.quadraticCurveTo(32, 124, 32 - w * 0.6, 112); g.bezierCurveTo(32 - w, 122 - h * 0.35, 32 - w * 0.4, 122 - h * 0.55, 32, 122 - h); g.fill();
      }
    });
    const lamps = [[-3.1, 1.64, -3.4, standing, 9, 0.2], [3.1, 1.64, -3.4, standing, 9, 0.2], [-1.22, TOP + 0.1, -0.86, bowl, 3.6, 0.1], [1.05, TOP + 0.1, -0.78, bowl, 3.6, 0.1]].map(([x, y, z, shape, power, size], i) => {
      made.add(shape, made.brass, x, i < 2 ? 0 : TOP + 0.01, z);
      const glow = createGlow(THREE, "#ff9f45", [[0, 0.9], [0.08, 0.5], [0.3, 0.12], [1, 0]]), light = new THREE.PointLight("#ffa552", power, 13, 1.5);
      glow.position.set(x, y + size * 0.5, z); glow.scale.setScalar(size * 9);
      light.position.set(x, y + 0.24, z);
      root.add(glow, light);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: fire, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      flame.center.set(0.5, 0.08);
      flame.position.set(x, y - 0.02, z);
      root.add(flame);
      return { light, power, i, flame, size };
    });
    const face = new THREE.PointLight("#ffb56b", 5, 7, 1.4);
    face.position.set(0, 2.2, 0.2);
    root.add(face);

    const krishna = await stage.hero("krishna", { z: -2.2, clip: "hold" }), pose = createPoser(THREE, krishna, root), hang = hangShawl(THREE, krishna);
    let clock = 0;
    stage.each((dt, seconds) => {
      clock += dt;
      const now = seconds - LATE, flare = Math.exp(-(((seconds - 15.7) / 0.7) ** 2)), p = follow(THREE, HAND, now), breath = 0.01 * Math.sin(clock * 1.4);
      krishna.bend("spine", p.lean * 0.6, 0, 0).bend("chest", p.lean * 0.45 + breath, 0, 0).bend("neck", p.look * 0.4 - p.lean * 0.2, 0, 0).bend("head", p.look * 0.6 - p.lean * 0.25, -0.35 * smoothstep(now, 9.4, 10.6) - 0.3 * smoothstep(now, 2.4, 3.6) * (1 - smoothstep(now, 5, 6)), 0);
      krishna.root.updateWorldMatrix(true, true);
      pose.palm("R", v(...p.at), v(0.12, -0.42, 0.9), v(0.95, 0.15, 0), v(-1, -0.3, 0), 0.35);
      hang();
      pose.palm("L", v(0.3, 1.02 - p.lean * 0.12, -1.76 + p.lean * 0.1), v(-0.05, -0.12, 1), v(-0.95, 0.2, 0), v(1, -0.2, 0), 0.12);
      moved.position.lerpVectors(v(-0.12, TOP + 0.01, -1.36), v(-0.35, TOP + 0.01, -1.16), smoothstep(now, 6.6, 8.6));
      lamps.forEach(({ light, power, i, flame, size }) => {
        const lick = 0.86 + 0.09 * Math.sin(clock * 11 + i * 2) + 0.07 * Math.sin(clock * 17.3 + i);
        light.intensity = power * lick * (1 + 0.9 * flare);
        flame.scale.set(size * (1.25 - 0.25 * lick), size * 2.2 * lick * (1 + 0.8 * flare), 1);
        flame.material.rotation = 0.07 * Math.sin(clock * 5.3 + i * 1.7);
      });
    });

    const counsel = async (name, { x, z, turn, tint, nod, hand }) => {
      const man = await stage.hero(name, { x, z, turn, clip: "stand" });
      ["bow", "arrow", "quiver", "string", "mace"].forEach((part) => man.show(part, false));
      if (tint) man.root.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(tint); } });
      const arms = createPoser(THREE, man, root), beat = 0.5 + Math.random();
      stage.each((dt, now) => {
        man.bend("spine", 0.2 + 0.03 * Math.sin(clock * 0.8 + beat), 0, 0).bend("chest", 0.1 + 0.01 * Math.sin(clock * 1.5 + beat), 0, 0).bend("head", 0.08 + nod(now - LATE), 0.1 * Math.sin(clock * 0.5 + beat * 3), 0);
        man.root.updateWorldMatrix(true, true);
        for (const side in hand) arms.palm(side, v(...hand[side][0]), v(...hand[side][1]), v(...hand[side][2]), v(...hand[side][3]), 0.15);
      });
    };
    await counsel("arjuna", { x: -1.32, z: -2.12, turn: 0.55, nod: (t) => -0.2 * smoothstep(t, 1.2, 2.4) * (1 - smoothstep(t, 6, 7)) - 0.14 * smoothstep(t, 9.4, 10.5), hand: { L: [[-0.94, 0.925, -1.68], [0.45, -0.2, 0.85], [-0.8, 0.1, 0.4], [0.7, -0.4, -0.3]] } });
    await counsel(stage.has("bhima") ? "bhima" : "arjuna", { x: 1.36, z: -2.1, turn: -0.6, tint: stage.has("bhima") ? null : "#b9cf9f", nod: (t) => 0.1 * Math.sin(t * 0.7), hand: { R: [[0.97, 0.925, -1.68], [-0.45, -0.2, 0.85], [0.8, 0.1, 0.4], [-0.7, -0.4, -0.3]] } });
    if (stage.has("abhimanyu")) await counsel("abhimanyu", { x: 2.2, z: -1.1, turn: -1.5, nod: () => 0.05, hand: {} });

    stage.army({ x: -10, z: -2, cols: 3, rows: 4, gap: 2, turn: 0.5, cloth: "#38507a", flags: 1 });
    stage.army({ x: 10, z: -2, cols: 3, rows: 4, gap: 2, turn: -0.5, cloth: "#38507a", flags: 1 });
    stage.army({ x: -8.6, z: 13, cols: 4, rows: 2, gap: 1.5, turn: 0.4, cloth: "#38507a", flags: 1 });
    stage.army({ x: 9.4, z: 13.4, cols: 4, rows: 2, gap: 1.5, turn: -0.3, cloth: "#38507a", flags: 1 });
    stage.army({ x: 0, z: -13, cols: 12, rows: 3, gap: 1.8, cloth: "#38507a", flags: 3 });
    for (const [x, z] of [[-6.4, 5.2], [6.2, 6], [-8, 15.5], [8.4, 16]]) {
      stage.puffs({ kind: "fire", at: [x, 0.2, z], spread: [0.25, 0.05, 0.25], rate: 40, size: 0.6, alpha: 0.5 });
      stage.puffs({ kind: "ember", at: [x, 0.8, z], spread: [0.3, 0.3, 0.3], rate: 8 });
      const camp = new THREE.PointLight("#ff8436", 14, 12, 1.4);
      camp.position.set(x, 1, z);
      root.add(camp);
    }
    stage.puffs({ kind: "gold", at: [0, 2, -1], spread: [2.6, 0.9, 2], rate: 9, size: 0.018 });
    for (const [x, z] of [[-6.4, 5.2], [6.2, 6]]) stage.puffs({ kind: "smoke", at: [x, 1.6, z], spread: [0.3, 0.3, 0.3], rate: 5, size: 1.5, alpha: 0.2, wind: [0.4, 0, 0] });
    const arjuna = stage.speaker("arjuna"), others = ["bhima", "abhimanyu"].map(stage.speaker);
    this.beats = [
      [0, () => { arjuna.feel("grief", 0.7); krishna.feel("calm"); others.forEach((man) => man?.feel("resolve", 0.6)); }],
      [7.2, () => { arjuna.feel("grief", 0.4); krishna.feel("serene", 0.6); }],
      [13, () => { arjuna.feel("awe", 0.5); others.forEach((man) => man?.feel("awe", 0.4)); }],
      [15.4, () => { krishna.feel("serene"); arjuna.feel("resolve"); others.forEach((man) => man?.feel("resolve")); }],
    ];
    stage.shots([
      { t: 0, move: "push", on: [0, 1.6, -1.8], world: true, angle: [0.28, 0.02], reach: [18, 4.6], rise: [0.3, 0.15], fov: 44, ease: "out", hand: 0.2 },
      { t: 5.6, move: "orbit", on: [0, 1.05, -1.4], world: true, angle: [-0.5, 0.5], reach: [2.7, 2.5], rise: [0.95, 0.85], fov: 48, ease: "soft", hand: 0.15 },
      { t: 9.8, move: "over", on: arjuna, to: krishna, side: 0.5, reach: 1.2, fov: 40, hand: 0.15 },
      { t: 15, move: "push", on: [1.05, 1.13, -0.78], world: true, angle: [0.1, 0.25], reach: [1.9, 1], rise: 0.12, fov: 32, ease: "soft", hand: 0.1 },
      { t: 17, move: "crane", on: [0, 1.7, -0.5], world: true, angle: [0.05, -0.08], reach: [4.4, 24], rise: [0.1, 8], fov: 48, ease: "in", hand: 0.1 },
    ]);
  },
  update(seconds) {
    playBeats(this.beats, seconds);
  },
};
