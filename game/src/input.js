// Keyboard input: one object that remembers which keys are down right now,
// plus edge-triggered presses (pass, pause, mute, restart) the loop consumes.

export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    moveX: 0,
    moveY: 0,
    sprint: false,
    shootHeld: false,
  };
}

// Attach the listeners. Call once at boot; the canvas never needs focus.
export function bindKeyboard(input, onAction) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      input.pressed.add(event.key.toLowerCase());
      if (onAction) onAction(event.key.toLowerCase());
    }
    input.keys.add(event.key.toLowerCase());
    refreshAxes(input);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
    refreshAxes(input);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    refreshAxes(input);
  });
}

// Recompute the movement axes from the keys currently held down.
export function refreshAxes(input) {
  const k = input.keys;
  let x = 0;
  let y = 0;
  if (k.has('arrowleft') || k.has('a')) x -= 1;
  if (k.has('arrowright') || k.has('d')) x += 1;
  if (k.has('arrowup') || k.has('w')) y -= 1;
  if (k.has('arrowdown') || k.has('s')) y += 1;
  const len = Math.hypot(x, y);
  input.moveX = len > 0 ? x / len : 0;
  input.moveY = len > 0 ? y / len : 0;
  input.sprint = k.has('shift');
  input.shootHeld = k.has(' ') || k.has('l');
}

// True once for the frame in which the key went down; the loop clears it.
export function wasPressed(input, key) {
  return input.pressed.has(key.toLowerCase());
}

// True while the key is held down.
export function isDown(input, key) {
  return input.keys.has(key.toLowerCase());
}

export function endFrame(input) {
  input.pressed.clear();
}
