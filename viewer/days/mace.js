// createMace(THREE): ornate golden gada, 1.1 m along +Y, grip at the origin, userData.head = height of the ball's centre.
// Also for days 13-18: createPoser (fists and feet reach world points; points and directions in the space of `room`, call in a stage.each made after the hero), sparks, glow, torn flags, strewn arms.
const HEAD = 0.66;

function grain(THREE, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d");
  g.fillStyle = "#888";
  g.fillRect(0, 0, 256, 256);
  draw(g);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function engraving(g) {
  g.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const x = i * 64 + 32, y = j * 64 + 32;
      g.strokeStyle = "#e8e8e8";
      g.beginPath();
      g.arc(x, y, 21, 0.4, 5.6);
      g.arc(x + 5, y, 9, 5.6, 1.2, true);
      g.stroke();
      g.fillStyle = "#333";
      g.fillRect(i * 64, y - 32, 4, 64);
    }
  }
}

function wrapping(g) {
  for (let i = -8; i < 16; i++) {
    const shade = g.createLinearGradient(0, i * 32, 0, i * 32 + 32);
    shade.addColorStop(0, "#222");
    shade.addColorStop(0.5, "#ddd");
    shade.addColorStop(1, "#222");
    g.fillStyle = shade;
    g.beginPath();
    g.moveTo(0, i * 32);
    g.lineTo(256, i * 32 + 128);
    g.lineTo(256, i * 32 + 160);
    g.lineTo(0, i * 32 + 32);
    g.fill();
  }
}

export function createMace(THREE) {
  const mace = new THREE.Group(), carved = grain(THREE, engraving), wrapped = grain(THREE, wrapping);
  carved.repeat.set(4, 2);
  wrapped.repeat.set(1, 3);
  const metal = (color, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness, envMapIntensity: 1.6, ...extra });
  const gold = metal("#d99a35", 0.3), dark = metal("#8a5a1e", 0.45), chased = metal("#cf9030", 0.36, { bumpMap: carved, bumpScale: 1.6 });
  const leather = new THREE.MeshStandardMaterial({ color: "#5a1f16", roughness: 0.75, bumpMap: wrapped, bumpScale: 2.5 });
  const ruby = new THREE.MeshPhysicalMaterial({ color: "#a30d1c", roughness: 0.12, clearcoat: 1, emissive: "#4a0008", envMapIntensity: 2 });
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mace.add(mesh);
    return mesh;
  };
  const lathe = (points, material) => add(new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(points.length * 6), 32), material);
  const ring = (radius, tube, y, material = gold) => (add(new THREE.TorusGeometry(radius, tube, 10, 36), material, 0, y).rotation.x = Math.PI / 2);

  lathe([[0.001, -0.225], [0.017, -0.215], [0.03, -0.19], [0.036, -0.168], [0.026, -0.146], [0.021, -0.13], [0.03, -0.12], [0.03, -0.11], [0.021, -0.1]], gold);
  lathe([[0.02, -0.105], [0.0225, -0.05], [0.0215, 0.05], [0.0225, 0.15], [0.02, 0.205]], leather);
  lathe([[0.021, 0.2], [0.036, 0.215], [0.036, 0.228], [0.022, 0.242], [0.02, 0.3], [0.021, 0.36], [0.034, 0.376], [0.034, 0.39], [0.023, 0.404]], gold);
  lathe([[0.022, 0.24], [0.0245, 0.3], [0.023, 0.365]], chased);
  lathe([[0.023, 0.4], [0.03, 0.43], [0.054, 0.455], [0.074, 0.48], [0.086, 0.51], [0.074, 0.53]], dark);
  [-0.1, 0.203].forEach((y) => ring(0.025, 0.006, y));
  ring(0.05, 0.008, 0.45);

  const ball = new THREE.SphereGeometry(0.168, 144, 64), spot = ball.attributes.position, ribs = 12;
  for (let i = 0; i < spot.count; i++) {
    const x = spot.getX(i), y = spot.getY(i), z = spot.getZ(i), belt = 1 - Math.abs(y / 0.168) ** 3;
    const swell = 1 + 0.11 * belt * (Math.abs(Math.cos((Math.atan2(z, x) * ribs) / 2)) ** 0.6 - 0.55);
    spot.setXYZ(i, x * swell, y * 0.93, z * swell);
  }
  ball.computeVertexNormals();
  add(ball, gold, 0, HEAD);
  lathe([[0.17, HEAD - 0.034], [0.186, HEAD - 0.028], [0.19, HEAD], [0.186, HEAD + 0.028], [0.17, HEAD + 0.034]], chased);
  [-0.034, 0.034].forEach((y) => ring(0.184, 0.0075, HEAD + y));
  [-0.115, 0.115].forEach((y) => ring(0.118, 0.008, HEAD + y));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
    add(new THREE.TorusGeometry(0.0185, 0.005, 8, 20), gold, x * 0.19, HEAD, z * 0.19).rotation.y = Math.PI / 2 - a;
    add(new THREE.SphereGeometry(0.0165, 16, 10).scale(1, 1, 0.6), ruby, x * 0.19, HEAD, z * 0.19).rotation.y = Math.PI / 2 - a;
  }
  lathe([[0.09, HEAD + 0.13], [0.07, HEAD + 0.158], [0.04, HEAD + 0.172], [0.03, HEAD + 0.182], [0.043, HEAD + 0.198], [0.035, HEAD + 0.216], [0.014, HEAD + 0.236], [0.001, HEAD + 0.262]], gold);
  ring(0.076, 0.007, HEAD + 0.152, dark);
  mace.userData.head = HEAD;
  return mace;
}

