// Monsoon Cup — keyboard input. WASD or arrows move, J pass, K shoot,
// L switch player, Shift sprint, Space confirms. Edge detection lets the
// game react once per key press (pass, shoot, switch, menu confirm).

const MOVE_KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // edge-triggered, consumed by the game each tick
    this.anyKey = false;
    this.onFirstKey = null;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.pressed.add(e.code);
        if (!this.anyKey) { this.anyKey = true; if (this.onFirstKey) this.onFirstKey(); }
      }
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => { this.down.clear(); });
  }

  axis() {
    let x = 0, y = 0;
    if (this.isDown(MOVE_KEYS.left)) x -= 1;
    if (this.isDown(MOVE_KEYS.right)) x += 1;
    if (this.isDown(MOVE_KEYS.up)) y -= 1;
    if (this.isDown(MOVE_KEYS.down)) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  isDown(codes) { return codes.some((c) => this.down.has(c)); }
  wasPressed(code) { return this.pressed.has(code); }
  sprinting() { return this.down.has('ShiftLeft') || this.down.has('ShiftRight'); }
  passPressed() { return this.wasPressed('KeyJ') || this.wasPressed('KeyZ'); }
  shootPressed() { return this.wasPressed('KeyK') || this.wasPressed('KeyX'); }
  switchPressed() { return this.wasPressed('KeyL') || this.wasPressed('KeyC'); }
  confirmPressed() { return this.wasPressed('Enter') || this.wasPressed('Space'); }
  endTick() { this.pressed.clear(); }
}
