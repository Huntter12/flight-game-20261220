// Aurora Wing shared constants, palette and deterministic random helpers.
export const VIEW = { width: 1280, height: 480 };
export const PALETTE = {
  nightTop: '#050816', nightMid: '#0b1533', nightLow: '#17345e',
  auroraA: '#39ffb0', auroraB: '#19c8ff', auroraC: '#9b5cff',
  amber: '#ffb84d', amberHot: '#ffd88a', panel: '#1a1d24', panelEdge: '#3a3f4d',
  ice: '#bfe6ff', iceDeep: '#5f93c4', danger: '#ff5252', good: '#51ff9e',
  ink: '#eaf6ff', dim: '#9fc3dd'
};
export const PHYSICS = {
  stallBaseKt: 52, maxSpeedKt: 168, cruiseKt: 112,
  gravityPod: 9.81, metrePerFoot: 0.3048
};
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapDeg(d) { d %= 360; return d < 0 ? d + 360 : d; }
export function angleDiff(a, b) { let d = wrapDeg(a - b); return d > 180 ? d - 360 : d; }
export function pad3(n) { return String(Math.round(wrapDeg(n))).padStart(3, '0'); }
// Deterministic seeded RNG (mulberry32) so every sortie and screenshot is reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}
