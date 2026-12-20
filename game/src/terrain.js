// Frozen sea, mountain layers, icebergs, station lights, ship, target ring and ice runway.
import { makeRng, clamp, lerp } from './config.js';

export function makeTerrain(seed) {
  const rng = makeRng(seed * 104729 + 17);
  const ridges = [];
  for (let layer = 0; layer < 3; layer++) {
    const pts = [];
    for (let i = 0; i <= 64; i++) pts.push(0.25 + rng() * 0.75);
    ridges.push(pts);
  }
  const bergs = [];
  for (let i = 0; i < 46; i++) bergs.push({ x: (rng() - 0.5) * 9000, y: rng() * 9000 - 2500, s: 34 + rng() * 130, seed: rng() * 10 });
  const cracks = [];
  for (let i = 0; i < 90; i++) cracks.push({ x: (rng() - 0.5) * 7000, y: rng() * 9000 - 2500, a: rng() * 6.28, len: 120 + rng() * 420 });
  const village = [];
  for (let i = 0; i < 26; i++) village.push({ x: 1500 + (rng() - 0.5) * 700, y: 2600 + (rng() - 0.5) * 500, warm: rng() });
  return { ridges, bergs, cracks, village };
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
export function drawMountains(ctx, W, horizonY, terrain, headingDeg, whiteout) {
  const layers = [
    { base: horizonY - 6, height: 118, col: '#274a75', snow: '#cfe8ff', par: 0.55 },
    { base: horizonY - 2, height: 88, col: '#1a3560', snow: '#a9d2f5', par: 0.9 },
    { base: horizonY + 2, height: 58, col: '#10244a', snow: '#8fc0ea', par: 1.35 }
  ];
  layers.forEach((L, li) => {
    const pts = terrain.ridges[li];
    const shift = (headingDeg / 360) * W * L.par;
    ctx.beginPath(); ctx.moveTo(-40, L.base + 4);
    for (let x = -40; x <= W + 40; x += 20) {
      const u = ((x + shift) / W * 64) % 64;
      const i0 = Math.floor(u), frac = u - i0;
      const v = lerp(pts[i0 % 65], pts[(i0 + 1) % 65], frac);
      ctx.lineTo(x, L.base - v * L.height);
    }
    ctx.lineTo(W + 40, L.base + 4); ctx.closePath();
    ctx.fillStyle = L.col; ctx.globalAlpha = clamp(1 - whiteout * 0.8, 0.15, 1); ctx.fill(); ctx.globalAlpha = 1;
    // Snow glints along the ridge line.
    ctx.strokeStyle = L.snow; ctx.globalAlpha = 0.5 * clamp(1 - whiteout, 0.1, 1); ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = -40; x <= W + 40; x += 20) {
      const u = ((x + shift) / W * 64) % 64;
      const i0 = Math.floor(u), frac = u - i0;
      const v = lerp(pts[i0 % 65], pts[(i0 + 1) % 65], frac);
      const y = L.base - v * L.height;
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.globalAlpha = 1;
  });
}
export function drawSea(ctx, W, H, state, terrain, t) {
  const horizonY = state.horizonY;
  const g = ctx.createLinearGradient(0, horizonY, 0, H);
  g.addColorStop(0, '#5d8fbc'); g.addColorStop(0.25, '#3a6494'); g.addColorStop(0.7, '#22466e'); g.addColorStop(1, '#142c4c');
  ctx.fillStyle = g; ctx.fillRect(0, horizonY, W, H - horizonY);
  // Moon glitter path on the ice.
  const glitter = ctx.createLinearGradient(0, horizonY, 0, H);
  glitter.addColorStop(0, 'rgba(220,240,255,0.35)'); glitter.addColorStop(1, 'rgba(220,240,255,0)');
  ctx.fillStyle = glitter;
  ctx.beginPath();
  ctx.moveTo(W * 0.80, horizonY); ctx.lineTo(W * 0.875, horizonY); ctx.lineTo(W * 0.98, H); ctx.lineTo(W * 0.66, H);
  ctx.closePath(); ctx.fill();
  // Pressure cracks sliding past below.
  ctx.lineWidth = 1.4;
  for (const c of terrain.cracks) {
    const a = project(state, c.x, c.y, 0);
    const b = project(state, c.x + Math.cos(c.a) * c.len, c.y + Math.sin(c.a) * c.len, 0);
    if (!a || !b || a.y > H + 60) continue;
    ctx.strokeStyle = 'rgba(210,240,255,' + clamp(0.55 - a.fwd / 9000, 0.05, 0.5) + ')';
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    ctx.lineTo((a.x + b.x) / 2 + 14 * a.scale, (a.y + b.y) / 2); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Icebergs with lit faces.
  const sorted = terrain.bergs.map(b => ({ b, p: project(state, b.x, b.y, 0) }))
    .filter(o => o.p && o.p.fwd < 9000).sort((m, n) => n.p.fwd - m.p.fwd);
  for (const { b, p } of sorted) {
    const w = b.s * p.scale, h = b.s * 0.42 * p.scale;
    if (w < 3 || p.y > H + 80) continue;
    ctx.fillStyle = '#c4def5';
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x - w * 0.28, p.y - h); ctx.lineTo(p.x + w * 0.05, p.y - h * 1.25);
    ctx.lineTo(p.x + w * 0.34, p.y - h * 0.7); ctx.lineTo(p.x + w / 2, p.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(110,165,215,0.75)';
    ctx.beginPath();
    ctx.moveTo(p.x + w * 0.05, p.y - h * 1.25); ctx.lineTo(p.x + w * 0.34, p.y - h * 0.7);
    ctx.lineTo(p.x + w / 2, p.y); ctx.lineTo(p.x + w * 0.08, p.y); ctx.closePath(); ctx.fill();
  }
  // Distant station / village lights.
  for (const v of terrain.village) {
    const p = project(state, v.x, v.y, 6);
    if (!p) continue;
    const flicker = 0.75 + 0.25 * Math.sin(t * 3 + v.warm * 20);
    ctx.fillStyle = 'rgba(255,190,90,' + (0.85 * flicker) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(2.6 * p.scale, 0.8, 3.2), 0, 6.283); ctx.fill();
  }
}
export function drawShip(ctx, state, t, searchlightLevel) {
  const p = project(state, -420, 60, 0);
  if (!p || p.fwd > 11000) return;
  const s = p.scale;
  const hullW = 390 * s, hullH = 48 * s;
  // Searchlight beam sweeping the ice toward the ring.
  const lamp = project(state, -420, 60, 42);
  const ring = project(state, 0, 0, 0);
  if (lamp && ring) {
    const sweep = Math.sin(t * 0.7) * 60 * s;
    const beam = ctx.createLinearGradient(lamp.x, lamp.y, ring.x, ring.y);
    beam.addColorStop(0, 'rgba(255,240,190,' + (0.65 + searchlightLevel * 0.1) + ')');
    beam.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y);
    ctx.lineTo(ring.x - 90 * s + sweep, ring.y); ctx.lineTo(ring.x + 90 * s + sweep, ring.y);
    ctx.closePath(); ctx.fill();
  }
  // Hull, superstructure, funnel, masts and deck lights.
  ctx.fillStyle = '#101c30';
  ctx.beginPath();
  ctx.moveTo(p.x - hullW / 2, p.y); ctx.lineTo(p.x - hullW * 0.42, p.y - hullH);
  ctx.lineTo(p.x + hullW * 0.4, p.y - hullH); ctx.lineTo(p.x + hullW / 2, p.y - hullH * 0.35);
  ctx.lineTo(p.x + hullW * 0.44, p.y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8c2f2f'; ctx.fillRect(p.x - hullW * 0.42, p.y - hullH * 0.32, hullW * 0.86, hullH * 0.3);
  ctx.fillStyle = '#e8eef4';
  ctx.fillRect(p.x - hullW * 0.30, p.y - hullH * 2.1, hullW * 0.24, hullH * 1.15);
  ctx.fillStyle = '#22344f'; ctx.fillRect(p.x - hullW * 0.30, p.y - hullH * 2.1, hullW * 0.24, hullH * 0.3);
  ctx.fillStyle = '#c33d2e'; ctx.fillRect(p.x - hullW * 0.02, p.y - hullH * 2.0, hullW * 0.07, hullH * 1.05);
  ctx.strokeStyle = '#d7e6f5'; ctx.lineWidth = Math.max(1, 2.4 * s);
  for (const mx of [-0.38, 0.18, 0.36]) {
    ctx.beginPath(); ctx.moveTo(p.x + hullW * mx, p.y - hullH);
    ctx.lineTo(p.x + hullW * mx, p.y - hullH * 2.9); ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const wx = p.x - hullW * 0.27 + i * hullW * 0.026;
    ctx.fillStyle = 'rgba(255,205,110,0.95)';
    ctx.fillRect(wx, p.y - hullH * 1.72, Math.max(1.5, 5 * s), Math.max(1.5, 5 * s));
  }
  if (lamp) {
    const glow = ctx.createRadialGradient(lamp.x, lamp.y, 1, lamp.x, lamp.y, 34 * s + 8);
    glow.addColorStop(0, 'rgba(255,246,200,0.95)'); glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lamp.x, lamp.y, 34 * s + 8, 0, 6.283); ctx.fill();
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
export function drawRunway(ctx, state, t, lightLevel) {
  const corners = [
    project(state, -RUNWAY.halfWidth, RUNWAY.thresholdY, 0),
    project(state, RUNWAY.halfWidth, RUNWAY.thresholdY, 0),
    project(state, RUNWAY.halfWidth, RUNWAY.farY, 0),
    project(state, -RUNWAY.halfWidth, RUNWAY.farY, 0)
  ];
  if (corners.some(c => !c)) return;
  ctx.beginPath();
  corners.forEach((c, i) => i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y));
  ctx.closePath();
  const g = ctx.createLinearGradient(0, corners[2].y, 0, corners[0].y);
  g.addColorStop(0, '#b9dcf7'); g.addColorStop(1, '#eef8ff');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  // Centreline dashes.
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  for (let y = RUNWAY.thresholdY + 60; y < RUNWAY.farY - 40; y += 130) {
    const a = project(state, -2.2, y, 0), b = project(state, 2.2, y, 0);
    const c2 = project(state, 2.2, y + 62, 0), d = project(state, -2.2, y + 62, 0);
    if (!a || !b || !c2 || !d) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
  }
  // Threshold bars.
  ctx.fillStyle = '#ffffff';
  for (let i = -3; i <= 3; i++) {
    const a = project(state, i * 8 - 2.4, RUNWAY.thresholdY + 14, 0);
    const b = project(state, i * 8 + 2.4, RUNWAY.thresholdY + 14, 0);
    const c2 = project(state, i * 8 + 2.4, RUNWAY.thresholdY + 92, 0);
    const d = project(state, i * 8 - 2.4, RUNWAY.thresholdY + 92, 0);
    if (!a || !b || !c2 || !d) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
  }
  // Flare pots + edge lights both sides, brighter with the searchlight upgrade.
  for (let y = RUNWAY.thresholdY; y <= RUNWAY.farY; y += 150) {
    for (const side of [-1, 1]) {
      const p = project(state, side * (RUNWAY.halfWidth + 7), y, 0);
      if (!p) continue;
      const flick = 0.82 + 0.18 * Math.sin(t * 9 + y * 0.05 + side);
      const r = clamp((4.6 + lightLevel * 1.1) * p.scale, 1.3, 6.5);
      const glow = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, r * 3.4);
      glow.addColorStop(0, 'rgba(255,180,70,' + (0.85 * flick) + ')');
      glow.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#ffd88a'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, 6.283); ctx.fill();
    }
  }
  // Sequenced approach strobes on the centreline extension, racing toward the threshold.
  for (let i = 0; i < 9; i++) {
    const y = RUNWAY.thresholdY - 720 + i * 88;
    const p = project(state, 0, y, 0);
    if (!p) continue;
    const flash = Math.pow(0.5 + 0.5 * Math.sin(t * 7 - i * 0.9), 3);
    const r = clamp((3 + flash * 5) * p.scale, 1.2, 7);
    const glow = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, r * 3.6);
    glow.addColorStop(0, 'rgba(255,255,255,' + (0.35 + flash * 0.6) + ')');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.5, 0, 6.283); ctx.fill();
  }
  // PAPI-style approach lights beside the threshold.
  for (let i = 0; i < 4; i++) {
    const p = project(state, -RUNWAY.halfWidth - 26 - i * 9, RUNWAY.thresholdY + 30, 1.5);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ff5252' : '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3.6 * p.scale, 1.2, 4.5), 0, 6.283); ctx.fill();
  }
}
