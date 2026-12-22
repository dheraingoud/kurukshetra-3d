// Shared helpers for days 7 to 12: steady bends, instanced arrows, the bed of arrows, mourning soldiers.
// Everything is placed in the local space of stage.root.
import * as THREE from "three";
import { loadSoldiers } from "./crowd.js";
import { createVolley } from "./mace.js";

export function steady(hero) {
  const { mixer } = hero, run = mixer.update.bind(mixer), bones = Object.values(hero.bones), clean = bones.map((b) => b.quaternion.clone());
  mixer.update = (dt) => {
    bones.forEach((b, i) => b.quaternion.copy(clean[i]));
    run(dt);
    bones.forEach((b, i) => clean[i].copy(b.quaternion));
    return mixer;
  };
  return hero;
}

export function pose(hero, bends) {
  for (const bone in bends) hero.bend(bone, ...bends[bone]);
  return hero;
}

export function blend(hero, from, to, k) {
  const none = [0, 0, 0];
  for (const bone of new Set([...Object.keys(from), ...Object.keys(to)])) {
    const a = from[bone] ?? none, b = to[bone] ?? none;
    hero.bend(bone, ...a.map((v, i) => v + (b[i] - v) * k));
  }
}

export const ease = (seconds, from, to) => THREE.MathUtils.smootherstep(seconds, from, to);

export function copies(stage, hero, boneName, places) {
  const bone = hero.bones[boneName], group = new THREE.Group(), matrix = new THREE.Matrix4();
  bone.updateWorldMatrix(true, true);
  const inverse = bone.matrixWorld.clone().invert();
  bone.traverse((part) => {
    if (!part.isMesh) return;
    const local = inverse.clone().multiply(part.matrixWorld), many = new THREE.InstancedMesh(part.geometry, part.material, places.length);
    places.forEach((place, i) => many.setMatrixAt(i, matrix.multiplyMatrices(place, local)));
    many.castShadow = many.receiveShadow = true;
    many.frustumCulled = false;
    many.userData.local = local;
    group.add(many);
  });
  stage.root.add(group);
  return group;
}

export function arrowAt(tail, direction, scale = 1) {
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  return new THREE.Matrix4().compose(tail, turn, new THREE.Vector3(scale, scale, scale));
}

function underside(stage, hero, cell) {
  const lowest = new Map(), spot = new THREE.Vector3();
  hero.root.updateWorldMatrix(true, true);
  const toLocal = stage.root.matrixWorld.clone().invert();
  hero.root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || !mesh.visible || mesh.name.startsWith("bowstring")) return;
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      mesh.getVertexPosition(i, spot).applyMatrix4(mesh.matrixWorld).applyMatrix4(toLocal);
      const key = `${Math.round(spot.x / cell)},${Math.round(spot.z / cell)}`;
      lowest.set(key, Math.min(lowest.get(key) ?? Infinity, spot.y));
    }
  });
  return (x, z) => lowest.get(`${Math.round(x / cell)},${Math.round(z / cell)}`);
}

export function flattenBack(hero, part, depth, top) {
  const spot = new THREE.Vector3(), other = new THREE.Vector3();
  hero.root.traverse((mesh) => {
    if (mesh.name !== part) return;
    mesh.geometry = mesh.geometry.clone();
    const p = mesh.geometry.attributes.position, toHero = hero.root.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    const scale = mesh.getVertexPosition(0, spot).applyMatrix4(toHero).distanceTo(mesh.getVertexPosition(1, other).applyMatrix4(toHero)) / Math.hypot(p.getX(0) - p.getX(1), p.getY(0) - p.getY(1), p.getZ(0) - p.getZ(1));
    for (let i = 0; i < p.count; i++) {
      mesh.getVertexPosition(i, spot).applyMatrix4(toHero);
      if (spot.z > -depth) continue;
      p.setZ(i, p.getZ(i) - ((spot.z + depth) * 0.94) / scale);
      if (spot.y > top) p.setY(i, p.getY(i) - (spot.y - top) / scale);
    }
    p.needsUpdate = true;
  });
}

