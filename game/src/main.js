// Farlight Survey — entry point and the one loop. Input is read every frame,
// the world advances in fixed 1/60 s steps (several in a slow frame, none in
// a fast one), and the renderer paints what is there. The game moves between
// four screens: title, playing, won and lost.
//
// ?seed=N fixes the star system. ?scene=cover|scan|discovery|station stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { CFG } from './config.js';
import { createRandom } from './random.js';
import { createSystem } from './system.js';
import { createGame, resetGame, stepGame, followCamera } from './update.js';
import { createInput, takeFrameInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageScene } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
// The same sky every visit unless a seed is asked for: screenshots and
// playtests can rely on the worlds being where they were.
const seed = Number.isInteger(seedParam) ? seedParam : 20261204;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const system = createSystem(rng);
const state = createGame(seed, rng, system);
const renderer = createRenderer(canvas);
const audio = createAudio();

// A handle for playtests and screenshots: the live state, a restart, and the
// current screen, all read-only from outside the game.
window.FARLIGHT = {
  get state() { return state; },
  get phase() { return state.phase; },
  restart() { resetGame(state, rng, createSystem(createRandom(seed))); },
  version: 'farlight-survey-1.0.0',
};

function announce(message) {
  status.textContent = message;
}

function runScene(name) {
  stageScene(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function startGame() {
    audio.unlock();
    state.phase = 'playing';
    announce('Playing. Chart eight worlds, then dock home before the tenth sol sets.');
  }

  function handleTitleInput(frame) {
    if (frame.pressed.has('Enter') || frame.pressed.has('Space') || frame.click) {
      startGame();
    }
  }

  function handleEndInput(frame) {
    if (frame.pressed.has('KeyR')) {
      resetGame(state, rng, createSystem(createRandom(seed)));
      announce('Playing. Chart eight worlds, then dock home before the tenth sol sets.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const frameInput = takeFrameInput(input);
    if (state.phase === 'title') {
      handleTitleInput(frameInput);
      if (state.phase === 'title') {
        stepGame(state, frameInput, STEP, audio);
        renderer.draw(state);
        return;
      }
    }
    if (state.phase === 'won' || state.phase === 'lost') {
      handleEndInput(frameInput);
      stepGame(state, frameInput, STEP, audio);
      renderer.draw(state);
      return;
    }
    while (accumulator >= STEP) {
      const result = stepGame(state, frameInput, STEP, audio);
      accumulator -= STEP;
      if (result === 'restart') {
        resetGame(state, rng, createSystem(createRandom(seed)));
        accumulator = 0;
        break;
      }
      // One frame's one-shot input belongs to one step only.
      frameInput.pressed = new Set();
      frameInput.click = null;
      frameInput.wheel = 0;
      if (state.phase !== 'playing') break;
    }
    followCamera(state, Math.min(0.05, (now - last) / 1000 + STEP));
    renderer.draw(state);
  }

  // Leaving the tab pauses a running game rather than letting the sols run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.phase === 'playing') {
      state.phase = 'paused';
      announce('Paused.');
    }
  });
  // Clicking back in resumes — and the click itself is not a flight order.
  canvas.addEventListener('pointerdown', () => {
    if (state.phase === 'paused') {
      state.phase = 'playing';
      input.click = null;
      announce('Playing.');
    }
  });

  announce('Farlight Survey. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (scene) runScene(scene);
else runGame();
