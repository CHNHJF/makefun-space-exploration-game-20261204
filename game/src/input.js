// Farlight Survey — keyboard and mouse. The game reads keys by their physical
// code (KeyW, ArrowUp, ...), so layouts do not matter. Pressed keys are kept
// in a set the updater consumes each frame; clicks and wheel turns are
// queued the same way, so no input is ever read twice.
export function createInput(canvas) {
  const input = {
    keys: new Set(), // currently held
    pressed: new Set(), // pressed since the last frame (consumed by update)
    click: null, // {x, y} in canvas pixels, consumed by update
    wheel: 0, // accumulated wheel delta, consumed by update
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  // A click anywhere on the canvas is a navigation order.
  canvas.addEventListener('pointerdown', (event) => {
    input.click = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.wheel += event.deltaY;
  }, { passive: false });
  // Losing the window drops held keys, so the ship never thrusts forever.
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  return input;
}

// Hand the updater this frame's one-shot input, then clear it.
export function takeFrameInput(input) {
  const frame = {
    keys: input.keys,
    pressed: input.pressed,
    click: input.click,
    wheel: input.wheel,
  };
  input.pressed = new Set();
  input.click = null;
  input.wheel = 0;
  return frame;
}