export function arrowBed(stage, sleeper, archer, { height, from, to, wide }) {
  const cell = 0.07, under = underside(stage, sleeper, cell), places = [], long = 0.86, scale = 0.85;
  for (let x = from; x <= to; x += 0.085) {
    for (let z = -wide; z <= wide; z += 0.085) {
      const px = x + (Math.random() - 0.5) * 0.045, pz = z + (Math.random() - 0.5) * 0.045, body = under(px, pz);
      const tip = new THREE.Vector3(px, Math.min(body ?? height - Math.random() * 0.06, height + 0.12) - 0.003, pz);
      const lean = new THREE.Vector3((Math.random() - 0.5) * 0.12, 1, (Math.random() - 0.5) * 0.12 + pz * 0.12).normalize();
      places.push(arrowAt(tip.addScaledVector(lean, -long * scale), lean, scale));
    }
  }
  return copies(stage, archer, "arrow", places);
}

export function bowHeads(crowd, angle = 0.6) {
  const spot = new THREE.Vector3(), neck = new THREE.Vector3(), axis = new THREE.Vector3(1, 0, 0);
  crowd.root.children.filter((o) => o.isInstancedMesh).forEach((men) => {
    const p = men.geometry.attributes.position, kit = men.geometry.attributes.kit, box = new THREE.Box3();
    for (let i = 0; i < p.count; i++) if (kit.getX(i) < 0.5) box.expandByPoint(spot.fromBufferAttribute(p, i));
    const tall = box.max.y - box.min.y, middle = (box.min.x + box.max.x) / 2;
    neck.set(middle, box.min.y + tall * 0.855, (box.min.z + box.max.z) / 2);
    for (let i = 0; i < p.count; i++) {
      spot.fromBufferAttribute(p, i);
      if (spot.y < neck.y || Math.abs(spot.x - middle) > tall * 0.13 || (kit.getX(i) > 0.5 && kit.getX(i) < 3.5)) continue;
      spot.sub(neck).applyAxisAngle(axis, angle).add(neck);
      p.setXYZ(i, spot.x, spot.y, spot.z);
    }
    p.needsUpdate = true;
  });
}

export function createStreaks(THREE, count, color, { long = 2.4, wide = 0.035, opacity = 0.55 } = {}) {
  const shape = new THREE.CylinderGeometry(wide, wide * 0.15, long, 10, 16, true).translate(0, 0.8 - long / 2, 0), fade = shape.attributes.position;
  shape.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: fade.count }, (_, i) => Array(3).fill(Math.max(0, 1 - (0.8 - fade.getY(i)) / long) ** 2)).flat(), 3));
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), count);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), size = new THREE.Vector3(), way = new THREE.Vector3();
  mesh.frustumCulled = false;
  return {
    mesh,
    set(i, tail, direction, scale = 1) {
      mesh.setMatrixAt(i, matrix.compose(tail, turn.setFromUnitVectors(up, way.copy(direction).normalize()), size.setScalar(Math.max(scale, 1e-4))));
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createBanner(THREE, { cloth = "#9c1f1a", trim = "#e0b04a", height = 5, wide = 1.9, tall = 1.1 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 224;
  const g = canvas.getContext("2d");
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(384, 0);
  g.lineTo(290, 112);
  g.lineTo(384, 224);
  g.lineTo(0, 224);
  g.closePath();
  g.fillStyle = cloth;
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = g.fillStyle = trim;
  g.lineWidth = 22;
  g.stroke();
  g.translate(140, 112);
  g.beginPath();
  g.arc(0, 0, 30, 0, 7);
  g.fill();
  for (let i = 0; i < 16; i++) {
    g.rotate(Math.PI / 8);
    g.beginPath();
    g.moveTo(-7, -38);
    g.lineTo(0, i % 2 ? -58 : -70);
    g.lineTo(7, -38);
    g.fill();
  }
  g.restore();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const gold = new THREE.MeshStandardMaterial({ color: "#d9a13c", metalness: 0.85, roughness: 0.32 }), wood = new THREE.MeshStandardMaterial({ color: "#5a3a22", roughness: 0.7 });
  const pole = new THREE.Group(), sheet = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall, 22, 5).translate(wide / 2, 0, 0), new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }));
  const lathe = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 20);
  const tip = new THREE.Mesh(lathe([[0.001, 0.46], [0.03, 0.34], [0.055, 0.24], [0.02, 0.17], [0.06, 0.12], [0.06, 0.07], [0.02, 0.03], [0.045, 0]]), gold);
  tip.position.y = height;
  sheet.position.y = height - tall / 2 - 0.12;
  pole.add(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, height, 12).translate(0, height / 2, 0), wood), tip, sheet);
  pole.traverse((o) => (o.castShadow = o.receiveShadow = true));
  const spot = sheet.geometry.attributes.position, rest = spot.clone(), phase = Math.random() * 6;
  return {
    pole,
    update(time) {
      for (let i = 0; i < spot.count; i++) {
        const x = rest.getX(i);
        spot.setZ(i, (Math.sin(x * 3.4 - time * 5 + phase + rest.getY(i) * 0.8) * 0.13 + Math.sin(x * 7.1 - time * 8 + phase) * 0.04) * x);
        spot.setY(i, rest.getY(i) - x * x * 0.035);
      }
      spot.needsUpdate = true;
      sheet.geometry.computeVertexNormals();
    },
  };
}

