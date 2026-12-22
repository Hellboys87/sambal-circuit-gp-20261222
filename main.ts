// Sambal Circuit GP — make.fun hand-in program (Node 22, stdlib only).
//
// The game itself is plain static files under game/ (index.html plus ES
// modules, all art and sound generated in code, no network requests).
// This program copies game/ and screenshots/ beside it into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json there using the kit's vendored buildDossier, so
// the judge reads exactly the summary the gate rebuilds and compares.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the gate scorer: 160 KiB of dossier text, at most four
// screenshots of 256 KiB each, and the game tree limits (993 entries,
// 48 MiB total, 1000-byte paths) that share /output's overall budget.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryIntoOutput(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shots = join(repoRoot, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outputDir, 'screenshots'), { recursive: true });
  }
}

copyEntryIntoOutput();
try {
  const dossier = buildDossier(outputDir, gateCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Sambal Circuit GP: dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Sambal Circuit GP: dossier refused — ${err.message}`);
    console.error('Check screenshot count/size and game/ tree limits, then rerun.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
