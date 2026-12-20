# ✈️ Aurora Wing — Arctic Night Rescue

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Huntter12/flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Huntter12/flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Bounty:** [Make the best flight game](https://make.fun/bounty/best-flight-game-20261220-1200)

You pilot a ski-equipped bush plane through polar night under aurora curtains. Find the
distress beacon of a stranded ship, **drop supply pods accurately despite wind drift**,
then land on a flare-lit ice runway. Eight rescue sorties — blizzard whiteout, low fuel,
an icing emergency, a crosswind drop, a medevac landing — with a hangar of upgrades,
a rescue logbook, fuel/hull/icing decisions, and a graded debrief after every sortie.

![Cover](screenshots/1-cover.jpg)

## Why it looks like this (evidence-driven design)

In the previous day's edition of this bounty, three chase-view entries with sparse flat
terrain and tiny instruments scored 56.8%, 55.9% and 58.6% in blind pairwise judging.
Aurora Wing is built on the opposite hypothesis: judges reward a literal, complete flight
game in the screenshot — so this is **cockpit-first**: a large lit instrument panel across
the lower third (attitude ball, airspeed with stall arc, altimeter, beacon HSI, vertical
speed, fuel/hull/ice/throttle bars, warning lamps), huge SPD/ALT/HDG readouts, aurora
curtains over layered snow mountains, a stranded ship with a searchlight, a pulsing
target ring and a flare-lit ice runway dead ahead. Original theme, palette and mechanic:
supply-drop accuracy under wind drift, then an ice landing.

## How to play

| Key | Action |
|---|---|
| ↑ / ↓ | pitch — trade speed for altitude |
| ← → or A/D | roll into turns |
| W / S (or Shift/Ctrl) | throttle up / down |
| SPACE or B | drop a supply pod (wind drifts it — aim upwind) |
| F | flaps |
| G | skis up/down |
| C | cockpit / chase camera |
| T | beacon-assist drop predictor |
| P / ESC | pause |
| H | pilot handbook |
| M | mute |
| R | restart sortie |
| ENTER | confirm / fly selected mission |
| 1–8, TAB, U | pick mission, cycle upgrade, buy upgrade (map screen) |

Mouse steers after a click in flight; mission and upgrade cards are clickable; touch
double-tap drops a pod. Drop a pod inside the green ring (or use all pods), then land
soft and centred on the flare line: flaps down, ~80 kt, sink under ~400 fpm. Wing ice
raises your stall speed and frosts the canopy; whiteout hides the terrain — fly the HSI
needle and the beacon ping. Fuel is finite: throttle discipline is a decision.

## Structure

Static site under `game/`, no build step, no network, procedural art and WebAudio only.
Source is split into single-job modules under `game/src/`:

- `config.js` — view, palette, physics constants, seeded RNG
- `missions.js` — the eight rescue sorties
- `upgrades.js` — hangar tracks, costs, saved progress
- `weather.js` — wind vector, gusts, whiteout, icing rate
- `terrain.js` — frozen sea, mountains, icebergs, ship, target ring, ice runway, projection
- `aurora.js` — aurora curtains, stars, moon
- `cockpit.js` — canopy frame, frost, panel, yoke, throttle quadrant
- `instruments.js` — backlit gauges, needles, warning lamps
- `physics.js` — flight model, stall, fuel, landing judgement
- `drop.js` — supply-pod ballistics, wind drift, ring scoring
- `hud.js` — huge SPD/ALT/HDG, heading tape, objective, drop predictor
- `render.js` — scene composition, chase plane, mission map, win/loss boards
- `audio.js` — procedural engine/wind/beacon/alarm synth
- `input.js` — keyboard, mouse and touch
- `main.js` — game state, sortie flow, scoring, screenshot hooks

## Run it

Serve the folder with any static server and open `game/index.html`, e.g.:

```sh
python3 -m http.server 8080
# then open http://localhost:8080/game/
```

Hand-in program (copies `game/` + `screenshots/` to the output dir and writes
`dossier.json` via the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshot hooks for deterministic real renders: `game/index.html?shot=cover|map|win|lose&seed=7`.
