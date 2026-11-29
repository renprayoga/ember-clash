// EMBER CLASH — the hand-in program (Node 22+, standard library only).
//
// The game itself is plain static files under game/ (index.html plus ES
// modules, no library, no network request). This program copies game/ and
// screenshots/ beside it into /output and writes /output/dossier.json —
// the summary the judge reads — using the vendored make.fun library.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json in the kit). text_max_bytes is
// the only cap that shapes the dossier's bytes; the rest refuse an entry the
// scorer would refuse anyway — more than 4 screenshots, or one over 256 KiB;
// more than 993 entries in game/, or 48 MiB of game files; a path under
// game/ over 1000 bytes. game/ + screenshots/ + dossier.json share the
// platform's own cap of 1000 entries and 64 MiB in /output, so keep room.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * List every path under game/, relative to it, directories included.
 * A breadth-first walk: the queue holds directories still to open.
 * Returns the paths plus whether any directory could not be read.
 */
function listGameFiles(gameDir: string): { paths: string[]; unreadable: boolean } {
  const found: string[] = [];
  const queue: string[] = [''];
  let unreadable = false;
  while (queue.length > 0) {
    const rel = queue.shift()!;
    const dir = rel === '' ? gameDir : join(gameDir, rel);
    let listing;
    try {
      listing = readdirSync(dir, { withFileTypes: true });
    } catch {
      unreadable = true;
      continue;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      found.push(path);
      if (entry.isDirectory()) queue.push(path);
    }
  }
  return { paths: found, unreadable };
}

/**
 * Every refusal buildDossier would make, one line each. buildDossier stops
 * at the first refusal it meets, so a single run of this program names all
 * of them at once instead of one at a time.
 */
function listRefusals(rootDir: string): string[] {
  const found: string[] = [];
  const gameDir = join(rootDir, 'game');
  if (!isDir(gameDir)) {
    found.push('dossier: no game/ directory here (it holds the static files, index.html at its root)');
    return found;
  }
  let entries = 0;
  let bytes = 0;
  let indexBytes: number | undefined;
  const { paths, unreadable } = listGameFiles(gameDir);
  for (const path of paths) {
    if (Buffer.byteLength(path) > caps.game_path_max_bytes) {
      found.push(`dossier cap: the path game/${path} runs ${Buffer.byteLength(path)} bytes (cap ${caps.game_path_max_bytes})`);
    }
    entries += 1;
    const full = join(gameDir, path);
    const st = lstatSync(full);
    if (st.isDirectory()) continue;
    if (!st.isFile()) {
      found.push(`dossier: game/${path} is a link or special file, not a plain file (game/ holds plain files only)`);
      continue;
    }
    bytes += st.size;
    if (path === 'index.html') indexBytes = st.size;
  }
  if (unreadable) found.push('dossier: a directory under game/ cannot be read');
  if (entries > caps.game_max_files) {
    found.push(`dossier cap: game/ holds ${entries} files and directories (cap ${caps.game_max_files})`);
  }
  if (bytes > caps.game_max_bytes) {
    found.push(`dossier cap: the files under game/ add up to ${bytes} bytes (cap ${caps.game_max_bytes})`);
  }
  if (indexBytes === undefined) {
    found.push('dossier: game/index.html is missing (the page a browser opens, at the root of game/)');
  } else if (indexBytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: game/index.html runs ${indexBytes} bytes (cap ${INDEX_HTML_MAX_BYTES})`);
  }

  const shotsDir = join(rootDir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push('dossier: no screenshots/ directory here (the first image by name is the cover)');
    return found;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
  if (shots.length > maxShots) {
    found.push(`dossier cap: screenshots/ holds ${shots.length} files (cap ${maxShots})`);
  }
  const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name holds letters, digits and . _ -, 1 to 128 characters, never starting with . or -`);
    }
    const st = lstatSync(join(shotsDir, name));
    if (st.size > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} runs ${st.size} bytes (cap ${maxShotBytes})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(join(shotsDir, name), 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const png = head.equals(pngHead);
    const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!png && !jpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return found;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json is in ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = listRefusals(out);
  if (found.length === 0) {
    console.error(`main.ts: dossier.json was not written: ${err.message}`);
  } else {
    console.error([
      `main.ts: dossier.json was not written — buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
      ...found.map((line) => `  ${line}`),
      `(buildDossier stopped at the first it met: ${err.message})`,
    ].join('\n'));
  }
  process.exitCode = 1;
}
