// Living faces: the jaw follows the recorded voice, eyes blink, and brows, lids and mouth corners shape a feeling. All of it moves the finished head in place.
// addFace(body, name) -> { open, feel(name, strength), update(dt) }; loudness(id, seconds) and lengthOf(id) read voices/loudness.json, written by voices/record.py.
import * as THREE from "three";
import table from "./voices/loudness.json";

const RATE = 25;
const USUAL = { mouth: 0.0564, aside: 0.0005, eye: 0.0357, lid: [0.1268, 0.1388], brow: 0.1515 };
const MAPS = {
  krishna: { mouth: 0.0945, aside: 0.0128, eye: 0.0385, lid: [0.1436, 0.1584], brow: 0.176 },
  bhishma: { mouth: 0.0605, aside: 0, eye: 0.0388, lid: [0.1365, 0.1485], brow: 0.1605 },
};
const FEELINGS = {
  calm: [0, 0, 0, 0.12, 0], anger: [-1, 0.45, -0.35, -0.45, 0.25], fury: [-1.25, 0.7, 0.45, -0.7, 0.5], grief: [1.1, -0.55, -0.4, -0.95, 0.06], awe: [0.9, 0.9, 0.95, 0.05, 0.3],
  resolve: [-0.6, 0.1, -0.25, 0.05, 0], pain: [0.55, -0.7, -0.7, -0.9, 0.25], joy: [0.25, 0.3, -0.15, 1, 0.05], serene: [0.15, 0.1, -0.35, 0.55, 0], fear: [1.1, 0.4, 0.9, -0.5, 0.22],
};
export const TONES = { calm: "calm", command: "resolve", fury: "fury", grief: "grief", awe: "awe", whisper: "pain", vow: "resolve" };

export const lengthOf = (id) => (table[id] ? table[id].length / RATE : 0);
export function loudness(id, seconds) {
  const line = table[id], at = seconds * RATE, i = Math.floor(at);
  if (!line || at < 0 || i >= line.length - 1) return 0;
  return THREE.MathUtils.lerp(+line[i], +line[i + 1], at - i) / 9;
}

const nearest = (v) => { const a = v.toArray().map(Math.abs), k = a.indexOf(Math.max(...a)); return new THREE.Vector3().setComponent(k, Math.sign(v.getComponent(k))); };
const { smoothstep, clamp } = THREE.MathUtils, bell = (x, w) => Math.exp(-((x / w) ** 2));

function measure(face, body, map) {
  const { bones, boneInverses } = face.skeleton, k = bones.findIndex((b) => /^head(_\d+)?$/.test(b.name)), toBone = boneInverses[k];
  const turn = bones[k].getWorldQuaternion(new THREE.Quaternion()).invert().multiply(body.getWorldQuaternion(new THREE.Quaternion()));
  const [side, up, front] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => nearest(new THREE.Vector3(...v).applyQuaternion(turn)));
  const place = face.geometry.attributes.position, p = new THREE.Vector3(), seen = [];
  for (let i = 0; i < place.count; i++) {
    p.fromBufferAttribute(place, i).applyMatrix4(toBone);
    seen.push([p.dot(side) - map.aside, p.dot(up), p.dot(front)]);
  }
  const scale = new THREE.Vector3().setFromMatrixScale(toBone).x, back = new THREE.Matrix4().extractRotation(new THREE.Matrix4().copy(toBone).invert());
  return { seen, axis: (x, y, z) => new THREE.Vector3().addScaledVector(side, x).addScaledVector(up, y).addScaledVector(front, z).applyMatrix4(back).divideScalar(scale) };
}

