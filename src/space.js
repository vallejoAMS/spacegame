import * as THREE from 'three';

function glowTexture(stops) {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createStars(count = 5000) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    v.randomDirection();
    // Squeeze some stars towards a tilted plane to suggest the Milky Way.
    if (i % 5 < 2) {
      v.y *= 0.12;
      v.normalize().applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.7);
    }
    v.multiplyScalar(3000).toArray(pos, i * 3);
    const bright = 0.25 + Math.pow(Math.random(), 3) * 0.75;
    c.setHSL(Math.random() < 0.3 ? 0.08 : 0.6, 0.5, 0.8).multiplyScalar(bright).toArray(col, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, depthWrite: false }),
  );
  stars.frustumCulled = false;
  stars.renderOrder = -1;
  return stars;
}

export function createSun(def) {
  const group = new THREE.Group();
  group.position.set(def.x, def.y, def.z);
  group.add(new THREE.Mesh(
    new THREE.SphereGeometry(def.radius, 64, 48),
    new THREE.MeshBasicMaterial({ color: 0xfff0c4 }),
  ));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: glowTexture([
      [0, 'rgba(255,225,160,1)'],
      [0.25, 'rgba(255,190,100,.55)'],
      [0.55, 'rgba(255,130,50,.14)'],
      [1, 'rgba(255,100,30,0)'],
    ]),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  group.add(glow, new THREE.PointLight(0xfff1dd, 2.8, 0, 0));
  return {
    group,
    // Keep the glow just in front of the Sun, otherwise the sphere cuts through it.
    update(camera) {
      glow.position.copy(camera.position).sub(group.position);
      const dist = glow.position.length();
      const lift = def.radius * 1.05;
      glow.position.setLength(lift);
      glow.lookAt(camera.position);
      glow.scale.setScalar((def.radius * 7 * (dist - lift)) / dist);
    },
  };
}

export function createShipModel() {
  const group = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0xd9dfeb, emissive: 0x252c3d, metalness: 0.3, roughness: 0.45 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xe0633a, emissive: 0x4a1a0c, metalness: 0.2, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x16324f, metalness: 0.6, roughness: 0.15 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x4a5162, emissive: 0x12151d, metalness: 0.7, roughness: 0.4 });

  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };

  // The nose points to -Z.
  const profile = [[0, -2.3], [0.16, -2], [0.38, -1.2], [0.52, -0.2], [0.5, 0.8], [0.38, 1.4], [0, 1.4]];
  const body = add(
    new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 28), hull, 0, 0, 0);
  body.rotation.x = Math.PI / 2;
  hull.side = THREE.DoubleSide;

  add(new THREE.SphereGeometry(0.34, 24, 16), glass, 0, 0.3, -0.75).scale.set(0.85, 0.75, 1.9);

  const wingShape = new THREE.Shape([
    new THREE.Vector2(0.35, -0.5), new THREE.Vector2(2.1, 0.85),
    new THREE.Vector2(2.1, 1.35), new THREE.Vector2(0.35, 1.15),
  ]);
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.07, bevelEnabled: false });
  wingGeo.rotateX(Math.PI / 2);
  for (const side of [1, -1]) {
    const geo = wingGeo.clone();
    if (side < 0) geo.rotateZ(Math.PI).translate(0, -0.07, 0);
    add(geo, hull, 0, 0, 0);
    add(new THREE.BoxGeometry(0.1, 0.42, 0.9), trim, side * 2.1, 0.08, 1.05);
    const engine = add(new THREE.CylinderGeometry(0.24, 0.3, 0.9, 20), metal, side * 0.72, -0.02, 1.15);
    engine.rotation.x = Math.PI / 2;
  }
  const fin = add(new THREE.BoxGeometry(0.07, 0.7, 0.7), trim, 0, 0.7, 1);
  fin.rotation.x = -0.35;

  const flameMat = new THREE.SpriteMaterial({
    map: glowTexture([[0, '#ffffff'], [0.2, 'rgba(150,210,255,.9)'], [0.5, 'rgba(70,130,255,.3)'], [1, 'rgba(40,80,255,0)']]),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flames = [0.72, -0.72].map((x) => {
    const s = new THREE.Sprite(flameMat);
    s.position.set(x, -0.02, 1.75);
    group.add(s);
    return s;
  });

  return {
    group,
    setEngine(power) {
      const size = 0.45 + power * 1.3 + Math.random() * 0.12 * power;
      for (const f of flames) f.scale.setScalar(size);
    },
  };
}
