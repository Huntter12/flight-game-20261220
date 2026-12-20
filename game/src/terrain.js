// Frozen sea, mountain layers, icebergs, station lights, ship, target ring and ice runway.
// Polish pass: the middle scene carries the cover, so every layer is denser —
// taller faceted mountains with snow caps, a deep-blue sea with ice plates,
// cracks, pressure ridges and aurora reflections, a big detailed stranded
// ship, and a flare-lit runway whose twin flare lines converge from the ring
// all the way to a bright plowed strip. Physics geometry (RUNWAY) is unchanged;
// only the drawing is bolder.
import { makeRng, clamp, lerp } from './config.js';

export function makeTerrain(seed) {
  const rng = makeRng(seed * 104729 + 17);
  const ridges = [];
  for (let layer = 0; layer < 3; layer++) {
    const pts = [];
    for (let i = 0; i <= 64; i++) pts.push(0.22 + rng() * 0.78);
    ridges.push(pts);
  }
  const bergs = [];
  for (let i = 0; i < 52; i++) bergs.push({ x: (rng() - 0.5) * 9000, y: rng() * 9000 - 2500, s: 40 + rng() * 150, seed: rng() * 10 });
  const cracks = [];
  for (let i = 0; i < 150; i++) cracks.push({ x: (rng() - 0.5) * 7000, y: rng() * 9000 - 2500, a: rng() * 6.28, len: 140 + rng() * 520, w: 0.6 + rng() });
  const village = [];
  for (let i = 0; i < 30; i++) village.push({ x: 1500 + (rng() - 0.5) * 700, y: 2600 + (rng() - 0.5) * 500, warm: rng() });
  // Flat ice plates (floes) that give the sea surface texture and depth.
  const plates = [];
  for (let i = 0; i < 110; i++) plates.push({ x: (rng() - 0.5) * 8000, y: rng() * 9000 - 2500,
    r: 90 + rng() * 340, seed: rng() * 10, shade: rng() });
  // Pressure ridges: jagged rubble lines where floes have rafted together.
  const rubble = [];
  for (let i = 0; i < 42; i++) rubble.push({ x: (rng() - 0.5) * 7500, y: rng() * 9000 - 2500,
    a: rng() * 6.28, len: 220 + rng() * 560, seed: rng() * 10 });
  // Wind-blown snow patches, brighter than the bare ice between them.
  const drifts = [];
  for (let i = 0; i < 80; i++) drifts.push({ x: (rng() - 0.5) * 8000, y: rng() * 9000 - 2500,
    r: 60 + rng() * 260, seed: rng() * 10 });
  return { ridges, bergs, cracks, village, plates, rubble, drifts };
}
// Project a world point (metres east/north, heightM above ice) into cockpit screen space.
export function project(state, wx, wy, heightM) {
  const dx = wx - state.x, dy = wy - state.y;
  const hdg = state.heading * Math.PI / 180;
  const fwd = dx * Math.sin(hdg) + dy * Math.cos(hdg);
  const right = dx * Math.cos(hdg) - dy * Math.sin(hdg);
  if (fwd < 8) return null;
  const focal = 720;
  const sx = 640 + (right / fwd) * focal + state.roll * -3.2;
  const altM = state.altFt * 0.3048;
  const sy = state.horizonY + ((altM - heightM) / fwd) * focal;
  return { x: sx, y: sy, fwd, right, scale: focal / fwd };
}
// Faceted ranges are hundreds of small fills; they only move with heading,
// horizon and whiteout, so the layer is cached offscreen per bucket of those
// and blitted each frame.
let mountainCache = null;
export function drawMountains(ctx, W, horizonY, terrain, headingDeg, whiteout) {
  const key = W + ':' + Math.round(horizonY / 3) + ':' + Math.round(headingDeg / 1.5)
    + ':' + Math.round(whiteout * 10);
  if (!mountainCache || mountainCache.key !== key) {
    const canvas = mountainCache ? mountainCache.canvas : document.createElement('canvas');
    canvas.width = W; canvas.height = Math.max(2, Math.round(horizonY) + 8);
    paintMountains(canvas.getContext('2d'), W, horizonY, terrain, headingDeg, whiteout);
    mountainCache = { canvas, key };
  }
  ctx.drawImage(mountainCache.canvas, 0, 0);
}
function paintMountains(ctx, W, horizonY, terrain, headingDeg, whiteout) {
  const layers = [
    { base: horizonY - 4, height: 188, col: '#33598c', dark: '#26456f', snow: '#e6f4ff', par: 0.55 },
    { base: horizonY - 1, height: 142, col: '#1f4069', dark: '#16304f', snow: '#c4e2fa', par: 0.9 },
    { base: horizonY + 3, height: 98, col: '#122a4c', dark: '#0b1e38', snow: '#9cc8ee', par: 1.35 }
  ];
  const fade = clamp(1 - whiteout * 0.8, 0.15, 1);
  layers.forEach((L, li) => {
    const pts = terrain.ridges[li];
    const shift = (headingDeg / 360) * W * L.par;
    const ridgeY = x => {
      const u = ((x + shift) / W * 64) % 64;
      const i0 = Math.floor(u), frac = u - i0;
      const v = lerp(pts[i0 % 65], pts[(i0 + 1) % 65], frac);
      return { y: L.base - v * L.height, v };
    };
    // Faceted faces: alternate light/dark triangles from each ridge segment to
    // the base so the range reads as shaded rock and snow, not a flat silhouette.
    ctx.globalAlpha = fade;
    for (let x = -40; x < W + 40; x += 30) {
      const a = ridgeY(x), b = ridgeY(x + 30);
      const midX = x + 15, midY = Math.max(a.y, b.y) + L.height * 0.34;
      ctx.fillStyle = ((x / 30 + li) % 2 === 0) ? L.col : L.dark;
      ctx.beginPath();
      ctx.moveTo(x, a.y); ctx.lineTo(x + 30, b.y); ctx.lineTo(x + 30, L.base + 4); ctx.lineTo(x, L.base + 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = ((x / 30 + li) % 2 === 0) ? L.dark : L.col;
      ctx.globalAlpha = fade * 0.55;
      ctx.beginPath();
      ctx.moveTo(x, a.y); ctx.lineTo(x + 30, b.y); ctx.lineTo(midX, midY);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = fade;
      // Snow caps on the high ground.
      const peak = a.y < b.y ? { x, y: a.y, v: a.v } : { x: x + 30, y: b.y, v: b.v };
      if (peak.v > 0.58) {
        const capW = 13 + peak.v * 15, capH = 12 + peak.v * 17;
        ctx.fillStyle = L.snow;
        ctx.globalAlpha = fade * 0.92;
        ctx.beginPath();
        ctx.moveTo(peak.x - capW, peak.y + capH);
        ctx.lineTo(peak.x - capW * 0.35, peak.y + capH * 0.45);
        ctx.lineTo(peak.x, peak.y);
        ctx.lineTo(peak.x + capW * 0.4, peak.y + capH * 0.55);
        ctx.lineTo(peak.x + capW, peak.y + capH * 1.1);
        ctx.lineTo(peak.x + capW * 0.3, peak.y + capH * 0.82);
        ctx.lineTo(peak.x - capW * 0.25, peak.y + capH * 0.95);
        ctx.closePath(); ctx.fill();
        ctx.globalAlpha = fade;
      }
    }
    // Bright snow glint along the ridge line.
    ctx.strokeStyle = L.snow; ctx.globalAlpha = 0.75 * clamp(1 - whiteout, 0.1, 1); ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -40; x <= W + 40; x += 30) {
      const y = ridgeY(x).y;
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.globalAlpha = 1;
  });
}
export function drawSea(ctx, W, H, state, terrain, t) {
  const horizonY = state.horizonY;
  const g = ctx.createLinearGradient(0, horizonY, 0, H);
  g.addColorStop(0, '#2b5680'); g.addColorStop(0.22, '#1c4370'); g.addColorStop(0.62, '#112f57'); g.addColorStop(1, '#091e3c');
  ctx.fillStyle = g; ctx.fillRect(0, horizonY, W, H - horizonY);
  // Aurora reflections: shimmering green/violet streaks smeared down the ice.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const refl = [
    { x0: 0.10, x1: 0.34, col: '57,255,176', a: 0.13 },
    { x0: 0.38, x1: 0.62, col: '25,255,210', a: 0.16 },
    { x0: 0.64, x1: 0.86, col: '155,92,255', a: 0.11 }
  ];
  for (const r of refl) {
    const rg = ctx.createLinearGradient(0, horizonY, 0, H);
    rg.addColorStop(0, 'rgba(' + r.col + ',' + r.a + ')');
    rg.addColorStop(1, 'rgba(' + r.col + ',0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(W * r.x0, horizonY); ctx.lineTo(W * r.x1, horizonY);
    ctx.lineTo(W * (r.x1 + 0.10), H); ctx.lineTo(W * (r.x0 - 0.10), H);
    ctx.closePath(); ctx.fill();
    // Broken horizontal glints inside the reflection.
    for (let i = 0; i < 15; i++) {
      const yy = horizonY + 6 + (i / 15) * (H - horizonY - 12);
      const spread = (yy - horizonY) / Math.max(H - horizonY, 1);
      const cx = W * ((r.x0 + r.x1) / 2) + Math.sin(i * 7.3 + t * 0.9) * 26 * (0.3 + spread);
      const len = (14 + spread * 90) * (0.5 + 0.5 * Math.abs(Math.sin(i * 3.1 + t * 1.7)));
      ctx.strokeStyle = 'rgba(' + r.col + ',' + (0.20 * (1 - spread * 0.7)).toFixed(3) + ')';
      ctx.lineWidth = 1.6 + spread * 2.2;
      ctx.beginPath(); ctx.moveTo(cx - len / 2, yy); ctx.lineTo(cx + len / 2, yy); ctx.stroke();
    }
  }
  // Moon glitter path on the ice.
  const glitter = ctx.createLinearGradient(0, horizonY, 0, H);
  glitter.addColorStop(0, 'rgba(225,242,255,0.42)'); glitter.addColorStop(1, 'rgba(225,242,255,0)');
  ctx.fillStyle = glitter;
  ctx.beginPath();
  ctx.moveTo(W * 0.79, horizonY); ctx.lineTo(W * 0.875, horizonY); ctx.lineTo(W * 0.99, H); ctx.lineTo(W * 0.65, H);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 17; i++) {
    const yy = horizonY + 4 + (i / 17) * (H - horizonY - 8);
    const spread = (yy - horizonY) / Math.max(H - horizonY, 1);
    const cx = W * (0.832 + spread * 0.0) + Math.sin(i * 5.7 + t * 1.3) * (8 + spread * 60);
    const len = 8 + spread * 70;
    ctx.strokeStyle = 'rgba(235,248,255,' + (0.5 * (1 - spread * 0.75)).toFixed(3) + ')';
    ctx.lineWidth = 1.4 + spread * 2;
    ctx.beginPath(); ctx.moveTo(cx - len / 2, yy); ctx.lineTo(cx + len / 2, yy); ctx.stroke();
  }
  ctx.restore();
  // Ice plates: flattened jagged floes, far to near, each a shade of blue.
  const plates = terrain.plates.map(p => ({ p, s: project(state, p.x, p.y, 0) }))
    .filter(o => o.s && o.s.fwd < 5000 && o.s.y < H + 90).sort((m, n) => n.s.fwd - m.s.fwd);
  for (const { p, s } of plates) {
    const rx = p.r * s.scale, ry = rx * clamp((state.altFt * 0.3048) / Math.max(s.fwd, 1), 0.10, 0.5);
    if (rx < 7) continue;
    const light = 0.16 + p.shade * 0.30;
    ctx.fillStyle = 'rgba(150,200,240,' + light.toFixed(3) + ')';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 6.283 + p.seed;
      const rr = 0.72 + 0.38 * Math.abs(Math.sin(p.seed * 3 + k * 2.4));
      const x = s.x + Math.cos(a) * rx * rr, y = s.y + Math.sin(a) * ry * rr;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(215,242,255,' + (0.25 + p.shade * 0.3).toFixed(3) + ')';
    ctx.lineWidth = clamp(1.8 * s.scale, 0.7, 2.4); ctx.stroke();
  }
  // Snow drifts: soft bright patches blown across the bare ice.
  for (const d of terrain.drifts) {
    const s = project(state, d.x, d.y, 0);
    if (!s || s.fwd > 4500 || s.y > H + 60) continue;
    const rx = d.r * s.scale, ry = rx * clamp((state.altFt * 0.3048) / Math.max(s.fwd, 1), 0.08, 0.42);
    if (rx < 5) continue;
    ctx.fillStyle = 'rgba(226,242,255,0.20)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, rx, ry, Math.sin(d.seed) * 0.3, 0, 6.283); ctx.fill();
  }
  // Pressure cracks: dark split with a bright refrozen core, sliding past below.
  for (const c of terrain.cracks) {
    const a = project(state, c.x, c.y, 0);
    const b = project(state, c.x + Math.cos(c.a) * c.len, c.y + Math.sin(c.a) * c.len, 0);
    if (!a || !b || a.fwd > 5500 || a.y > H + 60) continue;
    const mx = (a.x + b.x) / 2 + 16 * a.scale, my = (a.y + b.y) / 2;
    ctx.strokeStyle = 'rgba(6,18,38,' + clamp(0.75 - a.fwd / 10000, 0.12, 0.7) + ')';
    ctx.lineWidth = clamp(3.4 * c.w * a.scale, 1, 4.4);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mx, my); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,246,255,' + clamp(0.85 - a.fwd / 9000, 0.10, 0.8) + ')';
    ctx.lineWidth = clamp(1.7 * c.w * a.scale, 0.7, 2.4);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mx, my); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Pressure ridges: jagged rubble teeth with lit tops and shadowed bases.
  for (const r of terrain.rubble) {
    const teeth = 7;
    let prev = null;
    for (let k = 0; k <= teeth; k++) {
      const wx = r.x + Math.cos(r.a) * r.len * (k / teeth);
      const wy = r.y + Math.sin(r.a) * r.len * (k / teeth);
      const hgt = (k % 2 === 0 ? 5.5 : 1.6) * (0.7 + 0.5 * Math.abs(Math.sin(r.seed + k * 1.9)));
      const p = project(state, wx, wy, hgt);
      const base = project(state, wx, wy, 0);
      if (!p || !base || p.fwd > 5500) { prev = null; continue; }
      if (prev) {
        ctx.fillStyle = 'rgba(190,224,250,0.88)';
        ctx.beginPath();
        ctx.moveTo(prev.base.x, prev.base.y); ctx.lineTo(prev.p.x, prev.p.y);
        ctx.lineTo(p.x, p.y); ctx.lineTo(base.x, base.y);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(245,252,255,0.85)';
        ctx.lineWidth = clamp(1.6 * p.scale, 0.7, 2.2);
        ctx.beginPath(); ctx.moveTo(prev.p.x, prev.p.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      prev = { p, base };
    }
  }
  // Icebergs with lit faces, shadowed flanks and a contact shadow on the ice.
  const sorted = terrain.bergs.map(b => ({ b, p: project(state, b.x, b.y, 0) }))
    .filter(o => o.p && o.p.fwd < 7500).sort((m, n) => n.p.fwd - m.p.fwd);
  for (const { b, p } of sorted) {
    const w = b.s * 1.18 * p.scale, h = b.s * 0.5 * p.scale;
    if (w < 3 || p.y > H + 80) continue;
    ctx.fillStyle = 'rgba(5,16,34,0.4)';
    ctx.beginPath(); ctx.ellipse(p.x + w * 0.08, p.y + h * 0.10, w * 0.58, h * 0.22, 0, 0, 6.283); ctx.fill();
    const jag = k => Math.sin(b.seed * 4 + k * 2.7) * 0.07;
    ctx.fillStyle = '#d3e9fa';
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, p.y);
    ctx.lineTo(p.x - w * (0.30 + jag(1)), p.y - h * 0.95);
    ctx.lineTo(p.x + w * 0.04, p.y - h * 1.35);
    ctx.lineTo(p.x + w * (0.34 + jag(2)), p.y - h * 0.78);
    ctx.lineTo(p.x + w / 2, p.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(92,150,205,0.85)';
    ctx.beginPath();
    ctx.moveTo(p.x + w * 0.04, p.y - h * 1.35);
    ctx.lineTo(p.x + w * (0.34 + jag(2)), p.y - h * 0.78);
    ctx.lineTo(p.x + w / 2, p.y); ctx.lineTo(p.x + w * 0.10, p.y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = clamp(1.8 * p.scale, 0.7, 2.4);
    ctx.beginPath();
    ctx.moveTo(p.x - w * (0.30 + jag(1)), p.y - h * 0.95);
    ctx.lineTo(p.x + w * 0.04, p.y - h * 1.35);
    ctx.lineTo(p.x + w * (0.34 + jag(2)), p.y - h * 0.78);
    ctx.stroke();
  }
  // Distant station / village lights with warm halos.
  for (const v of terrain.village) {
    const p = project(state, v.x, v.y, 6);
    if (!p) continue;
    const flicker = 0.75 + 0.25 * Math.sin(t * 3 + v.warm * 20);
    const r = clamp(3.2 * p.scale, 1, 4);
    ctx.fillStyle = 'rgba(255,170,70,' + (0.28 * flicker) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,195,95,' + (0.5 * flicker) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.9, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,225,160,' + (0.95 * flicker) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, 6.283); ctx.fill();
  }
}
export function drawShip(ctx, state, t, searchlightLevel) {
  const p = project(state, -420, 60, 0);
  if (!p || p.fwd > 11000) return;
  const s = p.scale;
  const hullW = 565 * s, hullH = 64 * s;
  const deckY = p.y - hullH;
  // Broken ice and contact shadow around the trapped hull.
  ctx.fillStyle = 'rgba(4,14,30,0.45)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + hullH * 0.16, hullW * 0.56, hullH * 0.34, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(205,235,252,0.9)';
  for (let i = 0; i < 14; i++) {
    const cx = p.x - hullW * 0.52 + (i / 13) * hullW * 1.04;
    const cw = hullW * (0.05 + 0.035 * Math.abs(Math.sin(i * 2.6)));
    const ch = hullH * (0.16 + 0.22 * Math.abs(Math.sin(i * 1.7 + 1)));
    ctx.beginPath();
    ctx.moveTo(cx - cw / 2, p.y + hullH * 0.10);
    ctx.lineTo(cx - cw * 0.15, p.y + hullH * 0.10 - ch);
    ctx.lineTo(cx + cw * 0.3, p.y + hullH * 0.10 - ch * 0.55);
    ctx.lineTo(cx + cw / 2, p.y + hullH * 0.10);
    ctx.closePath(); ctx.fill();
  }
  // Searchlight beam sweeping the ice toward the ring: wide wash + bright core.
  const lamp = project(state, -420, 60, 62);
  const ring = project(state, 0, 0, 0);
  if (lamp && ring) {
    const sweep = Math.sin(t * 0.7) * 70 * s;
    for (const [half, alpha] of [[150, 0.30], [88, 0.55]]) {
      const beam = ctx.createLinearGradient(lamp.x, lamp.y, ring.x, ring.y);
      beam.addColorStop(0, 'rgba(255,242,195,' + (alpha + searchlightLevel * 0.06) + ')');
      beam.addColorStop(1, 'rgba(255,242,195,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y);
      ctx.lineTo(ring.x - half * s + sweep, ring.y + 6 * s);
      ctx.lineTo(ring.x + half * s + sweep, ring.y + 6 * s);
      ctx.closePath(); ctx.fill();
    }
    // Lit pool where the beam lands.
    const pool = ctx.createRadialGradient(ring.x + sweep, ring.y, 2, ring.x + sweep, ring.y, 130 * s + 14);
    pool.addColorStop(0, 'rgba(255,240,190,0.5)'); pool.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = pool;
    ctx.beginPath(); ctx.ellipse(ring.x + sweep, ring.y, 130 * s + 14, (130 * s + 14) * 0.30, 0, 0, 6.283); ctx.fill();
  }
  // Hull: raked bow to starboard, red boot-top, porthole row, deck edge light.
  const hullGrad = ctx.createLinearGradient(0, deckY, 0, p.y);
  hullGrad.addColorStop(0, '#1b2c47'); hullGrad.addColorStop(0.62, '#101d33'); hullGrad.addColorStop(1, '#0a1424');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(p.x - hullW * 0.50, p.y - hullH * 0.12);
  ctx.lineTo(p.x - hullW * 0.44, deckY);
  ctx.lineTo(p.x + hullW * 0.36, deckY);
  ctx.lineTo(p.x + hullW * 0.52, p.y - hullH * 0.42);
  ctx.lineTo(p.x + hullW * 0.45, p.y);
  ctx.lineTo(p.x - hullW * 0.42, p.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a33327';
  ctx.fillRect(p.x - hullW * 0.435, p.y - hullH * 0.34, hullW * 0.885, hullH * 0.30);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(p.x - hullW * 0.44, deckY, hullW * 0.80, Math.max(1.4, 3.2 * s));
  for (let i = 0; i < 13; i++) { // warm portholes along the hull
    const wx = p.x - hullW * 0.38 + i * hullW * 0.062;
    ctx.fillStyle = i % 4 === 3 ? 'rgba(140,170,200,0.7)' : 'rgba(255,210,120,0.98)';
    ctx.beginPath(); ctx.arc(wx, p.y - hullH * 0.62, Math.max(1.3, 3.6 * s), 0, 6.283); ctx.fill();
  }
  // Deck cargo: containers and crates aft, crane boom over the hold.
  const cargo = [['#2e7d6b', -0.40], ['#c96a2c', -0.315], ['#38618f', -0.23]];
  for (const [col, fx] of cargo) {
    ctx.fillStyle = col;
    ctx.fillRect(p.x + hullW * fx, deckY - hullH * 0.52, hullW * 0.078, hullH * 0.52);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(p.x + hullW * fx, deckY - hullH * 0.52, hullW * 0.078, Math.max(1.2, 2.6 * s));
  }
  ctx.strokeStyle = '#d7e6f5'; ctx.lineWidth = Math.max(1.2, 3 * s); ctx.lineCap = 'round';
  ctx.beginPath(); // crane: post + boom + hanging hook line
  ctx.moveTo(p.x + hullW * 0.20, deckY);
  ctx.lineTo(p.x + hullW * 0.20, deckY - hullH * 1.55);
  ctx.lineTo(p.x + hullW * 0.38, deckY - hullH * 1.95);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.8, 1.6 * s);
  ctx.beginPath();
  ctx.moveTo(p.x + hullW * 0.38, deckY - hullH * 1.95);
  ctx.lineTo(p.x + hullW * 0.38, deckY - hullH * 1.05);
  ctx.stroke();
  ctx.fillStyle = '#ffb84d';
  ctx.fillRect(p.x + hullW * 0.355, deckY - hullH * 1.05, hullW * 0.05, hullH * 0.34);
  // Superstructure: three lit tiers, bridge glass, funnel with smoke.
  const tiers = [
    { fx: -0.155, w: 0.30, h: 0.78 },
    { fx: -0.135, w: 0.26, h: 0.72 },
    { fx: -0.115, w: 0.22, h: 0.66 }
  ];
  let tierTop = deckY;
  tiers.forEach((tier, ti) => {
    const x0 = p.x + hullW * tier.fx, w = hullW * tier.w, h = hullH * tier.h;
    tierTop -= h;
    const tg = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    tg.addColorStop(0, '#f2f6fa'); tg.addColorStop(1, '#b9cbdd');
    ctx.fillStyle = tg; ctx.fillRect(x0, tierTop, w, h);
    ctx.fillStyle = '#22344f'; ctx.fillRect(x0, tierTop, w, Math.max(1.4, 3.4 * s));
    const cols = 6 - ti;
    for (let i = 0; i < cols; i++) {
      const wx = x0 + w * (0.10 + i * (0.80 / Math.max(cols - 1, 1)));
      ctx.fillStyle = ti === 2 ? 'rgba(160,225,255,0.98)' : 'rgba(255,205,110,0.98)';
      ctx.fillRect(wx - 3.4 * s, tierTop + h * 0.34, Math.max(1.8, 6.8 * s), Math.max(1.8, 7.5 * s));
    }
  });
  // Funnel with red band and a drifting smoke wisp.
  const funX = p.x + hullW * 0.035, funTop = deckY - hullH * 2.55;
  ctx.fillStyle = '#26374f'; ctx.fillRect(funX, funTop, hullW * 0.075, hullH * 1.5);
  ctx.fillStyle = '#c33d2e'; ctx.fillRect(funX, funTop, hullW * 0.075, hullH * 0.42);
  ctx.fillStyle = 'rgba(210,225,240,0.35)';
  for (let i = 0; i < 5; i++) {
    const drift = ((t * 0.35 + i * 0.22) % 1);
    ctx.beginPath();
    ctx.ellipse(funX + hullW * 0.04 + drift * hullW * 0.22, funTop - drift * hullH * 1.1,
      (7 + drift * 20) * s + 2, (4.5 + drift * 11) * s + 1.4, -0.3, 0, 6.283);
    ctx.fill();
  }
  // Orange lifeboat on davits beside the superstructure.
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.ellipse(p.x + hullW * 0.165, deckY - hullH * 0.78, hullW * 0.052, hullH * 0.20, 0, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(p.x + hullW * 0.165 - hullW * 0.04, deckY - hullH * 0.92, hullW * 0.08, Math.max(1.4, 3 * s));
  // Masts with cross-trees, rigging and navigation lights.
  const mastTops = [];
  for (const [fx, mh] of [[-0.415, 2.5], [-0.02, 3.35], [0.315, 2.7]]) {
    const mx = p.x + hullW * fx, top = deckY - hullH * mh;
    mastTops.push({ x: mx, y: top });
    ctx.strokeStyle = '#e3eef8'; ctx.lineWidth = Math.max(1.2, 3 * s);
    ctx.beginPath(); ctx.moveTo(mx, deckY); ctx.lineTo(mx, top); ctx.stroke();
    ctx.lineWidth = Math.max(0.9, 2 * s);
    for (const fy of [0.55, 0.8]) {
      const cy = deckY - hullH * mh * fy, arm = hullW * 0.045 * (1.15 - fy);
      ctx.beginPath(); ctx.moveTo(mx - arm, cy); ctx.lineTo(mx + arm, cy); ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(215,235,250,0.55)'; ctx.lineWidth = Math.max(0.7, 1.3 * s);
  ctx.beginPath();
  ctx.moveTo(mastTops[0].x, mastTops[0].y); ctx.lineTo(mastTops[1].x, mastTops[1].y);
  ctx.lineTo(mastTops[2].x, mastTops[2].y);
  ctx.moveTo(mastTops[0].x, mastTops[0].y); ctx.lineTo(p.x - hullW * 0.50, deckY);
  ctx.moveTo(mastTops[2].x, mastTops[2].y); ctx.lineTo(p.x + hullW * 0.50, deckY - hullH * 0.3);
  ctx.stroke();
  // Festoon deck lights strung between the masts.
  for (let seg = 0; seg < 2; seg++) {
    const a = mastTops[seg], b = mastTops[seg + 1];
    for (let i = 1; i < 9; i++) {
      const u = i / 9;
      const x = lerp(a.x, b.x, u), y = lerp(a.y, b.y, u) + Math.sin(u * Math.PI) * hullH * 0.42;
      const tw = 0.75 + 0.25 * Math.sin(t * 4 + i * 1.7 + seg * 3);
      ctx.fillStyle = 'rgba(255,205,110,' + tw.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, Math.max(1.4, 3.4 * s), 0, 6.283); ctx.fill();
    }
  }
  const navLights = [['#ff5252', mastTops[0]], ['#ffffff', mastTops[1]], ['#51ff9e', mastTops[2]]];
  for (const [col, m] of navLights) {
    const halo = ctx.createRadialGradient(m.x, m.y, 0.4, m.x, m.y, 15 * s + 5);
    halo.addColorStop(0, col); halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55; ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(m.x, m.y, 15 * s + 5, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(m.x, m.y, Math.max(1.8, 4.2 * s), 0, 6.283); ctx.fill();
  }
  // Rescue camp on the ice beside the ship: lit tents and a lamp post.
  for (const [fx, col] of [[-0.60, '#ff8c42'], [-0.52, '#ffd23e'], [0.58, '#ff8c42']]) {
    const tx = p.x + hullW * fx, tw = hullW * 0.075, th = hullH * 0.52;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(tx - tw / 2, p.y + hullH * 0.06); ctx.lineTo(tx, p.y + hullH * 0.06 - th);
    ctx.lineTo(tx + tw / 2, p.y + hullH * 0.06); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.95)';
    ctx.beginPath();
    ctx.moveTo(tx - tw * 0.14, p.y + hullH * 0.06); ctx.lineTo(tx, p.y + hullH * 0.06 - th * 0.55);
    ctx.lineTo(tx + tw * 0.14, p.y + hullH * 0.06); ctx.closePath(); ctx.fill();
  }
  if (lamp) {
    const glow = ctx.createRadialGradient(lamp.x, lamp.y, 1, lamp.x, lamp.y, 46 * s + 10);
    glow.addColorStop(0, 'rgba(255,248,205,0.98)'); glow.addColorStop(1, 'rgba(255,248,205,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lamp.x, lamp.y, 46 * s + 10, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(2.2, 5.5 * s), 0, 6.283); ctx.fill();
  }
}
export function drawTargetRing(ctx, state, t, ringM, active) {
  const c = project(state, 0, 0, 0);
  if (!c) return;
  const pulse = 1 + Math.sin(t * 3.2) * 0.05;
  const rx = ringM * c.scale * pulse, ry = rx * clamp((state.altFt * 0.3048) / Math.max(c.fwd, 1), 0.16, 0.62);
  ctx.save();
  ctx.strokeStyle = active ? '#51ff9e' : 'rgba(140,170,200,0.7)';
  ctx.lineWidth = clamp(5 * c.scale, 1.6, 6);
  ctx.shadowColor = active ? '#51ff9e' : 'transparent'; ctx.shadowBlur = active ? 16 : 0;
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, 6.283); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,120,0.9)'; ctx.lineWidth = clamp(2.6 * c.scale, 1, 3.4);
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 0.55, ry * 0.55, 0, 0, 6.283); ctx.stroke();
  ctx.restore();
  // Flare pots around the ring.
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * 6.283 + t * 0.05;
    const p = project(state, Math.cos(a) * ringM, Math.sin(a) * ringM, 0);
    if (!p) continue;
    const flick = 0.8 + 0.2 * Math.sin(t * 11 + i * 2.4);
    ctx.fillStyle = 'rgba(255,150,50,' + flick + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(4.5 * p.scale, 1.2, 5), 0, 6.283); ctx.fill();
  }
  // Beacon light pillar so the ring reads at any distance.
  const top = project(state, 0, 0, 260);
  if (top && active) {
    const g = ctx.createLinearGradient(0, top.y, 0, c.y);
    g.addColorStop(0, 'rgba(81,255,158,0)'); g.addColorStop(1, 'rgba(81,255,158,0.4)');
    ctx.fillStyle = g;
    ctx.fillRect(c.x - clamp(7 * c.scale, 1.5, 8), top.y, clamp(14 * c.scale, 3, 16), c.y - top.y);
  }
}
export const RUNWAY = { thresholdY: 1050, farY: 2500, halfWidth: 55 };
// One flare pot: hot core, big warm halo. The minimum sizes are what make the
// flare lines read at cover distance and at thumbnail size.
function flarePot(ctx, p, t, seed, lightLevel) {
  const flick = 0.84 + 0.16 * Math.sin(t * 9 + seed);
  const r = clamp((5.2 + lightLevel * 1.2) * p.scale, 2.0, 7);
  ctx.fillStyle = 'rgba(255,140,45,' + (0.30 * flick) + ')';
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.3, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(255,175,70,' + (0.55 * flick) + ')';
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.9, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#ffe3a1'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.58, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.26, 0, 6.283); ctx.fill();
}
function quad(ctx, a, b, c, d) {
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath(); ctx.fill();
}
export function drawRunway(ctx, state, t, lightLevel) {
  // The strip is drawn on a gentle rise (visual only; physics stays flat) so
  // its converging trapezoid keeps real height on screen from kilometres out
  // instead of collapsing into a sliver behind the drop ring.
  const ramp = y => clamp((y - RUNWAY.thresholdY) / (RUNWAY.farY - RUNWAY.thresholdY), 0, 1) * 72;
  const proj = (x, y) => project(state, x, y, ramp(y));
  // Plowed apron wider than the landing strip itself: cleared snow reads as a
  // bright converging trapezoid against the dark sea even from kilometres out.
  const apronHalf = 138;
  const apron = [
    proj(-apronHalf, RUNWAY.thresholdY - 30),
    proj(apronHalf, RUNWAY.thresholdY - 30),
    proj(apronHalf, RUNWAY.farY + 60),
    proj(-apronHalf, RUNWAY.farY + 60)
  ];
  if (apron.some(c => !c)) return;
  const ag = ctx.createLinearGradient(0, apron[2].y, 0, apron[0].y);
  ag.addColorStop(0, '#c3dff2'); ag.addColorStop(1, '#f4faff');
  ctx.fillStyle = ag; quad(ctx, apron[0], apron[1], apron[2], apron[3]);
  // Snow berms thrown up along both apron edges.
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(apron[0].x, apron[0].y); ctx.lineTo(apron[3].x, apron[3].y);
  ctx.moveTo(apron[1].x, apron[1].y); ctx.lineTo(apron[2].x, apron[2].y);
  ctx.stroke();
  // Packed-ice strip inside the apron, darker so the markings carry.
  const strip = [
    proj(-RUNWAY.halfWidth, RUNWAY.thresholdY),
    proj(RUNWAY.halfWidth, RUNWAY.thresholdY),
    proj(RUNWAY.halfWidth, RUNWAY.farY),
    proj(-RUNWAY.halfWidth, RUNWAY.farY)
  ];
  if (strip.some(c => !c)) return;
  const sg = ctx.createLinearGradient(0, strip[2].y, 0, strip[0].y);
  sg.addColorStop(0, '#40688f'); sg.addColorStop(1, '#6d97bc');
  ctx.fillStyle = sg; quad(ctx, strip[0], strip[1], strip[2], strip[3]);
  // Plow lines running the length of the apron give the strip its depth.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.8;
  for (const lx of [-108, -76, 76, 108]) {
    const a = proj(lx, RUNWAY.thresholdY - 20);
    const b = proj(lx, RUNWAY.farY + 50);
    if (!a || !b) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Warm light wash over the whole strip from the flare line.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const wash = ctx.createLinearGradient(0, strip[2].y, 0, strip[0].y);
  wash.addColorStop(0, 'rgba(255,170,70,0.10)'); wash.addColorStop(1, 'rgba(255,170,70,0.30)');
  ctx.fillStyle = wash; quad(ctx, apron[0], apron[1], apron[2], apron[3]);
  ctx.restore();
  // Centreline dashes, fat and bright.
  ctx.fillStyle = '#ffffff';
  for (let y = RUNWAY.thresholdY + 70; y < RUNWAY.farY - 40; y += 135) {
    const a = proj(-4.2, y), b = proj(4.2, y);
    const c2 = proj(4.2, y + 68), d = proj(-4.2, y + 68);
    if (!a || !b || !c2 || !d) continue;
    quad(ctx, a, b, c2, d);
  }
  // Threshold piano keys + touchdown-zone marks.
  for (let i = -3; i <= 3; i++) {
    const a = proj(i * 11 - 3.6, RUNWAY.thresholdY + 16);
    const b = proj(i * 11 + 3.6, RUNWAY.thresholdY + 16);
    const c2 = proj(i * 11 + 3.6, RUNWAY.thresholdY + 118);
    const d = proj(i * 11 - 3.6, RUNWAY.thresholdY + 118);
    if (!a || !b || !c2 || !d) continue;
    quad(ctx, a, b, c2, d);
  }
  for (const side of [-1, 1]) {
    for (const y of [RUNWAY.thresholdY + 300, RUNWAY.thresholdY + 470]) {
      const a = proj(side * 22 - 4, y), b = proj(side * 22 + 4, y);
      const c2 = proj(side * 22 + 4, y + 90), d = proj(side * 22 - 4, y + 90);
      if (!a || !b || !c2 || !d) continue;
      quad(ctx, a, b, c2, d);
    }
  }
  // Continuous edge-light lines converging to the far end.
  for (const [lw, style] of [[7, 'rgba(255,160,60,0.30)'], [2.6, 'rgba(255,215,140,0.95)']]) {
    ctx.strokeStyle = style; ctx.lineWidth = lw;
    for (const side of [-1, 1]) {
      const a = proj(side * (RUNWAY.halfWidth + 9), RUNWAY.thresholdY - 30);
      const b = proj(side * (RUNWAY.halfWidth + 9), RUNWAY.farY + 40);
      if (!a || !b) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // Flare pots along both edges of the strip.
  for (let y = RUNWAY.thresholdY - 30; y <= RUNWAY.farY + 40; y += 115) {
    for (const side of [-1, 1]) {
      const p = proj(side * (RUNWAY.halfWidth + 9), y);
      if (p) flarePot(ctx, p, t, y * 0.05 + side * 2, lightLevel);
    }
  }
  // The flare-lit approach lane: twin pot lines running from just past the
  // drop ring up to the threshold, so the eye is led ring -> lane -> strip.
  for (let y = 500; y < RUNWAY.thresholdY - 60; y += 110) {
    for (const side of [-1, 1]) {
      const p = proj(side * 100, y);
      if (p) flarePot(ctx, p, t, y * 0.04 + side * 5, lightLevel);
    }
  }
  ctx.strokeStyle = 'rgba(255,190,100,0.42)'; ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    const a = proj(side * 100, 500);
    const b = proj(side * (RUNWAY.halfWidth + 9), RUNWAY.thresholdY - 30);
    if (!a || !b) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Sequenced approach strobes + crossbarrettes on the centreline extension.
  for (let i = 0; i < 9; i++) {
    const y = RUNWAY.thresholdY - 720 + i * 88;
    const p = proj(0, y);
    if (!p) continue;
    const flash = Math.pow(0.5 + 0.5 * Math.sin(t * 7 - i * 0.9), 3);
    const r = clamp((3.6 + flash * 5.5) * p.scale, 1.8, 7.5);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.22 + flash * 0.4) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + flash * 0.5) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.8, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.52, 0, 6.283); ctx.fill();
    if (i % 3 === 1) { // crossbarrette of five white lamps
      for (let k = -2; k <= 2; k++) {
        if (k === 0) continue;
        const q = proj(k * 17, y);
        if (!q) continue;
        const qr = clamp(3.4 * q.scale, 1.6, 5);
        ctx.fillStyle = 'rgba(255,250,230,0.35)';
        ctx.beginPath(); ctx.arc(q.x, q.y, qr * 3.2, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(255,250,230,0.65)';
        ctx.beginPath(); ctx.arc(q.x, q.y, qr * 1.7, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(q.x, q.y, qr * 0.5, 0, 6.283); ctx.fill();
      }
    }
  }
  // Green threshold lights and red far-end lights.
  for (let i = -2; i <= 2; i++) {
    const p = proj(i * 27, RUNWAY.thresholdY - 12);
    if (!p) continue;
    const r = clamp(4.4 * p.scale, 1.6, 6);
    ctx.fillStyle = 'rgba(81,255,158,0.32)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(81,255,158,0.65)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.9, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#baffd9'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.5, 0, 6.283); ctx.fill();
  }
  for (let i = -3; i <= 3; i++) {
    const p = proj(i * 17, RUNWAY.farY + 34);
    if (!p) continue;
    const r = clamp(4 * p.scale, 1.8, 6);
    ctx.fillStyle = 'rgba(255,82,82,0.32)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,82,82,0.65)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.9, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ffd2d2'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.5, 0, 6.283); ctx.fill();
  }
  // PAPI-style approach lights beside the threshold, with halos.
  for (let i = 0; i < 4; i++) {
    const p = proj(-RUNWAY.halfWidth - 30 - i * 11, RUNWAY.thresholdY + 30);
    if (!p) continue;
    const col = i < 2 ? '255,82,82' : '255,255,255';
    const r = clamp(4.4 * p.scale, 2, 6);
    ctx.fillStyle = 'rgba(' + col + ',0.32)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(' + col + ',0.65)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.9, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.48, 0, 6.283); ctx.fill();
  }
}
