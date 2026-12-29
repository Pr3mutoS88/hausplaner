// Erzeugt THIRD-PARTY-NOTICES.md aus den installierten Paketen, die mit der App ausgeliefert werden.
// Aufruf: npm run notices   (bei jedem Release, wenn sich Abhängigkeiten geändert haben)
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = join(root, 'node_modules');
const pkgOf = n => JSON.parse(readFileSync(join(nm, n, 'package.json'), 'utf8'));
const read = p => readFileSync(join(nm, p), 'utf8').replace(/\r\n/g, '\n').trim();
const firstLicenseFile = n => readdirSync(join(nm, n)).find(f => /^(licen[cs]e|copying)(\.md|\.txt)?$/i.test(f));

// Was wirklich im Paket landet: Electron (Laufzeit) und die nach app/vendor kopierten Dateien
const parts = [
  { pkg: 'electron', what: 'Laufzeitumgebung (enthält Chromium und Node.js, deren Lizenzen in LICENSES.chromium.html neben dem Programm liegen)', files: [firstLicenseFile('electron')] },
  { pkg: 'three', what: '3D-Darstellung, glTF-Export und -Import, OBJ-Import (three.module.js, OrbitControls, CSS2DRenderer, GLTFExporter, GLTFLoader, OBJLoader)', files: [firstLicenseFile('three')] },
  { pkg: 'pdfjs-dist', what: 'PDF-Pläne lesen (pdf.js mit Worker)', files: [firstLicenseFile('pdfjs-dist')] },
  { pkg: 'pdfjs-dist', sub: 'pdf.js – JBIG2-Decoder (WebAssembly)', what: 'Bilddecoder für gescannte PDF-Pläne', files: ['wasm/LICENSE_PDFJS_JBIG2', 'wasm/LICENSE_JBIG2'] },
  { pkg: 'pdfjs-dist', sub: 'pdf.js – OpenJPEG-Decoder (WebAssembly)', what: 'JPEG-2000-Bilder in PDF-Plänen', files: ['wasm/LICENSE_PDFJS_OPENJPEG', 'wasm/LICENSE_OPENJPEG'] },
  { pkg: 'pdfjs-dist', sub: 'pdf.js – qcms (WebAssembly)', what: 'Farbprofile in PDF-Plänen', files: ['wasm/LICENSE_PDFJS_QCMS', 'wasm/LICENSE_QCMS'] },
  { pkg: 'pdfjs-dist', sub: 'pdf.js – Standardschriften (Foxit)', what: 'Ersatzschriften für PDFs ohne eingebettete Schriften', files: ['standard_fonts/LICENSE_FOXIT'] },
  { pkg: '@fontsource/archivo', what: 'Schrift Archivo der Oberfläche', files: [firstLicenseFile('@fontsource/archivo')] }
];
// electron-updater (Windows-Updates) samt Abhängigkeiten liegt im Programmpaket (app.asar)
{
  const seen = new Set(), walk = n => { if (seen.has(n)) return; seen.add(n); for (const d of Object.keys(pkgOf(n).dependencies || {})) walk(d); };
  walk('electron-updater');
  for (const n of [...seen].sort()) parts.push({ pkg: n, what: n === 'electron-updater' ? 'Automatische Updates unter Windows' : 'Teil von electron-updater', files: [firstLicenseFile(n) || `../../build/licenses/${n}.LICENSE`] });
}

const texts = new Map(); // gleicher Lizenztext nur einmal
let out = `# Hinweise zu Bausteinen Dritter

Hausplaner 3D enthält die folgenden Bausteine Dritter. Für sie gelten ausschließlich deren eigene Lizenzen, die hier vollständig wiedergegeben sind. Für Hausplaner 3D selbst wird dadurch keine Lizenz erteilt.

Erzeugt mit \`npm run notices\` aus den installierten Paketen.

| Baustein | Version | Lizenz | Verwendung |
|---|---|---|---|
`;
const rows = [], blocks = [];
for (const p of parts) {
  const meta = pkgOf(p.pkg), name = p.sub || p.pkg;
  const lic = [...new Set(p.files.flatMap(f => guess(read(join(p.pkg, f))).split(' + ')))].join(' + ');
  rows.push(`| ${name} | ${meta.version} | ${lic} | ${p.what} |`);
  const refs = p.files.map(f => {
    const t = read(join(p.pkg, f));
    if (!texts.has(t)) texts.set(t, `L${texts.size + 1}`);
    return texts.get(t);
  });
  const copy = p.files.map(f => read(join(p.pkg, f)).split('\n').filter(l => /copyright\s*(\(c\)|©|\d{4})/i.test(l)).slice(0, 4).join('\n')).filter(Boolean).join('\n');
  blocks.push(`### ${name} ${meta.version}\n\n${meta.homepage ? `Quelle: ${meta.homepage}\n\n` : ''}${copy ? '```\n' + copy + '\n```\n\n' : ''}Lizenztext: ${refs.map(r => `[${r}](#${r.toLowerCase()})`).join(', ')}\n`);
}
const notice = join(nm, 'pdfjs-dist', 'NOTICE');
out += rows.join('\n') + '\n\n## Bausteine\n\n' + blocks.join('\n');
if (existsSync(notice)) out += `\n### NOTICE (pdf.js)\n\n\`\`\`\n${readFileSync(notice, 'utf8').trim()}\n\`\`\`\n`;
out += '\n## Lizenztexte\n';
for (const [t, id] of texts) out += `\n### ${id}\n\n\`\`\`\n${t}\n\`\`\`\n`;
writeFileSync(join(root, 'THIRD-PARTY-NOTICES.md'), out);
console.log(`THIRD-PARTY-NOTICES.md: ${parts.length} Bausteine, ${texts.size} Lizenztexte`);

function guess(t) {
  const found = [];
  // Python-Lizenz (PSF-2.0, freizügig): erwähnt die GPL nur in der Vorgeschichte von Python 1.6.1 (argparse)
  const psf = /PYTHON SOFTWARE FOUNDATION LICENSE VERSION 2/.test(t);
  if (psf) found.push('Python-2.0');
  if (!psf && /GNU (LESSER|LIBRARY|GENERAL) PUBLIC/i.test(t)) throw new Error('GPL/LGPL gefunden – vor Veröffentlichung prüfen');
  if (/^#? ?(The )?Blue Oak Model License/m.test(t)) found.push('BlueOak-1.0.0');
  if (/Permission to use, copy, modify, and\/or distribute this software for any/i.test(t)) found.push('ISC');
  if (/Redistribution and use in source and binary forms/i.test(t)) found.push(/Neither the name|endorse or promote/i.test(t) ? 'BSD-3-Clause' : 'BSD-2-Clause');
  if (/Permission is hereby granted, free of charge/i.test(t)) found.push('MIT');
  if (/Apache License[\s\S]*Version 2\.0/i.test(t)) found.push('Apache-2.0');
  if (/SIL OPEN FONT LICENSE/i.test(t)) found.push('OFL-1.1');
  if (!found.length) throw new Error('Lizenz nicht erkannt – vor Veröffentlichung prüfen');
  return found.join(' + ');
}
