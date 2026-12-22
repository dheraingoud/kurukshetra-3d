// Day 1: Arjuna sinks in despair between the armies, Krishna answers, and the Vishwaroopam rises over the battlefield.
// Art: assets/days1-9.png, frames 1 to 4. The giant is baked from posed copies of the Krishna model.
import { createGlow, createMace, createPoser, follow } from "../mace.js";
import { lengthOf, loudness } from "../speech.js";
import { createChakra, hangShawl } from "./day03.js";

const SIZE = 17, HOME = [0.5, -30];
const SPOKEN = 28.7;
const KNEEL = { sink: 0.46, back: -0.5, heel: 0.95 }, FACE = [-0.09, 1.16, 0.4], KNEE = [0.2, 0.98, 0.46];
const DECK = [
  { t: 0, sink: 0.03, back: -0.12, heel: 0, bow: 0.12, head: 0.3, turn: 0, R: [-0.24, 1.0, 0.24], L: [0.26, 1.0, 0.24], up: 0, arms: 0 },
  { t: 1.8, sink: 0.08, back: -0.2, heel: 0.3, bow: 0.22, head: 0.45, turn: 0, R: [-0.2, 1.02, 0.3], L: [0.24, 1.0, 0.28], up: 0, arms: 0.7 },
  { t: 5, ...KNEEL, bow: 0.42, head: 0.6, turn: 0, R: FACE, L: KNEE, up: 0.4, arms: 1 },
  { t: 8.6, ...KNEEL, bow: 0.4, head: 0.55, turn: 0, R: FACE, L: KNEE, up: 0.4, arms: 1 },
  { t: 11.5, ...KNEEL, bow: 0.16, head: -0.06, turn: 0.55, R: [-0.12, 1.0, 0.42], L: KNEE, up: 0, arms: 1 },
  { t: 18.6, ...KNEEL, bow: 0.12, head: -0.1, turn: 0.55, R: [-0.12, 1.0, 0.42], L: KNEE, up: 0, arms: 1 },
  { t: 22.5, ...KNEEL, bow: -0.02, head: -0.34, turn: 1.45, R: [-0.075, 1.22, 0.36], L: [0.075, 1.22, 0.36], up: 1, arms: 1 },
  { t: 36.5, ...KNEEL, bow: 0.02, head: -0.4, turn: 1.45, R: [-0.075, 1.25, 0.36], L: [0.075, 1.25, 0.36], up: 1, arms: 1 },
  { t: 39.6, ...KNEEL, sink: 0.4, bow: 0.12, head: 0.1, turn: 0.55, R: [-0.075, 1.2, 0.34], L: [0.075, 1.2, 0.34], up: 1, arms: 1 },
  { t: 42.4, sink: 0.03, back: -0.14, heel: 0, bow: 0, head: -0.05, turn: -0.1, R: [-0.24, 1.0, 0.24], L: [0.26, 1.0, 0.24], up: 0, arms: 0 },
  { t: 47, sink: 0.02, back: -0.14, heel: 0, bow: -0.04, head: -0.08, turn: -0.15, R: [-0.24, 1.0, 0.24], L: [0.26, 1.0, 0.24], up: 0, arms: 0 },
];
const DAWN = { top: "#5f8dc0", low: "#fccd92", sun: "#ffd9a0", at: [0.55, 0.3, 0.75], power: 2.9, fill: 0.62, fog: [20, 95], cloud: 0.85, glow: 1.1 };
const COSMOS = { top: "#05051c", low: "#2a1740", sun: "#ffe6c2", at: [0.45, 0.42, 0.8], power: 2.1, fill: 0.6, fog: [28, 150], cloud: 0.6, glow: 0.4, stars: 1 };
const FANS = [80, 56, 33, 10, -13];

