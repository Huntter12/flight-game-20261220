// Polar weather: wind vector, gusts, whiteout density and icing accretion over time.
import { clamp, makeRng } from './config.js';

export function windVector(mission) {
  // windFrom is the compass direction the wind blows FROM; return the push vector (m/s, x east, y north).
  const ktToMs = 0.514444;
  const toward = (mission.windFrom + 180) * Math.PI / 180;
  return { x: Math.sin(toward) * mission.windKt * ktToMs, y: Math.cos(toward) * mission.windKt * ktToMs };
}
export function makeWeather(mission, seed) {
  return { mission, rng: makeRng(seed * 7919 + mission.id * 131), gustPhase: 0, gustNow: 0,
           whiteout: 1 - mission.visibility, snowRate: 0.4 + (1 - mission.visibility) * 1.6 };
}
export function stepWeather(w, dt, t) {
  w.gustPhase += dt * (0.5 + w.mission.gust);
  const base = Math.sin(w.gustPhase * 1.7) * 0.6 + Math.sin(w.gustPhase * 4.3 + 1.3) * 0.4;
  w.gustNow = base * w.mission.gust; // -1..1 scaled by mission gustiness
  // Whiteout breathes: squalls roll through on a slow cycle.
  const squall = 0.5 + 0.5 * Math.sin(t * 0.11 + w.mission.id);
  w.whiteout = clamp((1 - w.mission.visibility) * (0.65 + squall * 0.7), 0, 0.92);
  return w;
}
export function icingRate(mission, altitudeFt, deiceLevel) {
  // Worst icing in the supercooled band; boots shed it continuously.
  const band = altitudeFt > 500 && altitudeFt < 2600 ? 1 : 0.35;
  return mission.icing * 0.016 * band - deiceLevel * 0.011;
}
export function weatherLabel(mission) {
  return 'WIND ' + String(mission.windFrom).padStart(3, '0') + '°/' + mission.windKt + 'KT · ' +
    mission.tempC + '°C · VIS ' + Math.round(mission.visibility * 10) + 'KM';
}
