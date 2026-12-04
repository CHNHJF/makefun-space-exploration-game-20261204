// Farlight Survey — one frame of the game. Update owns the order of things:
// the clock, the keys, the autopilot, the physics, the survey jobs, the belt,
// and the camera that follows the ship. It never draws anything.
import { CFG, MISSION_SECONDS } from './config.js';
import { createShip, thrustShip, autopilotShip, driftShip } from './ship.js';
import { stepSystem, dist } from './system.js';
import {
  addLog, checkMissionEnd, currentSol, hitRock, nearestInteractable,
  pressInteract, scannedCount, stepJobs, toast,
} from './survey.js';

// Build a fresh mission. The ship starts parked beside Hearthgate Station
// with a full tank; the log already holds the briefing.
export function createGame(seed, rng, system) {
  const station = system.station;
  const ship = createShip(
    station.x + Math.cos(station.angle + 0.6) * 220,
    station.y + Math.sin(station.angle + 0.6) * 220,
  );
  const state = {
    seed,
    time: 0,
    phase: 'title',
    endReason: '',
    ship,
    system,
    log: [],
    scan: null,
    mine: null,
    docked: false,
    autopilot: null, // {kind:'planet', ref} | {kind:'point', x, y} | null
    camera: { x: ship.x, y: ship.y, zoom: CFG.ZOOM_START },
    shake: 0,
    flash: '',
    flashT: 0,
    score: 0,
    scanTickT: 0,
    fuelWarned: false,
  };
  addLog(state, 'KESTREL away from Hearthgate. Ten sols, eight worlds. Chart them all, then come home.');
  addLog(state, 'Fly with WASD or arrows. Click a world to let the autopilot take her there.');
  return state;
}

// Start over from the title screen with the same sky.
export function resetGame(state, rng, system) {
  const fresh = createGame(state.seed, rng, system);
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
  state.phase = 'playing';
}