const NOISE = `
  float hash1(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float cloud(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash1(i), hash1(i + vec3(1,0,0)), f.x), mix(hash1(i + vec3(0,1,0)), hash1(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash1(i + vec3(0,0,1)), hash1(i + vec3(1,0,1)), f.x), mix(hash1(i + vec3(0,1,1)), hash1(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

function divine(material, uniforms, speaks) {
  const skin = material.clone();
  Object.assign(skin, { fog: false, emissiveMap: skin.map ?? null, envMapIntensity: 1.2 });
  skin.emissive?.set(skin.map ? "#dde2ff" : skin.color);
  skin.emissiveIntensity = 0.32;
  skin.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vBody; ${speaks ? "attribute vec2 jaw; varying vec2 vJaw; uniform float uOpen;" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvBody = position; ${speaks ? "vJaw = jaw; transformed += vec3(0.0, -0.0125, -0.0035) * jaw.x * uOpen;" : ""}`);
    if (speaks) shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOpen; varying vec2 vJaw;")
      .replace("#include <map_fragment>", "#include <map_fragment>\nfloat part = (vJaw.x + 0.16) / 1.16; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.008, 0.008), smoothstep(0.25, 0.75, 4.0 * part * (1.0 - part)) * vJaw.y * smoothstep(0.08, 0.35, uOpen));");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vBody; uniform float uShow; uniform float uTime; ${NOISE}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        float mist = cloud(vBody * 9.0 + vec3(0.0, -uTime * 0.5, 0.0)) * 0.65 + cloud(vBody * 26.0) * 0.35;
        float keep = min(uShow * 2.2 - 0.3 + (vBody.y - 1.3) * 0.25, (vBody.y - 0.62) * 2.6) - mist;
        if (keep < 0.0) discard;`)
      .replace("#include <opaque_fragment>", `
        float edge = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6);
        outgoingLight += vec3(1.0, 0.72, 0.34) * (edge * 0.75 + 1.8 * smoothstep(0.16, 0.0, keep) + 0.5 * smoothstep(1.15, 0.7, vBody.y));
        #include <opaque_fragment>`);
  };
  return skin;
}

function bake(THREE, hero, room, meshes, wanted, uniforms, skins) {
  const group = new THREE.Group(), toRoom = room.matrixWorld.clone().invert(), p = new THREE.Vector3(), n = new THREE.Vector3(), index = new THREE.Vector4();
  hero.root.updateWorldMatrix(true, false);
  hero.root.updateMatrixWorld(true);
  hero.root.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.visible || !meshes.test(mesh.name)) return;
    const g = mesh.geometry, count = g.attributes.position.count, place = new Float32Array(count * 3), slope = new Float32Array(count * 3), keep = new Uint8Array(count), matrix = toRoom.clone().multiply(mesh.matrixWorld);
    const names = mesh.isSkinnedMesh ? mesh.skeleton.bones.map((b) => wanted(b.name)) : null;
    let owner = mesh.parent;
    while (owner && !owner.isBone) owner = owner.parent;
    for (let i = 0; i < count; i++) {
      if (names) {
        index.fromBufferAttribute(g.attributes.skinIndex, i);
        const w = g.attributes.skinWeight;
        keep[i] = [0, 1, 2, 3].reduce((s, c) => s + (names[index.getComponent(c)] ? w.getComponent(i, c) : 0), 0) > 0.5 ? 1 : 0;
      } else keep[i] = owner && wanted(owner.name) ? 1 : 0;
      if (!keep[i]) continue;
      p.fromBufferAttribute(g.attributes.position, i);
      n.fromBufferAttribute(g.attributes.normal, i).multiplyScalar(0.01).add(p);
      if (names) { mesh.applyBoneTransform(i, p); mesh.applyBoneTransform(i, n); }
      p.applyMatrix4(matrix); n.applyMatrix4(matrix).sub(p).normalize();
      p.toArray(place, i * 3); n.toArray(slope, i * 3);
    }
    const old = g.index ? g.index.array : Array.from({ length: count }, (_, i) => i), faces = [];
    for (let i = 0; i < old.length; i += 3) if (keep[old[i]] && keep[old[i + 1]] && keep[old[i + 2]]) faces.push(old[i], old[i + 1], old[i + 2]);
    if (!faces.length) return;
    const slot = new Map(), order = [];
    faces.forEach((f, i) => { if (!slot.has(f)) { slot.set(f, order.length); order.push(f); } faces[i] = slot.get(f); });
    const pick = (read, size) => new THREE.Float32BufferAttribute(order.flatMap((f) => Array.from({ length: size }, (_, c) => read(f, c))), size);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", pick((f, c) => place[f * 3 + c], 3));
    shape.setAttribute("normal", pick((f, c) => slope[f * 3 + c], 3));
    if (g.attributes.jaw) shape.setAttribute("jaw", pick((f, c) => g.attributes.jaw.getComponent(f, c), 2));
    if (g.attributes.uv) shape.setAttribute("uv", pick((f, c) => g.attributes.uv.getComponent(f, c), 2));
    shape.setIndex(faces);
    const material = skins.get(mesh.material) ?? skins.set(mesh.material, divine(mesh.material, uniforms, !!g.attributes.jaw)).get(mesh.material);
    group.add(Object.assign(new THREE.Mesh(shape, material), { frustumCulled: false }));
  });
  return group;
}

