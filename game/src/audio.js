// Procedural WebAudio: engine drone, wind, beacon pings, drop thud and alarms. No assets.
export function makeAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 72;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start();
    // Wind: filtered noise loop.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 640; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0.0;
    noise.connect(bp); bp.connect(windGain); windGain.connect(ctx.destination);
    noise.start();
    return true;
  }
  function blip(freq, dur, gain, type) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; if (windGain) windGain.gain.value = 0; },
    isMuted() { return muted; },
    update(throttle, speedKt, flying) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(58 + throttle * 86, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.09, speedKt / 1600) : 0, t, 0.15);
    },
    beaconPing(distM) { blip(distM < 700 ? 1320 : 990, 0.14, 0.06); },
    dropRelease() { blip(320, 0.22, 0.08, 'triangle'); },
    podLanded(good) { blip(good ? 880 : 220, 0.3, 0.1, 'triangle'); if (good) setTimeout(() => blip(1174, 0.34, 0.09), 130); },
    alarm() { blip(1560, 0.16, 0.05, 'square'); },
    click() { blip(660, 0.07, 0.05, 'triangle'); },
    buy() { blip(784, 0.12, 0.07); setTimeout(() => blip(1046, 0.18, 0.07), 90); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.42, 0.09, 'triangle'), i * 150)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.45, 0.09, 'triangle'), i * 180)); }
  };
}
