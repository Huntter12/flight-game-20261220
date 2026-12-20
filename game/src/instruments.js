// Backlit flight instruments: bevelled cases, glass glints, needles and warning lamps.
import { clamp, pad3, wrapDeg } from './config.js';

export function gaugeCase(ctx, x, y, r, label) {
  const bezel = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.2, x, y, r * 1.12);
  bezel.addColorStop(0, '#565d6e'); bezel.addColorStop(0.7, '#23262f'); bezel.addColorStop(1, '#0c0e13');
  ctx.fillStyle = bezel; ctx.beginPath(); ctx.arc(x, y, r * 1.1, 0, 6.283); ctx.fill();
  const face = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  face.addColorStop(0, '#1d2738'); face.addColorStop(0.8, '#0d1524'); face.addColorStop(1, '#070d18');
  ctx.fillStyle = face; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(255,184,77,0.55)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, r * 0.97, 0, 6.283); ctx.stroke();
  // Case screws.
  ctx.fillStyle = '#7c8499';
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.78;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 1.04, y + Math.sin(a) * r * 1.04, 2.4, 0, 6.283); ctx.fill();
  }
  ctx.fillStyle = '#ffd88a'; ctx.font = 'bold ' + Math.round(r * 0.24) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(label, x, y + r * 0.62);
}
export function glassGlint(ctx, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.clip();
  const g = ctx.createLinearGradient(x - r, y - r, x + r * 0.4, y + r * 0.4);
  g.addColorStop(0, 'rgba(200,230,255,0.20)'); g.addColorStop(0.45, 'rgba(200,230,255,0.03)');
  g.addColorStop(0.6, 'rgba(200,230,255,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
function needle(ctx, x, y, r, angleRad, colour) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angleRad);
  ctx.fillStyle = colour || '#ffb84d';
  ctx.beginPath(); ctx.moveTo(-3.4, r * 0.22); ctx.lineTo(0, -r * 0.82); ctx.lineTo(3.4, r * 0.22);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8eef4'; ctx.beginPath(); ctx.arc(x, y, r * 0.11, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#39404f'; ctx.beginPath(); ctx.arc(x, y, r * 0.055, 0, 6.283); ctx.fill();
}
function ticks(ctx, x, y, r, count, a0, a1, labels, labelScale) {
  ctx.fillStyle = '#eaf6ff'; ctx.strokeStyle = '#eaf6ff';
  ctx.font = 'bold ' + Math.round(r * (labelScale || 0.26)) + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (let i = 0; i <= count; i++) {
    const a = a0 + (a1 - a0) * i / count;
    const major = i % 2 === 0;
    ctx.lineWidth = major ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * r * 0.82, y - Math.cos(a) * r * 0.82);
    ctx.lineTo(x + Math.sin(a) * r * (major ? 0.68 : 0.74), y - Math.cos(a) * r * (major ? 0.68 : 0.74));
    ctx.stroke();
    if (labels && labels[i] !== undefined && labels[i] !== '') {
      ctx.fillText(labels[i], x + Math.sin(a) * r * 0.5, y - Math.cos(a) * r * 0.5 + r * 0.09);
    }
  }
}
export function drawAttitude(ctx, x, y, r, pitchDeg, rollDeg) {
  gaugeCase(ctx, x, y, r, 'ATTITUDE');
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * 0.94, 0, 6.283); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-rollDeg * Math.PI / 180);
  const pitchPx = pitchDeg * r * 0.045;
  const sky = ctx.createLinearGradient(0, -r, 0, pitchPx);
  sky.addColorStop(0, '#2e7fd6'); sky.addColorStop(1, '#79b8ef');
  ctx.fillStyle = sky; ctx.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 1.4 + pitchPx);
  const gnd = ctx.createLinearGradient(0, pitchPx, 0, r);
  gnd.addColorStop(0, '#8a5a33'); gnd.addColorStop(1, '#4a2f18');
  ctx.fillStyle = gnd; ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 1.4, pitchPx - 1.6, r * 2.8, 3.2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  for (const p of [-20, -10, 10, 20]) {
    const yy = pitchPx - p * r * 0.045, w = (Math.abs(p) === 10 ? 0.42 : 0.26) * r;
    ctx.beginPath(); ctx.moveTo(-w, yy); ctx.lineTo(w, yy); ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol + bank pointer.
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + r * 0.14);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#ffd23e'; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 6.283); ctx.fill();
  const bankA = -rollDeg * Math.PI / 180;
  ctx.beginPath();
  ctx.moveTo(x + Math.sin(bankA) * r * 0.94, y - Math.cos(bankA) * r * 0.94);
  ctx.lineTo(x + Math.sin(bankA - 0.09) * r * 0.8, y - Math.cos(bankA - 0.09) * r * 0.8);
  ctx.lineTo(x + Math.sin(bankA + 0.09) * r * 0.8, y - Math.cos(bankA + 0.09) * r * 0.8);
  ctx.closePath(); ctx.fill();
  glassGlint(ctx, x, y, r);
}
export function drawAirspeed(ctx, x, y, r, speedKt, stallKt) {
  gaugeCase(ctx, x, y, r, 'KNOTS');
  const a0 = -2.25, a1 = 2.25;
  const ang = v => a0 + (a1 - a0) * clamp(v, 0, 200) / 200;
  // Stall arc in red, flap arc in white, cruise arc in green.
  const arc = (v0, v1, col, w) => {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
    ctx.arc(x, y, r * 0.88, ang(v0) - Math.PI / 2, ang(v1) - Math.PI / 2); ctx.stroke();
  };
  arc(0, stallKt, '#ff5252', 6); arc(stallKt, 105, '#eaf6ff', 4); arc(78, 150, '#51ff9e', 5);
  ticks(ctx, x, y, r, 10, a0, a1, ['0', '', '40', '', '80', '', '120', '', '160', '', '200'], 0.23);
  needle(ctx, x, y, r, ang(speedKt));
  glassGlint(ctx, x, y, r);
}
export function drawAltimeter(ctx, x, y, r, altFt) {
  gaugeCase(ctx, x, y, r, 'ALT FT');
  ticks(ctx, x, y, r, 10, 0, Math.PI * 2, ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', ''], 0.27);
  const hundreds = (altFt % 1000) / 1000 * Math.PI * 2;
  const thousands = (altFt % 10000) / 10000 * Math.PI * 2;
  needle(ctx, x, y, r * 0.62, thousands, '#eaf6ff');
  needle(ctx, x, y, r, hundreds);
  ctx.fillStyle = '#0a0f18'; ctx.fillRect(x - r * 0.34, y + r * 0.2, r * 0.68, r * 0.3);
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 1.4; ctx.strokeRect(x - r * 0.34, y + r * 0.2, r * 0.68, r * 0.3);
  ctx.fillStyle = '#ffd88a'; ctx.font = 'bold ' + Math.round(r * 0.27) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(String(Math.max(0, Math.round(altFt))), x, y + r * 0.43);
  glassGlint(ctx, x, y, r);
}
export function drawHSI(ctx, x, y, r, headingDeg, beaconBearing, phase) {
  gaugeCase(ctx, x, y, r, phase === 'drop' ? 'BCN HSI' : 'STRIP HSI');
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * 0.94, 0, 6.283); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-headingDeg * Math.PI / 180);
  ctx.font = 'bold ' + Math.round(r * 0.3) + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
  const cards = [['N', 0, '#ff6b6b'], ['3', 30], ['6', 60], ['E', 90], ['12', 120], ['15', 150],
                 ['S', 180], ['21', 210], ['24', 240], ['W', 270], ['30', 300], ['33', 330]];
  for (const [label, deg, col] of cards) {
    const a = deg * Math.PI / 180;
    ctx.fillStyle = col || '#eaf6ff';
    ctx.fillText(label, Math.sin(a) * r * 0.68, -Math.cos(a) * r * 0.68 + r * 0.11);
    ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * r * 0.9, -Math.cos(a) * r * 0.9);
    ctx.lineTo(Math.sin(a) * r * 0.82, -Math.cos(a) * r * 0.82); ctx.stroke();
  }
  // Beacon course needle (green) with deviation bar.
  ctx.rotate(beaconBearing * Math.PI / 180);
  ctx.strokeStyle = '#51ff9e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, r * 0.78); ctx.lineTo(0, -r * 0.62); ctx.stroke();
  ctx.fillStyle = '#51ff9e';
  ctx.beginPath(); ctx.moveTo(0, -r * 0.86); ctx.lineTo(-r * 0.11, -r * 0.6); ctx.lineTo(r * 0.11, -r * 0.6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Fixed lubber line + aircraft symbol + digital heading.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(x, y - r * 0.98); ctx.lineTo(x - 6, y - r * 0.84); ctx.lineTo(x + 6, y - r * 0.84);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.3); ctx.lineTo(x, y + r * 0.34);
  ctx.moveTo(x - r * 0.34, y + r * 0.05); ctx.lineTo(x + r * 0.34, y + r * 0.05);
  ctx.moveTo(x - r * 0.18, y + r * 0.34); ctx.lineTo(x + r * 0.18, y + r * 0.34);
  ctx.stroke();
  ctx.fillStyle = '#0a0f18'; ctx.fillRect(x - r * 0.36, y + r * 0.46, r * 0.72, r * 0.3);
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 1.4; ctx.strokeRect(x - r * 0.36, y + r * 0.46, r * 0.72, r * 0.3);
  ctx.fillStyle = '#ffd88a'; ctx.font = 'bold ' + Math.round(r * 0.28) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(pad3(headingDeg) + '°', x, y + r * 0.68);
  glassGlint(ctx, x, y, r);
}
export function drawVSI(ctx, x, y, r, vsiFpm) {
  gaugeCase(ctx, x, y, r, 'VSI');
  const a0 = -2.4, a1 = 2.4;
  ticks(ctx, x, y, r, 8, a0, a1, ['-2', '', '-1', '', '0', '', '1', '', '2'], 0.26);
  ctx.fillStyle = '#9fc3dd'; ctx.font = 'bold ' + Math.round(r * 0.19) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('×1000 FPM', x, y - r * 0.42);
  needle(ctx, x, y, r, a0 + (a1 - a0) * (clamp(vsiFpm, -2000, 2000) + 2000) / 4000);
  glassGlint(ctx, x, y, r);
}
export function drawBarGauge(ctx, x, y, w, h, frac, label, colour, warnFrac) {
  ctx.fillStyle = '#0a0f18'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#565d6e'; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, w, h);
  const fw = clamp(frac, 0, 1) * (w - 4);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, colour); g.addColorStop(1, '#ffd88a');
  ctx.fillStyle = frac <= warnFrac ? '#ff5252' : g;
  ctx.fillRect(x + 2, y + 2, fw, h - 4);
  ctx.fillStyle = '#eaf6ff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right'; ctx.fillText(Math.round(frac * 100) + '%', x + w, y - 5);
}
export function drawWarningLamp(ctx, x, y, w, h, label, lit, colour, t) {
  const blink = lit && (Math.sin(t * 9) > -0.25);
  ctx.fillStyle = blink ? colour : '#161a22';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#565d6e'; ctx.lineWidth = 1.4; ctx.strokeRect(x, y, w, h);
  if (blink) { ctx.shadowColor = colour; ctx.shadowBlur = 14; ctx.fillRect(x, y, w, h); ctx.shadowBlur = 0; }
  ctx.fillStyle = blink ? '#14100a' : '#5c6a7d';
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5);
}
export { wrapDeg };
