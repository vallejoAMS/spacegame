import test from 'node:test';
import assert from 'node:assert/strict';
import { createShip, stepShip, forward, MAX_SPEED } from '../src/flight.js';
import { START, SUN, PLANETS } from '../src/bodies.js';

const idle = { x: 0, y: 0, thrust: false, brake: false };
const run = (ship, input, seconds, bodies) => {
  for (let i = 0; i < seconds * 60; i++) stepShip(ship, { ...idle, ...input }, 1 / 60, bodies);
};

test('steering right turns the nose right, up lifts it', () => {
  const s = createShip();
  run(s, { x: 1, y: 1 }, 0.5);
  assert.ok(forward(s).x > 0);
  assert.ok(forward(s).y > 0);
});

test('thrust speeds up to the limit and brake stops', () => {
  const s = createShip();
  run(s, { thrust: true }, 10);
  assert.ok(s.speed > 60 && s.speed <= MAX_SPEED);
  run(s, { brake: true }, 3);
  assert.equal(s.speed, 0);
});

test('the ship never flips over', () => {
  const s = createShip();
  run(s, { y: 1 }, 10);
  assert.ok(s.pitch < Math.PI / 2);
});

test('the ship cannot fly through Mars', () => {
  const mars = PLANETS[0];
  const s = createShip({ x: mars.x, y: mars.y, z: mars.z + 200 });
  for (let i = 0; i < 1200; i++) {
    stepShip(s, { ...idle, thrust: true }, 1 / 20, [SUN, ...PLANETS]);
    assert.ok(Math.hypot(s.x - mars.x, s.y - mars.y, s.z - mars.z) > mars.radius);
  }
});

test('the start position is clear of every body', () => {
  for (const b of [SUN, ...PLANETS]) {
    assert.ok(Math.hypot(START.x - b.x, START.y - b.y, START.z - b.z) > b.radius * 2);
  }
});

test('the camera stays outside a body when the ship turns its back on it', () => {
  for (const b of [SUN, ...PLANETS]) {
    const s = createShip({ x: b.x, y: b.y, z: b.z + b.radius });
    stepShip(s, idle, 1 / 60, [b]);
    assert.ok(Math.hypot(s.x - b.x, s.y - b.y, s.z - b.z) - 11 > b.radius * 1.05);
  }
});
