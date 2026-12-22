// The battlefield between the days: rocks, grass, spent arrows, torn banners, far armies, smoke columns, hills, crows, arrow flights.
// createField(world, stations) scatters it once along the whole route; update(dt) keeps the parts near the camera alive.
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ranks } from "./crowd.js";
import { createPuffs } from "./puffs.js";

export function createField({ THREE, scene, camera, renderer, soldiers }, stations) {
  const root = new THREE.Group(), length = -stations.at(-1).z, dummy = new THREE.Object3D(), tone = new THREE.Color();
  scene.add(root);
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const clear = (x, z, room) => stations.every((s) => {
    const dx = x - s.x, dz = z - s.z, side = dx * Math.cos(s.turn) - dz * Math.sin(s.turn), front = dx * Math.sin(s.turn) + dz * Math.cos(s.turn);
    return Math.hypot(dx, dz) > room && !(Math.abs(side) < 8 && front > 0 && front < 32);
  });

  function scatter(geometry, material, count, { wide = 75, room = 15, size = [0.5, 1.5], sink = 0, lean = 0, shadow = true, tint = null }) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i++) {
      let x, z, tries = 0;
      do { x = (random() * 2 - 1) * wide; z = 45 - random() * (length + 110); } while (!clear(x, z, room) && ++tries < 30);
      const s = size[0] + random() ** 2 * (size[1] - size[0]);
      dummy.position.set(x, -sink * s, z);
      dummy.rotation.set((random() - 0.5) * lean, random() * 6.3, (random() - 0.5) * lean);
      dummy.scale.set(s, s * (0.8 + random() * 0.4), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (tint) mesh.setColorAt(i, tone.set(tint[Math.floor(random() * tint.length)]));
    }
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  }

  const rock = new THREE.IcosahedronGeometry(1, 3), p = rock.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const bump = 0.78 + 0.16 * Math.sin(v.x * 3.1 + 1) * Math.cos(v.z * 2.7) + 0.09 * Math.sin(v.y * 7 + v.x * 5) + 0.05 * Math.sin(v.z * 13 + v.y * 9);
    v.multiplyScalar(bump);
    p.setXYZ(i, v.x, v.y * 0.62, v.z * 0.85);
  }
  rock.computeVertexNormals();
  scatter(rock, new THREE.MeshStandardMaterial({ color: "#8d7760", roughness: 0.95 }), 130, { room: 42, size: [0.4, 1.8], sink: 0.12, lean: 0.5, tint: ["#ffffff", "#d9c8b2", "#b5a392"] });
  scatter(rock, new THREE.MeshStandardMaterial({ color: "#8d7760", roughness: 0.95 }), 420, { room: 5, size: [0.03, 0.13], sink: 0.1, lean: 0.5, shadow: false, tint: ["#ffffff", "#d9c8b2", "#b5a392"] });

  const shaft = new THREE.CylinderGeometry(0.008, 0.008, 0.75, 5).translate(0, 0.32, 0), vanes = [0, 1, 2].map((i) => new THREE.PlaneGeometry(0.045, 0.14).translate(0.026, 0.62, 0).rotateY(i * 2.094));
  scatter(mergeGeometries([shaft, ...vanes].map((g) => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: "#c9b28c", side: THREE.DoubleSide }), 1100, { room: 9, size: [0.85, 1.15], lean: 1.1, tint: ["#7a5230", "#ffffff", "#b59a70"] });

  const pole = new THREE.CylinderGeometry(0.03, 0.04, 4.2, 6).translate(0, 1.9, 0), rag = new THREE.PlaneGeometry(1.3, 0.75, 14, 5).translate(0.66, 3.55, 0), rags = [];
  const q = rag.attributes.position;
  for (let i = 0; i < q.count; i++) if (q.getX(i) > 1) q.setX(i, q.getX(i) - Math.abs(Math.sin(q.getY(i) * 31)) * 0.5);
  scatter(pole, new THREE.MeshStandardMaterial({ color: "#4a321f" }), 46, { room: 42, size: [0.8, 1.2], lean: 0.35 });
  for (const color of ["#8c2a1e", "#c8791f", "#2f4a78"]) {
    const material = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.95 });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = field.time;
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.z += sin(position.x * 5.0 - uTime * 6.0 + instanceMatrix[3][2]) * 0.16 * position.x; transformed.y -= position.x * 0.12;");
    };
    rags.push([material, color]);
  }

  const CLOTHS = ["#7d2018", "#26457a", "#a85a18", "#5d2a4a", "#8f7a2a", "#2f5a4c"], troops = [];
  const post = (x, z, turn, plan) => {
    const crowd = soldiers.crowd(ranks({ gap: 1.6, cloth: CLOTHS[troops.length % 6], foe: CLOTHS[(troops.length + 1) % 6], ...plan }), { shadow: false });
    crowd.root.position.set(x, 0, z);
    crowd.root.rotation.y = turn;
    crowd.clip(plan.mode);
    root.add(crowd.root);
    troops.push(crowd);
  };
  stations.forEach((s, i) => {
    post(-s.x * 1.25, s.z + 6, random() * 6, { cols: 12, rows: 9, gap: 2.4, mode: "fight" });
    for (const side of [-1, 1]) post(side * (84 + random() * 10), s.z + 12, side * -1.57, { cols: 26, rows: 4, mode: i % 3 ? "stand" : "march" });
  });

  const wing = new THREE.BufferGeometry();
  wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.14, 0, 0, -0.14, 0.62, 0, -0.05, 0, 0, 0.14, -0.62, 0, -0.05, 0, 0, -0.14], 3));
  const crows = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: "#14110f", side: THREE.DoubleSide }), 34);
  crows.frustumCulled = false;
  root.add(crows);
  const flock = Array.from({ length: 34 }, () => [10 + random() * 26, 13 + random() * 12, random() * 6.3, 0.16 + random() * 0.2, random() * 7]);

  const volley = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.95, 4).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#d8c49a" }), 160);
  volley.frustumCulled = false;
  root.add(volley);
  const flights = Array.from({ length: 160 }, () => ({ t: 9 })), aim = new THREE.Vector3(), spot = new THREE.Vector3();
  let wait = 2;

  const dust = createPuffs(renderer, { kind: "dust", spread: [26, 0.5, 26], rate: 22, size: 4.5, alpha: 0.075, wind: [1.4, 0, 0.3] });
  scene.add(dust.mesh);
  const field = { time: { value: 0 }, calm: false, update };
  rags.forEach(([material]) => scatter(rag, material, 16, { room: 42, size: [0.8, 1.2], lean: 0.2 }));

  function update(dt) {
    const time = (field.time.value += dt), c = camera.position;
    for (const crowd of troops) {
      crowd.root.visible = Math.abs(crowd.root.position.z - c.z) < 105;
      if (crowd.root.visible) crowd.update(dt, camera);
    }
    dust.at.set(c.x, 0.4, c.z);
    dust.update(dt);
    crows.visible = !field.calm;
    flock.forEach(([radius, y, a, w, k], i) => {
      const turn = a + time * w;
      dummy.position.set(c.x + Math.cos(turn) * radius, y + Math.sin(time * 0.5 + k), c.z - 24 + Math.sin(turn) * radius);
      dummy.rotation.set(0, -turn, 0.25);
      dummy.scale.set(1, 1, 1).setX(0.55 + 0.45 * Math.abs(Math.sin(time * 5 + k)));
      dummy.updateMatrix();
      crows.setMatrixAt(i, dummy.matrix);
    });
    crows.instanceMatrix.needsUpdate = true;
    if (!field.calm && (wait -= dt) < 0) {
      wait = 5 + Math.random() * 5;
      const side = Math.random() < 0.5 ? 1 : -1;
      flights.forEach((f) => Object.assign(f, { t: -Math.random() * 0.8, x: c.x + side * (62 + Math.random() * 14), z: c.z - 45 + Math.random() * 50, dx: -side * (112 + Math.random() * 20), high: 19 + Math.random() * 6 }));
    }
    flights.forEach((f, i) => {
      f.t += dt / 3.1;
      const live = f.t > 0 && f.t < 1, arc = (t) => spot.set(f.x + f.dx * t, 1 + f.high * 4 * t * (1 - t), f.z);
      if (live) {
        aim.copy(arc(f.t + 0.01));
        dummy.position.copy(arc(f.t));
        dummy.lookAt(aim);
      }
      dummy.scale.setScalar(live ? 1 : 0);
      dummy.updateMatrix();
      volley.setMatrixAt(i, dummy.matrix);
    });
    volley.instanceMatrix.needsUpdate = true;
  }
  return field;
}
