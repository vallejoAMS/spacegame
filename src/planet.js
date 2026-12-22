import * as THREE from 'three';

function hash(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const mix = (a, b, t) => a + (b - a) * t;
const fade = (t) => t * t * (3 - 2 * t);

function noise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
  const row = (dy, dz) => mix(hash(xi, yi + dy, zi + dz), hash(xi + 1, yi + dy, zi + dz), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}

function fbm(x, y, z) {
  let sum = 0, amp = 0.5;
  for (let i = 0; i < 6; i++) {
    sum += noise(x, y, z) * amp;
    x = x * 2 + 17; y = y * 2 + 31; z = z * 2 + 7;
    amp *= 0.5;
  }
  return sum;
}

function marsTextures(width = 1024) {
  const height = width / 2;
  const make = () => Object.assign(document.createElement('canvas'), { width, height });
  const color = make(), bump = make();
  const cctx = color.getContext('2d'), bctx = bump.getContext('2d');
  const cimg = cctx.createImageData(width, height), bimg = bctx.createImageData(width, height);
  const dark = [92, 44, 30], rust = [178, 84, 46], sand = [222, 146, 94], ice = [240, 238, 234];

  for (let j = 0; j < height; j++) {
    const lat = (0.5 - j / height) * Math.PI;
    const y = Math.sin(lat), r = Math.cos(lat);
    for (let i = 0; i < width; i++) {
      // Sampling noise on the sphere itself avoids a seam and pinched poles.
      const lon = (i / width) * Math.PI * 2;
      const x = Math.cos(lon) * r, z = Math.sin(lon) * r;
      const h = fbm(x * 2.2 + 9, y * 2.2 + 9, z * 2.2 + 9);
      const d = fbm(x * 7 + 40, y * 7 + 40, z * 7 + 40);
      const t = Math.min(1, Math.max(0, (h - 0.32) * 2.9));
      const [a, b, k] = t < 0.5 ? [dark, rust, t * 2] : [rust, sand, t * 2 - 1];
      const cap = Math.min(1, Math.max(0, (Math.abs(y) + (d - 0.5) * 0.12 - 0.93) * 30));
      const shade = 0.78 + d * 0.44;
      const p = (j * width + i) * 4;
      for (let c = 0; c < 3; c++) cimg.data[p + c] = mix(mix(a[c], b[c], k) * shade, ice[c], cap);
      bimg.data[p] = bimg.data[p + 1] = bimg.data[p + 2] = (h * 0.5 + d * 0.5) * 255;
      cimg.data[p + 3] = bimg.data[p + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  const map = new THREE.CanvasTexture(color);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(bump);
  map.wrapS = bumpMap.wrapS = THREE.RepeatWrapping;
  return { map, bumpMap };
}

export function createPlanet(def) {
  const group = new THREE.Group();
  group.position.set(def.x, def.y, def.z);
  group.rotation.z = def.tilt;

  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(def.radius, 96, 64),
    new THREE.MeshStandardMaterial({ ...marsTextures(), bumpScale: 1.5, roughness: 1 }),
  );
  const haze = new THREE.Mesh(
    new THREE.SphereGeometry(def.radius * 1.035, 64, 48),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        tint: { value: new THREE.Color(0xff9a63) },
        toSun: { value: new THREE.Vector3(-def.x, -def.y, -def.z).normalize() },
      },
      vertexShader: `
        varying vec3 vN; varying vec3 vP;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal); vP = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform vec3 tint; uniform vec3 toSun;
        varying vec3 vN; varying vec3 vP;
        void main() {
          float facing = max(dot(normalize(cameraPosition - vP), normalize(vN)), 0.0);
          float rim = pow(1.0 - facing, 3.0) * smoothstep(0.0, 0.25, facing);
          float day = smoothstep(-0.2, 0.6, dot(normalize(vN), toSun));
          gl_FragColor = vec4(tint, rim * day * 1.6);
        }`,
    }),
  );
  group.add(globe, haze);
  return { group, update: (dt) => { globe.rotation.y += def.spin * dt; } };
}
