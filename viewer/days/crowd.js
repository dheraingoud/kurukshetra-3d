// The foot soldiers: Arjuna's body in two light versions, drawn by the hundred with real walking, guarding, cheering and fighting poses.
// const soldiers = await loadSoldiers(); soldiers.crowd(men) -> { mesh, clip(name), update(dt, camera) }; a man is { x, z, turn, size, dye, kit }.
import { quality } from "./device.js";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import modelUrl from "../../models/soldier/soldier.glb?url";
import paintUrl from "../../models/soldier/soldier.webp?url";

export const KIT = { spear: 1, sword: 2, shield: 4, helmet: 8, crest: 16 };
const FPS = 24, NEAR = 15;
const wave = (t, shift = 0) => Math.sin((t + shift) * Math.PI * 2), rise = (a, b, t) => THREE.MathUtils.smoothstep(t, a, b), beat = (t, a, b, c, d) => rise(a, b, t) * (1 - rise(c, d, t));

const guard = { upperarm_R: [-0.35, 0, 0.12], forearm_R: [-1.2, 0, 0], upperarm_L: [-0.5, 0.5, 0], forearm_L: [-1.05, 0.6, 0] };
const CLIPS = {
  stand: [3, (t) => ({ upperarm_R: [-0.3, 0, 0.1], forearm_R: [-1.25, 0, 0], upperarm_L: [-0.3, 0.3, 0], forearm_L: [-0.95 + 0.03 * wave(t), 0.4, 0], chest: [0.02 * wave(t), 0.04 * wave(t, 0.2), 0], head: [0, 0.22 * wave(t, 0.4), 0] })],
  march: [1.05, (t) => ({
    lift: 0.025 * Math.abs(wave(t)), hips: [0.05, 0.08 * wave(t), 0.03 * wave(t)], chest: [0.06, -0.12 * wave(t), 0], ...guard, upperarm_R: [-0.35 + 0.18 * wave(t), 0, 0.12],
    thigh_L: [-0.52 * wave(t), 0, 0], shin_L: [0.12 + 0.75 * Math.max(0, wave(t, 0.22)), 0, 0], thigh_R: [0.52 * wave(t), 0, 0], shin_R: [0.12 + 0.75 * Math.max(0, wave(t, 0.72)), 0, 0],
  })],
  cheer: [0.9, (t) => ({ lift: 0.09 * Math.max(0, wave(t)), upperarm_R: [-2.5 + 0.35 * wave(t), 0, 0.15], forearm_R: [-0.55 + 0.3 * wave(t), 0, 0], hand_R: [0.9, 0, 0], upperarm_L: [-1.1 + 0.2 * wave(t, 0.3), 0.4, 0], forearm_L: [-1, 0.3, 0], thigh_L: [-0.12, 0, 0], shin_L: [0.24, 0, 0], thigh_R: [-0.12, 0, 0], shin_R: [0.24, 0, 0], head: [-0.2, 0, 0] })],
  fight: [2.6, (t) => {
    const back = beat(t, 0.02, 0.18, 0.22, 0.3), hit = beat(t, 0.22, 0.3, 0.36, 0.5), ward = beat(t, 0.55, 0.64, 0.8, 0.95);
    return {
      lift: -0.07 - 0.05 * hit - 0.04 * ward, step: 0.32 * hit - 0.14 * ward, hips: [0.08 + 0.16 * hit - 0.08 * ward, -0.3 * back + 0.35 * hit, 0], chest: [0.05 + 0.1 * hit, -0.45 * back + 0.5 * hit - 0.25 * ward, 0],
      upperarm_R: [-0.45 - 1.7 * back - 0.75 * hit, 0.25 * hit, 0.35 * back], forearm_R: [-1.25 - 0.4 * back + 1.0 * hit, 0, 0], hand_R: [0.2 + 0.2 * back + 1.15 * hit, 0, 0],
      upperarm_L: [-0.65 - 0.65 * ward, 0.6, 0], forearm_L: [-1.1 - 0.35 * ward, 0.7, 0], head: [0.05 + 0.1 * ward, 0.3 * back - 0.4 * hit, 0],
      thigh_L: [-0.5 - 0.35 * hit, 0, 0], shin_L: [0.5 + 0.25 * hit, 0, 0], thigh_R: [0.28 + 0.22 * hit, 0, 0], shin_R: [0.3 + 0.1 * ward, 0, 0],
    };
  }],
};
const ORDER = ["hips", "spine", "chest", "neck", "head", "upperarm_L", "forearm_L", "hand_L", "upperarm_R", "forearm_R", "hand_R", "thigh_L", "shin_L", "thigh_R", "shin_R"];

