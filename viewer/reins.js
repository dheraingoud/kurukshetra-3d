// Live leather reins: each one hangs from a horse's withers to the driver's grip and is reshaped every frame.
import * as THREE from "three";

const STEPS = 18;
const RING = [[-0.011, 0.003], [0.011, 0.003], [0.011, -0.003], [-0.011, -0.003]];
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const side = new THREE.Vector3();

export function createReins(scene, links) {
  const material = new THREE.MeshStandardMaterial({ color: "#3a1c10", roughness: 0.6 });
  const straps = links.map(({ horse, grip, anchor, spread }) => {
    const geometry = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(new Float32Array(STEPS * RING.length * 3), 3);
    const index = [];
    for (let i = 0; i < STEPS - 1; i++) {
      for (let k = 0; k < 4; k++) {
        const a = i * 4 + k, b = i * 4 + ((k + 1) % 4);
        index.push(a, b, a + 4, b, b + 4, a + 4);
      }
    }
    geometry.setAttribute("position", position.setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    horse.updateWorldMatrix(true, true);
    const bone = horse.getObjectByName("chest");
    const local = bone.worldToLocal(horse.localToWorld(new THREE.Vector3(...anchor)));
    return { geometry, position, bone, local, grip, spread };
  });

  return function update(time, speed) {
    straps.forEach(({ geometry, position, bone, local, grip, spread }, n) => {
      bone.localToWorld(from.copy(local));
      grip.getWorldPosition(to);
      to.x += spread;
      side.set(to.z - from.z, 0, from.x - to.x).normalize();
      const sag = 0.1 + 0.02 * Math.sin(time * (2 + speed) + n * 1.7);
      for (let i = 0; i < STEPS; i++) {
        const t = i / (STEPS - 1);
        const drop = 4 * t * (1 - t) * sag + 0.012 * Math.sin(t * 11 - time * (1 + speed * 1.6) + n) * Math.sin(Math.PI * t) * Math.min(speed / 4, 1);
        RING.forEach(([w, h], k) => position.setXYZ(i * 4 + k, from.x + (to.x - from.x) * t + side.x * w, from.y + (to.y - from.y) * t - drop + h, from.z + (to.z - from.z) * t + side.z * w));
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    });
  };
}
