// Keyboard and pointer input. Held keys steer the gardener; one-shot presses (confirm,
// pause, sleep, mute, seed selection) are queued as flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. Pointer clicks arrive as
// playfield coordinates (the canvas is scaled to the window, so clicks are un-scaled).

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SLEEP = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SLEEP = new Set(['KeyN']);
const MUTE = new Set(['KeyM']);
const SEED_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];

export function createInput(canvas, onClick) {
  const keys = { left: false, right: false, up: false, down: false };
  let actions = 0;
  let seedPick = -1;

  function scalePoint(event) {
    // Raw client coordinates: the caller turns them into playfield coordinates with the
    // renderer's view transform (the canvas is scaled to the window).
    return { clientX: event.clientX, clientY: event.clientY };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) keys.left = true;
    else if (RIGHT.has(event.code)) keys.right = true;
    else if (UP.has(event.code)) keys.up = true;
    else if (DOWN.has(event.code)) keys.down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SLEEP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SLEEP;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (SEED_KEYS.includes(event.code)) {
      seedPick = SEED_KEYS.indexOf(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) keys.left = false;
    else if (RIGHT.has(event.code)) keys.right = false;
    else if (UP.has(event.code)) keys.up = false;
    else if (DOWN.has(event.code)) keys.down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.left = false;
    keys.right = false;
    keys.up = false;
    keys.down = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    onClick(scalePoint(event));
  });

  return {
    keys,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The seed row (0..5) a number key picked since the last call, or -1. */
    takeSeedPick() {
      const taken = seedPick;
      seedPick = -1;
      return taken;
    },
  };
}
