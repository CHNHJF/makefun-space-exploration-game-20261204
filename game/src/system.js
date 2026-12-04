// Farlight Survey — the star system. One star, eight worlds on slow orbits,
// a rock belt, the Hearthgate station, and a derelict nobody has found yet.
// Everything is placed from the seed, so the system is the same every visit.
import { CFG } from './config.js';

// The eight worlds, nearest the star first. `value` is what one unit of ore
// sells for — the further out you fly, the richer the ground.
const WORLD_DEFS = [
  {
    id: 'vey', name: 'VEY', orbit: 700, r: 44,
    color: '#c65a3a', deep: '#7e2f1c', kind: 'Rust deserts, old riverbeds',
    ore: 12, value: 5, angle: 0.6,
  },
  {
    id: 'ostrum', name: 'OSTRUM', orbit: 1050, r: 52,
    color: '#d9a441', deep: '#8a5f16', kind: 'Amber dunes under two moons',
    ore: 12, value: 6, angle: 2.4,
  },
  {
    id: 'cinder', name: 'CINDER', orbit: 1400, r: 40,
    color: '#3a3f4a', deep: '#171a20', kind: 'Volcanic glass, ember vents',
    ore: 10, value: 8, angle: 4.2,
  },
  {
    id: 'pell', name: 'PELL', orbit: 1750, r: 58,
    color: '#3f9d8f', deep: '#1d5a50', kind: 'Shallow teal seas, reef shelves',
    ore: 10, value: 7, angle: 5.6,
  },
  {
    id: 'nadir', name: 'NADIR', orbit: 2100, r: 38,
    color: '#8d929c', deep: '#4c515c', kind: 'A dead world. A dead relay.',
    ore: 8, value: 9, angle: 1.2, relay: true,
  },
  {
    id: 'thessa', name: 'THESSA', orbit: 2500, r: 64,
    color: '#8f7fd0', deep: '#4a3d80', kind: 'Ringed violet giant, calm bands',
    ore: 8, value: 11, angle: 3.3, ring: true,
  },
  {
    id: 'ivo', name: 'IVO', orbit: 2900, r: 42,
    color: '#bcd6e8', deep: '#6d8fa8', kind: 'Pale ice, pressure ridges',
    ore: 8, value: 12, angle: 0.2,
  },
  {
    id: 'halcyon', name: 'HALCYON', orbit: 3300, r: 48,
    color: '#a8ecf0', deep: '#3d7d8c', kind: 'Frozen rim world. Xenocrystals.',
    ore: 6, value: 15, angle: 5.0, crystal: true,
  },
];

export function createSystem(rng) {
  const planets = WORLD_DEFS.map((def) => {
    const planet = {
      ...def,
      // Worlds drift along their orbits, slowly, in the same direction.
      angVel: 0.02 * (700 / def.orbit),
      scanned: false,
      oreLeft: def.ore,
      // Surface detail: blotches and craters placed once, drawn every frame.
      detail: [],
      x: 0,
      y: 0,
    };
    for (let i = 0; i < 9; i++) {
      planet.detail.push({
        dx: rng.range(-0.6, 0.6) * def.r,
        dy: rng.range(-0.6, 0.6) * def.r,
        r: rng.range(0.08, 0.22) * def.r,
        shade: rng.next() < 0.5 ? 'dark' : 'light',
      });
    }
    placePlanet(planet);
    return planet;
  });

  // Hearthgate Station rides a low orbit, close to where the ship starts.
  const station = {
    name: 'HEARTHGATE STATION',
    orbit: 520,
    angle: 1.9,
    angVel: 0.02 * (700 / 520),
    r: 46,
    x: 0,
    y: 0,
  };
  placeOrbiting(station);

  // The derelict LONG NIGHT drifts far out, past Thessa. Nobody knows it is
  // there until Nadir's relay is read.
  const derelict = {
    name: 'DERELICT · LONG NIGHT',
    orbit: 2720,
    angle: 4.9,
    angVel: 0.02 * (700 / 2720),
    r: 30,
    revealed: false,
    salvaged: false,
    x: 0,
    y: 0,
  };
  placeOrbiting(derelict);

  // The belt: a wide ring of rock between Vey and Ostrum. Each rock keeps its
  // own orbit radius and angle, so the belt turns as a whole, slowly.
  const asteroids = [];
  for (let i = 0; i < 110; i++) {
    const orbit = rng.range(830, 950);
    const verts = [];
    const points = rng.int(6, 9);
    for (let v = 0; v < points; v++) {
      verts.push(rng.range(0.7, 1.3));
    }
    asteroids.push({
      orbit,
      angle: rng.angle(),
      angVel: 0.02 * (700 / orbit) * rng.range(0.9, 1.1),
      r: rng.range(6, 16),
      spin: rng.range(-0.4, 0.4),
      rot: rng.angle(),
      verts,
      x: 0,
      y: 0,
    });
  }

  // The starfield: three parallax layers of fixed stars around the system.
  const stars = [];
  for (let i = 0; i < 300; i++) {
    stars.push({
      x: rng.range(-4200, 4200),
      y: rng.range(-4200, 4200),
      layer: rng.pick([0.15, 0.35, 0.6]),
      r: rng.range(0.6, 2.1),
      tw: rng.range(0, Math.PI * 2),
    });
  }

  return {
    star: { x: 0, y: 0, r: 95 },
    planets,
    station,
    derelict,
    asteroids,
    stars,
  };
}

function placeOrbiting(body) {
  body.x = Math.cos(body.angle) * body.orbit;
  body.y = Math.sin(body.angle) * body.orbit;
}

function placePlanet(planet) {
  placeOrbiting(planet);
}

// Advance every orbit by dt seconds. Called once per frame step.
export function stepSystem(system, dt) {
  for (const planet of system.planets) {
    planet.angle += planet.angVel * dt;
    placePlanet(planet);
  }
  system.station.angle += system.station.angVel * dt;
  placeOrbiting(system.station);
  system.derelict.angle += system.derelict.angVel * dt;
  placeOrbiting(system.derelict);
  for (const rock of system.asteroids) {
    rock.angle += rock.angVel * dt;
    rock.rot += rock.spin * dt;
    rock.x = Math.cos(rock.angle) * rock.orbit;
    rock.y = Math.sin(rock.angle) * rock.orbit;
  }
}

// Distance between two points in world units.
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
