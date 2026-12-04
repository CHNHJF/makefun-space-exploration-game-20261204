// Farlight Survey — tuning. One place holds every number that shapes how the
// mission feels: how long a sol lasts, how hard the ship pushes, what ore is
// worth, and how long a scan takes. Nothing here knows about drawing or input.
export const CFG = {
  // Mission clock: ten sols, each a minute of real time. The tenth sol's sunset
  // ends the survey whether the chart is finished or not.
  SOL_SECONDS: 60,
  TOTAL_SOLS: 10,

  // Ship handling. Thrust is Newtonian: velocity stays until you push against
  // it, so flying well means planning the stop as well as the start.
  THRUST: 300,
  MAX_SPEED: 340,
  AUTOPILOT_SPEED: 300,
  ARRIVE_DIST: 130,
  SHIP_RADIUS: 14,

  // Ship stores.
  FUEL_MAX: 100,
  FUEL_DRAIN: 3.2, // per second while any thruster is lit
  HULL_MAX: 100,
  HOLD_MAX: 36, // ore units the hold carries
  CRYSTAL_MAX: 3, // xenocrystals ride in a shielded case, not the hold
  START_CREDITS: 40,

  // Survey work. Scanning reveals a world; mining empties it a chunk at a time.
  SCAN_SECONDS: 3.5,
  SCAN_RANGE: 150, // beyond the planet's own radius
  MINE_SECONDS: 2.5,
  MINE_CHUNK: 6, // ore units per completed mining run
  DOCK_RANGE: 175, // distance from the station's centre to dock
  SALVAGE_RANGE: 130,

  // Station prices. Fuel is cheap, hull plate is not.
  FUEL_PRICE: 0.5, // credits per unit of fuel
  REPAIR_PRICE: 1, // credits per point of hull
  CRYSTAL_VALUE: 60, // credits for one xenocrystal

  // The belt hurts. A rock strike dents the hull and throws the ship.
  BELT_HIT_DAMAGE: 12,
  BELT_HIT_INVULN: 1.0, // seconds of grace after a strike

  // Camera.
  ZOOM_MIN: 0.3,
  ZOOM_MAX: 1.25,
  ZOOM_START: 0.55,

  // Scoring: credits earned, plus a bonus per world charted and one for the
  // derelict, so a careful survey beats a fast ore run.
  SCORE_PER_SCAN: 50,
  SCORE_DERELICT: 200,
};

// Derived: the whole mission in seconds.
export const MISSION_SECONDS = CFG.SOL_SECONDS * CFG.TOTAL_SOLS;
