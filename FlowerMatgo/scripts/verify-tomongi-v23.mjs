import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site');
const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
if (!html.includes('<title>토몽이맞고</title>') || html.includes('라니맞고')) throw new Error('The published title must be 토몽이맞고.');

const files = [];
function visit(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) visit(full);
    else files.push(full);
  }
}
visit(site);
if (files.length !== 73) throw new Error(`Expected 73 release files; found ${files.length}.`);

for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const ref = match[1];
  if (/^(https?:|#|data:)/.test(ref)) continue;
  if (!fs.existsSync(path.join(site, ref.split(/[?#]/)[0]))) throw new Error(`Missing HTML dependency: ${ref}`);
}
for (const file of files.filter(file => file.endsWith('.css'))) {
  const css = fs.readFileSync(file, 'utf8');
  for (const match of css.matchAll(/url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/g)) {
    const ref = match[1];
    if (/^(https?:|data:|#)/.test(ref)) continue;
    if (!fs.existsSync(path.resolve(path.dirname(file), ref.split(/[?#]/)[0]))) throw new Error(`Missing CSS asset: ${ref} in ${file}`);
  }
}
for (const file of files.filter(file => file.endsWith('.js'))) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`Invalid JavaScript: ${file}\n${result.stderr}`);
}
for (const name of ['v23.js', 'v23.css', 'assets/title-logo-tomongimatgo-v3.webp', 'assets/hwatu-character-original-v19.webp']) {
  if (!fs.statSync(path.join(site, name)).size) throw new Error(`Empty release file: ${name}`);
}
console.log(`Tomongi Matgo v23 source OK: ${files.length} files, HTML/CSS assets and JavaScript syntax verified.`);