export function stride(travelled, step, share = 0.4) {
  return [0, 0.5].map((shift) => {
    const cycle = (((travelled / (2 * step) + shift) % 1) + 1) % 1, start = travelled - cycle * 2 * step, plant = start + step * share;
    if (cycle < share) return { along: plant, lift: 0, pitch: Math.max(0, cycle / share - 0.6) * 1.1 };
    const k = (cycle - share) / (1 - share);
    return { along: plant + 2 * step * THREE.MathUtils.smoothstep(k, 0, 1), lift: Math.sin(Math.PI * k ** 0.8) * 0.3, pitch: 0.44 + 0.7 * Math.sin(Math.PI * k ** 0.6) - 0.6 * k };
  });
}

export function createShawl(THREE, { color = "#f2a516", hem = "#a3221c", long = 1.7, wide = 0.42 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const g = canvas.getContext("2d");
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = hem;
  for (const y of [0, 56]) g.fillRect(0, y, 256, 8);
  g.fillRect(226, 0, 30, 64);
  g.fillStyle = "#ffe08a";
  for (const y of [8, 54]) g.fillRect(0, y, 256, 2);
  for (let i = 0; i < 6; i++) g.fillRect(228 + i * 5, 0, 2, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 36, 8), new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.7, emissive: color, emissiveIntensity: 0.12 }));
  cloth.castShadow = cloth.receiveShadow = true;
  cloth.frustumCulled = false;
  const p = cloth.geometry.attributes.position, spot = new THREE.Vector3(), across = new THREE.Vector3(), lift = new THREE.Vector3();
  return {
    cloth,
    update(time, pin, away, side, blow = 1) {
      for (let i = 0; i < p.count; i++) {
        const u = (i % 37) / 36, v = Math.floor(i / 37) / 8 - 0.5, wave = Math.sin(u * 8 - time * 7 + v * 1.2) * 0.13 * u + Math.sin(u * 15 - time * 11 + v * 3) * 0.03 * u;
        across.copy(side).multiplyScalar(v * wide * (0.35 + 0.65 * Math.min(1, u * 3)));
        lift.set(0, wave - u * u * 0.75 * (1 - 0.7 * blow) * long + v * -0.12 * u, 0).addScaledVector(side, Math.sin(u * 6 - time * 5) * 0.08 * u + Math.cos(v * 9) * 0.03);
        spot.copy(pin).addScaledVector(away, u * long * (0.45 + 0.55 * blow)).add(across).add(lift);
        p.setXYZ(i, spot.x, spot.y, spot.z);
      }
      p.needsUpdate = true;
      cloth.geometry.computeVertexNormals();
    },
  };
}

