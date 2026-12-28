// Setzt app/app.js aus den Teilen in app/src/ zusammen (alle Teile teilen sich einen Modulbereich).
// Aufruf: npm run bundle   – mit --check nur prüfen, ob app/app.js aktuell ist.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const app = join(dirname(fileURLToPath(import.meta.url)), '..', 'app'), src = join(app, 'src');
const head = '// Diese Datei wird aus app/src/*.js erzeugt (npm run bundle). Bitte dort ändern.\n';
const out = head + readdirSync(src).filter(f => /^\d+[a-z]?-.+\.js$/.test(f)).sort().map(f => readFileSync(join(src, f), 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '')).join('\n') + '\n';
if (process.argv.includes('--check')) { const cur = readFileSync(join(app, 'app.js'), 'utf8').replace(/\r\n/g, '\n'); if (cur !== out) { console.error('app/app.js ist nicht aktuell – npm run bundle ausführen'); process.exit(1); } console.log('ok  app/app.js aktuell'); }
else { writeFileSync(join(app, 'app.js'), out); console.log('app/app.js erzeugt (' + out.split('\n').length + ' Zeilen)'); }
