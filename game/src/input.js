// Keyboard, mouse and touch input mapped to pitch/roll/throttle axes and actions.
export function makeInput(canvas, onAction) {
  const keys = new Set();
  const input = { pitch: 0, roll: 0, throttle: 0, mousePitch: 0, mouseRoll: 0, usingMouse: false };
  const ACTION_KEYS = {
    ' ': 'drop', b: 'drop', f: 'flaps', g: 'skis', c: 'camera', p: 'pause',
    h: 'help', m: 'mute', r: 'restart', enter: 'confirm', escape: 'pause', t: 'assist'
  };
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat && ACTION_KEYS[k]) onAction(ACTION_KEYS[k]);
    keys.add(k);
  });
  window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    input.mouseRoll = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    input.mousePitch = (0.5 - (e.clientY - rect.top) / rect.height) * 2;
  });
  canvas.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width, ny = (e.clientY - rect.top) / rect.height;
    onAction('pointer', { nx, ny, x: nx * 1280, y: ny * 480 });
  });
  // Touch zones: left/right halves steer, top/bottom pitches, double-tap drops.
  let lastTap = 0;
  canvas.addEventListener('touchstart', e => {
    const now = performance.now();
    if (now - lastTap < 320) onAction('drop');
    lastTap = now;
  }, { passive: true });
  function poll() {
    let pitch = 0, roll = 0, throttle = 0;
    if (keys.has('arrowup')) pitch += 1;
    if (keys.has('arrowdown')) pitch -= 1;
    if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
    if (keys.has('arrowright') || keys.has('d')) roll += 1;
    if (keys.has('w') || keys.has('shift') || keys.has('+') || keys.has('=')) throttle += 1;
    if (keys.has('s') || keys.has('control') || keys.has('-')) throttle -= 1;
    if (input.usingMouse && pitch === 0 && roll === 0) {
      pitch = Math.max(-1, Math.min(1, input.mousePitch * 1.4));
      roll = Math.max(-1, Math.min(1, input.mouseRoll * 1.4));
    }
    input.pitch = pitch; input.roll = roll; input.throttle = throttle;
    return input;
  }
  return { input, poll, keys,
    setMouse(on) { input.usingMouse = on; },
    pressForTest(k) { keys.add(k); }, releaseForTest(k) { keys.delete(k); } };
}
