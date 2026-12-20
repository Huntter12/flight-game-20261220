// Cockpit frame, frosted canopy, glareshield, panel, yoke and throttle quadrant.
import { clamp, makeRng } from './config.js';
import { drawAttitude, drawAirspeed, drawAltimeter, drawHSI, drawVSI, drawBarGauge, drawWarningLamp } from './instruments.js';
import { stallSpeedKt } from './physics.js';

export const PANEL_TOP = 322;
export function drawCanopyFrame(ctx, W, H, icing, t) {
  // Windscreen pillars and header rail.
  const pillar = ctx.createLinearGradient(0, 0, 90, 0);
  pillar.addColorStop(0, '#11141b'); pillar.addColorStop(0.75, '#2a2f3a'); pillar.addColorStop(1, 'rgba(42,47,58,0)');
  ctx.fillStyle = pillar;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(96, 0); ctx.lineTo(150, PANEL_TOP + 30); ctx.lineTo(0, PANEL_TOP + 60);
  ctx.closePath(); ctx.fill();
  const pillarR = ctx.createLinearGradient(W, 0, W - 90, 0);
  pillarR.addColorStop(0, '#11141b'); pillarR.addColorStop(0.75, '#2a2f3a'); pillarR.addColorStop(1, 'rgba(42,47,58,0)');
  ctx.fillStyle = pillarR;
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 96, 0); ctx.lineTo(W - 150, PANEL_TOP + 30); ctx.lineTo(W, PANEL_TOP + 60);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#161a22'; ctx.fillRect(0, 0, W, 17);
  ctx.fillStyle = '#2a2f3a'; ctx.fillRect(0, 17, W, 3);
  // Centre post is deliberately slim so the runway/target stays unobstructed.
  ctx.fillStyle = 'rgba(22,26,34,0.92)'; ctx.fillRect(W / 2 - 4, 0, 8, 58);
  drawFrost(ctx, W, H, icing);
}
function drawFrost(ctx, W, H, icing) {
  if (icing < 0.04) return;
  const rng = makeRng(4242);
  const reach = icing * 330;
  ctx.save();
  for (let i = 0; i < 260; i++) {
    const edge = rng();
    let x, y;
    const d = Math.pow(rng(), 1.7) * reach;
    if (edge < 0.38) { x = d; y = rng() * PANEL_TOP; }
    else if (edge < 0.76) { x = W - d; y = rng() * PANEL_TOP; }
    else { x = rng() * W; y = d * 0.55; }
    const r = 4 + rng() * 26 * icing + 3;
    const g = ctx.createRadialGradient(x, y, 0.5, x, y, r);
    g.addColorStop(0, 'rgba(235,248,255,' + (0.5 * icing) + ')');
    g.addColorStop(1, 'rgba(235,248,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  }
  // Fern-like frost crystals along the lower windscreen edge.
  ctx.strokeStyle = 'rgba(230,246,255,' + (0.65 * icing) + ')'; ctx.lineWidth = 1.3;
  for (let i = 0; i < 42; i++) {
    const x = (i / 41) * W + Math.sin(i * 7.3) * 9;
    const len = icing * (26 + (i % 5) * 11);
    ctx.beginPath(); ctx.moveTo(x, PANEL_TOP + 6); ctx.lineTo(x + Math.sin(i * 3.1) * 12, PANEL_TOP + 6 - len);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, PANEL_TOP + 6 - len * 0.55);
    ctx.lineTo(x - 9, PANEL_TOP + 6 - len * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, PANEL_TOP + 6 - len * 0.55);
    ctx.lineTo(x + 9, PANEL_TOP + 6 - len * 0.8); ctx.stroke();
  }
  ctx.restore();
}
export function drawPanel(ctx, W, H, state, mission, drop, info, t) {
  // Glareshield with warm under-glow.
  const shield = ctx.createLinearGradient(0, PANEL_TOP - 16, 0, PANEL_TOP + 26);
  shield.addColorStop(0, '#2e333f'); shield.addColorStop(0.5, '#191d26'); shield.addColorStop(1, '#0e1118');
  ctx.fillStyle = shield;
  ctx.beginPath();
  ctx.moveTo(0, PANEL_TOP + 34); ctx.quadraticCurveTo(W / 2, PANEL_TOP - 34, W, PANEL_TOP + 34);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  const glow = ctx.createLinearGradient(0, PANEL_TOP, 0, H);
  glow.addColorStop(0, 'rgba(255,170,70,0.20)'); glow.addColorStop(1, 'rgba(255,140,50,0.02)');
  ctx.fillStyle = glow; ctx.fillRect(0, PANEL_TOP + 6, W, H - PANEL_TOP);
  ctx.strokeStyle = 'rgba(255,184,77,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, PANEL_TOP + 34);
  ctx.quadraticCurveTo(W / 2, PANEL_TOP - 34, W, PANEL_TOP + 34); ctx.stroke();
  // Panel plate sections.
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.fillRect(28, PANEL_TOP + 26, 560, H - PANEL_TOP - 38);
  ctx.fillRect(612, PANEL_TOP + 26, 300, H - PANEL_TOP - 38);
  ctx.fillRect(936, PANEL_TOP + 26, 316, H - PANEL_TOP - 38);
  ctx.strokeStyle = 'rgba(140,155,180,0.35)'; ctx.lineWidth = 1.4;
  ctx.strokeRect(28, PANEL_TOP + 26, 560, H - PANEL_TOP - 38);
  ctx.strokeRect(612, PANEL_TOP + 26, 300, H - PANEL_TOP - 38);
  ctx.strokeRect(936, PANEL_TOP + 26, 316, H - PANEL_TOP - 38);
  const cy = PANEL_TOP + 84, r = 54;
  drawAirspeed(ctx, 112, cy, r, state.speedKt, stallSpeedKt(state, mission));
  drawAttitude(ctx, 248, cy, r + 4, state.pitch, state.roll);
  drawAltimeter(ctx, 384, cy, r, state.altFt);
  drawVSI(ctx, 508, cy, r - 8, state.vsiFpm);
  const bearing = state.phase === 'drop' ? info.bearing : info.runwayBearing;
  drawHSI(ctx, 688, cy, r + 2, state.heading, bearing, state.phase);
  drawRadioStack(ctx, 792, PANEL_TOP + 40, state, mission, drop, info, t);
  drawRightPanel(ctx, 952, PANEL_TOP + 34, state, mission, drop, t);
  drawYoke(ctx, 316, H + 64, state.roll, state.pitch);
  drawThrottleQuadrant(ctx, 908, H - 16, state.throttle, state.flaps, state.skis);
}
function drawRadioStack(ctx, x, y, state, mission, drop, info, t) {
  ctx.fillStyle = '#0b0f16'; ctx.fillRect(x, y, 94, 104);
  ctx.strokeStyle = '#454d5e'; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, 94, 104);
  ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('BEACON', x + 8, y + 19);
  ctx.fillStyle = '#51ff9e'; ctx.font = 'bold 21px system-ui, sans-serif';
  const dist = state.phase === 'drop' ? info.distM : info.runwayDistM;
  ctx.fillText((dist / 1000).toFixed(1) + ' km', x + 8, y + 44);
  ctx.fillStyle = '#9fc3dd'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(state.phase === 'drop' ? 'TO RING' : 'TO STRIP', x + 8, y + 62);
  // Signal bars pulse faster as the beacon nears.
  const bars = clamp(Math.round(6 - dist / 1400), 1, 6);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i < bars ? '#51ff9e' : '#24303f';
    ctx.fillRect(x + 8 + i * 14, y + 92 - i * 4, 9, 12 + i * 4);
  }
  ctx.fillStyle = '#ffd88a'; ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('CH 121.50', x + 8, y + 100);
}
function drawRightPanel(ctx, x, y, state, mission, drop, t) {
  drawBarGauge(ctx, x, y + 14, 132, 16, state.fuel / 100, 'FUEL', '#ffb84d', 0.16);
  drawBarGauge(ctx, x + 152, y + 14, 132, 16, state.hull / state.maxHull, 'HULL', '#51c8ff', 0.3);
  drawBarGauge(ctx, x, y + 46, 132, 16, state.icing, 'WING ICE', '#bfe6ff', 2);
  drawBarGauge(ctx, x + 152, y + 46, 132, 16, state.throttle, 'THROTTLE', '#ffb84d', -1);
  const lamps = [
    ['STALL', state.stalled, '#ff5252'],
    ['ICE!', state.icing > 0.45, '#7fd4ff'],
    ['LOW FUEL', state.fuel < 16, '#ffb84d'],
    ['FLAPS', state.flaps, '#51ff9e'],
    ['SKIS', state.skis, '#51ff9e'],
    [state.phase === 'drop' ? 'DROP' : 'LAND', true, '#51ff9e']
  ];
  lamps.forEach((lamp, i) => {
    drawWarningLamp(ctx, x + (i % 3) * 97, y + 72 + Math.floor(i / 3) * 25, 90, 21, lamp[0], lamp[1], lamp[2], t);
  });
}
function drawYoke(ctx, x, y, rollDeg, pitchDeg) {
  ctx.save(); ctx.translate(x, y - pitchDeg * 1.1); ctx.rotate(rollDeg * Math.PI / 180 * 0.85);
  ctx.fillStyle = '#14171f';
  ctx.fillRect(-9, -86, 18, 86);
  const wheel = ctx.createLinearGradient(-86, -96, 86, -60);
  wheel.addColorStop(0, '#3a3f4d'); wheel.addColorStop(0.5, '#171b24'); wheel.addColorStop(1, '#333947');
  ctx.fillStyle = wheel;
  ctx.beginPath();
  ctx.moveTo(-88, -96); ctx.quadraticCurveTo(0, -122, 88, -96);
  ctx.lineTo(78, -66); ctx.quadraticCurveTo(0, -88, -78, -66); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,184,77,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#232834'; ctx.beginPath(); ctx.arc(0, -84, 21, 0, 6.283); ctx.fill();
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd88a'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('AW', 0, -80);
  ctx.restore();
}
function drawThrottleQuadrant(ctx, x, y, throttle, flaps, skis) {
  ctx.fillStyle = '#10131b'; ctx.fillRect(x - 26, y - 104, 52, 104);
  ctx.strokeStyle = '#454d5e'; ctx.lineWidth = 1.6; ctx.strokeRect(x - 26, y - 104, 52, 104);
  ctx.strokeStyle = '#6b7488'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x, y - 92); ctx.stroke();
  const ly = y - 14 - throttle * 78;
  ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(x, ly, 13, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#8a5a1e'; ctx.beginPath(); ctx.arc(x - 4, ly - 4, 4.5, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#ffd88a'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('THR', x, y - 108 + 4);
  ctx.fillStyle = flaps ? '#51ff9e' : '#5c6a7d'; ctx.fillText('FLAP', x, y - 2 + 0);
}
