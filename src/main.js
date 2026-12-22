import * as THREE from 'three';
import { START, SUN, PLANETS } from './bodies.js';
import { createShip, stepShip, MAX_SPEED } from './flight.js';
import { createPlanet } from './planet.js';
import { createShipModel, createStars, createSun } from './space.js';
import { createControls } from './controls.js';

const $ = (id) => document.getElementById(id);
const help = $('help');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true });
} catch (err) {
  help.textContent = 'This game needs WebGL, which this browser has turned off or does not support.';
  throw err;
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 6000);
scene.add(new THREE.AmbientLight(0x8fa6d8, 0.35));

const stars = createStars();
const planets = PLANETS.map(createPlanet);
const shipModel = createShipModel();
const sun = createSun(SUN);
scene.add(stars, sun.group, shipModel.group, ...planets.map((p) => p.group));

const bodies = [SUN, ...PLANETS];
let ship = createShip(START);

const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', touch);
// Laptops with a touchscreen report a mouse first, so also react to a real touch.
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') document.body.classList.add('touch');
});
help.textContent = touch
  ? 'Steer with the stick, hold Thrust to fly to Mars'
  : 'Arrow keys or WASD to steer · hold Space to fly · Shift to brake · R to restart';

const controls = createControls({
  onReset: () => { ship = createShip(START); snapCamera(); },
  onFirstUse: () => setTimeout(() => help.classList.add('gone'), 4000),
});

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Widen the vertical view on an upright phone so the sides are not cut off.
  camera.fov = w < h ? 78 : 60;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const heading = new THREE.Quaternion();
const view = new THREE.Quaternion();
const bank = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);
const tmp = new THREE.Vector3();

function snapCamera() {
  view.setFromEuler(euler.set(ship.pitch, ship.yaw, 0));
}
snapCamera();

const marker = $('marker'), markerLabel = $('marker-label'), markerArrow = $('marker-arrow');

function updateMarker(target) {
  tmp.set(target.x, target.y, target.z);
  const away = Math.max(0, Math.hypot(ship.x - target.x, ship.y - target.y, ship.z - target.z) - target.radius);
  tmp.applyMatrix4(camera.matrixWorldInverse);
  const { x: vx, y: vy, z: vz } = tmp;
  tmp.applyMatrix4(camera.projectionMatrix);
  const inView = vz < 0 && Math.abs(tmp.x) < 0.88 && Math.abs(tmp.y) < 0.8;
  let nx = tmp.x, ny = tmp.y;
  if (!inView) {
    // The camera-space direction also points the right way when the target is behind us.
    const len = Math.hypot(vx, vy) || 1;
    nx = (vx / len) * 0.8;
    ny = (vy / len) * 0.5;
    markerArrow.style.transform = `rotate(${Math.atan2(-vy, vx)}rad)`;
  } else {
    markerArrow.style.transform = '';
  }
  marker.hidden = false;
  marker.classList.toggle('off', !inView);
  marker.style.transform = `translate(${(nx * 0.5 + 0.5) * innerWidth}px, ${(0.5 - ny * 0.5) * innerHeight}px)`;
  markerLabel.textContent = `${target.name} · ${Math.round(away)}`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  const input = controls.read();
  stepShip(ship, input, dt, bodies);
  for (const p of planets) p.update(dt);

  heading.setFromEuler(euler.set(ship.pitch, ship.yaw, 0));
  shipModel.group.position.set(ship.x, ship.y, ship.z);
  shipModel.group.quaternion.copy(heading).multiply(bank.setFromAxisAngle(Z, -ship.turnX * 0.6));
  shipModel.setEngine(input.thrust ? 1 : (ship.speed / MAX_SPEED) * 0.35);

  view.slerp(heading, 1 - Math.exp(-4 * dt));
  const pull = 8 + (ship.speed / MAX_SPEED) * 2.5;
  camera.position.set(0, 2.2, pull).applyQuaternion(view).add(shipModel.group.position);
  camera.quaternion.copy(view);
  camera.updateMatrixWorld();
  stars.position.copy(camera.position);
  sun.update(camera);

  $('speed').textContent = Math.round(ship.speed);
  updateMarker(PLANETS[0]);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

if (import.meta.env.DEV) window.game = { get ship() { return ship; }, renderer, frame };