const CLOTH = `
  vec4 paint = texture2D(map, vMapUv);
  float cloth = smoothstep(0.55, 0.95, paint.a), shade = dot(paint.rgb, vec3(0.45, 0.4, 0.15));
  diffuseColor.rgb = mix(paint.rgb, vDye * clamp(shade * 3.4 + 0.12, 0.0, 1.35), cloth);`;
const SKIN = `
  uniform highp sampler2D uPose; uniform vec2 uClip; uniform float uTime;
  attribute vec4 bones, share, look; attribute vec3 dye; attribute float kit;
  varying vec3 vDye;
  mat4 poseAt(float bone, int row) {
    int c = int(bone + 0.5) * 3;
    vec4 a = texelFetch(uPose, ivec2(c, row), 0), b = texelFetch(uPose, ivec2(c + 1, row), 0), d = texelFetch(uPose, ivec2(c + 2, row), 0);
    return mat4(a.x, b.x, d.x, 0.0, a.y, b.y, d.y, 0.0, a.z, b.z, d.z, 0.0, a.w, b.w, d.w, 1.0);
  }
  mat4 manPose() {
    float frame = mod((uTime * look.y + look.x * 7.0) * ${FPS}.0, uClip.y);
    int row = int(uClip.x + floor(frame));
    vec3 s = share.xyz / max(share.x + share.y + share.z, 0.0001);
    return poseAt(bones.x, row) * s.x + poseAt(bones.y, row) * s.y + poseAt(bones.z, row) * s.z;
  }
  float worn() { return kit < 0.5 || mod(floor(look.z / exp2(kit - 1.0) + 0.01), 2.0) > 0.5 ? 1.0 : 0.0; }
`;