export function addFace(body, name) {
  let face = null;
  body.updateMatrixWorld(true);
  body.traverse((o) => o.isSkinnedMesh && /head/.test(o.name) && (face = o));
  if (!face) return { open: 0, feel() {}, update() {} };
  const map = MAPS[name] ?? USUAL, { seen, axis } = measure(face, body, map), count = seen.length, jaw = new Float32Array(count * 4), look = new Float32Array(count * 4);
  const lips = Math.max(...seen.filter(([s, h]) => Math.abs(s) < 0.02 && Math.abs(h - map.mouth) < 0.012).map((v) => v[2])), [low, high] = map.lid;
  seen.forEach(([s, h, f], i) => {
    const wide = Math.abs(s), u = h - map.mouth, reach = smoothstep(f, lips - 0.075, lips - 0.02), corner = u > -0.014 ? Math.sqrt(Math.max(0, 1 - (wide / 0.031) ** 2)) : 1 - smoothstep(wide, 0.03, 0.062);
    jaw[i * 4] = u < 0 ? corner * reach * smoothstep(u, -0.085, -0.045) : -0.16 * corner * reach * (1 - smoothstep(u, 0.004, 0.02));
    jaw[i * 4 + 1] = wide < 0.028 && Math.abs(u) < 0.011 && f > lips - 0.03 ? 1 : 0;
    jaw[i * 4 + 2] = bell(wide - 0.033, 0.015) * bell(u - 0.002, 0.015) * reach;
    const fore = smoothstep(f, lips - 0.075, lips - 0.045), eyed = fore * (1 - smoothstep(Math.abs(wide - map.eye), 0.013, 0.025)), top = high + 0.013;
    look[i * 4] = eyed * (h < low ? 0 : h < high ? -(h - low) : h < top ? -(high - low) * (1 - (h - high) / (top - high)) : 0) / (high - low);
    look[i * 4 + 1] = eyed * bell(h - high, 0.006);
    look[i * 4 + 2] = fore * bell(h - map.brow, 0.013) * bell(wide - 0.014, 0.014);
    look[i * 4 + 3] = fore * bell(h - map.brow - 0.004, 0.014) * bell(wide - 0.05, 0.018);
    jaw[i * 4 + 3] = Math.sign(s) * look[i * 4 + 2];
  });
  face.geometry = face.geometry.clone();
  face.geometry.setAttribute("jaw", new THREE.BufferAttribute(jaw, 4));
  face.geometry.setAttribute("look", new THREE.BufferAttribute(look, 4));
  const value = (v) => ({ value: v }), uniforms = { uOpen: value(0), uFeel: value(new THREE.Vector4()), uBlink: value(0), uDown: value(axis(0, -1, -0.28)), uUp: value(axis(0, 1, 0)), uSide: value(axis(1, 0, 0)), uLid: value(high - low) };
  face.material = face.material.clone();
  face.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 jaw, look; uniform float uOpen, uBlink, uLid; uniform vec4 uFeel; uniform vec3 uDown, uUp, uSide; varying vec3 vJaw; varying float vFrown;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed += uDown * (0.0125 * jaw.x * uOpen);
        transformed += uUp * (look.x * uLid * clamp(uBlink - uFeel.z * 0.3, 0.0, 1.0) + look.y * 0.0022 * max(uFeel.z, 0.0) + look.z * 0.0062 * uFeel.x + look.w * 0.0055 * uFeel.y + jaw.z * 0.0055 * uFeel.w);
        transformed -= uSide * (jaw.w * 0.0035 * max(-uFeel.x, 0.0));
        vJaw = jaw.xyz; vFrown = look.z * abs(uFeel.x);`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOpen; varying vec3 vJaw; varying float vFrown;")
      .replace("#include <map_fragment>", "#include <map_fragment>\n float part = (vJaw.x + 0.16) / 1.16; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.008, 0.008), smoothstep(0.25, 0.75, 4.0 * part * (1.0 - part)) * vJaw.y * smoothstep(0.08, 0.35, uOpen)); diffuseColor.rgb *= 1.0 - 0.18 * vFrown;");
  };
  const now = new THREE.Vector4();
  let want = FEELINGS.calm, power = 1, rest = 0, wait = 1 + Math.random() * 3, shut = 0;
  const state = {
    open: 0,
    feel(kind, strength = 1) { want = FEELINGS[kind] ?? FEELINGS.calm; power = strength; },
    update(dt) {
      const ease = 1 - Math.exp(-dt * 4.5);
      ["x", "y", "z", "w"].forEach((k, i) => (now[k] += (want[i] * power - now[k]) * ease));
      rest += (want[4] * power - rest) * ease;
      if ((wait -= dt) < 0) { wait = 1.8 + Math.random() * 3.6; shut = 1; }
      shut = Math.max(0, shut - dt / 0.17);
      uniforms.uBlink.value = Math.sin(shut * Math.PI) * 0.97;
      uniforms.uFeel.value.copy(now);
      uniforms.uOpen.value = clamp(state.open + rest * 0.55, 0, 1.1);
    },
  };
  return state;
}
