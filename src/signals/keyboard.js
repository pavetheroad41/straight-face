// Camera stand-in for development and demos: B = blink, hold H = laugh, Up/Down = pulse.
export function createKeyboardSource() {
  const state = { pulse: 72, happy: 0, blink: false, face: true, hint: 'Keyboard mode' };

  const down = (e) => {
    if (e.repeat && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    if (e.key === 'b') state.blink = true;
    if (e.key === 'h') state.happy = 90;
    if (e.key === 'ArrowUp') state.pulse = Math.min(180, state.pulse + 2);
    if (e.key === 'ArrowDown') state.pulse = Math.max(45, state.pulse - 2);
  };
  const up = (e) => {
    if (e.key === 'h') state.happy = 0;
  };

  return {
    kind: 'keyboard',
    async start() {
      window.addEventListener('keydown', down);
      window.addEventListener('keyup', up);
    },
    async stop() {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    },
    read() {
      const snap = { ...state };
      state.blink = false;
      return snap;
    },
  };
}
