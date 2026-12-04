// Farlight Survey — survey work: scanning worlds, cutting ore, docking at
// Hearthgate, and reading the dead relay on Nadir. This is also where the
// ship's log lives: every discovery is a line the player can read back.
import { CFG, MISSION_SECONDS } from './config.js';
import { dist } from './system.js';

// Which sol are we in? Sols count from 1.
export function currentSol(time) {
  return Math.min(CFG.TOTAL_SOLS, Math.floor(time / CFG.SOL_SECONDS) + 1);
}

// Append a line to the ship's log, stamped with the current sol.
export function addLog(state, text, kind = 'info') {
  state.log.push({ sol: currentSol(state.time), text, kind });
  if (state.log.length > 40) state.log.shift();
}

// A short toast in the middle of the screen for the moment something lands.
export function toast(state, text) {
  state.flash = text;
  state.flashT = 3.2;
}

export function scannedCount(state) {
  return state.system.planets.filter((p) => p.scanned).length;
}

// What can the E key do right now? The nearest interactable in range wins.
export function nearestInteractable(state) {
  const ship = state.ship;
  const sys = state.system;
  if (dist(ship.x, ship.y, sys.station.x, sys.station.y) < CFG.DOCK_RANGE) {
    return { kind: 'station', target: sys.station };
  }
  if (sys.derelict.revealed && !sys.derelict.salvaged &&
      dist(ship.x, ship.y, sys.derelict.x, sys.derelict.y) < CFG.SALVAGE_RANGE) {
    return { kind: 'derelict', target: sys.derelict };
  }
  let best = null;
  let bestD = Infinity;
  for (const planet of sys.planets) {
    const d = dist(ship.x, ship.y, planet.x, planet.y) - planet.r;
    if (d < CFG.SCAN_RANGE && d < bestD) {
      best = planet;
      bestD = d;
    }
  }
  if (best) {
    if (!best.scanned) return { kind: 'scan', target: best };
    if (best.oreLeft > 0 && ship.ore < CFG.HOLD_MAX) return { kind: 'mine', target: best };
    return { kind: 'empty', target: best };
  }
  return null;
}

// Press E: start the job the nearest interactable offers.
export function pressInteract(state, audio) {
  const job = nearestInteractable(state);
  if (!job) return;
  if (job.kind === 'scan') {
    state.scan = { planet: job.target, t: 0, dur: CFG.SCAN_SECONDS };
    addLog(state, `Scanning ${job.target.name}…`);
    audio.ping(660, 0.12);
  } else if (job.kind === 'mine') {
    state.mine = { planet: job.target, t: 0, dur: CFG.MINE_SECONDS };
    addLog(state, `Cutting ore on ${job.target.name}…`);
    audio.ping(440, 0.12);
  } else if (job.kind === 'station') {
    dock(state, audio);
  } else if (job.kind === 'derelict') {
    salvage(state, audio);
  } else if (job.kind === 'empty') {
    addLog(state, `${job.target.name} is worked out. Nothing left to cut.`);
    audio.ping(220, 0.15);
  }
}

// Advance an in-progress scan or mine. Leaving range cancels the job.
export function stepJobs(state, dt, audio) {
  if (state.scan) {
    const p = state.scan.planet;
    const ship = state.ship;
    if (dist(ship.x, ship.y, p.x, p.y) - p.r > CFG.SCAN_RANGE + 30) {
      state.scan = null;
      addLog(state, `Scan of ${p.name} lost — out of range.`);
      return;
    }
    state.scan.t += dt;
    if (state.scan.t >= state.scan.dur) {
      finishScan(state, p, audio);
      state.scan = null;
    }
  }
  if (state.mine) {
    const p = state.mine.planet;
    const ship = state.ship;
    if (dist(ship.x, ship.y, p.x, p.y) - p.r > CFG.SCAN_RANGE + 30 ||
        ship.ore >= CFG.HOLD_MAX || p.oreLeft <= 0) {
      state.mine = null;
      return;
    }
    state.mine.t += dt;
    if (state.mine.t >= state.mine.dur) {
      finishMine(state, p, audio);
      state.mine = null;
    }
  }
}

function finishScan(state, planet, audio) {
  planet.scanned = true;
  state.score += CFG.SCORE_PER_SCAN;
  audio.chime();
  addLog(state, `${planet.name} charted — ${planet.kind}.`, 'find');
  toast(state, `${planet.name} CHARTED`);
  if (planet.crystal) {
    addLog(state, `Xenocrystals on ${planet.name}! One crystal per cut, worth ${CFG.CRYSTAL_VALUE} cr.`, 'find');
  }
  if (planet.relay) {
    state.system.derelict.revealed = true;
    addLog(state, `Nadir's relay is dead — but it points at a wreck, the LONG NIGHT, far out past Thessa.`, 'find');
    toast(state, 'SIGNAL FOUND: DERELICT LONG NIGHT');
  }
}

