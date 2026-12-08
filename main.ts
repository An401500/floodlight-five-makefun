// Floodlight Five, handed in.
//
// This program is the entry's courier: it copies the game (game/, plain static files
// a desktop browser plays offline) and its screenshots (screenshots/) from beside
// this file into the output directory, then writes dossier.json there with
// buildDossier from the vendored make.fun library — the summary of the game and its
// pictures that the judge reads.
//
// Run it the way the grader does, with the output directory named by the
// environment outside the grader's container:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer holds an entry to; buildDossier refuses anything over them,
// so a refusal here is the same refusal the grader would give, readable in time.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(root, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  // A one-line receipt for whoever ran this locally: what was handed in, in numbers.
  let gameFiles = 0;
  let gameBytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) {
        gameFiles += 1;
        gameBytes += statSync(path).size;
      }
    }
  };
  walk(join(outputDir, 'game'));
  const shots = readdirSync(join(outputDir, 'screenshots')).filter((name) => !name.startsWith('.')).length;
  console.log(`main.ts: handed in ${gameFiles} game files (${gameBytes} bytes), ${shots} screenshots, dossier.json ${dossier.length} bytes`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: the dossier was refused, so nothing was handed in: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
