// Keyboard + mouse input. Two kinds of signal: keys held down right now
// (walk, block) and keys pressed since the last frame — jump and attacks
// fire once per press, never once per held frame. The edge set is cleared
// at the end of each rendered frame, so a press cannot leak into the next.
import { KEYS, UI_KEYS } from './config.js';

const SCROLL_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];

export function createInput(canvas) {
  const down = new Set();
  const edge = new Set();
  const clicks = [];
  let lastMouse = null;

  window.addEventListener('keydown', (event) => {
    if (SCROLL_KEYS.includes(event.code)) event.preventDefault();
    if (!event.repeat) edge.add(event.code);
    down.add(event.code);
  });
  window.addEventListener('keyup', (event) => down.delete(event.code));
  window.addEventListener('blur', () => {
    down.clear();
    edge.clear();
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    lastMouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
    clicks.push(lastMouse);
  });

  function readFighter(map) {
    return {
      left: down.has(map.left),
      right: down.has(map.right),
      jump: edge.has(map.jump),
      block: down.has(map.block),
      punch: edge.has(map.punch),
      kick: edge.has(map.kick),
      special: edge.has(map.special),
    };
  }

  return {
    /** Per-step input for one fighter (0 = P1, 1 = P2). */
    fighter(side) {
      return readFighter(side === 0 ? KEYS.p1 : KEYS.p2);
    },
    /** One UI key pressed since the last frame (confirm, pause, ...). */
    ui(name) {
      return edge.has(UI_KEYS[name]);
    },
    /** Mouse clicks since the last poll, in canvas coordinates. */
    takeClicks() {
      return clicks.splice(0);
    },
    mousePos() {
      return lastMouse;
    },
    /** Drop the edge presses at the end of each rendered frame. */
    endFrame() {
      edge.clear();
    },
  };
}
