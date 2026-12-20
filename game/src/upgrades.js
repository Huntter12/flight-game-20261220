// Hangar upgrades bought with rescue coins; each track changes how a sortie is flown.
export const UPGRADES = [
  { key: 'engine', name: 'Turbo Engine', icon: 'ENG', max: 3, baseCost: 180,
    desc: '+top speed, faster throttle answer, better climb' },
  { key: 'deice', name: 'De-Ice Boots', icon: 'ICE', max: 3, baseCost: 160,
    desc: 'Sheds wing ice and canopy frost far faster' },
  { key: 'avionics', name: 'Beacon Finder', icon: 'BCN', max: 3, baseCost: 150,
    desc: 'Sharper beacon bearing, drop-drift predictor pip' },
  { key: 'skis', name: 'Powder Skis', icon: 'SKI', max: 3, baseCost: 140,
    desc: 'Forgives faster, firmer ice landings' },
  { key: 'armor', name: 'Hull Plating', icon: 'HUL', max: 3, baseCost: 170,
    desc: '+hull strength against hard arrivals' },
  { key: 'light', name: 'Searchlight', icon: 'LGT', max: 3, baseCost: 130,
    desc: 'Brighter strip flares seen through whiteout' }
];
export function freshHangar() {
  return { coins: 420, points: 0, levels: { engine: 0, deice: 0, avionics: 0, skis: 0, armor: 0, light: 0 },
           unlocked: 1, log: [] };
}
export function upgradeCost(def, level) { return Math.round(def.baseCost * (1 + level * 0.9)); }
export function buyUpgrade(hangar, key) {
  const def = UPGRADES.find(u => u.key === key);
  if (!def) return { ok: false, why: 'unknown' };
  const lvl = hangar.levels[key] || 0;
  if (lvl >= def.max) return { ok: false, why: 'maxed' };
  const cost = upgradeCost(def, lvl);
  if (hangar.coins < cost) return { ok: false, why: 'coins', cost };
  hangar.coins -= cost;
  hangar.levels[key] = lvl + 1;
  return { ok: true, cost, level: lvl + 1 };
}
export function loadHangar() {
  try {
    const raw = localStorage.getItem('aurora-wing-hangar');
    if (raw) { const h = JSON.parse(raw); if (h && h.levels) return Object.assign(freshHangar(), h); }
  } catch (e) { /* storage unavailable: fly with a fresh hangar */ }
  return freshHangar();
}
export function saveHangar(hangar) {
  try { localStorage.setItem('aurora-wing-hangar', JSON.stringify(hangar)); } catch (e) { /* ignore */ }
}
