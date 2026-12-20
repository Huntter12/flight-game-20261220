// Aurora Wing — Arctic Night Rescue: entry program for the make.fun flight-game bounty.
// The game itself is the static site under game/ (canvas cockpit flight sim, ES modules,
// procedural art and WebAudio, no network). This program hands it in: it copies game/ and
// screenshots/ from beside this file into the output directory (MAKEFUN_OUTPUT_DIR outside
// the grader, /output inside it) and writes dossier.json with the vendored make.fun library.
//
// Grader-sandbox rules honoured here: only the CONTENTS of the output directory are ever
// cleaned (the directory itself is a root-owned mount point in the grader and must never
// be removed), everything written stays inside the output directory, and every copy is
// chmodded readable so a different-uid reader can open it.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// Clean only the contents of the output dir, never the dir itself.
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
// Make every copied file world-readable (and directories traversable) for the grader reader.
function makeReadable(dir: string): void {
  chmodSync(dir, 0o755);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) makeReadable(path);
    else chmodSync(path, 0o644);
  }
}
makeReadable(join(out, 'game'));
makeReadable(join(out, 'screenshots'));

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  chmodSync(join(out, 'dossier.json'), 0o644);
  console.log('Aurora Wing handed in: game/, screenshots/ and dossier.json written to ' + out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written: buildDossier refuses this entry: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
