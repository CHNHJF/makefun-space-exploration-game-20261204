// Farlight Survey — everything drawn on the canvas: the starfield, the sun,
// the worlds and their labels, the belt, the station, the wreck, the ship,
// and the whole interface — the top bar, the ship's log, the prompts and the
// title and end screens. No DOM is used for the game itself, so a screenshot
// always shows exactly what the player sees.
import { CFG } from './config.js';
import { currentSol, nearestInteractable, scannedCount } from './survey.js';
import { missionSummary } from './update.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const INK = '#e8eef7';
const DIM = '#9fb0c8';
const AMBER = '#f2b544';
const GREEN = '#6fd598';
const RED = '#ff6b5e';
const PANEL = 'rgba(7, 11, 22, 0.74)';
const PANEL_EDGE = 'rgba(160, 190, 230, 0.22)';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize(state) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    state.viewW = w;
    state.viewH = h;
  }

  function draw(state) {
    resize(state);
    const w = state.viewW;
    const h = state.viewH;
    const cam = state.camera;
    ctx.save();
    if (state.shake > 0) {
      const s = state.shake * 14;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    paintSpace(state, w, h);
    ctx.restore();
    if (state.phase === 'title') paintTitle(state, w, h);
    else {
      paintHud(state, w, h);
      paintLog(state, w, h);
      paintPrompt(state, w, h);
      if (state.phase === 'won' || state.phase === 'lost') paintEnding(state, w, h);
    }
  }

  // ---- the world ----

  function paintSpace(state, w, h) {
    const cam = state.camera;
    ctx.fillStyle = '#04060d';
    ctx.fillRect(0, 0, w, h);
    paintStars(state, w, h);
    const toX = (wx) => (wx - cam.x) * cam.zoom + w / 2;
    const toY = (wy) => (wy - cam.y) * cam.zoom + h / 2;
    const sys = state.system;

    // Orbit rings, faint, so the map reads at a glance.
    ctx.strokeStyle = 'rgba(170, 200, 240, 0.10)';
    ctx.lineWidth = 1;
    for (const planet of sys.planets) {
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), planet.orbit * cam.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }

    paintSun(state, toX, toY);
    paintBelt(state, toX, toY);
    for (const planet of sys.planets) paintPlanet(state, planet, toX, toY);
    paintStation(state, toX, toY);
    if (sys.derelict.revealed) paintDerelict(state, toX, toY);
    paintShip(state, toX, toY);
  }

  function paintStars(state, w, h) {
    const cam = state.camera;
    const t = state.time;
    for (const star of state.system.stars) {
      // Parallax with wrap: the field never runs out, however far you fly.
      let px = (star.x - cam.x * star.layer) % (w + 40);
      if (px < -20) px += w + 40;
      let py = (star.y - cam.y * star.layer) % (h + 40);
      if (py < -20) py += h + 40;
      const twinkle = 0.55 + 0.45 * Math.sin(t * 1.7 + star.tw);
      ctx.globalAlpha = twinkle * (0.35 + star.layer * 0.6);
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.arc(px, py, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function paintSun(state, toX, toY) {
    const cam = state.camera;
    const x = toX(0);
    const y = toY(0);
    const r = state.system.star.r * cam.zoom;
    const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 3.2);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
    glow.addColorStop(0.35, 'rgba(255, 170, 80, 0.16)');
    glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    body.addColorStop(0, '#fff6d8');
    body.addColorStop(0.6, '#ffd27a');
    body.addColorStop(1, '#ff9a3d');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    label(x, y - r - 14, 'SOL PRIME', '#ffd27a', 15);
  }

  function paintBelt(state, toX, toY) {
    const cam = state.camera;
    ctx.fillStyle = '#8a7f74';
    for (const rock of state.system.asteroids) {
      const x = toX(rock.x);
      const y = toY(rock.y);
      if (x < -40 || x > state.viewW + 40 || y < -40 || y > state.viewH + 40) continue;
      const r = rock.r * cam.zoom;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.rot);
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      for (let i = 0; i < rock.verts.length; i++) {
        const a = (i / rock.verts.length) * Math.PI * 2;
        const vr = r * rock.verts[i];
        if (i === 0) ctx.moveTo(Math.cos(a) * vr, Math.sin(a) * vr);
        else ctx.lineTo(Math.cos(a) * vr, Math.sin(a) * vr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function paintPlanet(state, planet, toX, toY) {
    const cam = state.camera;
    const x = toX(planet.x);
    const y = toY(planet.y);
    const r = Math.max(3, planet.r * cam.zoom);
    if (x < -r - 160 || x > state.viewW + r + 160 || y < -r - 160 || y > state.viewH + r + 160) return;

    // Rings first, behind the disc.
    if (planet.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.42);
      ctx.strokeStyle = 'rgba(200, 190, 240, 0.55)';
      ctx.lineWidth = Math.max(2, r * 0.10);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    grad.addColorStop(0, planet.color);
    grad.addColorStop(1, planet.deep);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Surface detail: darker and lighter patches laid down at build time.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    for (const d of planet.detail) {
      ctx.fillStyle = d.shade === 'dark' ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.arc(x + d.dx * cam.zoom, y + d.dy * cam.zoom, Math.max(1.5, d.r * cam.zoom), 0, Math.PI * 2);
      ctx.fill();
    }
    // Ice caps on the frozen worlds.
    if (planet.id === 'ivo' || planet.id === 'halcyon') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.82, r * 0.55, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.82, r * 0.5, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Scan / mine progress ring around the world.
    const job = state.scan && state.scan.planet === planet ? state.scan
      : state.mine && state.mine.planet === planet ? state.mine : null;
    if (job) {
      const frac = Math.min(1, job.t / job.dur);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, r + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = AMBER;
      ctx.beginPath();
      ctx.arc(x, y, r + 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
      const verb = state.scan ? 'SCANNING' : 'MINING';
      label(x, y + r + 34, `${verb} ${Math.round(frac * 100)}%`, AMBER, 17);
    }

    // Name and chart state, always legible.
    label(x, y - r - 26, planet.name, INK, 17);
    const status = planet.scanned
      ? `✓ CHARTED · ORE ${planet.oreLeft}`
      : '○ UNCHARTED';
    label(x, y - r - 8, status, planet.scanned ? GREEN : DIM, 13);
  }

  function paintStation(state, toX, toY) {
    const cam = state.camera;
    const st = state.system.station;
    const x = toX(st.x);
    const y = toY(st.y);
    const r = Math.max(4, st.r * cam.zoom);
    if (x < -r - 200 || x > state.viewW + r + 200 || y < -r - 200 || y > state.viewH + r + 200) return;
    // Docking radius, dashed, so the player can see where E works.
    ctx.save();
    ctx.strokeStyle = 'rgba(242, 181, 68, 0.35)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, CFG.DOCK_RANGE * cam.zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // Ring habitat with spokes and a lit hub.
    ctx.strokeStyle = '#d8c9a3';
    ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, r * 0.22), 0, Math.PI * 2);
    ctx.fill();
    label(x, y - r - 26, 'HEARTHGATE STATION', AMBER, 17);
    label(x, y - r - 8, state.docked ? '● DOCKED' : 'DOCK · SELL · REFUEL', DIM, 13);
  }

  function paintDerelict(state, toX, toY) {
    const cam = state.camera;
    const wreck = state.system.derelict;
    const x = toX(wreck.x);
    const y = toY(wreck.y);
    const r = Math.max(3, wreck.r * cam.zoom);
    if (x < -r - 200 || x > state.viewW + r + 200 || y < -r - 200 || y > state.viewH + r + 200) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.5);
    ctx.fillStyle = wreck.salvaged ? '#3d4552' : '#565d6b';
    ctx.beginPath();
    ctx.moveTo(r * 1.3, 0);
    ctx.lineTo(-r * 0.9, -r * 0.55);
    ctx.lineTo(-r * 1.2, 0);
    ctx.lineTo(-r * 0.9, r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,90,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, -r * 0.2);
    ctx.lineTo(r * 0.5, r * 0.3);
    ctx.stroke();
    ctx.restore();
    // A faint emergency beacon blinks while the wreck still holds its cache.
    if (!wreck.salvaged && Math.sin(state.time * 3) > 0) {
      ctx.fillStyle = 'rgba(255, 90, 70, 0.9)';
      ctx.beginPath();
      ctx.arc(x + r * 0.7, y - r * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    label(x, y - r - 26, 'DERELICT · LONG NIGHT', '#ff9a8a', 16);
    label(x, y - r - 8, wreck.salvaged ? 'SALVAGED' : 'A DEAD SHIP — BOARD HER', DIM, 13);
  }

  function paintShip(state, toX, toY) {
    const cam = state.camera;
    const ship = state.ship;
    const x = toX(ship.x);
    const y = toY(ship.y);
    const s = Math.max(0.6, cam.zoom);
    ctx.save();
    ctx.translate(x, y);
    // Engine flame, flickering, trailing opposite the thrust: rotate into
    // the thrust frame so the flame always points the way the ship came from.
    if (ship.thrusting) {
      const flick = 26 + Math.random() * 12;
      ctx.save();
      ctx.rotate(ship.thrustAngle + Math.PI);
      const grad = ctx.createLinearGradient(10 * s, 0, flick * s, 0);
      grad.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      grad.addColorStop(1, 'rgba(255, 110, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(10 * s, -6 * s);
      ctx.lineTo(flick * s, 0);
      ctx.lineTo(10 * s, 6 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.rotate(ship.angle);
    // Hull: a long dart with swept wings, silver-blue, dark outline.
    const hull = ctx.createLinearGradient(-14 * s, 0, 20 * s, 0);
    hull.addColorStop(0, '#5d7ea6');
    hull.addColorStop(0.6, '#b9cfe8');
    hull.addColorStop(1, '#e8f2ff');
    ctx.fillStyle = hull;
    ctx.strokeStyle = 'rgba(10, 16, 30, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(22 * s, 0);
    ctx.lineTo(-8 * s, -7 * s);
    ctx.lineTo(-16 * s, -15 * s);
    ctx.lineTo(-11 * s, -3 * s);
    ctx.lineTo(-11 * s, 3 * s);
    ctx.lineTo(-16 * s, 15 * s);
    ctx.lineTo(-8 * s, 7 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cockpit glint.
    ctx.fillStyle = '#37e0ff';
    ctx.beginPath();
    ctx.arc(8 * s, 0, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // A soft marker so the ship reads even when zoomed far out.
    ctx.strokeStyle = 'rgba(232, 238, 247, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
    ctx.stroke();
    label(x, y + 34, 'KESTREL', INK, 14);
  }

  // ---- the interface ----

  function label(x, y, text, color, size) {
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(2, 4, 10, 0.65)';
    const wText = ctx.measureText(text).width;
    ctx.fillRect(x - wText / 2 - 5, y - size / 2 - 2, wText + 10, size + 4);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y + 1);
  }

  function bar(x, y, w, h, frac, color, labelText, valueText) {
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = DIM;
    ctx.fillText(labelText, x, y + h / 2);
    const bx = x + 52;
    const bw = w - 52;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(bx, y, bw, h, 4);
    ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0) {
      roundRect(bx, y, Math.max(4, bw * Math.min(1, frac)), h, 4);
      ctx.fill();
    }
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(valueText, bx + bw + 46, y + h / 2);
    ctx.textAlign = 'left';
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function paintHud(state, w, h) {
    const ship = state.ship;
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, w, 64);
    ctx.strokeStyle = PANEL_EDGE;
    ctx.beginPath();
    ctx.moveTo(0, 64.5);
    ctx.lineTo(w, 64.5);
    ctx.stroke();

    ctx.font = `800 21px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.fillText('KESTREL', 18, 22);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = DIM;
    ctx.fillText('FARLIGHT SURVEY', 18, 46);

    const sol = currentSol(state.time);
    const solFrac = (state.time % CFG.SOL_SECONDS) / CFG.SOL_SECONDS;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.fillText(`SOL ${sol}/${CFG.TOTAL_SOLS}`, 210, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(210, 36, 130, 10, 5);
    ctx.fill();
    ctx.fillStyle = AMBER;
    roundRect(210, 36, Math.max(4, 130 * solFrac), 10, 5);
    ctx.fill();

    let x = 380;
    bar(x, 14, 150, 12, ship.fuel / CFG.FUEL_MAX,
      ship.fuel < 20 ? RED : '#f2a541', 'FUEL', `${Math.round(ship.fuel)}`);
    x += 210;
    bar(x, 14, 150, 12, ship.hull / CFG.HULL_MAX,
      ship.hull < 35 ? RED : '#6fd598', 'HULL', `${Math.round(ship.hull)}`);
    x += 210;
    bar(x, 14, 150, 12, ship.ore / CFG.HOLD_MAX, '#7fb8ff', 'ORE',
      `${ship.ore}/${CFG.HOLD_MAX}${ship.crystals ? ` ◆${ship.crystals}` : ''}`);
    x += 210;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = AMBER;
    ctx.fillText(`◈ ${Math.round(ship.credits)} CR`, x, 22);
    ctx.fillStyle = GREEN;
    ctx.fillText(`CHARTED ${scannedCount(state)}/${state.system.planets.length}`, x, 46);

    // Discovery toast, centre stage, big enough to read at a glance.
    if (state.flashT > 0 && state.flash) {
      ctx.font = `800 26px ${FONT}`;
      ctx.textAlign = 'center';
      const tw = ctx.measureText(state.flash).width;
      ctx.fillStyle = PANEL;
      roundRect(w / 2 - tw / 2 - 18, 84, tw + 36, 44, 8);
      ctx.fill();
      ctx.strokeStyle = AMBER;
      ctx.stroke();
      ctx.fillStyle = AMBER;
      ctx.fillText(state.flash, w / 2, 107);
    }
  }

  function paintLog(state, w, h) {
    const panelW = 308;
    const x = w - panelW - 14;
    const y = 76;
    const entries = state.log.slice(-8);
    const rowH = 24;
    const panelH = 34 + entries.length * rowH + 10;
    ctx.fillStyle = PANEL;
    roundRect(x, y, panelW, panelH, 8);
    ctx.fill();
    ctx.strokeStyle = PANEL_EDGE;
    ctx.stroke();
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = AMBER;
    ctx.fillText(`SHIP'S LOG — SOL ${currentSol(state.time)}`, x + 12, y + 18);
    ctx.font = `400 14px ${FONT}`;
    entries.forEach((entry, i) => {
      const ey = y + 34 + i * rowH + 10;
      ctx.fillStyle = entry.kind === 'find' ? GREEN : entry.kind === 'warn' ? RED : DIM;
      ctx.fillText(`S${entry.sol}`, x + 12, ey);
      ctx.fillStyle = entry.kind === 'find' ? '#cfe8d8' : entry.kind === 'warn' ? '#f2c4bf' : '#c7d2e2';
      ctx.fillText(wrapLog(entry.text, 34), x + 42, ey);
    });
  }

  // Keep log lines short enough for the panel; cut with an ellipsis.
  function wrapLog(text, max) {
    return text.length > max ? text.slice(0, max - 1) + '…' : text;
  }

  function paintPrompt(state, w, h) {
    const job = nearestInteractable(state);
    let prompt = '';
    if (state.phase === 'paused') {
      prompt = 'PAUSED — CLICK TO RESUME';
    } else if (state.phase === 'playing') {
      if (job) {
        if (job.kind === 'station') prompt = '[E]  DOCK AT HEARTHGATE — SELL · REFUEL · REPAIR';
        else if (job.kind === 'scan') prompt = `[E]  SCAN ${job.target.name}`;
        else if (job.kind === 'mine') prompt = `[E]  MINE ${job.target.name} — ORE ${job.target.oreLeft} LEFT`;
        else if (job.kind === 'derelict') prompt = '[E]  BOARD THE DERELICT LONG NIGHT';
        else prompt = `${job.target.name} IS WORKED OUT`;
      } else if (state.autopilot) {
        prompt = 'AUTOPILOT ENGAGED — WASD TO TAKE THE HELM';
      } else {
        prompt = 'WASD / ARROWS TO THRUST · CLICK A WORLD TO FLY THERE';
      }
    }
    if (prompt) {
      ctx.font = `800 21px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(prompt).width;
      ctx.fillStyle = PANEL;
      roundRect(14, h - 52, tw + 28, 38, 8);
      ctx.fill();
      ctx.strokeStyle = PANEL_EDGE;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillText(prompt, 28, h - 32);
    }
    ctx.font = `400 13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(200, 212, 232, 0.75)';
    ctx.fillText('WHEEL ZOOM · M MUTE · R RESTART', w - 16, h - 16);
  }

  function paintTitle(state, w, h) {
    ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = AMBER;
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText('A SURVEY IN TEN SOLS', w / 2, h / 2 - 168);
    ctx.fillStyle = INK;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText('FARLIGHT SURVEY', w / 2, h / 2 - 108);
    ctx.fillStyle = DIM;
    ctx.font = `400 20px ${FONT}`;
    ctx.fillText('You are KESTREL, alone past the rim. Chart eight worlds,', w / 2, h / 2 - 52);
    ctx.fillText('then bring the survey home before the tenth sol sets.', w / 2, h / 2 - 24);
    ctx.fillStyle = INK;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText('WASD / ARROWS — thrust   ·   CLICK A WORLD — autopilot', w / 2, h / 2 + 28);
    ctx.fillText('E — scan · mine · dock   ·   WHEEL — zoom   ·   M — mute', w / 2, h / 2 + 56);
    ctx.fillStyle = AMBER;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('CLICK OR PRESS ENTER TO BEGIN', w / 2, h / 2 + 112);
    ctx.fillStyle = DIM;
    ctx.font = `400 14px ${FONT}`;
    ctx.fillText('Mind the belt. The further you fly, the richer the find.', w / 2, h / 2 + 148);
  }

  function paintEnding(state, w, h) {
    const won = state.phase === 'won';
    const sum = missionSummary(state);
    ctx.fillStyle = 'rgba(3, 5, 12, 0.66)';
    ctx.fillRect(0, 0, w, h);
    const pw = 560;
    const ph = 300;
    const x = (w - pw) / 2;
    const y = (h - ph) / 2;
    ctx.fillStyle = PANEL;
    roundRect(x, y, pw, ph, 12);
    ctx.fill();
    ctx.strokeStyle = won ? GREEN : RED;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? GREEN : RED;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION LOST', w / 2, y + 62);
    ctx.fillStyle = INK;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText(state.endReason, w / 2, y + 102);
    ctx.fillStyle = DIM;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(`WORLDS CHARTED  ${sum.scanned}/${sum.total}      CREDITS  ${sum.credits}      SCORE  ${sum.score}`, w / 2, y + 150);
    ctx.fillText(`MISSION TIME  ${sum.time}      SOL ${sum.sol}/${CFG.TOTAL_SOLS}`, w / 2, y + 182);
    ctx.fillStyle = AMBER;
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText('PRESS R TO FLY AGAIN', w / 2, y + 240);
  }

  return { draw, resize };
}
