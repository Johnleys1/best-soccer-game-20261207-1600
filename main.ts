// Kickoff Cup entry builder for best-soccer-game-20261207-1600.
//
// Copies the playable game and its screenshots into the output directory
// and writes the entry dossier there. Standard library only, no network.
//
// The grader runs this as `node /bot/main.ts` with its working directory
// at `/` and the repository read-only at /bot, handing it an output
// directory (MAKEFUN_OUTPUT_DIR, else /output) that is a mount point of
// its own. That mount point must never be removed, renamed, recreated or
// chmodded: the program may only clear the entries *inside* it.

import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is where this file lives, never the process working
// directory (the grader starts in /, not in the repo).
const repoDir = dirname(fileURLToPath(import.meta.url));

// The competition's dossier limits, from its gate.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

// The output directory: the environment's, else the grader's /output.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Make sure the output directory exists, then clear only the entries
// inside it. The directory itself is left alone: on the grader it is a
// mount point that cannot be removed, renamed, recreated or chmodded,
// and it starts empty, so there is never anything to clear but stale
// entries a previous run left behind.
mkdirSync(outputDir, { recursive: true });
for (const entry of readdirSync(outputDir)) {
  rmSync(join(outputDir, entry), { recursive: true, force: true });
}

// The whole playable game and its screenshots, copied in as they stand.
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

// The dossier, built from the output as the scorer will build it, and
// written beside the game it describes.
const dossier = buildDossier(outputDir, DOSSIER_CAPS);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