function conch(THREE) {
  const pts = [], n = 120, around = 18, faces = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n, a = s * Math.PI * 10, grow = s < 0.6 ? 0.1 + 0.9 * (s / 0.6) ** 1.5 : 0.07 + 0.93 * (1 - (s - 0.6) / 0.4) ** 1.3, y = 0.13 - 0.12 * Math.min(1, s / 0.6) - 0.2 * Math.max(0, (s - 0.6) / 0.4), r = 0.05 * grow, c = 0.022 * grow;
    for (let k = 0; k <= around; k++) { const b = (k / around) * Math.PI * 2; pts.push(Math.cos(a) * c + Math.cos(a + b) * r, y + Math.sin(b) * r * 0.75, Math.sin(a) * c + Math.sin(a + b) * r); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < around; k++) { const a = i * (around + 1) + k, b = a + around + 1; faces.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)).setIndex(faces);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#fff4e2", roughness: 0.35, emissive: "#ffe3b8", emissiveIntensity: 0.5, side: THREE.DoubleSide, fog: false }));
}

function lotus(THREE) {
  const flower = new THREE.Group(), petal = new THREE.SphereGeometry(0.05, 10, 8).scale(0.55, 1.5, 0.16).translate(0, 0.07, 0);
  [[8, 1.15, "#f7a3bd"], [8, 0.75, "#fbc3d2"], [6, 0.35, "#ffe2ea"]].forEach(([n, open, color], ring) => {
    const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.6, fog: false });
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(petal, material); m.rotation.set(open, (i / n) * Math.PI * 2 + ring * 0.4, 0, "YXZ"); flower.add(m); }
  });
  return flower;
}

