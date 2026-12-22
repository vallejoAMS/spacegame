// Ship movement, kept free of rendering so it can be tested on its own.
export const MAX_SPEED = 70;
const THRUST = 32;
const BRAKE = 60;
const DRAG = 0.12;
const TURN_RATE = 1.1;
const TURN_RESPONSE = 5;
const MAX_PITCH = 1.35;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createShip({ x = 0, y = 0, z = 0, yaw = 0, pitch = 0 } = {}) {
  return { x, y, z, yaw, pitch, speed: 0, turnX: 0, turnY: 0 };
}

export function forward(ship) {
  const c = Math.cos(ship.pitch);
  return { x: -Math.sin(ship.yaw) * c, y: Math.sin(ship.pitch), z: -Math.cos(ship.yaw) * c };
}

// input: x (right is +1), y (nose up is +1), thrust, brake
export function stepShip(ship, input, dt, bodies = []) {
  const ease = 1 - Math.exp(-TURN_RESPONSE * dt);
  ship.turnX += (clamp(input.x, -1, 1) - ship.turnX) * ease;
  ship.turnY += (clamp(input.y, -1, 1) - ship.turnY) * ease;
  ship.yaw -= ship.turnX * TURN_RATE * dt;
  ship.pitch = clamp(ship.pitch + ship.turnY * TURN_RATE * dt, -MAX_PITCH, MAX_PITCH);

  if (input.thrust) ship.speed += THRUST * dt;
  if (input.brake) ship.speed -= BRAKE * dt;
  ship.speed = clamp(ship.speed * Math.exp(-DRAG * dt), 0, MAX_SPEED);

  const f = forward(ship);
  ship.x += f.x * ship.speed * dt;
  ship.y += f.y * ship.speed * dt;
  ship.z += f.z * ship.speed * dt;

  for (const b of bodies) keepOutside(ship, b, f, dt);
}

// Slide along a safe shell around each body instead of flying through it.
function keepOutside(ship, body, f, dt) {
  const dx = ship.x - body.x;
  const dy = ship.y - body.y;
  const dz = ship.z - body.z;
  const dist = Math.hypot(dx, dy, dz) || 1;
  // Leaves room for the camera, which trails about 10 behind the ship.
  const min = body.radius * 1.2 + 12;
  if (dist >= min) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const nz = dz / dist;
  ship.x = body.x + nx * min;
  ship.y = body.y + ny * min;
  ship.z = body.z + nz * min;
  const headOn = Math.max(0, -(f.x * nx + f.y * ny + f.z * nz));
  ship.speed *= Math.exp(-6 * headOn * dt);
}