function finishMine(state, planet, audio) {
  const ship = state.ship;
  const take = Math.min(CFG.MINE_CHUNK, planet.oreLeft, CFG.HOLD_MAX - ship.ore);
  if (take <= 0) return;
  planet.oreLeft -= take;
  ship.ore += take;
  ship.oreValue += take * planet.value;
  audio.clink();
  addLog(state, `Cut ${take} ore on ${planet.name} (${planet.oreLeft} left). Hold ${ship.ore}/${CFG.HOLD_MAX}.`);
  if (planet.crystal && ship.crystals < CFG.CRYSTAL_MAX) {
    ship.crystals += 1;
    addLog(state, `A xenocrystal comes up with the ore. Case holds ${ship.crystals}/${CFG.CRYSTAL_MAX}.`, 'find');
  }
  if (planet.oreLeft <= 0) {
    addLog(state, `${planet.name} is worked out.`);
  }
}

// Dock at Hearthgate: sell the hold, fill the tanks, patch the hull. Docking
// with every world charted ends the mission a success.
function dock(state, audio) {
  const ship = state.ship;
  const sys = state.system;
  const soldOre = ship.oreValue + ship.crystals * CFG.CRYSTAL_VALUE;
  const soldUnits = ship.ore + ship.crystals;
  ship.credits += soldOre;
  ship.ore = 0;
  ship.oreValue = 0;
  ship.crystals = 0;
  if (soldUnits > 0) {
    addLog(state, `Sold ${soldUnits} units at Hearthgate for ${soldOre} cr. Balance ${ship.credits} cr.`, 'find');
  }
  const fuelNeed = CFG.FUEL_MAX - ship.fuel;
  const fuelCost = Math.ceil(fuelNeed * CFG.FUEL_PRICE);
  const fuelBought = Math.min(fuelNeed, Math.floor(ship.credits / CFG.FUEL_PRICE));
  ship.fuel += fuelBought;
  ship.credits -= Math.ceil(fuelBought * CFG.FUEL_PRICE);
  const hullNeed = CFG.HULL_MAX - ship.hull;
  const hullFixed = Math.min(hullNeed, Math.floor(ship.credits / CFG.REPAIR_PRICE));
  ship.hull += hullFixed;
  ship.credits -= hullFixed * CFG.REPAIR_PRICE;
  state.docked = true;
  audio.dock();
  addLog(state, `Docked at Hearthgate. Fuel ${Math.round(ship.fuel)}, hull ${Math.round(ship.hull)}.`);
  if (fuelBought < fuelNeed || hullFixed < hullNeed) {
    addLog(state, `Short on credits — tanks and hull only partly restored.`, 'warn');
  }
  if (scannedCount(state) === state.system.planets.length) {
    state.phase = 'won';
    state.endReason = 'Every world charted, and KESTREL is home.';
    addLog(state, `SURVEY COMPLETE. All eight worlds charted.`, 'find');
  }
}

function salvage(state, audio) {
  const ship = state.ship;
  const wreck = state.system.derelict;
  wreck.salvaged = true;
  state.score += CFG.SCORE_DERELICT;
  ship.credits += 120;
  ship.fuel = Math.min(CFG.FUEL_MAX, ship.fuel + 25);
  audio.chime();
  addLog(state, `LONG NIGHT boarded: a sealed survey cache, 120 cr, and 25 fuel siphoned from her tanks.`, 'find');
  toast(state, 'DERELICT SALVAGED · +120 CR');
}

// Rock strikes: called by the updater when the ship touches the belt.
export function hitRock(state, audio) {
  const ship = state.ship;
  if (ship.invuln > 0) return;
  ship.hull -= CFG.BELT_HIT_DAMAGE;
  ship.invuln = CFG.BELT_HIT_INVULN;
  state.shake = 0.5;
  audio.thud();
  addLog(state, `Rock strike! Hull ${Math.max(0, Math.round(ship.hull))}.`, 'warn');
  if (ship.hull <= 0) {
    state.phase = 'lost';
    state.endReason = 'The hull gave out in the belt.';
  }
}

// End-of-mission checks, run every step while playing.
export function checkMissionEnd(state) {
  if (state.phase !== 'playing') return;
  if (state.time >= MISSION_SECONDS) {
    state.phase = 'lost';
    state.endReason = `The tenth sol set with ${scannedCount(state)} of 8 worlds charted.`;
    addLog(state, 'Time is up. The survey ends here.', 'warn');
  }
}
