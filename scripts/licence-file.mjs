// Writes the licences of the libraries inside tScore to one text file that ships with the app
// (About → Open-source licences). Most of those licences ask for their text to travel with every
// copy, and bundling the code leaves it behind.
//
// electron-builder runs this before it packs, on every platform (`beforePack` in
// apps/desktop/electron-builder.yml), so the file always matches the installed libraries.
// Electron's and Chromium's own licences are added by electron-builder as separate files.
//
//   node scripts/licence-file.mjs

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const LICENCE_FILE = join(root, 'apps/desktop/out/open-source-licences.txt');

/** Packed by electron-builder with their own licence files. */
const ELSEWHERE = new Set(['electron']);

/** The package an import names: '@a/b/c.css' → '@a/b', 'x/y' → 'x'. Null for our own files. */
export function packageOf(specifier) {
  if (/^(\.|\/|node:)/.test(specifier)) return null;
  return specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/');
}

/** Every package a source file imports. */
export function importsOf(source) {
  const found = source.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"]+)['"]/g);
  return new Set([...found].map((m) => packageOf(m[1])).filter(Boolean));
}

/** Where a package required from `from` is locked, looking outwards as Node does. */
function locate(packages, from, name) {
  for (let at = from; ;) {
    const path = `${at ? `${at}/` : ''}node_modules/${name}`;
    if (packages[path]) return path;
    if (!at) return null;
    // One folder outwards: out of the nested node_modules, or from a workspace to the root.
    const up = at.lastIndexOf('/node_modules/');
    at = up === -1 ? '' : at.slice(0, up);
  }
}

/**
 * The lockfile paths of every library in the app: each workspace's `dependencies`, the
 * desktop's dev ones its source imports (the build bundles React and Mantine), and theirs.
 */
export function shippedPackages(lock, imported) {
  const packages = lock.packages;
  const seen = new Set();
  const add = (from, name) => {
    if (ELSEWHERE.has(name)) return;
    const path = locate(packages, from, name);
    if (!path) throw new Error(`${name} (needed by ${from}) isn't in package-lock.json`);
    if (packages[path].link || seen.has(path)) return;
    seen.add(path);
    for (const dep of Object.keys(packages[path].dependencies ?? {})) add(path, dep);
  };
  for (const [path, p] of Object.entries(packages)) {
    if (!path || path.includes('node_modules/')) continue;
    for (const name of Object.keys(p.dependencies ?? {})) add(path, name);
    for (const name of Object.keys(p.devDependencies ?? {}))
      if (path === 'apps/desktop' && imported.has(name)) add(path, name);
  }
  return [...seen].sort();
}

/** One library's part of the file: its name, version, licence, and licence and notice texts. */
export function section({ name, version, license, author, homepage }, texts) {
  const by = typeof author === 'string' ? author : author?.name;
  const heading = [`${name} ${version}`, `Licence: ${license}`];
  // A few libraries name their licence but include no text of it.
  if (!texts.length) heading.push(...[by && `By: ${by}`, homepage].filter(Boolean));
  return [heading.join('\n'), ...texts.map((t) => t.replace(/\r\n/g, '\n').trim())].join('\n\n');
}

function sourceImports() {
  const src = join(root, 'apps/desktop/src');
  const imported = new Set();
  for (const file of readdirSync(src, { recursive: true })) {
    if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file)) continue;
    for (const name of importsOf(readFileSync(join(src, file), 'utf8'))) imported.add(name);
  }
  return imported;
}

export function licenceFile() {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  const sections = shippedPackages(lock, sourceImports()).map((path) => {
    const folder = join(root, path);
    const texts = readdirSync(folder)
      .filter((f) => /^(licen[cs]e|notice|copying)(\.(md|txt))?$/i.test(f))
      .sort()
      .map((f) => readFileSync(join(folder, f), 'utf8'));
    return section(JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')), texts);
  });
  const intro = [
    'Open-source licences',
    '',
    'tScore is built with these open-source libraries. Thank you to everyone who makes them.',
    "tScore's own licence is in the LICENSE and NOTICE files beside this one. Electron's and",
    "Chromium's are in LICENSE.electron.txt and LICENSES.chromium.html, installed with tScore.",
  ].join('\n');
  return `${[intro, ...sections].join(`\n\n${'='.repeat(80)}\n\n`)}\n`;
}

/** electron-builder's beforePack hook. */
export default function beforePack() {
  mkdirSync(dirname(LICENCE_FILE), { recursive: true });
  writeFileSync(LICENCE_FILE, licenceFile());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) beforePack();
