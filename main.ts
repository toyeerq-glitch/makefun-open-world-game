import {
  cpSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, realpathSync,
  renameSync, rmSync, writeFileSync
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const limits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};
const root = dirname(fileURLToPath(import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || process.env.OUTPUT_DIR || "/output");
const folders = ["game", "screenshots"];
const targets = [...folders, "dossier.json"];

function check(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function inside(parent: string, child: string) {
  const part = relative(parent, child);
  return !isAbsolute(part) && part !== ".." && !part.startsWith(".." + sep);
}

function absent(path: string) {
  check(!lstatSync(path, { throwIfNoEntry: false }), "Output already exists: " + path);
}

function inspect(base: string, folder: string) {
  const source = join(base, folder);
  const info = lstatSync(source);
  check(!info.isSymbolicLink() && info.isDirectory(), "Expected a real directory: " + source);
  let count = 0, bytes = 0;
  function visit(dir: string) {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const stat = lstatSync(path);
      check(!stat.isSymbolicLink(), "Link in package: " + path);
      if (stat.isDirectory()) {
        visit(path);
        continue;
      }
      check(stat.isFile() && stat.nlink === 1, "Expected an ordinary unlinked file: " + path);
      count++;
      bytes += stat.size;
      if (folder === "screenshots") {
        check(/\.(jpe?g|png)$/i.test(name), "Unexpected screenshot extension: " + path);
        check(stat.size > 0 && stat.size <= limits.screenshots.max_bytes,
          "Screenshot empty or over 262144 bytes: " + path);
      } else {
        check(Buffer.byteLength(relative(base, path)) <= limits.game_path_max_bytes,
          "Game path exceeds 1000 bytes: " + path);
      }
    }
  }
  visit(source);
  if (folder === "screenshots") {
    check(count >= 3 && count <= limits.screenshots.max, "Expected 3 or 4 screenshots, got " + count);
  } else {
    const index = lstatSync(join(source, "index.html"));
    check(index.isFile() && index.size > 0, "Expected a nonempty game/index.html");
    check(count <= limits.game_max_files, "Too many game files: " + count);
    check(bytes <= limits.game_max_bytes, "Game size exceeds limit: " + bytes);
  }
}

function build() {
  for (const folder of folders) inspect(root, folder);
  // Resolve the existing prefix before creating any directories in the destination.
  let parent = output;
  while (!lstatSync(parent, { throwIfNoEntry: false })) {
    const up = dirname(parent);
    check(up !== parent, "Missing output volume: " + parent);
    parent = up;
  }
  const destination = resolve(realpathSync(parent), relative(parent, output));
  for (const folder of folders) {
    const source = realpathSync(join(root, folder));
    check(!inside(source, destination), "Output is inside source: " + folder);
  }
  mkdirSync(destination, { recursive: true });
  for (const name of targets) absent(join(destination, name));

  const stage = mkdtempSync(join(destination, ".vale-"));
  const published: string[] = [];
  try {
    for (const folder of folders) {
      cpSync(join(root, folder), join(stage, folder), { recursive: true, errorOnExist: true, force: false });
      inspect(stage, folder);
    }
    const dossier = buildDossier(stage, limits);
    check(dossier instanceof Uint8Array && dossier.byteLength > 0 && dossier.byteLength <= 1572864,
      "Invalid dossier or dossier exceeds 1572864 bytes");
    writeFileSync(join(stage, "dossier.json"), dossier, { flag: "wx" });
    for (const name of targets) {
      const finalPath = join(destination, name);
      absent(finalPath);
      renameSync(join(stage, name), finalPath);
      published.push(name);
    }
  } catch (error) {
    for (const name of published.reverse()) renameSync(join(destination, name), join(stage, name));
    throw error;
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  console.log("Lantern Vale packaged in " + destination);
}

try {
  build();
} catch (error) {
  console.error("Lantern Vale build failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
