// Aurora curtains, stars and moon: layered translucent ribbons with ray structure.
// Polish pass: curtains are the headline of the night sky, so they carry real
// weight now — six overlapping ribbons, a violet upper fringe, a bright lower
// hem with glow, and dense shimmering rays over a deeper star field.
import { makeRng, clamp } from './config.js';

export function makeSky(seed) {
  const rng = makeRng(seed * 31 + 7);
  const stars = [];
  for (let i = 0; i < 560; i++) stars.push({ x: rng(), y: rng() * 0.66, r: 0.5 + rng() * 1.7, tw: rng() * 6.28 });
  const bands = [];
  for (let b = 0; b < 6; b++) bands.push({ baseY: 6 + b * 30, amp: 22 + rng() * 30, phase: rng() * 6.28,
    hue: b % 3, strength: 1 - b * 0.11 });
  return { stars, bands };
}
const BAND_COLOURS = [
  ['rgba(57,255,176,', 'rgba(155,92,255,'],
  ['rgba(25,255,210,', 'rgba(190,90,255,'],
  ['rgba(120,255,140,', 'rgba(57,180,255,']
];
export function drawSky(ctx, W, horizonY, sky, t, headingDeg, whiteout) {
  const g = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
  g.addColorStop(0, '#03041a'); g.addColorStop(0.42, '#081230'); g.addColorStop(0.82, '#123a68'); g.addColorStop(1, '#1d5a80');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizonY + 2);
  // Teal airglow hugging the horizon so the mountains sit against light, not void.
  const glow = ctx.createLinearGradient(0, horizonY - 90, 0, horizonY + 2);
  glow.addColorStop(0, 'rgba(57,255,190,0)');
  glow.addColorStop(1, 'rgba(57,255,190,' + (0.20 * clamp(1 - whiteout, 0, 1)) + ')');
  ctx.fillStyle = glow; ctx.fillRect(0, horizonY - 90, W, 92);
  const starAlpha = clamp(1 - whiteout * 1.4, 0, 1);
  if (starAlpha > 0.02) {
    const shift = (headingDeg / 360) * W * 0.5;
    for (const s of sky.stars) {
      const x = ((s.x * W * 1.5 - shift) % (W * 1.5) + W * 1.5) % (W * 1.5) - W * 0.25;
      const a = starAlpha * (0.5 + 0.5 * Math.abs(Math.sin(t * 1.6 + s.tw)));
      ctx.fillStyle = 'rgba(235,248,255,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, s.y * horizonY, s.r, 0, 6.283); ctx.fill();
      if (s.r > 1.85) { // a few bright stars get a sparkle cross
        ctx.strokeStyle = 'rgba(235,248,255,' + (a * 0.55).toFixed(3) + ')';
        ctx.lineWidth = 1;
        const y = s.y * horizonY, arm = s.r * 3.4;
        ctx.beginPath();
        ctx.moveTo(x - arm, y); ctx.lineTo(x + arm, y);
        ctx.moveTo(x, y - arm); ctx.lineTo(x, y + arm);
        ctx.stroke();
      }
    }
  }
  drawMoon(ctx, W * 0.745 - (headingDeg % 60), 62, whiteout);
  drawAurora(ctx, W, horizonY, sky, t, whiteout);
}
function drawMoon(ctx, x, y, whiteout) {
  const a = clamp(1 - whiteout, 0.15, 1);
  const halo = ctx.createRadialGradient(x, y, 8, x, y, 96);
  halo.addColorStop(0, 'rgba(220,238,255,' + (0.55 * a) + ')'); halo.addColorStop(1, 'rgba(220,238,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 96, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(240,248,255,' + a + ')';
  ctx.beginPath(); ctx.arc(x, y, 28, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(178,205,232,' + (0.6 * a) + ')';
  for (const c of [[-9, -6, 6], [8, 4, 8], [2, -13, 4], [-4, 12, 5], [13, -9, 3.4]]) {
    ctx.beginPath(); ctx.arc(x + c[0], y + c[1], c[2], 0, 6.283); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * a) + ')'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x, y, 28, -0.6, 1.5); ctx.stroke();
}
// The curtains are six full-width additive ribbons: gorgeous, but ruinous to
// rasterise every frame on a software canvas. They only shimmer, so the layer
// is cached offscreen and repainted 8 times a second (and whenever the
// horizon or whiteout bucket changes); each frame just blits it.
const auroraCache = new Map();
export function drawAurora(ctx, W, horizonY, sky, t, whiteout) {
  const key = W + 'x' + Math.round(horizonY);
  const stamp = Math.floor(t * 8) + ':' + Math.round(whiteout * 10);
  let entry = auroraCache.get(key);
  if (!entry || entry.stamp !== stamp) {
    const canvas = entry ? entry.canvas : document.createElement('canvas');
    canvas.width = W; canvas.height = Math.max(2, Math.round(horizonY) + 2);
    paintAurora(canvas.getContext('2d'), W, horizonY, sky, t, whiteout);
    entry = { canvas, stamp };
    auroraCache.set(key, entry);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(entry.canvas, 0, 0);
  ctx.restore();
}
function paintAurora(ctx, W, horizonY, sky, t, whiteout) {
  const vis = clamp(1 - whiteout * 0.85, 0.12, 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const band of sky.bands) {
    const cols = BAND_COLOURS[band.hue];
    const depth = 118 + band.amp * 2.0;
    const swayAt = x => Math.sin(x * 0.006 + t * 0.35 + band.phase) * band.amp
      + Math.sin(x * 0.017 - t * 0.22 + band.phase * 2) * band.amp * 0.38;
    // Curtain body: violet fringe up top, green body, brilliant lower hem.
    const grad = ctx.createLinearGradient(0, band.baseY - 44, 0, band.baseY + depth);
    grad.addColorStop(0, cols[1] + '0)');
    grad.addColorStop(0.30, cols[1] + (0.20 * band.strength * vis) + ')');
    grad.addColorStop(0.62, cols[0] + (0.34 * band.strength * vis) + ')');
    grad.addColorStop(0.92, cols[0] + (0.78 * band.strength * vis) + ')');
    grad.addColorStop(1, cols[0] + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    const step = 14;
    for (let x = -step; x <= W + step; x += step) {
      const y = band.baseY + depth + swayAt(x);
      if (x === -step) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = W + step; x >= -step; x -= step) {
      const y = band.baseY - 46 + swayAt(x) * 0.65;
      ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    // Vertical rays shimmering inside the curtain: soft wide pass + bright core.
    for (let x = 0; x < W; x += 9) {
      const sway = swayAt(x);
      const ray = Math.pow(0.5 + 0.5 * Math.sin(x * 0.11 + t * 1.4 + band.phase * 3), 1.6);
      const top = band.baseY - 4 + sway * 0.65;
      const bot = band.baseY + depth + sway;
      ctx.strokeStyle = cols[0] + (0.30 * ray * band.strength * vis) + ')';
      ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + sway * 0.3, bot); ctx.stroke();
    }
    // The glowing hem itself: a bright wavy line along the curtain's lower edge.
    for (const [lw, la] of [[9, 0.20], [3.2, 0.85]]) {
      ctx.strokeStyle = cols[0] + (la * band.strength * vis) + ')';
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let x = -step; x <= W + step; x += step) {
        const y = band.baseY + depth + swayAt(x) - 4;
        if (x === -step) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}
