// Keyboard and pointer input for Verdant Hollow. The mouse steers the gardener and picks
// beds; keys pick seeds and tools. One-shot presses are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_SELL = 8;
export const ACTION_MUTE = 16;
export const ACTION_USE = 32;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const TOOL_KEYS = new Set(['KeyW', 'KeyH', 'KeyT']);
const SEED_KEYS = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7']);
const MOVE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyS']);

/** `toLogical` turns a pointer event's client position into playfield coordinates. */
export function createInput(target, toLogical) {
  const mouse = { x: -1, y: -1, inside: false, clicked: false, clickX: 0, clickY: 0 };
  let actions = 0;
  let keys = [];
  const held = new Set();

  function press(code) {
    if (CONFIRM.has(code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(code)) actions |= ACTION_PAUSE;
    else if (code === 'KeyN') actions |= ACTION_END_DAY;
    else if (code === 'KeyC') actions |= ACTION_SELL;
    else if (code === 'KeyM') actions |= ACTION_MUTE;
    else if (TOOL_KEYS.has(code) || SEED_KEYS.has(code)) keys.push(code);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVE_KEYS.has(event.code)) held.add(event.code);
    press(event.code);
    if (CONFIRM.has(event.code) || MOVE_KEYS.has(event.code) || TOOL_KEYS.has(event.code) || SEED_KEYS.has(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => held.clear());

  target.addEventListener('pointermove', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
  });
  target.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
    mouse.clicked = true;
    mouse.clickX = point.x;
    mouse.clickY = point.y;
  });

  return {
    mouse,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Tool and seed key presses since the last call, as event codes in order. */
    takeKeys() {
      const taken = keys;
      keys = [];
      return taken;
    },
    /** The click since the last call, or null: {x, y} in playfield coordinates. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    /** -1/0/1 steering for the gardener from held arrow or WASD keys. */
    moveDirection() {
      const left = held.has('ArrowLeft') || held.has('KeyA');
      const right = held.has('ArrowRight') || held.has('KeyD');
      const up = held.has('ArrowUp');
      const down = held.has('ArrowDown') || held.has('KeyS');
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
  };
}
