// Schreibt dist/SHA256SUMS.txt für die Release-Dateien
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
const dist = join(import.meta.dirname, '..', 'dist');
copyFileSync(join(import.meta.dirname, '..', 'THIRD-PARTY-NOTICES.md'), join(dist, 'THIRD-PARTY-NOTICES.md'));
const files = readdirSync(dist).filter(f => /\.(AppImage|deb)$/.test(f) || f === 'THIRD-PARTY-NOTICES.md').sort();
const lines = files.map(f => `${createHash('sha256').update(readFileSync(join(dist, f))).digest('hex')}  ${f}`);
writeFileSync(join(dist, 'SHA256SUMS.txt'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
