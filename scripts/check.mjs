// Prüfungen für CI und vor jedem Release:
// Syntax aller eigenen Skripte, gleiche Versionsnummer überall, CSP-Hash der Importmap,
// Urheberhinweis vorhanden, keine Lizenzdatei.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const root = join(import.meta.dirname, '..');
const rd = f => readFileSync(join(root, f), 'utf8');
const fail = m => { console.error('FEHLER:', m); process.exitCode = 1; };
const tmp = mkdtempSync(join(tmpdir(), 'hp-'));
for (const f of ['src/main.js', 'src/preload.js', 'app/app.js', 'app/aussen.js', 'app/export.js', 'app/ausbau.js', 'app/ifc.js', 'app/energie.js', 'app/einrichtung.js', 'app/sprache-en.js', 'app/garten.js', 'scripts/test.mjs', 'scripts/bundle.mjs', 'scripts/vendor.mjs', 'scripts/notices.mjs', 'scripts/checksums.mjs']) {
  let file = join(root, f);
  if (f.startsWith('app/')) { file = join(tmp, f.slice(4).replace(/\.js$/, '.mjs')); copyFileSync(join(root, f), file); }
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  console.log('ok  Syntax', f);
}
const v = JSON.parse(rd('package.json')).version;
const appV = rd('app/app.js').match(/APP_VERSION = '([^']+)'/)?.[1];
if (appV !== v) fail(`Version app.js (${appV}) ≠ package.json (${v})`); else console.log('ok  Version', v);
if (!rd('CHANGELOG.md').includes(`## ${v}`)) fail(`CHANGELOG.md hat keinen Abschnitt „## ${v}“`);
const html = rd('app/index.html');
const im = html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1];
const hash = createHash('sha256').update(im).digest('base64');
if (!html.includes(`'sha256-${hash}'`)) fail('CSP-Hash der Importmap stimmt nicht (app/index.html)'); else console.log('ok  CSP-Hash');
const notice = 'Alle Rechte vorbehalten';
for (const f of ['README.md', 'docs/index.html']) if (!rd(f).includes(notice)) fail(`Urheberhinweis fehlt in ${f}`);
if (existsSync(join(root, 'LICENSE'))) fail('LICENSE-Datei vorhanden – das Projekt vergibt keine Lizenz');
if (!existsSync(join(root, 'THIRD-PARTY-NOTICES.md'))) fail('THIRD-PARTY-NOTICES.md fehlt (npm run notices)');
for (const f of ['README.md', 'docs/index.html', 'app/index.html']) if (/open[\s-]?source/i.test(rd(f))) fail(`„Open Source“ in ${f}`);
if (!process.exitCode) console.log('ok  Urheberhinweis, Lizenzen');
