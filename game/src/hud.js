// Heads-up readouts: huge SPD/ALT/HDG, objective banner, wind and drop-drift cues.
import { clamp, pad3, fmtTime } from './config.js';
import { weatherLabel } from './weather.js';
import { predictLanding } from './drop.js';
import { project } from './terrain.js';

function plate(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,12,24,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,184,77,0.65)'; ctx.lineWidth = 1.8; ctx.stroke();
}
export function drawHud(ctx, W, state, mission, drop, info, t, showTitle) {
  // Left: speed. Right: altitude. Centre-top: heading tape. All thumbnail-legible.
  plate(ctx, 18, 26, 196, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fc3dd'; ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('SPD', 34, 52);
  ctx.fillStyle = state.stalled ? '#ff5252' : '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(String(Math.round(state.speedKt)), 32, 102);
  ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('KT', 150, 102);
  plate(ctx, W - 214, 26, 196, 86);
  ctx.fillStyle = '#9fc3dd'; ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('ALT', W - 198, 52);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(String(Math.max(0, Math.round(state.altFt))), W - 200, 102);
  ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('FT', W - 66, 102);
  if (showTitle) {
    // Cover: title centred up top, heading tape beneath it, runway/target axis untouched.
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff'; ctx.font = '900 58px system-ui, sans-serif';
    ctx.fillText('AURORA WING', W / 2, 62);
    ctx.fillStyle = '#51ff9e'; ctx.font = '900 36px system-ui, sans-serif';
    ctx.fillText('DROP THE SUPPLIES', W / 2, 104);
    ctx.shadowBlur = 0; ctx.textAlign = 'left';
    drawHeadingTape(ctx, W / 2, 118, state.heading, state.phase === 'drop' ? info.bearing : info.runwayBearing);
  } else {
    drawHeadingTape(ctx, W / 2, 30, state.heading, state.phase === 'drop' ? info.bearing : info.runwayBearing);
    drawObjective(ctx, W, state, mission, drop, info, t);
  }
  // Weather + clock strip above the glareshield, left; pods right.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(6,12,24,0.66)';
  ctx.beginPath(); ctx.roundRect(18, 122, 396, 32, 8); ctx.fill();
  ctx.fillStyle = '#cfe9ff'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(weatherLabel(mission) + ' · ' + fmtTime(state.time), 30, 144);
  ctx.fillStyle = 'rgba(6,12,24,0.66)';
  ctx.beginPath(); ctx.roundRect(W - 414, 122, 396, 32, 8); ctx.fill();
  ctx.fillStyle = '#ffd88a'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'right';
  const podText = state.phase === 'drop'
    ? 'PODS ' + '●'.repeat(drop.podsLeft) + '○'.repeat(Math.max(0, mission.pods - drop.podsLeft)) + '  [SPACE] DROP'
    : 'LAND ON THE FLARE LINE';
  ctx.fillText(podText, W - 30, 144);
  ctx.textAlign = 'left';
}
function drawHeadingTape(ctx, cx, y, heading, targetBearing) {
  const w = 330, h = 52;
  plate(ctx, cx - w / 2, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx - w / 2 + 4, y + 4, w - 8, h - 8, 8); ctx.clip();
  ctx.font = 'bold 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 10) {
    const deg = Math.round((heading + d) / 10) * 10;
    const off = ((deg - heading + 540) % 360) - 180;
    const x = cx + off * 2.6;
    const label = deg % 90 === 0 ? 'NESW'[(deg % 360) / 90] : String(((deg % 360) + 360) % 360 / 10);
    ctx.fillStyle = deg % 90 === 0 ? '#ffd88a' : '#cfe9ff';
    ctx.fillText(label, x, y + 26);
    ctx.fillRect(x - 1, y + 32, 2, 9);
  }
  // Target bearing diamond on the tape.
  const off = ((targetBearing - heading + 540) % 360) - 180;
  const tx = cx + clamp(off, -58, 58) * 2.6;
  ctx.fillStyle = '#51ff9e';
  ctx.beginPath(); ctx.moveTo(tx, y + 34); ctx.lineTo(tx - 8, y + 46); ctx.lineTo(tx + 8, y + 46);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(cx, y + h + 2); ctx.lineTo(cx - 9, y + h - 12); ctx.lineTo(cx + 9, y + h - 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HDG ' + pad3(heading) + '°', cx, y + h + 30);
  ctx.textAlign = 'left';
}
function drawObjective(ctx, W, state, mission, drop, info, t) {
  const dist = state.phase === 'drop' ? info.distM : info.runwayDistM;
  plate(ctx, W / 2 - 262, 122, 524, 58);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#51ff9e'; ctx.font = '900 29px system-ui, sans-serif';
  const main = state.phase === 'drop'
    ? 'DROP THE SUPPLIES — ' + (dist / 1000).toFixed(1) + ' KM'
    : 'LAND ON THE ICE STRIP — ' + (dist / 1000).toFixed(1) + ' KM';
  ctx.fillText(main, W / 2, 152);
  ctx.fillStyle = '#ffd88a'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(mission.name.toUpperCase() + ' · ' + mission.place.toUpperCase(), W / 2, 172);
  ctx.textAlign = 'left';
}
export function drawDropPredictor(ctx, state, mission, avionicsLevel) {
  if (state.phase !== 'drop' || avionicsLevel < 1) return;
  const pred = predictLanding(state, mission);
  const p = project(state, pred.x, pred.y, 0);
  if (!p) return;
  const inRing = pred.distM <= mission.ringM;
  ctx.strokeStyle = inRing ? '#51ff9e' : '#ffd23e';
  ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, clamp(26 * p.scale, 7, 44), clamp(10 * p.scale, 3, 18), 0, 0, 6.283);
  ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = inRing ? '#51ff9e' : '#ffd23e';
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('POD ' + Math.round(pred.distM) + 'm', p.x, p.y - clamp(16 * p.scale, 8, 30));
  ctx.textAlign = 'left';
}
export function drawMessage(ctx, W, text, sub, colour) {
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 12;
  ctx.fillStyle = colour || '#ffffff'; ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(text, W / 2, 218);
  if (sub) { ctx.fillStyle = '#ffd88a'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.fillText(sub, W / 2, 250); }
  ctx.shadowBlur = 0; ctx.textAlign = 'left';
}
