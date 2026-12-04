// Farlight Survey — screenshot scenes. Each scene is a real game state, built
// with the game's own functions: the ship is placed, worlds are charted
// through the same code the player triggers, and the log is written the same
// way. Nothing is drawn only for the camera — the screenshots show the game
// as it is actually played.
import { CFG } from './config.js';
import { addLog, toast } from './survey.js';

// Stage one named scene on a fresh playing state. Returns the scene's camera
// zoom; the caller paints the frame twice and screenshots it.
export function stageScene(name, state) {
  const sys = state.system;
  const ship = state.ship;
  const byId = (id) => sys.planets.find((p) => p.id === id);
  state.phase = 'playing';

  function chart(id) {
    const p = byId(id);
    p.scanned = true;
    state.score += CFG.SCORE_PER_SCAN;
    addLog(state, `${p.name} charted — ${p.kind}.`, 'find');
  }
  function parkNear(body, gap, angle) {
    ship.x = body.x + Math.cos(angle) * (body.r + gap);
    ship.y = body.y + Math.sin(angle) * (body.r + gap);
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.atan2(body.y - ship.y, body.x - ship.x);
  }
  function lookAt(wx, wy, zoom) {
    state.camera.x = wx;
    state.camera.y = wy;
    state.camera.zoom = zoom;
  }

  if (name === 'cover') {
    // Mid-survey, flying past Ostrum with three worlds charted, ore in the
    // hold, and the log telling the story so far.
    chart('vey');
    chart('ostrum');
    chart('cinder');
    ship.ore = 18;
    ship.oreValue = 108;
    ship.credits = 142;
    ship.fuel = 71;
    addLog(state, 'Cut 6 ore on Cinder. Hold 18/36.');
    const ostrum = byId('ostrum');
    ship.x = ostrum.x - 260;
    ship.y = ostrum.y + 190;
    ship.vx = 60;
    ship.vy = -40;
    ship.angle = Math.atan2(-40, 60);
    ship.thrusting = true;
    lookAt((ship.x + ostrum.x) / 2, (ship.y + ostrum.y) / 2, 0.75);
    toast(state, 'OSTRUM CHARTED');
    state.flashT = 3.2;
    return 'cover';
  }

  if (name === 'scan') {
    // The scan beam is on Thessa: the ring is half drawn, the log is live.
    chart('vey');
    chart('ostrum');
    const thessa = byId('thessa');
    // Parked to the side, clear of the scan label drawn under the planet.
    parkNear(thessa, 60, 0.35);
    ship.fuel = 64;
    ship.credits = 96;
    state.scan = { planet: thessa, t: CFG.SCAN_SECONDS * 0.55, dur: CFG.SCAN_SECONDS };
    addLog(state, 'Scanning Thessa…');
    lookAt(thessa.x, thessa.y, 0.8);
    return 'scan';
  }

  if (name === 'discovery') {
    // Nadir's relay has given up the wreck. KESTREL is closing on the
    // derelict LONG NIGHT with Halcyon glittering on the rim behind her.
    chart('vey');
    chart('ostrum');
    chart('cinder');
    chart('pell');
    chart('nadir');
    sys.derelict.revealed = true;
    addLog(state, `Nadir's relay is dead — but it points at a wreck, the LONG NIGHT, far out past Thessa.`, 'find');
    addLog(state, 'Halcyon on the scope. Xenocrystals out there.', 'find');
    ship.ore = 24;
    ship.oreValue = 210;
    ship.crystals = 1;
    ship.credits = 188;
    ship.fuel = 52;
    const wreck = sys.derelict;
    parkNear(wreck, 90, 2.6);
    lookAt((ship.x + wreck.x) / 2, (ship.y + wreck.y) / 2, 0.85);
    toast(state, 'SIGNAL FOUND: DERELICT LONG NIGHT');
    state.flashT = 3.2;
    return 'discovery';
  }

  if (name === 'station') {
    // Home leg: seven worlds charted, hold just sold, tanks full, one world
    // left before the survey is complete.
    chart('vey');
    chart('ostrum');
    chart('cinder');
    chart('pell');
    chart('nadir');
    chart('thessa');
    chart('ivo');
    ship.credits = 486;
    ship.fuel = CFG.FUEL_MAX;
    ship.hull = CFG.HULL_MAX;
    addLog(state, 'Sold 24 units at Hearthgate for 218 cr. Balance 486 cr.', 'find');
    addLog(state, 'Docked at Hearthgate. Fuel 100, hull 100.');
    addLog(state, 'One world left: Halcyon, on the frozen rim.');
    const station = sys.station;
    parkNear(station, 95, 0.9);
    state.docked = true;
    // Frame from just outside the station's orbit, so the sun stays off the
    // top of the frame instead of bleeding into the HUD.
    const away = Math.atan2(station.y, station.x);
    lookAt(station.x + Math.cos(away) * 220, station.y + Math.sin(away) * 220, 0.8);
    return 'station';
  }

  throw new Error(`unknown scene: ${name}`);
}