export function createPoser(THREE, hero, room) {
  const { bones } = hero, sides = { L: 1, R: -1 }, v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const base = hero.actions.stand ? "stand" : "hold", tracks = Object.fromEntries(hero.actions[base].getClip().tracks.map((t) => [t.name, t]));
  const first = (bone) => new THREE.Quaternion().fromArray(tracks[`${bone.name}.quaternion`].values);
  const fists = Object.keys(bones).filter((b) => /\d_L$/.test(b)).map((b) => [b.slice(0, -2), first(bones[b])]);
  const spinOf = (bone) => bone.getWorldQuaternion(new THREE.Quaternion());
  const every = Object.values(bones), clean = every.map((bone) => [bone.quaternion.clone(), bone.position.clone()]), run = hero.mixer.update.bind(hero.mixer);
  let held = null;
  hero.mixer.update = (dt) => {
    every.forEach((bone, i) => (bone.quaternion.copy(clean[i][0]), bone.position.copy(clean[i][1])));
    run(dt);
    every.forEach((bone, i) => (clean[i][0].copy(bone.quaternion), clean[i][1].copy(bone.position)));
    if (held) bones.bow.quaternion.copy(held.quaternion), bones.bow.position.copy(held.position);
    return hero.mixer;
  };
  hero.play(base, { fade: 0 }).update(0);
  hero.root.updateWorldMatrix(true, true);
  const soles = Object.fromEntries(Object.keys(sides).map((s) => [s, spinOf(hero.root).invert().multiply(spinOf(bones[`foot_${s}`]))]));

  function orient(bone, spin) {
    bone.quaternion.copy(spinOf(bone.parent).invert().multiply(spin));
    bone.updateWorldMatrix(false, true);
  }

  function facing(x, y) {
    const side = x.clone().addScaledVector(y, -x.dot(y)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, y, v().crossVectors(side, y)));
  }

  function limb(upper, lower, end, goal, hint, flip) {
    upper.updateWorldMatrix(true, true);
    const start = v().setFromMatrixPosition(upper.matrixWorld), a = lower.position.length(), b = end.position.length();
    const reach = goal.clone().sub(start), far = Math.min(reach.length(), (a + b) * 0.998), along = reach.normalize();
    const x = (a * a - b * b + far * far) / (2 * far), out = hint.clone().addScaledVector(along, -hint.dot(along)).normalize();
    const joint = start.clone().addScaledVector(along, x).addScaledVector(out, Math.sqrt(Math.max(0, a * a - x * x)));
    const tip = start.clone().addScaledVector(along, far), one = joint.clone().sub(start).normalize(), two = tip.clone().sub(joint).normalize();
    const hinge = v().crossVectors(along, out).multiplyScalar(-flip).normalize();
    orient(upper, facing(hinge, one));
    orient(lower, facing(hinge, two));
    return { joint, two, hinge };
  }

  function settle(side, spin, curl) {
    const lower = bones[`forearm_${side}`];
    const fore = spinOf(lower), palm = v(1, 0, 0).applyQuaternion(spin), axis = v(0, 1, 0).applyQuaternion(fore), flat = palm.addScaledVector(axis, -palm.dot(axis)).normalize();
    const twist = Math.atan2(v().crossVectors(v(1, 0, 0).applyQuaternion(fore), flat).dot(axis), v(1, 0, 0).applyQuaternion(fore).dot(flat));
    orient(lower, new THREE.Quaternion().setFromAxisAngle(axis, twist * 0.6).multiply(fore));
    orient(bones[`hand_${side}`], spin);
    for (const [name, q] of fists) {
      const finger = bones[`${name}_${side}`].quaternion.set(q.x, q.y * sides[side], q.z * sides[side], q.w);
      if (curl < 1 && !name.startsWith("thumb")) finger.slerp(new THREE.Quaternion(), 1 - curl);
    }
  }

  const place = (p) => room.localToWorld(p.clone()), way = (d) => d.clone().transformDirection(room.matrixWorld);

  const kept = Object.values(bones).map((bone) => [bone, new THREE.Quaternion(), v()]);

  return {
    keep() { kept.forEach(([bone, q, p]) => (q.copy(bone.quaternion), p.copy(bone.position))); },
    ease(k) {
      if (k >= 1) return;
      kept.forEach(([bone, q, p]) => (bone.quaternion.copy(q.slerp(bone.quaternion, k)), bone.position.copy(p.lerp(bone.position, k))));
      hero.root.updateWorldMatrix(false, true);
      if (held) held = { quaternion: bones.bow.quaternion.clone(), position: bones.bow.position.clone() };
    },
    dropBow() { held = null; },
    carryBow(spot, up, front) {
      const y = way(up), z = way(front), x = v().crossVectors(y, z).normalize();
      orient(bones.bow, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, v().crossVectors(x, y))));
      bones.bow.position.copy(bones.bow.parent.worldToLocal(place(spot)));
      bones.bow.updateWorldMatrix(false, true);
      held = { quaternion: bones.bow.quaternion.clone(), position: bones.bow.position.clone() };
    },
    grip(side, spot, along, lean) {
      const point = place(spot), shaft = way(along), hint = way(lean);
      const [upper, lower, hand] = ["upperarm", "forearm", "hand"].map((b) => bones[`${b}_${side}`]), thumb = shaft.clone().normalize();
      let spin, wrist = point.clone(), arm;
      for (let i = 0; i < 4; i++) {
        arm = limb(upper, lower, hand, wrist, hint, -1);
        const reach = arm.two.addScaledVector(thumb, -arm.two.dot(thumb)).normalize();
        spin = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v().crossVectors(thumb, reach), reach, thumb.clone().negate()));
        wrist = point.clone().sub(v(-0.038 * sides[side], 0.08, 0).applyQuaternion(spin));
      }
      settle(side, spin, 1);
    },
    palm(side, wrist, fingers, thumb, lean, curl = 0.12) {
      const reach = way(fingers), edge = way(thumb);
      edge.addScaledVector(reach, -edge.dot(reach)).normalize();
      limb(bones[`upperarm_${side}`], bones[`forearm_${side}`], bones[`hand_${side}`], place(wrist), way(lean), -1);
      settle(side, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v().crossVectors(edge, reach), reach, edge.negate())), curl);
    },
    step(side, spot, turn, lean, pitch = 0) {
      const point = place(spot), hint = way(lean);
      const foot = bones[`foot_${side}`], body = spinOf(hero.root);
      limb(bones[`thigh_${side}`], bones[`shin_${side}`], foot, point, hint, 1);
      orient(foot, body.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, turn, 0, "YXZ"))).multiply(soles[side]));
    },
  };
}

