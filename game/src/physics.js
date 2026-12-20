// Flight model: throttle/energy discipline, stall, icing, fuel, hull and landing judgement.
import { clamp, wrapDeg, PHYSICS } from './config.js';
import { windVector, icingRate } from './weather.js';
import { RUNWAY } from './terrain.js';

export function newFlight(mission, hangar) {
  return {
    x: 0, y: -mission.startDist, heading: 0, altFt: mission.startAlt,
    speedKt: 108, throttle: 0.62, pitch: 0, roll: 0, vsiFpm: 0,
    fuel: mission.fuel, hull: 100 + hangar.levels.armor * 18, maxHull: 100 + hangar.levels.armor * 18,
    icing: 0, flaps: false, skis: true, phase: 'drop', time: 0,
    horizonY: 205, stalled: false, buffet: 0
  };
}
export function stallSpeedKt(state, mission) {
  return PHYSICS.stallBaseKt + state.icing * 46 - (state.flaps ? 9 : 0);
}
export function stepFlight(state, input, mission, hangar, weather, dt) {
  const eng = hangar.levels.engine;
  state.time += dt;
  // Controls answer at every speed, but authority fades near the stall.
  const authority = clamp((state.speedKt - 38) / 60, 0.25, 1);
  state.throttle = clamp(state.throttle + input.throttle * dt * (0.55 + eng * 0.12), 0, 1);
  const targetRoll = input.roll * 42 * authority + weather.gustNow * 7;
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 3.2);
  const targetPitch = input.pitch * 13 * authority;
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 2.6);
  // Energy: throttle adds, pitch trades, drag and flaps bleed.
  const maxKt = PHYSICS.maxSpeedKt + eng * 9;
  const thrust = (state.throttle - 0.42) * (26 + eng * 5);
  const gravityTrade = -Math.sin(state.pitch * Math.PI / 180) * 52;
  const drag = (state.speedKt - 96) * 0.10 + (state.flaps ? 4.5 : 0) + state.icing * 5;
  state.speedKt = clamp(state.speedKt + (thrust + gravityTrade - drag) * dt, 24, maxKt);
  const stall = stallSpeedKt(state, mission);
  state.stalled = state.speedKt < stall;
  state.buffet = state.stalled ? clamp((stall - state.speedKt) / 22, 0, 1) : 0;
  // Vertical speed from pitch and lift; a stall drops the nose and the altitude.
  let vsi = Math.sin(state.pitch * Math.PI / 180) * state.speedKt * 34
    + (state.throttle - 0.5) * 260 - (state.flaps ? 60 : 0);
  if (state.stalled) vsi -= 900 + state.buffet * 1400;
  if (state.fuel <= 0) vsi -= 420;
  state.vsiFpm += (vsi - state.vsiFpm) * Math.min(1, dt * 2.2);
  state.altFt += state.vsiFpm / 60 * dt;
  // Turn rate from bank, ground track pushed by wind.
  const turnRate = Math.tan(state.roll * Math.PI / 180) * 620 / Math.max(state.speedKt, 40);
  state.heading = wrapDeg(state.heading + turnRate * dt);
  const ms = state.speedKt * 0.514444;
  const hdg = state.heading * Math.PI / 180;
  const wind = windVector(mission);
  const gustPush = weather.gustNow * mission.gust * 3.2;
  state.x += (Math.sin(hdg) * ms + wind.x + gustPush) * dt;
  state.y += (Math.cos(hdg) * ms + wind.y) * dt;
  // Fuel, icing.
  if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - dt * (0.22 + state.throttle * 0.85));
  else state.throttle = Math.max(0, state.throttle - dt * 0.8);
  state.icing = clamp(state.icing + icingRate(mission, state.altFt, hangar.levels.deice) * dt, 0, 1);
  state.horizonY = 205 + state.pitch * 4.6;
  return state;
}
export function beaconInfo(state) {
  const dx = 0 - state.x, dy = 0 - state.y;
  const distM = Math.hypot(dx, dy);
  const bearing = wrapDeg(Math.atan2(dx, dy) * 180 / Math.PI);
  const rdx = 0 - state.x, rdy = (RUNWAY.thresholdY + 260) - state.y;
  return { distM, bearing, runwayDistM: Math.hypot(rdx, rdy),
           runwayBearing: wrapDeg(Math.atan2(rdx, rdy) * 180 / Math.PI) };
}
// Judge a touchdown the moment altitude reaches the ice.
export function judgeTouchdown(state, hangar) {
  const onStrip = Math.abs(state.x) <= RUNWAY.halfWidth + 6 && state.y >= RUNWAY.thresholdY - 40 && state.y <= RUNWAY.farY + 60;
  const sink = -state.vsiFpm;
  const skiForgive = hangar.levels.skis * 130;
  if (!onStrip) {
    if (state.phase === 'drop') return { ok: false, cause: 'whiteout', title: 'DOWN ON THE PACK ICE',
      detail: 'You touched down short of the strip with supplies still aboard.' };
    return { ok: false, cause: 'terrain', title: 'OFF THE ICE STRIP',
      detail: 'The skis caught a pressure ridge beside the flare line.' };
  }
  if (sink > 780 + skiForgive) return { ok: false, cause: 'hard', title: 'HARD LANDING',
    detail: 'Sink rate ' + Math.round(sink) + ' fpm folded the ski gear.' };
  if (state.speedKt > 118 + hangar.levels.skis * 9) return { ok: false, cause: 'hard', title: 'TOO FAST TO STOP',
    detail: 'At ' + Math.round(state.speedKt) + ' kt the strip ran out under you.' };
  if (state.icing > 0.86 && state.stalled) return { ok: false, cause: 'icing', title: 'ICING STALL',
    detail: 'Ice-laden wings let go in the flare.' };
  const centre = Math.abs(state.x);
  const score = clamp(100 - centre * 1.15 - Math.max(0, sink - 180) * 0.055
    - Math.max(0, state.speedKt - 78) * 0.7, 5, 100);
  return { ok: true, score: Math.round(score), centreM: centre, sinkFpm: Math.round(sink),
           speedKt: Math.round(state.speedKt) };
}
export function crashCause(state, mission) {
  if (state.fuel <= 0 && state.altFt <= 2) return { cause: 'fuel', title: 'FUEL EXHAUSTED',
    detail: 'The engine quit over the ice with the strip still ahead.' };
  if (state.icing > 0.7) return { cause: 'icing', title: 'ICING STALL',
    detail: 'Wing ice raised the stall speed past your airspeed.' };
  if (mission.visibility < 0.6) return { cause: 'whiteout', title: 'WHITEOUT TERRAIN',
    detail: 'Blowing snow hid the ice until it filled the windscreen.' };
  return { cause: 'terrain', title: 'INTO THE ICE', detail: 'The frozen sea does not forgive a flown-into descent.' };
}
