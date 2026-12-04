// Farlight Survey — the ship. Newtonian flight: thrust adds velocity, nothing
// takes it away except thrusting the other way. The autopilot is a simple
// steering law: aim at a moving target, match a speed that shrinks as the
// distance closes, and cut the engines on arrival.
import { CFG } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose points "up" the screen at launch
    fuel: CFG.FUEL_MAX,
    hull: CFG.HULL_MAX,
    ore: 0,
    oreValue: 0, // credits the hold is worth, priced when the ore was cut
    crystals: 0,
    credits: CFG.START_CREDITS,
    thrusting: false,
    thrustAngle: 0,
    invuln: 0, // seconds of grace after a rock strike
  };
}

// Apply one frame of manual thrust. `keys` holds the held key codes; the
// ship pushes in screen directions (the camera never rotates).
export function thrustShip(ship, keys, dt) {
  let ax = 0;
  let ay = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) ay -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ay += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ax -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ax += 1;
  if (ax === 0 && ay === 0) {
    ship.thrusting = false;
    return false;
  }
  const len = Math.hypot(ax, ay);
  ax /= len;
  ay /= len;
  if (ship.fuel <= 0) {
    // Dry tanks: the ship keeps its drift and nothing more.
    ship.thrusting = false;
    return false;
  }
  ship.vx += ax * CFG.THRUST * dt;
  ship.vy += ay * CFG.THRUST * dt;
  ship.fuel = Math.max(0, ship.fuel - CFG.FUEL_DRAIN * dt);
  ship.thrusting = true;
  ship.thrustAngle = Math.atan2(ay, ax);
  ship.angle = turnToward(ship.angle, ship.thrustAngle, dt * 10);
  return true;
}

// Steer toward a world point. Returns true while the engines are lit.
// The target speed falls as the gap closes, so the ship arrives slow.
export function autopilotShip(ship, tx, ty, dt) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const gap = Math.hypot(dx, dy);
  if (gap < CFG.ARRIVE_DIST) return false;
  if (ship.fuel <= 0) return false;
  const want = Math.min(CFG.AUTOPILOT_SPEED, gap * 0.55);
  const wvx = (dx / gap) * want;
  const wvy = (dy / gap) * want;
  let ax = wvx - ship.vx;
  let ay = wvy - ship.vy;
  const mag = Math.hypot(ax, ay);
  if (mag < 12) return false;
  const push = Math.min(mag, CFG.THRUST);
  ax = (ax / mag) * push;
  ay = (ay / mag) * push;
  ship.vx += ax * dt;
  ship.vy += ay * dt;
  ship.fuel = Math.max(0, ship.fuel - CFG.FUEL_DRAIN * dt);
  ship.thrusting = true;
  ship.thrustAngle = Math.atan2(ay, ax);
  ship.angle = turnToward(ship.angle, ship.thrustAngle, dt * 10);
  return true;
}

// Move the ship by its velocity, keeping speed inside the cap.
export function driftShip(ship, dt) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CFG.MAX_SPEED) {
    ship.vx = (ship.vx / speed) * CFG.MAX_SPEED;
    ship.vy = (ship.vy / speed) * CFG.MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.invuln > 0) ship.invuln -= dt;
  // When coasting, the nose eases toward the direction of travel.
  if (!ship.thrusting && speed > 30) {
    ship.angle = turnToward(ship.angle, Math.atan2(ship.vy, ship.vx), dt * 3);
  }
}

// Shortest turn from one heading to another, capped per second.
function turnToward(from, to, maxStep) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return to;
  return from + Math.sign(diff) * maxStep;
}