export function createGarland(stage, hero) {
  const { THREE } = stage, front = new Map(), spot = new THREE.Vector3(), cell = 0.045, key = (x, y) => `${Math.round(x / cell)},${Math.round(y / cell)}`;
  hero.root.updateWorldMatrix(true, true);
  const toHero = hero.root.matrixWorld.clone().invert();
  hero.root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || /hands|arms|head|feather/.test(mesh.name)) return;
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      mesh.getVertexPosition(i, spot).applyMatrix4(mesh.matrixWorld).applyMatrix4(toHero);
      if (spot.y > 0.9 && spot.y < 1.62 && Math.abs(spot.x) < 0.3) front.set(key(spot.x, spot.y), Math.max(front.get(key(spot.x, spot.y)) ?? -1, spot.z));
    }
  });
  const loop = new THREE.CatmullRomCurve3([[0, 1.55, -0.14], [0.13, 1.53, -0.06], [0.175, 1.47, 0.06], [0.165, 1.32, 0.16], [0.11, 1.14, 0.2], [0, 1.03, 0.2], [-0.11, 1.14, 0.2], [-0.165, 1.32, 0.16], [-0.175, 1.47, 0.06], [-0.13, 1.53, -0.06]].map((a) => new THREE.Vector3(...a)), true);
  const flower = new THREE.SphereGeometry(0.03, 20, 14), p = flower.attributes.position;
  for (let i = 0; i < p.count; i++) {
    spot.fromBufferAttribute(p, i);
    const around = Math.atan2(spot.y, spot.x), petal = 1 + 0.2 * Math.abs(Math.cos(around * 4 + spot.z * 60)) - 0.1;
    p.setXYZ(i, spot.x * petal, spot.y * petal, spot.z * 0.75);
  }
  flower.computeVertexNormals();
  const count = 62, mesh = new THREE.InstancedMesh(flower, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.75, emissive: "#ff9a1a", emissiveIntensity: 0.08 }), count), inks = ["#ff9d12", "#ffb82a", "#fff6df", "#ff9d12", "#d3263a"];
  const dummy = new THREE.Object3D(), group = new THREE.Group(), places = loop.getSpacedPoints(count).slice(0, count).map((at) => {
    const skin = at.z > 0.05 ? front.get(key(at.x, at.y)) : null;
    return at.setZ(skin == null ? at.z : skin + 0.014);
  });
  places.forEach((at, i) => (at.z = (places[(i + count - 1) % count].z + at.z * 2 + places[(i + 1) % count].z) / 4));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  places.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(inks[i % inks.length])));
  group.add(mesh);
  hero.root.add(group);
  hero.bones.chest.attach(group);
  return {
    group,
    bloom(k) {
      places.forEach((at, i) => {
        const near = Math.abs(((i / count + 0.5) % 1) - 0.5) * 2, size = THREE.MathUtils.smoothstep(k * 1.6 - (1 - near) * 0.6, 0, 1);
        dummy.position.copy(at);
        dummy.rotation.set(0.2, 0, i * 1.3);
        dummy.scale.setScalar(Math.max(size, 1e-4) * (i % 5 === 2 ? 0.85 : 1));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function steer(car, path, now) {
  const here = path(now), next = path(now + 0.04), way = next.clone().sub(here), length = Math.hypot(way.x, way.z);
  car.root.position.set(here.x, 0, here.z);
  const turned = length > 1e-4 ? Math.atan2(way.x, way.z) : Math.atan2(car.root.matrix.elements[8], car.root.matrix.elements[10]);
  car.root.rotation.set(0, turned, 0);
  car.speed = length / 0.04;
  car.root.updateMatrixWorld(true);
}

export function glide(THREE, points, long, start = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
  return (now) => {
    const k = THREE.MathUtils.clamp((now - start) / long, 0, 1), eased = k < 0.15 ? (k * k) / 0.3 : k < 0.65 ? k - 0.075 : 0.575 + 0.35 * (1 - (1 - (k - 0.65) / 0.35) ** 2) * 0.5;
    return curve.getPointAt(Math.min(1, eased / 0.75));
  };
}

export function oval(THREE, [x, z], half, radius) {
  const bend = Math.PI * radius, round = 4 * half + 2 * bend;
  return (s) => {
    const d = ((s % round) + round) % round;
    if (d < 2 * half) return new THREE.Vector3(x - half + d, 0, z + radius);
    if (d < 2 * half + bend) return new THREE.Vector3(x + half + Math.sin((d - 2 * half) / radius) * radius, 0, z + Math.cos((d - 2 * half) / radius) * radius);
    if (d < 4 * half + bend) return new THREE.Vector3(x + half - (d - 2 * half - bend), 0, z - radius);
    return new THREE.Vector3(x - half - Math.sin((d - 4 * half - bend) / radius) * radius, 0, z - Math.cos((d - 4 * half - bend) / radius) * radius);
  };
}

export function createShots(stage, count, color, look = {}) {
  const { THREE } = stage, volley = createVolley(THREE, count), streaks = createStreaks(THREE, count, color, look), flights = Array.from({ length: count }, () => ({ age: 9, long: 1, sent: true, landed: true })), up = new THREE.Vector3(0, 1, 0);
  stage.root.add(volley.group, streaks.mesh);
  let next = 0;
  return {
    fire(from, to, { long = 0.7, high = 1, wait = 0, blast = null } = {}) {
      flights[next++ % count] = { age: -wait, from: from.clone(), to: to.clone(), long, high, blast };
    },
    update(dt) {
      flights.forEach((f, i) => {
        f.age += dt;
        if (f.age > 0 && !f.sent) f.sent = true, stage.sound("whoosh", f.from, 0.9);
        if (f.age > f.long && f.sent && !f.landed) f.landed = true, stage.sound("thunk", f.to, 0.8);
        const k = f.age / f.long, spot = (n) => f.from.clone().lerp(f.to, n).addScaledVector(up, f.high * 4 * n * (1 - n));
        if (k >= 1 && f.blast) {
          stage.blast({ at: f.to.toArray(), ...f.blast });
          f.blast = null;
        }
        if (!(k > 0 && k < 1)) return volley.set(i, up, up, 0), streaks.set(i, up, up, 0);
        const at = spot(k), way = spot(k + 0.02).sub(at), far = at.distanceTo(f.from);
        volley.set(i, at, way);
        streaks.set(i, at, way, Math.min(1, far / (look.long ?? 2.4)));
      });
    },
  };
}

export const facing = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

let muster = null;
export const troops = () => (muster ??= loadSoldiers());

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function aimAt(archer, car, target, dt, { reach = 0.85, lost = 1.25, pace = 5 } = {}) {
  const wish = wrap(facing(archer.at("hips"), target) - car.root.rotation.y), goal = Math.abs(wish) > lost ? 0 : THREE.MathUtils.clamp(wish, -reach, reach);
  archer.root.rotation.y += wrap(goal - archer.root.rotation.y) * (1 - Math.exp(-dt * pace));
}

export function beats(list) {
  let next = 0;
  return (now) => {
    while (list[next] && now > 0 && now >= list[next][0]) list[next++][1]();
  };
}

export function createFallers(parent, soldiers, men, from) {
  const eye = new THREE.PerspectiveCamera(170, 2), random = (a, b) => a + Math.random() * (b - a);
  const each = men.map(({ x, z, turn = 0, dye, clip = "stand" }) => {
    const one = soldiers.crowd([{ x: 0, z: 0, turn: 0, dye }]), push = new THREE.Vector3(x - from.x, 0, z - from.z), late = push.length() * 0.07;
    push.normalize().add(new THREE.Vector3(random(-0.5, 0.5), 0, random(-0.5, 0.5))).multiplyScalar(random(1.4, 3.6));
    parent.add(one.root);
    one.clip(clip);
    return { one, x, z, turn, push, late, high: random(0.6, 2.2), back: turn + wrap(Math.atan2(-push.x, -push.z) - turn) };
  });
  return (since, dt, view) => {
    eye.position.copy(view.position);
    eye.lookAt(view.look);
    eye.updateMatrixWorld();
    each.forEach(({ one, x, z, turn, push, late, high, back }) => {
      const k = THREE.MathUtils.clamp((since - late) / 0.95, 0, 1), down = THREE.MathUtils.smoothstep(k, 0, 0.9);
      one.root.position.set(x + push.x * k, high * 4 * k * (1 - k) + 0.12 * k, z + push.z * k);
      one.root.rotation.set(-1.45 * down, THREE.MathUtils.lerp(turn, back, Math.min(1, k * 2)), 0, "YXZ");
      if (k > 0) one.clip("stand");
      one.update(dt, eye);
    });
  };
}
