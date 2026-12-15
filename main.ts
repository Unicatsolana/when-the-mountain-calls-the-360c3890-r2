// When the Mountain Calls — an original ASCII roguelike, handed in for
// make.fun. The game is the static site under game/ (index.html plus ES
// modules, no build step, no network): one adventurer @ crosses a seeded
// mountain pass of nine connected regions, one keyboard turn at a time.
// Every beast telegraphs its next move, the four-slot pack is a set of
// verbs (throw rope, burn oil, ring bell, brace, feed), and the pass
// changes under snowfall for the walk home. This program copies game/
// and screenshots/ into the output directory and writes dossier.json
// there with the kit's vendored buildDossier, the summary the judge reads.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: they shape the dossier text and refuse an entry
// the gate would refuse (too many or too large screenshots, an
// oversized game/ tree), so a local run surfaces problems early.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`When the Mountain Calls handed in: game/ and screenshots/ copied to ${out}, dossier.json written.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry: ${err.message}`);
  process.exitCode = 1;
}
