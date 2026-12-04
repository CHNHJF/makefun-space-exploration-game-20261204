# makefun-space-exploration-game-20261204
[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/CHNHJF/makefun-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/CHNHJF/makefun-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Farlight Survey

A complete, original space exploration game. You are the survey ship
**KESTREL**, alone past the rim with a full tank and ten sols to chart eight
worlds — then bring the survey home.

## How to play

- **Fly:** WASD or arrow keys to thrust (Newtonian drift — your momentum
  stays with you). Click a planet to plot a course; the autopilot flies it.
- **Scan:** fly close to a world and press **E**. Scanning takes a few
  seconds and reveals what the world holds — and what it hides.
- **Harvest:** after scanning, press **E** again to take on ore.
- **Refuel and sell:** dock at **Hearthgate Station** (press **E** near it)
  to sell your hold and fill the tanks. Fuel costs credits; the survey pays
  for itself out there.
- **Mind the belt:** the asteroid belt between Vey and Ostrum will dent
  your hull. The further you fly, the richer the find — xenocrystals wait
  on the frozen rim world Halcyon, and a dead relay on Nadir points to a
  derelict ship nobody has found.
- **Win:** scan every world and dock home before the tenth sol sets.
  **Lose:** run out of hull, or out of time.

Mouse wheel zooms the view. **M** mutes the sound. **R** restarts after
the mission ends.

## How to run

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome — for example, run `python3 -m http.server` from inside `game/`. The game is plain files, vanilla JavaScript and
canvas, with no network requests and no build step.

## Files

- `game/index.html` — the page
- `game/src/config.js` — tuning: thrust, fuel, prices, mission length
- `game/src/random.js` — seeded random numbers
- `game/src/system.js` — the star system: star, planets, belt, station
- `game/src/ship.js` — ship physics, fuel, autopilot
- `game/src/survey.js` — scanning, harvesting, the ship's log, scoring
- `game/src/update.js` — one frame of the game
- `game/src/render.js` — everything drawn on the canvas
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio sounds, no audio files
- `game/src/shots.js` — the screenshot scenes (real games played forward)
- `game/src/main.js` — entry point and game loop

## License

MIT — see `LICENSE`.