// One fixed step (1/60 s) while the mission is running.
export function stepGame(state, frame, dt, audio) {
  if (state.phase !== 'playing') {
    // The world still turns behind the title and end screens.
    stepSystem(state.system, dt);
    return;
  }

  state.time += dt;
  const ship = state.ship;

  // Mute toggle.
  if (frame.pressed.has('KeyM')) {
    audio.setMuted(!audio.isMuted());
    addLog(state, audio.isMuted() ? 'Audio muted.' : 'Audio on.');
  }

  // Restart after the mission ends.
  if (frame.pressed.has('KeyR')) {
    return 'restart';
  }

  // Wheel zoom, centred on the ship.
  if (frame.wheel !== 0) {
    const factor = Math.exp(frame.wheel * 0.0011);
    state.camera.zoom = clamp(state.camera.zoom / factor, CFG.ZOOM_MIN, CFG.ZOOM_MAX);
  }

  // Click: a planet becomes an autopilot target; empty space a waypoint;
  // clicking while flying manually cancels the autopilot.
  if (frame.click) {
    const world = screenToWorld(state, frame.click.x, frame.click.y);
    const planet = pickPlanet(state, world.x, world.y);
    if (planet) {
      state.autopilot = { kind: 'planet', ref: planet };
      addLog(state, `Autopilot set: ${planet.name}.`);
      audio.ping(520, 0.08);
    } else {
      state.autopilot = { kind: 'point', x: world.x, y: world.y };
    }
  }

  // Any manual thrust cancels the autopilot and takes the helm.
  const manual = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
    .some((code) => frame.keys.has(code));
  if (manual) state.autopilot = null;

  // E works the nearest thing in range.
  if (frame.pressed.has('KeyE')) pressInteract(state, audio);

  // Fly.
  if (state.autopilot) {
    const target = state.autopilot.kind === 'planet'
      ? state.autopilot.ref
      : state.autopilot;
    const lit = autopilotShip(ship, target.x, target.y, dt);
    const gap = dist(ship.x, ship.y, target.x, target.y);
    if (!lit || gap < CFG.ARRIVE_DIST) {
      if (state.autopilot.kind === 'planet') {
        addLog(state, `Arrived at ${state.autopilot.ref.name}.`);
        toast(state, `${state.autopilot.ref.name} — IN RANGE`);
      }
      state.autopilot = null;
    }
  } else {
    thrustShip(ship, frame.keys, dt);
  }
  driftShip(ship, dt);

  // While a scan or mine runs, the ship holds formation with the world she
  // is working — otherwise the orbit carries the planet out from under her
  // before the job finishes.
  const jobPlanet = state.scan ? state.scan.planet : state.mine ? state.mine.planet : null;
  if (jobPlanet) {
    const pvx = -Math.sin(jobPlanet.angle) * jobPlanet.orbit * jobPlanet.angVel;
    const pvy = Math.cos(jobPlanet.angle) * jobPlanet.orbit * jobPlanet.angVel;
    const k = Math.min(1, dt * 2.5);
    ship.vx += (pvx - ship.vx) * k;
    ship.vy += (pvy - ship.vy) * k;
  }

  // Engine sound follows the throttle.
  if (ship.thrusting) audio.startThrust();
  else audio.stopThrust();

  // The worlds turn, the belt turns.
  stepSystem(state.system, dt);

  // Survey jobs tick; a scan beeps as it runs.
  const hadScan = state.scan;
  stepJobs(state, dt, audio);
  if (state.scan) {
    state.scanTickT += dt;
    if (state.scanTickT > 0.55) {
      state.scanTickT = 0;
      audio.tick();
    }
  } else if (hadScan) {
    state.scanTickT = 0;
  }

  // The belt: a rock strike dents the hull and shoves the ship.
  if (ship.invuln <= 0) {
    for (const rock of state.system.asteroids) {
      if (dist(ship.x, ship.y, rock.x, rock.y) < rock.r + CFG.SHIP_RADIUS) {
        hitRock(state, audio);
        // Bounce off the rock so one strike does not pin the ship inside it.
        const dx = ship.x - rock.x;
        const dy = ship.y - rock.y;
        const d = Math.hypot(dx, dy) || 1;
        ship.vx = (dx / d) * 160;
        ship.vy = (dy / d) * 160;
        break;
      }
    }
  }

  // Leaving Hearthgate's dock undocks the ship.
  if (state.docked &&
      dist(ship.x, ship.y, state.system.station.x, state.system.station.y) >= CFG.DOCK_RANGE) {
    state.docked = false;
  }

  // A low-fuel warning, once per fill, when the margin gets thin.
  if (ship.fuel < 15 && !state.fuelWarned) {
    state.fuelWarned = true;
    addLog(state, `Fuel low: ${Math.round(ship.fuel)}. Hearthgate sells fuel.`, 'warn');
  }
  if (ship.fuel >= 25) state.fuelWarned = false;

  if (state.flashT > 0) state.flashT -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.4);

  checkMissionEnd(state);
  if (state.phase === 'lost') audio.stopThrust();
  return null;
}

// Screen pixels to world units through the camera.
export function screenToWorld(state, sx, sy) {
  const cam = state.camera;
  const w = state.viewW || 1280;
  const h = state.viewH || 800;
  return {
    x: cam.x + (sx - w / 2) / cam.zoom,
    y: cam.y + (sy - h / 2) / cam.zoom,
  };
}

// The planet under a world point, if the click fell close enough to one.
function pickPlanet(state, wx, wy) {
  let best = null;
  let bestD = Infinity;
  for (const planet of state.system.planets) {
    const d = dist(wx, wy, planet.x, planet.y);
    if (d < planet.r + 46 && d < bestD) {
      best = planet;
      bestD = d;
    }
  }
  if (best) return best;
  const st = state.system.station;
  if (dist(wx, wy, st.x, st.y) < st.r + 46) return st;
  const wreck = state.system.derelict;
  if (wreck.revealed && dist(wx, wy, wreck.x, wreck.y) < wreck.r + 46) return wreck;
  return null;
}

// The camera eases after the ship; call once per rendered frame.
export function followCamera(state, dt) {
  const cam = state.camera;
  const k = 1 - Math.exp(-dt * 3.2);
  cam.x += (state.ship.x - cam.x) * k;
  cam.y += (state.ship.y - cam.y) * k;
}

// One-line mission summary for the end screens.
export function missionSummary(state) {
  const mins = Math.floor(state.time / 60);
  const secs = Math.floor(state.time % 60);
  return {
    sol: currentSol(state.time),
    scanned: scannedCount(state),
    total: state.system.planets.length,
    credits: Math.round(state.ship.credits),
    score: state.score,
    time: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
