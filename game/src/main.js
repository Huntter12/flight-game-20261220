// Aurora Wing entry point: game state, sortie flow, scoring and screenshot hooks.
import { VIEW, clamp } from './config.js';
import { MISSIONS, missionById } from './missions.js';
import { UPGRADES, buyUpgrade, loadHangar, saveHangar } from './upgrades.js';
import { makeWeather, stepWeather } from './weather.js';
import { makeTerrain } from './terrain.js';
import { newFlight, stepFlight, beaconInfo, judgeTouchdown, crashCause } from './physics.js';
import { newDropSystem, releasePod, stepPods, dropScore, dropGrade } from './drop.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { makeScene, drawFlight, drawMapScreen, drawEndScreen, drawHelpOverlay } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width; canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');

const game = {
  screen: 'map', // map | fly | win | lose
  paused: false, help: false, camera: 'cockpit', assist: true,
  hangar: loadHangar(), selectedMission: 1, selectedUpgrade: 'engine',
  mission: MISSIONS[0], state: null, drop: null, weather: null,
  terrain: makeTerrain(seed), scene: makeScene(seed), info: null,
  message: null, result: null, showCoverTitle: false, mapCards: [], upgradeCards: [],
  pingTimer: 0, alarmTimer: 0, seed
};
const audio = makeAudio();
function say(text, sub, colour, seconds) {
  game.message = { text, sub: sub || '', colour: colour || '#ffffff', until: performance.now() / 1000 + (seconds || 2.6) };
}
export function startSortie(missionId) {
  game.mission = missionById(missionId);
  game.selectedMission = missionId;
  game.state = newFlight(game.mission, game.hangar);
  game.drop = newDropSystem(game.mission);
  game.weather = makeWeather(game.mission, seed);
  game.terrain = makeTerrain(seed + missionId);
  game.scene = makeScene(seed + missionId);
  game.info = beaconInfo(game.state);
  game.screen = 'fly'; game.paused = false; game.help = false;
  game.result = null; game.showCoverTitle = false;
  say('DROP THE SUPPLIES', game.mission.name + ' — follow the green HSI needle', '#51ff9e', 3.2);
  audio.unlock();
}
function finishWin(landing) {
  const m = game.mission, s = game.state;
  const dScore = dropScore(game.drop.bestM, m.ringM);
  const timeScore = Math.round(clamp(118 - s.time * 0.28, 18, 100));
  const hullScore = Math.round(clamp(s.hull / s.maxHull * 100, 0, 100));
  const total = Math.round(dScore * 0.42 + landing.score * 0.36 + timeScore * 0.1 + hullScore * 0.12);
  const grade = total >= 88 ? 'S' : total >= 76 ? 'A' : total >= 62 ? 'B' : total >= 46 ? 'C' : 'D';
  const coins = Math.round(m.reward * (0.45 + total / 130));
  const points = total * 10 + (grade === 'S' ? 250 : 0);
  game.result = { title: m.place + ' — crew supplied, skis on the ice',
    detail: 'Pods down, patient aboard, aurora overhead. The north keeps its own — tonight, so did you.',
    dropGrade: dropGrade(game.drop.bestM, m.ringM), bestM: game.drop.bestM ?? 0, dropScore: dScore,
    landScore: landing.score, centreM: landing.centreM, sinkFpm: landing.sinkFpm,
    timeScore, hullScore, time: s.time, fuelLeft: s.fuel, hullLeft: s.hull, grade, coins, points, total };
  game.screen = 'win';
  game.hangar.coins += coins; game.hangar.points += points;
  game.hangar.unlocked = Math.min(8, Math.max(game.hangar.unlocked, m.id + 1));
  game.hangar.log.push(m.name + ' grade ' + grade + ' (' + total + ')');
  if (game.hangar.log.length > 24) game.hangar.log.shift();
  saveHangar(game.hangar);
  audio.win();
}
function finishLose(cause) {
  const s = game.state;
  game.result = { title: cause.title, detail: cause.detail, cause: cause.cause,
    hullLeft: Math.max(0, s.hull - 55), time: s.time };
  s.hull = Math.max(0, s.hull - 55);
  game.screen = 'lose';
  game.hangar.log.push(game.mission.name + ' lost: ' + cause.title);
  saveHangar(game.hangar);
  audio.lose();
}
function tryDrop() {
  if (game.screen !== 'fly' || game.paused) return;
  if (game.state.phase !== 'drop') { say('PODS AWAY ALREADY', 'Land on the flare line', '#ffd88a', 1.8); return; }
  const pod = releasePod(game.drop, game.state);
  if (!pod) { say('NO PODS LEFT', 'Land and report', '#ff6b6b', 2); return; }
  audio.dropRelease();
  say('POD AWAY!', game.drop.podsLeft + ' pods remaining', '#ffd23e', 1.6);
}
const inputCtl = makeInput(canvas, (action, data) => {
  audio.unlock();
  if (action === 'pointer') { handlePointer(data); return; }
  if (game.screen === 'map') {
    if (action === 'confirm') startSortie(game.selectedMission);
    return;
  }
  if (game.screen === 'win') {
    if (action === 'confirm') { game.selectedMission = Math.min(8, game.mission.id + 1); game.screen = 'map'; }
    if (action === 'restart') startSortie(game.mission.id);
    if (action === 'pause') game.screen = 'map';
    return;
  }
  if (game.screen === 'lose') {
    if (action === 'restart') startSortie(game.mission.id);
    if (action === 'confirm' || action === 'pause') game.screen = 'map';
    return;
  }
  // Flying.
  switch (action) {
    case 'drop': tryDrop(); break;
    case 'flaps':
      game.state.flaps = !game.state.flaps;
      say(game.state.flaps ? 'FLAPS DOWN' : 'FLAPS UP', '', '#cfe9ff', 1.2); audio.click(); break;
    case 'skis':
      game.state.skis = !game.state.skis;
      say(game.state.skis ? 'SKIS DOWN' : 'SKIS UP — LANDING GEAR WARNING', '', game.state.skis ? '#51ff9e' : '#ff6b6b', 1.6);
      audio.click(); break;
    case 'camera':
      game.camera = game.camera === 'cockpit' ? 'chase' : 'cockpit';
      say(game.camera === 'chase' ? 'CHASE CAMERA' : 'COCKPIT CAMERA', '', '#cfe9ff', 1.2); break;
    case 'pause': game.paused = !game.paused; break;
    case 'help': game.help = !game.help; game.paused = game.help; break;
    case 'mute': audio.setMuted(!audio.isMuted()); say(audio.isMuted() ? 'SOUND OFF' : 'SOUND ON', '', '#cfe9ff', 1.2); break;
    case 'restart': startSortie(game.mission.id); break;
    case 'assist': game.assist = !game.assist; say('BEACON ASSIST ' + (game.assist ? 'ON' : 'OFF'), '', '#51ff9e', 1.4); break;
  }
});
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (game.screen === 'map') {
    if (/^[1-8]$/.test(k)) {
      const id = parseInt(k, 10);
      if (id <= game.hangar.unlocked) { game.selectedMission = id; audio.click(); }
      else say('LOCKED', 'Finish the previous sortie first', '#ff6b6b', 1.6);
    }
    if (k === 'tab') {
      e.preventDefault();
      const idx = UPGRADES.findIndex(u => u.key === game.selectedUpgrade);
      game.selectedUpgrade = UPGRADES[(idx + 1) % UPGRADES.length].key;
    }
    if (k === 'u') buySelected();
    if (k === 'm') audio.setMuted(!audio.isMuted());
    if (k === 'h') { game.help = !game.help; }
  }
});
function buySelected() {
  const res = buyUpgrade(game.hangar, game.selectedUpgrade);
  if (res.ok) { saveHangar(game.hangar); audio.buy(); say('UPGRADED', game.selectedUpgrade + ' level ' + res.level, '#51ff9e', 1.8); }
  else say(res.why === 'maxed' ? 'ALREADY MAXED' : 'NOT ENOUGH COINS', '', '#ff6b6b', 1.8);
}
function handlePointer(data) {
  if (game.screen === 'map') {
    for (const card of game.mapCards) {
      if (data.x >= card.x && data.x <= card.x + card.w && data.y >= card.y && data.y <= card.y + card.h) {
        if (card.missionId <= game.hangar.unlocked) {
          if (game.selectedMission === card.missionId) startSortie(card.missionId);
          else { game.selectedMission = card.missionId; audio.click(); }
        }
        return;
      }
    }
    for (const card of game.upgradeCards) {
      if (data.x >= card.x && data.x <= card.x + card.w && data.y >= card.y && data.y <= card.y + card.h) {
        game.selectedUpgrade = card.key; buySelected(); return;
      }
    }
  } else if (game.screen === 'fly') {
    inputCtl.setMouse(true);
  }
}
function step(dt, t) {
  if (game.screen !== 'fly' || game.paused) { audio.update(0, 0, false); return; }
  const input = inputCtl.poll();
  stepWeather(game.weather, dt, t);
  stepFlight(game.state, input, game.mission, game.hangar, game.weather, dt);
  game.info = beaconInfo(game.state);
  const events = stepPods(game.drop, game.mission, dt);
  for (const ev of events) {
    const good = ev.distM <= game.mission.ringM;
    audio.podLanded(good);
    say(good ? 'POD IN THE RING!' : 'POD DOWN ' + Math.round(ev.distM) + ' m OUT',
        dropGrade(game.drop.bestM, game.mission.ringM), good ? '#51ff9e' : '#ffd88a', 2.6);
    if (game.state.phase === 'drop' && (good || game.drop.podsLeft === 0)) {
      game.state.phase = 'land';
      setTimeout(() => { if (game.screen === 'fly') say('NOW LAND', 'Flare line ahead — flaps, 80 kt, gentle sink', '#51ff9e', 3); }, 1400);
    }
  }
  // Beacon ping rate rises as range closes; stall/ice alarms nag.
  game.pingTimer -= dt;
  const dist = game.state.phase === 'drop' ? game.info.distM : game.info.runwayDistM;
  if (game.pingTimer <= 0) { audio.beaconPing(dist); game.pingTimer = clamp(dist / 2600, 0.35, 2.2); }
  game.alarmTimer -= dt;
  if ((game.state.stalled || game.state.icing > 0.6) && game.alarmTimer <= 0) {
    audio.alarm(); game.alarmTimer = 0.9;
  }
  audio.update(game.state.throttle, game.state.speedKt, true);
  // Touchdown judgement.
  if (game.state.altFt <= 0) {
    game.state.altFt = 0;
    if (!game.state.skis) {
      finishLose({ cause: 'hard', title: 'BELLY LANDING', detail: 'Skis were up. The ice took the fuselage instead.' });
      return;
    }
    const landing = judgeTouchdown(game.state, game.hangar);
    if (landing.ok && game.state.phase === 'land') finishWin(landing);
    else if (landing.ok) finishLose({ cause: 'terrain', title: 'LANDED WITHOUT DROPPING',
      detail: 'A fine landing — but the crew still has no supplies.' });
    else if (game.state.fuel <= 0 && game.state.phase === 'land' && !landing.ok && landing.cause === 'terrain') {
      finishLose(crashCause(game.state, game.mission));
    } else finishLose(landing);
  }
  if (game.state.altFt > 5200) { game.state.altFt = 5200; say('SERVICE CEILING', 'Descend to the rescue', '#ffd88a', 1.6); }
}
// Deterministic screenshot setups: real renders of real game states.
function setupShot(name) {
  game.hangar = { coins: 860, points: 1240, levels: { engine: 1, deice: 1, avionics: 2, skis: 1, armor: 1, light: 1 },
                  unlocked: 8, log: ['Night Ship Rescue grade A (82)'] };
  if (name === 'cover' || name === 'play') {
    startSortie(5);
    const s = game.state;
    s.x = 40; s.y = -1380; s.heading = 2; s.altFt = 470; s.speedKt = 104; s.throttle = 0.58;
    s.pitch = -2; s.roll = 3; s.vsiFpm = -320; s.fuel = 74; s.icing = 0.22; s.time = 96;
    game.info = beaconInfo(s);
    game.showCoverTitle = name === 'cover';
    if (name === 'cover') game.assist = false;
    game.message = null;
  } else if (name === 'map') {
    game.screen = 'map'; game.selectedMission = 5; game.selectedUpgrade = 'deice';
    startSortieSilent();
    game.screen = 'map';
  } else if (name === 'win') {
    startSortie(5);
    const s = game.state;
    s.x = 8; s.y = 2280; s.heading = 1; s.altFt = 46; s.speedKt = 79; s.throttle = 0.3;
    s.pitch = 3; s.roll = 1; s.vsiFpm = -210; s.fuel = 41; s.icing = 0.18; s.time = 174; s.phase = 'land'; s.flaps = true;
    game.drop.bestM = 38; game.drop.podsLeft = 1;
    game.drop.landed = [{ x: 24, y: -30, distM: 38 }];
    game.info = beaconInfo(s);
    finishWin({ ok: true, score: 91, centreM: 8, sinkFpm: 210, speedKt: 79 });
    game.message = null;
  } else if (name === 'lose') {
    startSortie(4);
    const s = game.state;
    s.x = -180; s.y = -1500; s.heading = 14; s.altFt = 320; s.speedKt = 61; s.throttle = 0.9;
    s.pitch = -9; s.roll = 18; s.vsiFpm = -1650; s.fuel = 52; s.icing = 0.88; s.time = 141; s.stalled = true;
    game.info = beaconInfo(s);
    finishLose({ cause: 'icing', title: 'ICING STALL',
      detail: 'Wing ice raised the stall speed past your airspeed. Frost sealed the canopy as lift died.' });
    game.message = null;
  }
}
function startSortieSilent() {
  game.mission = missionById(game.selectedMission);
  game.state = newFlight(game.mission, game.hangar);
  game.drop = newDropSystem(game.mission);
  game.weather = makeWeather(game.mission, seed);
  game.info = beaconInfo(game.state);
}
if (shot) setupShot(shot); else startSortieSilent();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (!shot) step(dt, t);
  else if (game.screen === 'fly') { game.info = beaconInfo(game.state); }
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (game.screen === 'map') drawMapScreen(ctx, game, t);
  else if (game.screen === 'win') drawEndScreen(ctx, game, t, true);
  else if (game.screen === 'lose') drawEndScreen(ctx, game, t, false);
  else drawFlight(ctx, game, t);
  if (game.help) drawHelpOverlay(ctx, game);
  if (game.paused && game.screen === 'fly' && !game.help) {
    ctx.fillStyle = 'rgba(4,10,22,0.55)'; ctx.fillRect(0, 0, 1280, 480);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 56px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 228);
    ctx.font = 'bold 21px system-ui, sans-serif'; ctx.fillStyle = '#ffd88a';
    ctx.fillText('P resume · H handbook · M mute · R restart', 640, 268);
    ctx.textAlign = 'left';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Playtest / debug surface (also handy for curious pilots in devtools).
window.__auroraWing = { game, startSortie, tryDrop, buySelected, audio, inputCtl,
  version: '1.0.0', missions: MISSIONS, upgrades: UPGRADES };