export function createSparks(THREE, room = 900) {
  const shape = new THREE.InstancedBufferGeometry(), data = (n) => new THREE.InstancedBufferAttribute(new Float32Array(room * n), n);
  shape.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  shape.setIndex([0, 1, 2, 0, 2, 3]);
  const from = data(3), push = data(4), born = data(1);
  born.array.fill(-99);
  Object.entries({ from, push, born }).forEach(([name, a]) => shape.setAttribute(name, a));
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uHot: { value: new THREE.Color("#fff0b8") }, uCold: { value: new THREE.Color("#ff6a12") } },
    vertexShader: `
      attribute vec3 from; attribute vec4 push; attribute float born; uniform float uTime; varying vec3 vSpark;
      vec3 spot(float t) { return from + push.xyz * (1.0 - exp(-2.6 * t)) / 2.6 - vec3(0.0, 2.6 * t * t, 0.0); }
      void main() {
        float age = uTime - born, k = age / push.w;
        vec3 head = (modelMatrix * vec4(spot(age), 1.0)).xyz, tail = (modelMatrix * vec4(spot(max(0.0, age - 0.035)), 1.0)).xyz, axis = head - tail + vec3(0.0, 1e-4, 0.0);
        vec3 side = normalize(cross(axis, cameraPosition - head));
        vSpark = vec3(position.x, position.y, k);
        vec3 p = mix(tail, head, position.y) + side * position.x * 0.007 * (1.0 - 0.6 * k);
        gl_Position = k < 0.0 || k > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uHot, uCold; varying vec3 vSpark;
      void main() {
        gl_FragColor = vec4(mix(uHot, uCold, vSpark.z) * 1.6, (1.0 - abs(vSpark.x)) * vSpark.y * (1.0 - vSpark.z * vSpark.z));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  const way = new THREE.Vector3();
  let next = 0, time = 0;
  return {
    mesh,
    burst(at, count, force, lean = [0, 0.6, 0]) {
      for (let i = 0; i < count; i++, next++) {
        const k = next % room;
        way.randomDirection().add(new THREE.Vector3(...lean)).multiplyScalar(force * (0.25 + Math.random() ** 2 * 1.3));
        from.setXYZ(k, at.x, at.y, at.z);
        push.setXYZW(k, way.x, way.y, way.z, 0.25 + Math.random() * 0.75);
        born.setX(k, time);
      }
      from.needsUpdate = push.needsUpdate = born.needsUpdate = true;
    },
    update(dt) { mesh.material.uniforms.uTime.value = time += dt; },
  };
}

export function createGlow(THREE, color, stops = [[0, 1], [0.12, 0.7], [0.4, 0.16], [1, 0]]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d"), ring = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([at, a]) => ring.addColorStop(at, `rgba(255,255,255,${a})`));
  g.fillStyle = ring;
  g.fillRect(0, 0, 256, 256);
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
}

export function createTornFlag(THREE, color = "#7d1f1a", height = 4) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 160;
  const g = canvas.getContext("2d");
  g.beginPath();
  g.moveTo(0, 4);
  for (let x = 0; x <= 200; x += 20) g.lineTo(x, 4 + Math.random() * 6);
  for (let y = 10; y < 150; y += 14) g.lineTo(250 - (y / 14) % 2 * (30 + Math.random() * 60) - Math.random() * 24, y);
  for (let x = 200; x >= 0; x -= 14) g.lineTo(x, 156 - Math.random() * 26);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.globalCompositeOperation = "source-atop";
  g.strokeStyle = g.fillStyle = "#c08a35";
  g.lineWidth = 7;
  g.strokeRect(5, 9, 300, 138);
  g.beginPath();
  g.arc(95, 78, 20, 0, 7);
  for (let a = 0; a < 6.28; a += 0.524) g.moveTo(95 + Math.cos(a) * 26, 78 + Math.sin(a) * 26), g.lineTo(95 + Math.cos(a) * 40, 78 + Math.sin(a) * 40);
  g.stroke();
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 7; i++) g.beginPath(), g.ellipse(120 + Math.random() * 110, 20 + Math.random() * 120, 3 + Math.random() * 9, 2 + Math.random() * 5, Math.random() * 3, 0, 7), g.fill();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const wood = new THREE.MeshStandardMaterial({ color: "#4a321f", roughness: 0.8 }), brass = new THREE.MeshStandardMaterial({ color: "#c8923a", metalness: 0.85, roughness: 0.35 });
  const pole = new THREE.Group(), cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95, 16, 6).translate(0.76, 0, 0), new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 }));
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, height, 10).translate(0, height / 2, 0), wood);
  const tip = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0.3], [0.035, 0.12], [0.02, 0.07], [0.045, 0.04], [0.02, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 12), brass);
  tip.position.y = height;
  cloth.position.y = height - 0.6;
  pole.add(staff, tip, cloth);
  pole.traverse((o) => (o.castShadow = true));
  const spot = cloth.geometry.attributes.position, rest = spot.clone(), phase = Math.random() * 6;
  return {
    pole,
    update(time) {
      for (let i = 0; i < spot.count; i++) {
        const x = rest.getX(i);
        spot.setZ(i, Math.sin(x * 4.2 - time * 4.2 + phase + rest.getY(i)) * 0.14 * x);
        spot.setY(i, rest.getY(i) - x * x * 0.09);
      }
      spot.needsUpdate = true;
      cloth.geometry.computeVertexNormals();
    },
  };
}

export function strew(THREE, { count = 60, at = [0, 0], spread = [12, 8], keep = () => true } = {}) {
  const wood = new THREE.MeshStandardMaterial({ color: "#5b3d24", roughness: 0.85 }), iron = new THREE.MeshStandardMaterial({ color: "#8d8a84", metalness: 0.8, roughness: 0.4 });
  const feather = new THREE.MeshStandardMaterial({ color: "#d9cfbb", roughness: 0.9, side: THREE.DoubleSide }), hide = new THREE.MeshStandardMaterial({ color: "#6b4526", roughness: 0.7 }), brass = new THREE.MeshStandardMaterial({ color: "#b5843a", metalness: 0.85, roughness: 0.38 });
  const vane = (turn) => new THREE.PlaneGeometry(0.05, 0.14).translate(0.03, 0.76, 0).rotateY(turn);
  const lathe = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const kinds = [
    { share: 0.62, parts: [[new THREE.CylinderGeometry(0.007, 0.007, 0.86, 6).translate(0, 0.43, 0), wood], ...[0, 2.1, 4.2].map((t) => [vane(t), feather])], lean: 0.6, y: -0.1 },
    { share: 0.2, parts: [[new THREE.CylinderGeometry(0.016, 0.018, 2.1, 8).translate(0, 1.05, 0), wood], [lathe([[0.001, 2.42], [0.04, 2.2], [0.018, 2.12], [0.026, 2.07], [0.018, 2.0]]), iron]], lean: 0.5, y: -0.15 },
    { share: 0.18, parts: [[lathe([[0.4, 0], [0.4, 0.03], [0.3, 0.075], [0.12, 0.1]]), hide], [lathe([[0.14, 0.09], [0.13, 0.11], [0.09, 0.15], [0.001, 0.17]]), brass], [new THREE.TorusGeometry(0.4, 0.018, 8, 32).rotateX(Math.PI / 2).translate(0, 0.018, 0), brass]], lean: 0.25, y: 0.03 },
  ];
  const group = new THREE.Group(), dummy = new THREE.Object3D(), jitter = () => Math.random() * 2 - 1;
  for (const { share, parts, lean, y } of kinds) {
    const places = [];
    while (places.length < Math.round(count * share)) {
      dummy.position.set(at[0] + jitter() * spread[0], y, at[1] + jitter() * spread[1]);
      dummy.rotation.set(jitter() * lean, Math.random() * 6.3, jitter() * lean);
      dummy.updateMatrix();
      if (keep(dummy.position)) places.push(dummy.matrix.clone());
    }
    for (const [geometry, material] of parts) {
      const mesh = new THREE.InstancedMesh(geometry, material, places.length);
      places.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
  }
  return group;
}

export async function looseWheel(stage) {
  const { THREE } = stage, car = await stage.prop("chariot");
  car.updateMatrixWorld(true);
  const source = car.getObjectByName("wheel_L__wood").parent, inverse = source.matrixWorld.clone().invert(), wheel = new THREE.Group();
  source.traverse((o) => {
    if (!o.isMesh) return;
    const part = new THREE.Mesh(o.geometry, o.material);
    part.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
    part.castShadow = part.receiveShadow = true;
    wheel.add(part);
  });
  car.removeFromParent();
  return wheel;
}

export function createVolley(THREE, count) {
  const wood = new THREE.MeshStandardMaterial({ color: "#3d2817", roughness: 0.8 }), iron = new THREE.MeshStandardMaterial({ color: "#b9b6ae", metalness: 0.85, roughness: 0.3 }), feather = new THREE.MeshStandardMaterial({ color: "#d9cfbb", roughness: 0.9, side: THREE.DoubleSide });
  const vane = (turn) => new THREE.PlaneGeometry(0.045, 0.14).translate(0.028, 0.08, 0).rotateY(turn);
  const parts = [[new THREE.CylinderGeometry(0.007, 0.007, 0.84, 6).translate(0, 0.42, 0), wood], [new THREE.ConeGeometry(0.018, 0.09, 6).translate(0, 0.88, 0), iron], ...[0, 2.1, 4.2].map((t) => [vane(t), feather])];
  const group = new THREE.Group(), many = parts.map(([geometry, material]) => new THREE.InstancedMesh(geometry, material, count));
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), size = new THREE.Vector3(), way = new THREE.Vector3();
  many.forEach((m) => ((m.castShadow = true), (m.frustumCulled = false), group.add(m)));
  return {
    group,
    set(i, tail, direction, scale = 1) {
      matrix.compose(tail, turn.setFromUnitVectors(up, way.copy(direction).normalize()), size.setScalar(Math.max(scale, 1e-4)));
      many.forEach((m) => (m.setMatrixAt(i, matrix), (m.instanceMatrix.needsUpdate = true)));
    },
  };
}

export function follow(THREE, keys, seconds) {
  const i = Math.max(0, keys.findLastIndex((k) => k.t <= seconds)), a = keys[i], b = keys[i + 1] ?? a;
  let k = a === b ? 0 : Math.max(0, seconds - a.t) / (b.t - a.t);
  k = b.strike ? k ** 2.4 : THREE.MathUtils.smootherstep(k, 0, 1);
  return Object.fromEntries(Object.keys(b).filter((f) => f !== "t" && f !== "strike").map((f) => [f, Array.isArray(b[f]) ? b[f].map((n, j) => a[f][j] + (n - a[f][j]) * k) : a[f] + (b[f] - a[f]) * k]));
}

export function createRain(THREE, { count = 44, hot = "#ffd45a", cold = "#f0480c" } = {}) {
  const group = new THREE.Group(), volley = createVolley(THREE, count), flame = new THREE.ConeGeometry(0.11, 1, 10, 1, true).rotateX(Math.PI).translate(0, 0.5, 0), inks = [new THREE.Color(cold), new THREE.Color(hot)];
  flame.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: flame.attributes.position.count }, (_, i) => inks[+(flame.attributes.position.getY(i) > 0.5)].toArray()).flat(), 3));
  const tails = new THREE.InstancedMesh(flame, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, fog: false }), count), dummy = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(), spot = new THREE.Vector3();
  const darts = Array.from({ length: count }, (_, i) => ({ push: new THREE.Vector3(Math.cos(i * 2.4) * (3 + (i % 7) * 1.3), 1.4 + (i % 5) * 0.9, Math.sin(i * 2.4) * (2.4 + (i % 6)) - 3), late: (i % 6) * 0.035 }));
  tails.frustumCulled = false;
  group.add(volley.group, tails);
  const rain = {
    group,
    fall(centre, age) {
      darts.forEach(({ push, late }, i) => {
        const t = age - late;
        way.copy(push).y -= 4.4 * t;
        spot.copy(centre ?? push).addScaledVector(push, t).y -= 2.2 * t * t;
        const size = centre && t > 0 && spot.y > 0.2 ? Math.min(1, t * 5) : 0;
        volley.set(i, spot, way, size * 1.1);
        dummy.position.copy(spot).addScaledVector(way.normalize(), 0.75 - 1.9 * size);
        dummy.quaternion.setFromUnitVectors(up, way);
        dummy.scale.set(Math.max(size, 1e-4), Math.max(size * 2, 1e-4), Math.max(size, 1e-4));
        dummy.updateMatrix();
        tails.setMatrixAt(i, dummy.matrix);
      });
      tails.instanceMatrix.needsUpdate = true;
    },
  };
  rain.fall(null, 0);
  return rain;
}

export function ride(THREE, place, keys, step = 0.4) {
  const v = (a) => new THREE.Vector3(...a), end = keys.at(-1).t, list = [];
  const curve = (f, i, k) => new THREE.CatmullRomCurve3([i - 1, i, i + 1, i + 2].map((n, m) => v(keys[Math.min(Math.max(n, 0), keys.length - 1)][f]).addScalar(m * 1e-5)), false, "centripetal").getPoint((1 + k) / 3);
  for (let t = 0; t <= end + 1e-6; t = Math.min(end, t + step) + (t >= end ? 1 : 0)) {
    const i = Math.min(keys.length - 2, Math.max(0, keys.findLastIndex((key) => key.t <= t))), a = keys[i], b = keys[i + 1], k = (t - a.t) / (b.t - a.t);
    list.push({ t, from: place(t).add(curve("from", i, k)).toArray(), look: place(t).add(curve("look", i, k)).toArray(), fov: THREE.MathUtils.lerp(a.fov, b.fov, THREE.MathUtils.smoothstep(k, 0, 1)) });
  }
  return list;
}
