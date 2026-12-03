// Keyboard and mouse, turned into game actions. Letters type into the spell tray,
// Enter banks the word, Backspace takes a letter back, H asks for a hint. The mouse
// clicks tiles to add them to the tray and presses the on-screen buttons.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SUBMIT = 4;
export const ACTION_BACKSPACE = 8;
export const ACTION_CLEAR = 16;
export const ACTION_HINT = 32;
export const ACTION_SOUND = 64;
export const ACTION_RESTART = 128;

export function createInput(canvas) {
  let actions = 0;
  let typed = '';
  let clicks = [];

  function keyDown(event) {
    const key = event.key;
    if (key === 'Enter' || key === ' ') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (key === 'Escape' || key === 'p' || key === 'P') {
      actions |= ACTION_PAUSE;
    } else if (key === 'h' || key === 'H') {
      actions |= ACTION_HINT;
    } else if (key === 'm' || key === 'M') {
      actions |= ACTION_SOUND;
    } else if (key === 'r' || key === 'R') {
      actions |= ACTION_RESTART;
    } else if (/^[a-zA-Z]$/.test(key)) {
      typed += key.toUpperCase();
    } else if (key === 'Backspace') {
      actions |= ACTION_BACKSPACE;
      event.preventDefault();
    } else if (key === 'Delete') {
      actions |= ACTION_CLEAR;
    }
  }

  function mouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    });
  }

  window.addEventListener('keydown', keyDown);
  canvas.addEventListener('mousedown', mouseDown);

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeTyped() {
      const taken = typed;
      typed = '';
      return taken;
    },
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