function aura(THREE, uniforms) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 8.4), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uShow, uTime; varying vec2 vAt; ${NOISE}
      const float TAU = 6.2831853;
      float line(float d, float w) { return exp(-d * d / (w * w)); }
      float petals(vec2 p, float n, float inner, float outer, float spin) {
        float r = length(p), a = atan(p.y, p.x) + spin, k = abs(fract(a * n / TAU) - 0.5) * 2.0, t = clamp((r - inner) / (outer - inner), 0.0, 1.0);
        float shape = 2.15 * sqrt(t) * (1.0 - t) * (1.0 - 0.25 * t);
        return (line(k - shape, 0.1) + 0.16 * step(k, shape)) * step(inner, r) * step(r, outer);
      }
      void main() {
        float r = length(vAt), a = atan(vAt.y, vAt.x);
        vec2 q = vec2(cos(a), sin(a));
        float ray = pow(cloud(vec3(q * 7.0, uTime * 0.12)), 3.0) * 1.6 + pow(cloud(vec3(q * 19.0, 4.0 - uTime * 0.2)), 4.0) * 1.5;
        float rays = ray * smoothstep(4.1, 0.5, r) * smoothstep(0.1, 0.8, r);
        float rings = petals(vAt, 16.0, 0.62, 0.95, uTime * 0.09) + petals(vAt, 28.0, 1.02, 1.32, -uTime * 0.06) * 0.85 + petals(vAt, 44.0, 1.42, 1.64, uTime * 0.045) * 0.7;
        for (int i = 0; i < 4; i++) { float at = i == 0 ? 0.58 : i == 1 ? 0.985 : i == 2 ? 1.37 : 1.69; rings += line(r - at, 0.012) * 1.2; }
        rings += line(r - 1.75, 0.02) * smoothstep(0.25, 0.0, abs(fract(a * 72.0 / TAU + uTime * 0.1) - 0.5)) * 1.5;
        float core = exp(-r * r * 1.15) * 0.95 + exp(-r * 1.25) * 0.25;
        float open = smoothstep(0.0, 1.0, uShow * 2.4 - r * 0.55);
        vec3 ink = vec3(1.0, 0.6, 0.2) * (rays * 0.5 + core * 0.26) + vec3(1.0, 0.7, 0.3) * rings * 0.3 + vec3(1.0, 0.88, 0.66) * core * 0.05;
        gl_FragColor = vec4(ink * open * smoothstep(4.2, 2.6, r), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

function galaxies(THREE, uniforms) {
  const group = new THREE.Group();
  [[-1.95, 2.1, -1, 1.1, "#8fb6ff", 0.9], [2.05, 1.85, -1.1, 1.25, "#ffb0e0", -0.7], [-1.35, 2.75, -1.3, 0.7, "#ffd79a", 0.4], [1.3, 2.9, -1.3, 0.75, "#a9a0ff", 1.2], [-2.6, 1.2, -1.2, 0.7, "#ff9fb8", -1]].forEach(([x, y, z, size, ink, tilt], i) => {
    const swirl = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uInk: { value: new THREE.Color(ink) }, uSeed: { value: i * 3.7 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float uShow, uTime, uSeed; uniform vec3 uInk; varying vec2 vAt; ${NOISE}
        void main() {
          float r = length(vAt), a = atan(vAt.y, vAt.x) + log(r + 0.04) * 2.6 - uTime * 0.12;
          float arm = pow(0.5 + 0.5 * cos(a * 2.0), 2.2) * exp(-r * 3.0) * smoothstep(1.0, 0.5, r);
          float dust = 0.45 + 0.9 * cloud(vec3(vAt * 7.0, uSeed)), star = step(0.93, cloud(vec3(vAt * 60.0, uSeed))) * smoothstep(0.95, 0.2, r);
          gl_FragColor = vec4((uInk * (arm * dust * 1.0 + star * 0.8 * arm * 3.0) + vec3(1.0, 0.9, 0.75) * exp(-r * r * 90.0) * 0.8) * smoothstep(0.45, 1.0, uShow), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    swirl.position.set(x, y, z);
    swirl.rotation.set(tilt * 0.8, tilt * 0.5, tilt);
    group.add(swirl);
  });
  return group;
}

function humble(crowd) {
  const { material } = crowd.root.children[0], bow = { value: 0 }, dress = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    dress(shader);
    shader.uniforms.uBow = bow;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uBow;").replace("#include <project_vertex>", `
      { float a = uBow * 0.95 * smoothstep(0.85, 1.05, transformed.y); vec2 p = transformed.yz - vec2(0.95, 0.0);
        transformed.yz = vec2(0.95 + p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); transformed.y -= 0.3 * uBow; }
      #include <project_vertex>`);
  };
  return bow;
}

async function createVishwaroopam(stage) {
  const { THREE, root } = stage, uniforms = { uShow: { value: 0 }, uTime: { value: 0 }, uOpen: { value: 0 } }, skins = new Map(), giant = new THREE.Group(), v = (...a) => new THREE.Vector3(...a);
  const model = await stage.hero("krishna", { clip: "hold" }), pose = createPoser(THREE, model, root), hang = hangShawl(THREE, model);
  const isArm = (side) => (name) => new RegExp(`^(upperarm|forearm|hand|index\\d|middle\\d|ring\\d|pinky\\d|thumb\\d|grip)_${side}`).test(name);
  const reset = () => model.root.updateWorldMatrix(true, true);
  model.update(0);
  model.bend("head", 0.03, 0, 0);
  model.update(0);
  pose.palm("R", v(-0.27, 1.3, 0.3), v(-0.05, 1, 0.12), v(1, 0, 0.1), v(-0.8, -1, 0.1), 0.04);
  pose.palm("L", v(0.27, 1.02, 0.34), v(0.25, -0.35, 0.9), v(0.9, 0.35, 0), v(0.9, -1, -0.2), 0.12);
  hang();
  reset();
  const body = bake(THREE, model, root, /./, () => true, uniforms, skins);
  giant.add(body);

  const arms = [], gifts = [], chakra = createChakra(THREE, 0.2), treasures = { "1L": conch(THREE), "3R": lotus(THREE) };
  FANS.forEach((degrees, i) => {
    model.relax().update(0);
    const a = THREE.MathUtils.degToRad(degrees), hold = {};
    for (const [side, k] of [["R", -1], ["L", 1]]) {
      const reach = 0.505, wrist = v(k * (0.2 + Math.cos(a) * reach), 1.46 + Math.sin(a) * reach, 0.03 + 0.03 * i), up = v(k * Math.cos(a) * 0.55, Math.sin(a) * 0.55 + 0.75, 0.12);
      if (i === 4 && side === "L") pose.grip(side, wrist.clone().add(v(0.05, 0, 0.05)), v(0.35, 1, 0.1), v(0.4, -1, -0.3));
      else pose.palm(side, wrist, up, v(-k, 0.1, 0.2), v(k * 0.4, -1, -0.35), i % 2 ? 0.35 : 0.1);
      hold[side] = wrist;
    }
    reset();
    for (const [side, k] of [["R", -1], ["L", 1]]) {
      const pivot = new THREE.Group(), arm = bake(THREE, model, root, /hands|arms/, isArm(side), uniforms, skins), hand = stage.local(model.bones[`middle1_${side}`].getWorldPosition(v()));
      pivot.position.set(k * 0.19, 1.45, -0.05 - 0.035 * i);
      arm.position.set(-k * 0.19, -1.45, 0);
      pivot.add(arm);
      const held = i === 0 && side === "R" ? chakra.root : i === 4 && side === "L" ? createMace(THREE) : treasures[`${i}${side}`];
      if (held) {
        arm.add(held);
        gifts.push(held);
        if (held.userData.head) { held.position.copy(hold[side]).add(v(0.05, 0.02, 0.06)); held.quaternion.setFromUnitVectors(v(0, 1, 0), v(0.35, 1, 0.1).normalize()); held.scale.setScalar(0.62); }
        else held.position.copy(hand).add(v(0, held === chakra.root ? 0.3 : 0.12, 0.03));
        if (held === chakra.root) held.rotation.x = 1.15;
      }
      giant.add(pivot);
      arms.push({ pivot, k, i });
    }
  });
  model.relax().update(0);
  reset();
  for (const [turn, x, z, size] of [[0.62, 0.17, -0.06, 0.92], [-0.62, -0.17, -0.06, 0.92], [1.12, 0.3, -0.15, 0.82], [-1.12, -0.3, -0.15, 0.82]]) {
    const head = new THREE.Group(), face = bake(THREE, model, root, /head|feather/, (name) => /^head/.test(name), uniforms, skins);
    head.position.set(x, 1.55, z);
    head.rotation.y = turn;
    head.scale.setScalar(size);
    face.position.y = -1.55;
    head.add(face);
    giant.add(head);
  }
  model.root.removeFromParent();
  chakra.light.removeFromParent();
  const halo = aura(THREE, uniforms), heart = createGlow(THREE, "#ffc566");
  halo.position.set(0, 1.5, -0.7);
  heart.position.set(0, 0.75, 0.55);
  heart.scale.set(4.2, 1.7, 1);
  giant.add(halo, heart, galaxies(THREE, uniforms));
  giant.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = false));
  giant.position.set(HOME[0], 0, HOME[1]);
  giant.scale.setScalar(SIZE);
  root.add(giant);
  let time = 0;
  const born = v(-1.3, 0, -4), home = v(HOME[0], 0, HOME[1]);
  return {
    update(dt, show, open = 0) {
      uniforms.uOpen.value = open;
      time += dt;
      giant.visible = show > 0.001;
      uniforms.uShow.value = show;
      uniforms.uTime.value = time;
      const grown = THREE.MathUtils.smoothstep(show, 0, 1), fan = THREE.MathUtils.smoothstep(show, 0.3, 1);
      giant.position.lerpVectors(born, home, grown).setY(-0.7 * grown + Math.sin(time * 0.5) * 0.2);
      giant.scale.setScalar(THREE.MathUtils.lerp(1.6, SIZE, grown ** 1.3));
      arms.forEach(({ pivot, k, i }) => (pivot.rotation.z = k * ((1 - fan) * -THREE.MathUtils.degToRad(FANS[i] + 55) + 0.085 * Math.sin(time * 0.75 - i * 0.8))));
      heart.material.opacity = 0.4 * show;
      gifts.forEach((g) => (g.visible = show > 0.45));
      chakra.update(dt, show);
    },
  };
}

export default {
  title: "The Gita on the battlefield",
  line: "Two armies waited at dawn. One man put down his bow, and the universe answered him.",
  mood: "morning",
  length: 47,
  calm: true,
  cues: [1.8, 7, 12.4, 18.9, SPOKEN, 41.8],
  frames: [{ size: "bust", side: 1 }, { size: "bust" }, { size: "face", side: 0.7 }, null, null, { size: "bust", side: 0.7 }],
  async build(stage) {
    const { THREE, root } = stage, { smoothstep } = THREE.MathUtils, v = (...a) => new THREE.Vector3(...a);
    stage.mood("morning", DAWN);
    const car = await stage.chariot({ owner: "arjuna", x: -2.6, z: -0.4, turn: 1.2 });
    const krishna = await stage.hero("krishna", { parent: car.seat, x: 0, z: -0.02, turn: -2.5, clip: "hold" }), teacher = createPoser(THREE, krishna, krishna.root), hang = hangShawl(THREE, krishna);
    const arjuna = await stage.hero("arjuna", { parent: car.archer, z: -0.1, turn: -0.75, clip: "stand" }), pose = createPoser(THREE, arjuna, arjuna.root);
    arjuna.show("arrow", false);
    this.form = await createVishwaroopam(stage);
    krishna.element("gold");
    const aura = createGlow(THREE, "#ffc766", [[0, 0.8], [0.25, 0.35], [0.6, 0.08], [1, 0]]), radiance = new THREE.PointLight("#ffd08a", 0, 16, 1.2);
    root.add(aura, radiance);
    let clock = 0;
    stage.each((dt, now) => {
      clock += dt;
      const p = follow(THREE, DECK, now), breath = Math.sin(clock * 1.5) * 0.012, sob = Math.sin(clock * 5.2) * 0.012 * smoothstep(now, 3, 5) * (1 - smoothstep(now, 9, 11));
      arjuna.root.position.y = -p.sink;
      arjuna.root.rotation.y = -0.75 + p.turn;
      arjuna.bend("spine", p.bow * 0.55, 0, 0).bend("chest", p.bow * 0.45 + breath + sob, 0, 0).bend("neck", p.head * 0.35, 0, 0).bend("head", p.head * 0.65, 0.35 * Math.max(0, p.turn - 0.55), 0);
      arjuna.root.updateWorldMatrix(true, true);
      const ground = p.sink;
      pose.step("L", v(0.15, 0.09 + ground, 0.12 - p.back * 0.55), 0.15, v(0.3, 0, 1));
      pose.step("R", v(-0.16, 0.09 + 0.02 * p.heel + ground, p.back), -0.2 * (1 - p.heel), v(-0.25 - p.heel * 0.1, -p.heel, 0.8), p.heel);
      if (p.arms > 0.005) {
        pose.keep();
        const joined = smoothstep(p.up, 0.5, 1), reach = v(-0.1, -0.7, 0.6).lerp(v(0.35, 1, -0.2), Math.min(1, p.up * 2.5)).lerp(v(0.05, 1, 0.12), joined);
        pose.palm("R", v(...p.R), reach, v(0.6, 0.3, -0.1).lerp(v(0.1, 0.1, -1), joined), v(-1, -0.7, 0), 0.3 - 0.27 * joined);
        pose.palm("L", v(...p.L), v(0, -0.5, 0.8).lerp(v(-0.05, 1, 0.12), joined), v(-0.7, 0.2, 0).lerp(v(-0.1, 0.1, -1), joined), v(1, -0.7, 0), 0.35 - 0.32 * joined);
        const spot = arjuna.root.worldToLocal(car.archer.localToWorld(v(-0.5, 0.78, 0.36)));
        const lean = v(-0.12, 1, -0.2).normalize().transformDirection(car.archer.matrixWorld).transformDirection(arjuna.root.matrixWorld.clone().invert());
        pose.carryBow(spot, lean, v(0.4, 0, 1));
        pose.ease(p.arms);
      }

      const teach = smoothstep(now, 6.4, 8) * (1 - smoothstep(now, 38, 40)), show = smoothstep(now, 18, 20.5) * (1 - smoothstep(now, 36.5, 39.5)), beat = Math.sin(clock * 0.9);
      krishna.root.rotation.y = -2.5 + 0.08 * Math.sin(clock * 0.4);
      krishna.bend("spine", 0.07 * teach * (1 - show), 0, 0).bend("chest", breath, 0, 0).bend("head", 0.06 * (1 - show) + 0.03 * Math.sin(clock * 1.1) - 0.1 * show, 0.1, 0);
      krishna.root.updateWorldMatrix(true, true);
      teacher.palm("R", v(-0.24 - 0.05 * show, 1.08 + 0.24 * teach + 0.03 * beat * teach + 0.06 * show, 0.3), v(-0.05, 0.25 + 0.75 * teach, 1 - 0.85 * teach), v(1, 0.1, 0.1), v(-0.9, -1, 0), 0.4 - 0.35 * teach);
      hang();
      teacher.palm("L", v(0.25 + 0.08 * show, 1.04 + 0.12 * teach, 0.32 + 0.08 * teach), v(-0.1 + 0.4 * show, 0.05 + 0.4 * show, 1), v(0.6, 0.8, 0), v(0.9, -1, 0), 0.25);
      krishna.power = show;
      const heart = krishna.at("chest");
      aura.position.copy(heart).z -= 0.5;
      aura.scale.setScalar(2 + 3.5 * show + 0.15 * beat);
      aura.material.opacity = 0.1 * teach + 0.26 * show;
      radiance.position.copy(heart).add(v(-0.5, 0.7, 0.9));
      radiance.intensity = 7 * show;
    });
    const crowds = [
      stage.army({ x: -14, z: -13, cols: 18, rows: 8, turn: Math.PI / 2 - 0.25, cloth: "#d8a64a", flags: 7 }),
      stage.army({ x: 19, z: -13, cols: 18, rows: 8, turn: -Math.PI / 2 + 0.25, cloth: "#5a1f3a", flags: 7 }),
      stage.army({ x: -12, z: 5, cols: 5, rows: 4, gap: 1.6, turn: 1.9, cloth: "#d8a64a", flags: 1 }),
      stage.army({ x: 12.5, z: 5, cols: 5, rows: 4, gap: 1.6, turn: -1.9, cloth: "#5a1f3a", flags: 1 }),
    ], bows = crowds.map(humble);
    stage.each((dt, now) => bows.forEach((b, i) => (b.value = smoothstep(now, 23.5 + i * 0.8, 27 + i * 0.8) * (1 - smoothstep(now, 38, 41)))));
    stage.puffs({ kind: "dust", at: [2, 0.4, -9], spread: [18, 0.4, 5], rate: 18, size: 4, alpha: 0.09 });
    const stream = (at, spread, rate, size, rise) => { const p = stage.puffs({ kind: "gold", at, spread, rate, size, wind: [0, rise, 0], prewarm: 0 }); p.rate = 0; return { p, rate }; };
    this.motes = [stream([HOME[0], 4, HOME[1] + 9], [13, 4, 5], 110, 0.26, 5), stream([0, 1, -8], [9, 1, 5], 60, 0.09, 2.6), stream([-1.5, 1.6, 0.6], [2.6, 1, 1.6], 26, 0.028, 0.9)];
    stage.camera_path([
      { t: 0, from: [2.4, 0.75, 9], look: [-1.9, 2, -0.4], fov: 42 },
      { t: 5, from: [-0.5, 2.05, 3.9], look: [-2.2, 2.3, -0.4], fov: 37 },
      { t: 9.5, from: [0.1, 2.35, 3.5], look: [-1.75, 2.45, -0.2], fov: 38 },
      { t: 14, from: [-3.9, 2.75, 2.8], look: [-1.7, 2.5, 0], fov: 38 },
      { t: 18.4, from: [-2.8, 2.3, 3.8], look: [-1.8, 2.5, -0.1], fov: 38 },
      { t: 21.4, from: [-3, 1.95, 2.9], look: [-1.1, 2.9, -0.4], fov: 42 },
      { t: 24, from: [0.9, 1.4, 5.4], look: [-0.7, 4.5, -5], fov: 56 },
      { t: 26.2, from: [-0.5, 2.95, 2.5], look: [-2.35, 2.75, -0.4], fov: 38 },
      { t: 29.4, from: [0.4, 1.2, 12], look: [0.1, 11, -20], fov: 62 },
      { t: 32.8, from: [-0.6, 10, 6], look: [0.3, 17, -30], fov: 54 },
      { t: 35.6, from: [1.6, 20.5, -1], look: [0.6, 24.5, -30], fov: 48 },
      { t: 38.6, from: [1.6, 9, 10.5], look: [-0.3, 9, -20], fov: 54 },
      { t: 42.4, from: [0.4, 2.4, 4.2], look: [-2, 2.6, -0.3], fov: 40 },
      { t: 47, from: [-0.4, 4.4, 9.5], look: [-1.6, 2.9, -2], fov: 46 },
    ]);
    stage.focus(krishna, 17.8, 20.4, { size: "face" });
    this.sky = 0;
    this.arjuna = arjuna;
    this.krishna = krishna;
    this.moods = [[0, arjuna, "grief"], [0, krishna, "serene"], [10.5, arjuna, "fear"], [15, arjuna, "calm"], [17.8, krishna, "serene"], [19.6, arjuna, "awe"], [38.5, arjuna, "serene"], [40.6, arjuna, "resolve"], [42.5, krishna, "joy"]];
  },
  update(seconds, dt, stage) {
    const { smoothstep } = stage.THREE.MathUtils, show = smoothstep(seconds, 19, 26) * (1 - smoothstep(seconds, 36, 40));
    if (seconds > 18.2 && !this.sky) { this.sky = 1; stage.mood("cosmic", COSMOS, 5); stage.shake(0.35); stage.blast({ at: [-1.6, 2.4, -3.5], size: 1.1, kind: "gold" }); }
    if (seconds > 36 && this.sky === 1) { this.sky = 2; stage.mood("morning", { ...DAWN, power: 3.3, low: "#ffd79a" }, 4.5); }
    if (seconds > 40.4 && this.sky === 2) { this.sky = 3; this.arjuna.play("ride", { fade: 1.4 }); }
    while (this.moods[0]?.[0] <= seconds) { const [, hero, kind] = this.moods.shift(); hero.feel(kind); }
    this.form.update(dt, show, seconds > SPOKEN && seconds < SPOKEN + lengthOf("day01_4") ? loudness("day01_4", seconds - SPOKEN) : 0);
    this.motes.forEach(({ p, rate }) => (p.rate = rate * smoothstep(seconds, 18.5, 23) * (1 - smoothstep(seconds, 37, 40))));
  },
};