function poses(rig, head) {
  const { bones, boneInverses } = head.skeleton, named = Object.fromEntries(bones.map((b) => [b.name.replace(/_\d+$/, ""), b])), rest = bones.map((b) => [b, b.position.clone(), b.quaternion.clone()]);
  const rows = Object.values(CLIPS).map(([seconds]) => Math.round(seconds * FPS)), width = bones.length * 3, data = new Float32Array(width * 4 * rows.reduce((a, b) => a + b));
  const turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4(), where = {};
  let row = 0;
  Object.entries(CLIPS).forEach(([name, [, pose]], c) => {
    where[name] = new THREE.Vector2(row, rows[c]);
    for (let f = 0; f < rows[c]; f++, row++) {
      const { lift = 0, step = 0, ...bends } = pose(f / rows[c]);
      rest.forEach(([b, p, q]) => (b.position.copy(p), b.quaternion.copy(q)));
      rig.position.set(0, lift, step);
      rig.updateMatrixWorld(true);
      for (const bone of ORDER) {
        if (!bends[bone]) continue;
        const b = named[bone];
        b.parent.getWorldQuaternion(turn);
        spin.setFromEuler(e.set(...bends[bone]));
        b.quaternion.premultiply(turn).premultiply(spin).premultiply(turn.invert());
        b.updateWorldMatrix(false, true);
      }
      bones.forEach((b, i) => {
        const t = m.multiplyMatrices(b.matrixWorld, boneInverses[i]).elements;
        for (let r = 0; r < 3; r++) data.set([t[r], t[4 + r], t[8 + r], t[12 + r]], ((row * width) + i * 3 + r) * 4);
      });
    }
  });
  rest.forEach(([b, p, q]) => (b.position.copy(p), b.quaternion.copy(q)));
  rig.position.set(0, 0, 0);
  rig.updateMatrixWorld(true);
  const texture = new THREE.DataTexture(data, width, row, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return { texture, where };
}

function dressed(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${SKIN}`)
      .replace("#include <beginnormal_vertex>", "mat4 pose = manPose(); vec3 objectNormal = mat3(pose) * normal; vDye = dye;")
      .replace("#include <begin_vertex>", `${material.isMeshDepthMaterial ? "mat4 pose = manPose(); vDye = dye;" : ""} vec3 transformed = (pose * vec4(position, 1.0)).xyz * worn();`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDye;")
      .replace("#include <map_fragment>", CLOTH);
  };
  return material;
}

export async function loadSoldiers() {
  const [gltf, map] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl), new THREE.TextureLoader().loadAsync(paintUrl)]);
  Object.assign(map, { flipY: false, colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
  const skins = {};
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => o.isSkinnedMesh && (skins[o.name] = o));
  const { texture, where } = poses(gltf.scene, skins.near), time = { value: 0 }, shapes = {};
  for (const name of ["near", "far"]) {
    const from = skins[name].geometry, to = new THREE.BufferGeometry();
    to.setIndex(from.index);
    for (const [key, source] of [["position", "position"], ["normal", "normal"], ["uv", "uv"], ["bones", "skinIndex"], ["share", "skinWeight"]]) to.setAttribute(key, from.attributes[source]);
    to.setAttribute("kit", new THREE.Float32BufferAttribute(Array.from({ length: from.attributes.position.count }, (_, i) => Math.round(from.attributes.uv1.getX(i))), 1));
    shapes[name] = to;
  }

  function crowd(men, { shadow = true } = {}) {
    const root = new THREE.Group(), clip = { value: where.stand }, uniforms = { uPose: { value: texture }, uClip: clip, uTime: time }, dummy = new THREE.Object3D();
    const spots = men.map((m) => (dummy.position.set(m.x, 0, m.z), dummy.rotation.set(0, m.turn ?? 0, 0), dummy.scale.setScalar(m.size ?? 1), dummy.updateMatrix(), dummy.matrix.clone()));
    const material = dressed(new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0.28 }), uniforms), dark = dressed(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), uniforms);
    const layers = Object.fromEntries(["near", "far"].map((name) => {
      const shape = shapes[name].clone();
      for (const [key, size] of [["look", 4], ["dye", 3]]) shape.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(men.length * size), size));
      const mesh = new THREE.InstancedMesh(shape, material, men.length);
      Object.assign(mesh, { castShadow: shadow && name === "near", receiveShadow: true, frustumCulled: false, customDepthMaterial: dark, count: 0 });
      root.add(mesh);
      return [name, mesh];
    }));
    const tone = new THREE.Color(), looks = men.map((m) => ({ look: [Math.random(), 0.85 + Math.random() * 0.3, m.kit ?? 13, 0], dye: tone.set(m.dye ?? "#8a2b22").multiplyScalar(0.8 + Math.random() * 0.4).toArray() }));
    const eye = new THREE.Vector3(), spot = new THREE.Vector3(), gaze = new THREE.Vector3(), back = new THREE.Quaternion();
    let wait = 0;

    function sort(camera) {
      const near = NEAR * quality.near;
      root.updateWorldMatrix(true, false);
      root.worldToLocal(eye.copy(camera.position));
      camera.getWorldDirection(gaze).applyQuaternion(root.getWorldQuaternion(back).invert());
      const used = { near: 0, far: 0 }, edge = Math.cos(Math.min(1.5, Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.hypot(1, camera.aspect)) + 0.4));
      spots.forEach((matrix, i) => {
        const away = spot.setFromMatrixPosition(matrix).sub(eye).length();
        if (away > 6 && (spot.dot(gaze) < away * edge || (i * 0.618034) % 1 > quality.crowd)) return;
        const name = away < near ? "near" : "far", mesh = layers[name], k = used[name]++;
        mesh.setMatrixAt(k, matrix);
        mesh.geometry.attributes.look.setXYZW(k, ...looks[i].look);
        mesh.geometry.attributes.dye.setXYZ(k, ...looks[i].dye);
      });
      for (const name in layers) {
        layers[name].count = used[name];
        layers[name].instanceMatrix.needsUpdate = layers[name].geometry.attributes.look.needsUpdate = layers[name].geometry.attributes.dye.needsUpdate = true;
      }
    }
    return {
      root,
      clip: (name) => (clip.value = where[name]),
      update(dt, camera) {
        if ((wait -= dt) > 0) return;
        wait = 0.2 + Math.random() * 0.08;
        sort(camera);
      },
      dispose: () => Object.values(layers).forEach((m) => (m.geometry.dispose(), m.dispose())),
    };
  }
  function charioteer(dye) {
    const root = clone(gltf.scene), bones = {}, turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), pose = { upperarm_L: [-0.62, 0.1, 0], forearm_L: [-0.95, 0.35, 0], upperarm_R: [-0.62, -0.1, 0], forearm_R: [-0.95, -0.35, 0], chest: [0.08, 0, 0] };
    let body = null;
    root.traverse((o) => (o.isBone && (bones[o.name.replace(/_\d+$/, "")] ??= o), o.isSkinnedMesh && o.name === "near" && (body = o)));
    root.getObjectByName("far")?.removeFromParent();
    root.updateMatrixWorld(true);
    for (const [name, angles] of Object.entries(pose)) {
      bones[name].parent.getWorldQuaternion(turn);
      bones[name].quaternion.premultiply(turn).premultiply(spin.setFromEuler(new THREE.Euler(...angles))).premultiply(turn.invert());
      bones[name].updateWorldMatrix(false, true);
    }
    const kinds = shapes.near.attributes.kit, shape = body.geometry.clone(), index = shape.index, keep = [];
    for (let i = 0; i < index.count; i += 3) if ([0, 4, 5].includes(kinds.getX(index.getX(i)))) keep.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
    shape.setIndex(keep);
    body.geometry = shape;
    body.material = new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0.28 });
    body.material.onBeforeCompile = (shader) => {
      shader.uniforms.uDye = { value: new THREE.Color(dye) };
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uDye;").replace("#include <map_fragment>", CLOTH.replace("vDye", "uDye"));
    };
    Object.assign(body, { castShadow: true, receiveShadow: true, frustumCulled: false });
    return { root, bones: { ...bones, grip_L: bones.hand_L, grip_R: bones.hand_R } };
  }
  return { crowd, charioteer, tick: (dt) => (time.value += dt) };
}

export function ranks({ cols, rows, gap, cloth, foe, mode, kit }) {
  const men = [], arms = kit ?? [KIT.spear | KIT.shield | KIT.helmet, KIT.sword | KIT.shield | KIT.helmet | KIT.crest, KIT.spear | KIT.helmet, KIT.sword | KIT.shield];
  for (let i = 0; i < cols * rows; i++) {
    const loose = mode === "fight" ? 1 : 0.35, x = ((i % cols) - cols / 2 + 0.5) * gap + (Math.random() - 0.5) * gap * loose, z = -Math.floor(i / cols) * gap * 1.15 + (Math.random() - 0.5) * gap * loose;
    const man = { x, z, size: 0.95 + Math.random() * 0.1, turn: (Math.random() - 0.5) * 0.12, dye: cloth, kit: mode === "march" || mode === "stand" ? arms[Math.floor(i / cols) % arms.length] : arms[Math.floor(Math.random() * arms.length)] };
    if (mode === "fight") {
      const angle = Math.random() * 6.3, reach = 0.72;
      men.push({ ...man, x: x - Math.sin(angle) * reach, z: z - Math.cos(angle) * reach, turn: angle });
      men.push({ ...man, x: x + Math.sin(angle) * reach, z: z + Math.cos(angle) * reach, turn: angle + Math.PI, dye: foe, kit: arms[Math.floor(Math.random() * arms.length)] });
      i++;
    } else men.push(man);
  }
  return men;
}
