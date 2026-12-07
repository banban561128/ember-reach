// Keyboard and pointer input. Held keys give thrust and turn; one-shot presses
// (start, pause, scan) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. A mouse click
// sets a navigation waypoint in field coordinates; a click on a place near the
// ship also starts a scan of it.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_NEXT = 8;

const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const TURN_LEFT = new Set(['ArrowLeft', 'KeyA']);
const TURN_RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN = new Set(['KeyE']);
const NEXT = new Set(['KeyN']);
const LEVEL_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };

export function createInput(canvas, toField) {
  let thrustKey = false;
  let brakeKey = false;
  let leftKey = false;
  let rightKey = false;
  let actions = 0;
  let click = null;
  let levelKey = -1;

  window.addEventListener('keydown', (event) => {
    if (event.code in LEVEL_KEYS) { if (!event.repeat) levelKey = LEVEL_KEYS[event.code]; event.preventDefault(); return; }
    if (THRUST.has(event.code)) thrustKey = true;
    else if (BRAKE.has(event.code)) brakeKey = true;
    else if (TURN_LEFT.has(event.code)) leftKey = true;
    else if (TURN_RIGHT.has(event.code)) rightKey = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (SCAN.has(event.code)) { if (!event.repeat) actions |= ACTION_SCAN; }
    else if (NEXT.has(event.code)) { if (!event.repeat) actions |= ACTION_NEXT; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (THRUST.has(event.code)) thrustKey = false;
    else if (BRAKE.has(event.code)) brakeKey = false;
    else if (TURN_LEFT.has(event.code)) leftKey = false;
    else if (TURN_RIGHT.has(event.code)) rightKey = false;
  });
  window.addEventListener('blur', () => {
    thrustKey = false; brakeKey = false; leftKey = false; rightKey = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = toField(event.clientX - rect.left, event.clientY - rect.top);
    actions |= ACTION_CONFIRM;
  });

  return {
    /** -1 brake, 1 thrust, 0 neither. */
    thrust() { return (thrustKey ? 1 : 0) - (brakeKey ? 1 : 0); },
    /** -1 left, 1 right, 0 neither or both. */
    turn() { return (rightKey ? 1 : 0) - (leftKey ? 1 : 0); },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() { const taken = actions; actions = 0; return taken; },
    /** The last click's field position, if any, then cleared. */
    takeClick() { const taken = click; click = null; return taken; },
    /** A level key (1–4) pressed since the last call, as 0–3, else -1. */
    takeLevel() { const taken = levelKey; levelKey = -1; return taken; },
  };
}
