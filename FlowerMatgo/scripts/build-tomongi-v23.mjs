import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(project, 'site');
const output = path.join(project, 'dist');
if (!fs.existsSync(path.join(source, 'index.html')) || path.basename(output) !== 'dist') throw new Error('Unexpected Tomongi Matgo build paths.');
fs.rmSync(output, { recursive: true, force: true });
fs.cpSync(source, output, { recursive: true });
console.log(`Tomongi Matgo v23 built from ${source} into ${output}`);
