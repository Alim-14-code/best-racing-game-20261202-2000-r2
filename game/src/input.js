// Keyboard + mouse input. Arrows/WASD drive, Space drifts, Shift boosts, P/Esc
// pauses, Enter confirms menus, M mutes. Mouse clicks pick tracks and cars on the
// title screen; the same keys work there too.
export function makeInput() {
  return {
    keys: new Set(),
    mouseX: 0, mouseY: 0, clicked: false,
    up: false, down: false, left: false, right: false,
    drift: false, boost: false, pause: false, confirm: false, mute: false,
  };
}

/** Wire window listeners onto an input state object. */
export function attachInput(input, canvas) {
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    input.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    refresh(input);
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') input.pause = true;
    if (e.key === 'Enter') input.confirm = true;
    if (e.key === 'm' || e.key === 'M') input.mute = true;
  };
  const up = (e) => {
    input.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    refresh(input);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    input.clicked = true;
  });
}

function refresh(input) {
  const k = input.keys;
  input.up = k.has('arrowup') || k.has('w');
  input.down = k.has('arrowdown') || k.has('s');
  input.left = k.has('arrowleft') || k.has('a');
  input.right = k.has('arrowright') || k.has('d');
  input.drift = k.has(' ');
  input.boost = k.has('shift');
}

/** Drive object for the player car from the current input state. */
export function playerDrive(input) {
  return {
    throttle: input.up ? 1 : 0,
    brake: input.down,
    steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
    drift: input.drift,
    boost: input.boost,
  };
}

/** One-shot flags consumed after reading (pause / confirm / mute / click). */
export function consume(input, flag) {
  const v = input[flag];
  input[flag] = false;
  return v;
}
