// Lantern Vale. Run with Node 22.18+ from any directory, without a build step.
import { cpSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const source = import.meta.dirname;
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || process.env.OUTPUT_DIR || '/output');
const folders = ['game', 'screenshots'] as const;
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function checkDirectory(directory: string): void {
  if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`Missing asset directory or unexpected link: ${directory}`);
  }
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) checkDirectory(path);
    else if (!entry.isFile()) throw new Error(`Expected a regular file: ${path}`);
  }
}

function copyGameAssets(): void {
  // Validate both input trees before writing. Never include local handoff files.
  for (const folder of folders) {
    const input = join(source, folder);
    const toOutput = relative(input, output);
    if (!isAbsolute(toOutput) && toOutput !== '..' && !toOutput.startsWith('..' + sep)) {
      throw new Error(`Output must be outside ${input}`);
    }
    checkDirectory(input);
  }
  if (!lstatSync(join(source, 'game', 'index.html'), { throwIfNoEntry: false })?.isFile()) {
    throw new Error('Missing game/index.html');
  }

  const images = readdirSync(join(source, 'screenshots'), { withFileTypes: true });
  if (images.length < 3 || images.length > 4 ||
      images.some(file => !file.isFile() || !/^[a-zA-Z0-9_][a-zA-Z0-9._-]*\.(png|jpe?g)$/i.test(file.name))) {
    throw new Error('Expected three or four browser screenshots in PNG or JPEG format.');
  }

  // Leave unrelated output files intact and never mix captures from different builds.
  for (const name of [...folders, 'dossier.json']) {
    if (lstatSync(join(output, name), { throwIfNoEntry: false })) {
      throw new Error(`Use a fresh output directory. Found ${join(output, name)}`);
    }
  }

  mkdirSync(output, { recursive: true });
  for (const folder of folders) {
    cpSync(join(source, folder), join(output, folder), {
      recursive: true, force: false, errorOnExist: true,
    });
  }
}

copyGameAssets();
// The official library returns the canonical bytes. Keep them intact.
const dossier = buildDossier(output, limits);
if (dossier.byteLength > 1572864) {
  throw new Error('Dossier exceeds the 1.5 MiB competition limit.');
}
writeFileSync(join(output, 'dossier.json'), dossier, { flag: 'wx' });
console.log(`Packaged Lantern Vale at ${output} (${dossier.byteLength} dossier bytes).`);
