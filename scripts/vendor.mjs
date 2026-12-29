// Kopiert die benötigten Bibliotheken nach app/vendor, damit die App ohne Internet läuft.
import { cpSync, mkdirSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = join(root, 'node_modules');
const out = join(root, 'app', 'vendor');
if (!existsSync(nm)) { console.error('node_modules fehlt – erst npm install'); process.exit(1); }
const files = [
  ['three/build/three.module.js', 'three/three.module.js'],
  ['three/examples/jsm/controls/OrbitControls.js', 'three/OrbitControls.js'],
  ['three/examples/jsm/renderers/CSS2DRenderer.js', 'three/CSS2DRenderer.js'],
  // 3D-Export (glTF) und Import eigener Möbel (glTF, OBJ)
  ['three/examples/jsm/exporters/GLTFExporter.js', 'three/exporters/GLTFExporter.js'],
  ['three/examples/jsm/loaders/GLTFLoader.js', 'three/loaders/GLTFLoader.js'],
  ['three/examples/jsm/loaders/OBJLoader.js', 'three/loaders/OBJLoader.js'],
  ['three/examples/jsm/utils/TextureUtils.js', 'three/utils/TextureUtils.js'],
  ['three/examples/jsm/utils/BufferGeometryUtils.js', 'three/utils/BufferGeometryUtils.js'],
  ['pdfjs-dist/build/pdf.min.mjs', 'pdfjs/pdf.min.mjs'],
  ['pdfjs-dist/build/pdf.worker.min.mjs', 'pdfjs/pdf.worker.min.mjs'],
  // Bilddecoder (JPEG 2000, JBIG2, Farbprofile) für gescannte Pläne und Standardschriften für CAD-PDFs
  ...['jbig2.wasm', 'openjpeg.wasm', 'qcms_bg.wasm', 'jbig2_nowasm_fallback.js', 'openjpeg_nowasm_fallback.js'].map(f => [`pdfjs-dist/wasm/${f}`, `pdfjs/wasm/${f}`]),
  // Standardschriften ohne die Liberation-Schriften (GPLv2 mit Ausnahme) – nur Foxit (BSD)
  ...readdirSync(join(nm, 'pdfjs-dist/standard_fonts')).filter(f => /^Foxit.*\.pfb$/.test(f) || f === 'LICENSE_FOXIT').map(f => [`pdfjs-dist/standard_fonts/${f}`, `pdfjs/standard_fonts/${f}`]),
  ['@fontsource/archivo/files/archivo-latin-400-normal.woff2', 'fonts/archivo-400.woff2'],
  ['@fontsource/archivo/files/archivo-latin-600-normal.woff2', 'fonts/archivo-600.woff2'],
  ['@fontsource/archivo/files/archivo-latin-700-normal.woff2', 'fonts/archivo-700.woff2']
];
rmSync(out, { recursive: true, force: true });
let missing = 0;
for (const [from, to] of files) {
  const src = join(nm, from);
  if (!existsSync(src)) { console.error('fehlt:', from); missing++; continue; }
  mkdirSync(dirname(join(out, to)), { recursive: true });
  cpSync(src, join(out, to), { recursive: true });
}
// Hinweise zu fremden Bausteinen auch in der App anzeigen
if (existsSync(join(root, 'THIRD-PARTY-NOTICES.md'))) cpSync(join(root, 'THIRD-PARTY-NOTICES.md'), join(out, 'THIRD-PARTY-NOTICES.md'));
if (missing) process.exit(1);
console.log('vendor: Bibliotheken nach app/vendor kopiert');
