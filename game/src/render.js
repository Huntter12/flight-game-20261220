// Scene composition: cockpit/chase flight view, mission map + hangar, win and loss boards.
import { clamp, makeRng, fmtTime } from './config.js';
import { drawSky, drawAurora, makeSky } from './aurora.js';
import { drawMountains, drawSea, drawShip, drawTargetRing, drawRunway, project, RUNWAY } from './terrain.js';
import { drawCanopyFrame, drawPanel, PANEL_TOP } from './cockpit.js';
import { drawHud, drawDropPredictor, drawMessage } from './hud.js';
import { MISSIONS } from './missions.js';
import { UPGRADES, upgradeCost } from './upgrades.js';
import { weatherLabel } from './weather.js';

export function makeScene(seed) {
  const rng = makeRng(seed * 6151 + 3);
  const snow = [];
  for (let i = 0; i < 420; i++) snow.push({ x: rng(), y: rng(), z: 0.3 + rng() * 0.7, drift: rng() * 6.28 });
  return { sky: makeSky(seed), snow };
}
export function drawFlight(ctx, game, t) {
  const { state, mission, terrain, scene, weather, drop, info, hangar } = game;
  const W = 1280, H = 480;
  const shake = state.buffet * 3.4 + weather.gustNow * mission.gust * 1.1;
  ctx.save();
  ctx.translate(Math.sin(t * 31) * shake, Math.cos(t * 27) * shake);
  drawSky(ctx, W, state.horizonY, scene.sky, t, state.heading, weather.whiteout);
  drawMountains(ctx, W, state.horizonY, terrain, state.heading, weather.whiteout);
  drawSea(ctx, W, H, state, terrain, t);
  drawRunway(ctx, state, t, hangar.levels.light);
  drawShip(ctx, state, t, hangar.levels.light);
  drawTargetRing(ctx, state, t, mission.ringM, state.phase === 'drop');
  drawPods(ctx, game);
  drawDropPredictor(ctx, state, mission, game.assist ? hangar.levels.avionics + 1 : 0);
  if (game.camera === 'chase') drawChasePlane(ctx, game, t);
  drawSnow(ctx, game, t);
  if (weather.whiteout > 0.03) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(225,240,252,' + weather.whiteout * 0.55 + ')');
    g.addColorStop(1, 'rgba(225,240,252,' + weather.whiteout * 0.8 + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
  if (game.camera === 'cockpit') {
    drawCanopyFrame(ctx, W, H, state.icing, t);
    drawPanel(ctx, W, H, state, mission, drop, info, t);
  }
  drawHud(ctx, W, state, mission, drop, info, t, game.showCoverTitle);
  if (game.message && t < game.message.until) {
    drawMessage(ctx, W, game.message.text, game.message.sub, game.message.colour);
  }
  if (state.stalled && game.screen === 'fly') {
    ctx.fillStyle = Math.sin(t * 10) > 0 ? '#ff5252' : '#ffd23e';
    ctx.font = '900 40px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 10;
    ctx.fillText('⚠ STALL — NOSE DOWN, POWER UP', W / 2, 238);
    ctx.shadowBlur = 0; ctx.textAlign = 'left';
  }
}
function drawPods(ctx, game) {
  const { state, drop } = game;
  for (const pod of drop.falling) {
    const p = project(state, pod.x, pod.y, pod.altM);
    if (!p) continue;
    const s = clamp(9 * p.scale, 2, 16);
    if (pod.chute) {
      ctx.fillStyle = '#ff8c42';
      ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.5, s * 1.5, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(p.x - s * 1.5, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
      ctx.moveTo(p.x + s * 1.5, p.y - s * 1.5); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    ctx.fillStyle = '#ffb84d'; ctx.fillRect(p.x - s * 0.55, p.y - s * 0.4, s * 1.1, s * 0.8);
    ctx.fillStyle = '#c33d2e'; ctx.fillRect(p.x - s * 0.55, p.y - s * 0.4, s * 1.1, s * 0.24);
  }
  for (const landed of drop.landed) {
    const p = project(state, landed.x, landed.y, 0);
    if (!p) continue;
    const s = clamp(10 * p.scale, 2, 15);
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 1.5, s * 0.45, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ffb84d'; ctx.fillRect(p.x - s * 0.5, p.y - s * 0.7, s, s * 0.7);
    const glow = ctx.createRadialGradient(p.x, p.y - s, 1, p.x, p.y - s, s * 3);
    glow.addColorStop(0, 'rgba(255,180,80,0.8)'); glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y - s, s * 3, 0, 6.283); ctx.fill();
  }
}
function drawSnow(ctx, game, t) {
  const { scene, weather, state } = game;
  const rate = weather.snowRate;
  ctx.fillStyle = 'rgba(240,250,255,0.85)';
  for (const flake of scene.snow) {
    const speed = (0.05 + flake.z * 0.22) * rate + state.speedKt / 900;
    const y = ((flake.y + t * speed) % 1) * 480;
    const x = ((flake.x + Math.sin(t * 1.3 + flake.drift) * 0.012 - t * 0.008 * weather.mission.windKt / 28) % 1 + 1) % 1 * 1280;
    const r = 0.7 + flake.z * 2.1;
    ctx.globalAlpha = 0.25 + flake.z * 0.6;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
// Detailed ski-plane from behind/above for chase view, searchlight cone sweeping the ice.
export function drawChasePlane(ctx, game, t) {
  const { state } = game;
  const cx = 640, cy = 316 + Math.sin(t * 2.1) * 4 - state.pitch * 2.2;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.roll * Math.PI / 180 * 0.9);
  // Searchlight cone to the ice ahead.
  const cone = ctx.createLinearGradient(0, 10, 0, -190);
  cone.addColorStop(0, 'rgba(255,244,200,0.42)'); cone.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = cone;
  ctx.beginPath(); ctx.moveTo(-14, 6); ctx.lineTo(14, 6); ctx.lineTo(120, -196); ctx.lineTo(-120, -196);
  ctx.closePath(); ctx.fill();
  // Wings with aurora-green tips and navigation lights.
  const wing = ctx.createLinearGradient(-300, 0, 300, 0);
  wing.addColorStop(0, '#c33d2e'); wing.addColorStop(0.18, '#e8eef4'); wing.addColorStop(0.5, '#f6f9fc');
  wing.addColorStop(0.82, '#e8eef4'); wing.addColorStop(1, '#1f9d6b');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-302, 16); ctx.lineTo(-64, -16); ctx.lineTo(64, -16); ctx.lineTo(302, 16);
  ctx.lineTo(292, 34); ctx.lineTo(-292, 34); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,35,60,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(-298, 24, 6, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#51ff9e'; ctx.beginPath(); ctx.arc(298, 24, 6, 0, 6.283); ctx.fill();
  // Fuselage, cabin glass, tail.
  const body = ctx.createLinearGradient(0, -96, 0, 96);
  body.addColorStop(0, '#f6f9fc'); body.addColorStop(0.6, '#cfdce9'); body.addColorStop(1, '#93a9c0');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -104); ctx.quadraticCurveTo(34, -70, 36, -6); ctx.lineTo(24, 74);
  ctx.quadraticCurveTo(0, 92, -24, 74); ctx.lineTo(-36, -6); ctx.quadraticCurveTo(-34, -70, 0, -104);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c33d2e'; ctx.fillRect(-35, 26, 70, 13);
  const glass = ctx.createLinearGradient(0, -84, 0, -30);
  glass.addColorStop(0, '#bfe6ff'); glass.addColorStop(1, '#2a5a86');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -58, 24, 30, 0, 0, 6.283); ctx.fill();
  ctx.strokeStyle = '#22344f'; ctx.stroke();
  ctx.fillStyle = '#e8eef4';
  ctx.beginPath(); ctx.moveTo(-96, 84); ctx.lineTo(96, 84); ctx.lineTo(80, 102); ctx.lineTo(-80, 102);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(10, 100); ctx.lineTo(-10, 100); ctx.closePath(); ctx.fill();
  // Ski gear struts and skis.
  ctx.strokeStyle = '#39404f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 26, 30); ctx.lineTo(side * 62, 84); ctx.stroke();
    ctx.fillStyle = '#22344f';
    ctx.beginPath(); ctx.roundRect(side * 62 - 13, 80, 26, 62, 11); ctx.fill();
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(side * 62 - 13, 80, 26, 62, 11); ctx.stroke();
    ctx.strokeStyle = '#39404f'; ctx.lineWidth = 5;
  }
  // Prop blur disc at the nose.
  ctx.fillStyle = 'rgba(220,235,250,0.20)';
  ctx.beginPath(); ctx.ellipse(0, -106, 66, 13, 0, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(220,235,250,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Supply pod slung under the belly.
  if (game.drop.podsLeft > 0) {
    ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.roundRect(-19, 34, 38, 26, 5); ctx.fill();
    ctx.fillStyle = '#c33d2e'; ctx.fillRect(-19, 34, 38, 8);
  }
  ctx.restore();
}
function backdrop(ctx, game, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 480);
  g.addColorStop(0, '#04061a'); g.addColorStop(0.55, '#0d1c3d'); g.addColorStop(1, '#1b3a63');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 480);
  drawAurora(ctx, 1280, 300, game.scene.sky, t, 0.15);
  // Ice shelf silhouette along the bottom.
  ctx.fillStyle = '#dcefff';
  ctx.beginPath(); ctx.moveTo(0, 480); ctx.lineTo(0, 446);
  for (let x = 0; x <= 1280; x += 80) ctx.lineTo(x, 438 + Math.sin(x * 0.011) * 9);
  ctx.lineTo(1280, 480); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(110,165,215,0.5)'; ctx.fillRect(0, 462, 1280, 18);
}
function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(8,16,32,0.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,184,77,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  if (title) {
    ctx.fillStyle = '#ffb84d'; ctx.font = '900 21px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(title, x + 18, y + 32);
  }
}
export function drawMapScreen(ctx, game, t) {
  backdrop(ctx, game, t);
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffffff'; ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('AURORA WING', 36, 64);
  ctx.fillStyle = '#51ff9e'; ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('ARCTIC NIGHT RESCUE — MISSION MAP', 38, 96);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd88a'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText('◉ ' + game.hangar.coins + ' COINS   ★ ' + game.hangar.points + ' RESCUE PTS', 1244, 58);
  ctx.fillStyle = '#cfe9ff'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Click a mission or press 1–8 · ENTER flies · U buys selected upgrade', 1244, 84);
  ctx.textAlign = 'left';
  // Mission cards (two columns of four) with route pins.
  panelBox(ctx, 30, 112, 620, 338, 'RESCUE SORTIES');
  game.mapCards = [];
  MISSIONS.forEach((m, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 48 + col * 304, y = 152 + row * 73, w = 288, h = 64;
    const selected = game.selectedMission === m.id;
    const locked = m.id > game.hangar.unlocked;
    ctx.fillStyle = selected ? 'rgba(81,255,158,0.20)' : 'rgba(255,255,255,0.055)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = selected ? '#51ff9e' : 'rgba(140,170,200,0.45)';
    ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
    ctx.fillStyle = locked ? '#5c6a7d' : '#ffd23e';
    ctx.beginPath(); ctx.arc(x + 24, y + 24, 15, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#14100a'; ctx.font = '900 18px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(locked ? '🔒' : String(m.id), x + 24, y + 31);
    ctx.textAlign = 'left';
    ctx.fillStyle = locked ? '#7d8fa3' : '#ffffff'; ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(m.name, x + 48, y + 26);
    ctx.fillStyle = '#9fc3dd'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(m.place + ' · wind ' + m.windKt + 'kt · ◉' + m.reward, x + 48, y + 47);
    game.mapCards.push({ x, y, w, h, missionId: m.id });
  });
  // Hangar upgrades.
  panelBox(ctx, 668, 112, 582, 218, 'HANGAR UPGRADES  (click / TAB+U)');
  game.upgradeCards = [];
  UPGRADES.forEach((u, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 686 + col * 188, y = 150 + row * 86, w = 176, h = 80;
    const lvl = game.hangar.levels[u.key];
    const selected = game.selectedUpgrade === u.key;
    ctx.fillStyle = selected ? 'rgba(255,184,77,0.20)' : 'rgba(255,255,255,0.055)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = selected ? '#ffb84d' : 'rgba(140,170,200,0.45)';
    ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
    ctx.fillStyle = '#ffd88a'; ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText(u.name, x + 12, y + 24);
    ctx.font = 'bold 12.5px system-ui, sans-serif'; ctx.fillStyle = '#cfe9ff';
    wrapText(ctx, u.desc, x + 12, y + 41, w - 22, 14, 2);
    for (let p = 0; p < u.max; p++) {
      ctx.fillStyle = p < lvl ? '#51ff9e' : '#2a3a4f';
      ctx.beginPath(); ctx.roundRect(x + 12 + p * 26, y + h - 16, 20, 8, 3); ctx.fill();
    }
    ctx.fillStyle = lvl >= u.max ? '#51ff9e' : '#ffd23e';
    ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(lvl >= u.max ? 'MAX' : '◉' + upgradeCost(u, lvl), x + w - 10, y + h - 7);
    ctx.textAlign = 'left';
    game.upgradeCards.push({ x, y, w, h, key: u.key });
  });
  // Selected mission briefing + weather + logbook.
  const m = MISSIONS.find(mm => mm.id === game.selectedMission) || MISSIONS[0];
  panelBox(ctx, 668, 342, 582, 108, null);
  ctx.fillStyle = '#51ff9e'; ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText('▶ ' + m.name.toUpperCase() + ' — ' + m.place.toUpperCase(), 686, 370);
  ctx.fillStyle = '#eaf6ff'; ctx.font = 'bold 16px system-ui, sans-serif';
  wrapText(ctx, m.brief, 686, 394, 548, 20, 2);
  ctx.fillStyle = '#ffd88a'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(weatherLabel(m) + ' · FUEL ' + m.fuel + '% · PODS ' + m.pods + ' · ENTER TO FLY', 686, 438);
  const last = game.hangar.log[game.hangar.log.length - 1];
  if (last) {
    ctx.fillStyle = 'rgba(8,16,32,0.85)'; ctx.beginPath(); ctx.roundRect(30, 452, 620, 24, 7); ctx.fill();
    ctx.fillStyle = '#cfe9ff'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('LOGBOOK: ' + last, 44, 469);
  }
}
function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH); lines++; line = word;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineH);
}
export function drawEndScreen(ctx, game, t, win) {
  // Keep the flight scene behind a translucent board so the result reads in-world.
  drawFlight(ctx, game, t);
  ctx.fillStyle = win ? 'rgba(4,26,18,0.55)' : 'rgba(30,6,10,0.58)';
  ctx.fillRect(0, 0, 1280, 480);
  const r = game.result || {};
  panelBox(ctx, 290, 40, 700, 404, null);
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#51ff9e' : '#ff6b6b';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(win ? 'RESCUE COMPLETE' : 'SORTIE LOST', 640, 122);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(r.title || '', 640, 160);
  ctx.fillStyle = '#cfe9ff'; ctx.font = 'bold 18px system-ui, sans-serif';
  wrapTextCentered(ctx, r.detail || '', 640, 190, 620, 24);
  if (win) {
    const rows = [
      ['SUPPLY DROP', (r.dropGrade || '') + ' · ' + Math.round(r.bestM ?? 0) + ' m from ring', r.dropScore],
      ['ICE LANDING', Math.round(r.centreM ?? 0) + ' m off centre · sink ' + (r.sinkFpm ?? 0) + ' fpm', r.landScore],
      ['TIME + FUEL', fmtTime(r.time || 0) + ' · ' + Math.round(r.fuelLeft || 0) + '% fuel left', r.timeScore],
      ['HULL', Math.round(r.hullLeft || 0) + ' integrity remaining', r.hullScore]
    ];
    rows.forEach((row, i) => {
      const y = 242 + i * 39;
      ctx.textAlign = 'left'; ctx.fillStyle = '#ffd88a'; ctx.font = '900 19px system-ui, sans-serif';
      ctx.fillText(row[0], 340, y);
      ctx.fillStyle = '#eaf6ff'; ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(row[1], 512, y);
      ctx.textAlign = 'right'; ctx.fillStyle = '#51ff9e'; ctx.font = '900 22px system-ui, sans-serif';
      ctx.fillText(String(row[2] ?? 0), 940, y);
      // Score bar.
      ctx.fillStyle = '#22344f'; ctx.beginPath(); ctx.roundRect(340, y + 8, 600, 8, 4); ctx.fill();
      ctx.fillStyle = '#51ff9e'; ctx.beginPath();
      ctx.roundRect(340, y + 8, 600 * clamp((row[2] || 0) / 100, 0, 1), 8, 4); ctx.fill();
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e'; ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText('GRADE ' + (r.grade || '') + '   ·   +' + (r.coins || 0) + ' COINS   ·   +' + (r.points || 0) + ' PTS', 640, 414);
  } else {
    ctx.fillStyle = '#ffd88a'; ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('The beacon is still pinging. The crew still needs you.', 640, 268);
    const tips = {
      icing: 'TIP: de-ice boots + keep speed up — ice raises your stall speed.',
      whiteout: 'TIP: fly the HSI needle and beacon ping when the horizon vanishes.',
      hard: 'TIP: flaps (F), 75–85 kt, sink under 400 fpm over the threshold.',
      fuel: 'TIP: throttle discipline — cruise lean, save fuel for the approach.',
      terrain: 'TIP: stay on the flare line; the pack ice beside it is a trap.'
    };
    ctx.fillStyle = '#cfe9ff'; ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(tips[r.cause] || tips.terrain, 640, 304);
    ctx.fillStyle = '#ff6b6b'; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('HULL ' + Math.max(0, Math.round(r.hullLeft || 0)) + ' · TIME ' + fmtTime(r.time || 0), 640, 362);
  }
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(win ? 'ENTER — next sortie      R — fly again      ESC — mission map'
                   : 'R — try again      ENTER — mission map', 640, 440 - 6);
  ctx.textAlign = 'left';
}
function wrapTextCentered(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, y + lines * lineH); lines++; line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, y + lines * lineH);
}
export function drawHelpOverlay(ctx, game) {
  ctx.fillStyle = 'rgba(4,10,22,0.82)'; ctx.fillRect(0, 0, 1280, 480);
  panelBox(ctx, 240, 36, 800, 408, 'PILOT HANDBOOK — AURORA WING');
  const lines = [
    ['↑ / ↓', 'pitch (climb / descend) — trade speed for altitude'],
    ['← → or A/D', 'roll into turns; bank + speed sets turn rate'],
    ['W / S or SHIFT/CTRL', 'throttle up / down — fuel is a decision'],
    ['SPACE or B', 'drop a supply pod (wind drifts it — aim upwind)'],
    ['F', 'flaps: slower stall, steeper approach'],
    ['G', 'skis up/down (land on skis!)'],
    ['C', 'cockpit / chase camera'],
    ['T', 'beacon-assist drop predictor on/off'],
    ['P / ESC', 'pause        H — this handbook        M — mute'],
    ['R', 'restart sortie        ENTER — confirm / next'],
    ['Mouse', 'steer with pointer (toggle in pause) · click cards'],
    ['Touch', 'tap cards · double-tap drops a pod'],
    ['', 'Drop in the green ring, then land soft on the flare line.'],
    ['', 'Ice raises stall speed. Whiteout hides terrain. Watch fuel.']
  ];
  ctx.font = 'bold 19px system-ui, sans-serif';
  lines.forEach((line, i) => {
    const y = 106 + i * 24;
    ctx.fillStyle = '#ffd23e'; ctx.textAlign = 'right'; ctx.fillText(line[0], 520, y);
    ctx.fillStyle = '#eaf6ff'; ctx.textAlign = 'left'; ctx.fillText(line[1], 544, y);
  });
  ctx.textAlign = 'left';
}
export { PANEL_TOP, RUNWAY };
