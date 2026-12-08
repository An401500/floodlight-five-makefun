// Keyboard and mouse, gathered into one place the rest of the game reads. Keys are
// tracked by code; the mouse carries its position over the canvas and its button.

export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouse: { x: 0, y: 0, down: false, downAt: 0, clickedAt: -1 },
    pressed: new Set(), // codes that went down since the last frame read them

    moveX() {
      let x = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
      return x;
    },
    moveY() {
      let y = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
      return y;
    },
    sprinting() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    takePress(code) {
      const had = this.pressed.has(code);
      this.pressed.delete(code);
      return had;
    },
    endFrame() {
      this.pressed.clear();
    },
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    if (!keys.has(event.code)) input.pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.downAt = performance.now();
  });
  window.addEventListener('mouseup', () => {
    if (input.mouse.down) input.mouse.clickedAt = performance.now();
    input.mouse.down = false;
  });

  return input;
}
