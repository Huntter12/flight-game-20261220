// Supply pods: ballistic fall with wind drift, parachute drag and ring scoring.
import { clamp, PHYSICS } from './config.js';
import { windVector } from './weather.js';

export function newDropSystem(mission) {
  return { podsLeft: mission.pods, falling: [], landed: [], bestM: null, drops: 0 };
}
export function releasePod(drop, state) {
  if (drop.podsLeft <= 0) return null;
  drop.podsLeft--; drop.drops++;
  const ms = state.speedKt * 0.514444;
  const hdg = state.heading * Math.PI / 180;
  const pod = { x: state.x, y: state.y, altM: state.altFt * PHYSICS.metrePerFoot,
    vx: Math.sin(hdg) * ms, vy: Math.cos(hdg) * ms, vz: state.vsiFpm * 0.00508, chute: false };
  drop.falling.push(pod);
  return pod;
}
export function stepPods(drop, mission, dt) {
  const wind = windVector(mission);
  const events = [];
  for (const pod of drop.falling) {
    pod.chute = pod.altM < 150;
    const dragK = pod.chute ? 1.5 : 0.16;
    pod.vx += (wind.x - pod.vx) * dragK * dt;
    pod.vy += (wind.y - pod.vy) * dragK * dt;
    pod.vz -= PHYSICS.gravityPod * dt;
    const terminal = pod.chute ? -13 : -58;
    if (pod.vz < terminal) pod.vz = terminal;
    pod.x += pod.vx * dt; pod.y += pod.vy * dt; pod.altM += pod.vz * dt;
    if (pod.altM <= 0) {
      pod.altM = 0;
      const distM = Math.hypot(pod.x, pod.y);
      drop.landed.push({ x: pod.x, y: pod.y, distM });
      if (drop.bestM === null || distM < drop.bestM) drop.bestM = distM;
      events.push({ type: 'pod-landed', distM });
    }
  }
  drop.falling = drop.falling.filter(p => p.altM > 0);
  return events;
}
// Where a pod released right now would land (avionics predictor + playtest oracle).
export function predictLanding(state, mission) {
  const wind = windVector(mission);
  const ms = state.speedKt * 0.514444;
  const hdg = state.heading * Math.PI / 180;
  let x = state.x, y = state.y, altM = state.altFt * PHYSICS.metrePerFoot;
  let vx = Math.sin(hdg) * ms, vy = Math.cos(hdg) * ms, vz = state.vsiFpm * 0.00508;
  const dt = 0.05;
  for (let i = 0; i < 2400 && altM > 0; i++) {
    const dragK = altM < 150 ? 1.5 : 0.16;
    vx += (wind.x - vx) * dragK * dt; vy += (wind.y - vy) * dragK * dt;
    vz = Math.max(vz - PHYSICS.gravityPod * dt, altM < 150 ? -13 : -58);
    x += vx * dt; y += vy * dt; altM += vz * dt;
  }
  return { x, y, distM: Math.hypot(x, y) };
}
export function dropScore(bestM, ringM) {
  if (bestM === null) return 0;
  if (bestM <= ringM * 0.35) return 100;
  if (bestM <= ringM) return Math.round(96 - (bestM / ringM) * 26);
  return Math.round(clamp(70 - (bestM - ringM) * 0.09, 0, 70));
}
export function dropGrade(bestM, ringM) {
  if (bestM === null) return 'NO DROP';
  if (bestM <= ringM * 0.35) return 'BULLSEYE';
  if (bestM <= ringM) return 'IN THE RING';
  if (bestM <= ringM * 2.2) return 'RECOVERABLE';
  return 'LOST ON THE ICE';
}
