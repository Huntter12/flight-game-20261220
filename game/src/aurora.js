// Aurora curtains, stars and moon: layered translucent ribbons with ray structure.
import { makeRng, clamp } from './config.js';

export function makeSky(seed) {
  const rng = makeRng(seed * 31 + 7);
  const stars = [];
  for (let i = 0; i < 340; i++) stars.push({ x: rng(), y: rng() * 0.62, r: 0.5 + rng() * 1.5, tw: rng() * 6.28 });
  const bands = [];
  for (let b = 0; b < 4; b++) bands.push({ baseY: 34 + b * 44, amp: 20 + rng() * 26, phase: rng() * 6.28,
    hue: b % 3, strength: 1 - b * 0.18 });
  return { stars, bands };
}
const BAND_COLOURS = [
  ['rgba(57,255,176,', 'rgba(25,200,255,'],
  ['rgba(25,255,210,', 'rgba(155,92,255,'],
  ['rgba(120,255,140,', 'rgba(57,180,255,']
];
export function drawSky(ctx, W, horizonY, sky, t, headingDeg, whiteout) {
  const g = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
  g.addColorStop(0, '#04061a'); g.addColorStop(0.45, '#0a1430'); g.addColorStop(0.85, '#173a66'); g.addColorStop(1, '#2a5a86');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizonY + 2);
  const starAlpha = clamp(1 - whiteout * 1.4, 0, 1);
  if (starAlpha > 0.02) {
    const shift = (headingDeg / 360) * W * 0.5;
    for (const s of sky.stars) {
      const x = ((s.x * W * 1.5 - shift) % (W * 1.5) + W * 1.5) % (W * 1.5) - W * 0.25;
      const a = starAlpha * (0.45 + 0.55 * Math.abs(Math.sin(t * 1.6 + s.tw)));
      ctx.fillStyle = 'rgba(230,245,255,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, s.y * horizonY, s.r, 0, 6.283); ctx.fill();
    }
  }
  drawMoon(ctx, W * 0.745 - (headingDeg % 60), 62, whiteout);
  drawAurora(ctx, W, horizonY, sky, t, whiteout);
}
function drawMoon(ctx, x, y, whiteout) {
  const a = clamp(1 - whiteout, 0.15, 1);
  const halo = ctx.createRadialGradient(x, y, 8, x, y, 86);
  halo.addColorStop(0, 'rgba(220,238,255,' + (0.5 * a) + ')'); halo.addColorStop(1, 'rgba(220,238,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 86, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(238,246,255,' + a + ')';
  ctx.beginPath(); ctx.arc(x, y, 27, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(180,205,230,' + (0.55 * a) + ')';
  for (const c of [[-9, -6, 6], [8, 4, 8], [2, -13, 4], [-4, 12, 5]]) {
    ctx.beginPath(); ctx.arc(x + c[0], y + c[1], c[2], 0, 6.283); ctx.fill();
  }
}
export function drawAurora(ctx, W, horizonY, sky, t, whiteout) {
  const vis = clamp(1 - whiteout * 0.85, 0.1, 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const band of sky.bands) {
    const cols = BAND_COLOURS[band.hue];
    const depth = 92 + band.amp * 1.7;
    // Curtain body: a waving ribbon whose lower edge glows brightest.
    const grad = ctx.createLinearGradient(0, band.baseY - 30, 0, band.baseY + depth);
    grad.addColorStop(0, cols[1] + '0)');
    grad.addColorStop(0.55, cols[0] + (0.16 * band.strength * vis) + ')');
    grad.addColorStop(0.92, cols[0] + (0.42 * band.strength * vis) + ')');
    grad.addColorStop(1, cols[0] + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    const step = 16;
    for (let x = -step; x <= W + step; x += step) {
      const y = band.baseY + depth + Math.sin(x * 0.006 + t * 0.35 + band.phase) * band.amp
        + Math.sin(x * 0.017 - t * 0.22 + band.phase * 2) * band.amp * 0.35;
      if (x === -step) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = W + step; x >= -step; x -= step) {
      const y = band.baseY - 34 + Math.sin(x * 0.006 + t * 0.35 + band.phase) * band.amp * 0.7;
      ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    // Vertical rays shimmering inside the curtain.
    for (let x = 0; x < W; x += 7) {
      const sway = Math.sin(x * 0.006 + t * 0.35 + band.phase) * band.amp;
      const ray = 0.5 + 0.5 * Math.sin(x * 0.11 + t * 1.4 + band.phase * 3);
      const top = band.baseY + sway * 0.7 - 10;
      const bot = band.baseY + depth + sway;
      ctx.strokeStyle = cols[0] + (0.10 * ray * band.strength * vis) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + sway * 0.25, bot); ctx.stroke();
    }
  }
  ctx.restore();
}
