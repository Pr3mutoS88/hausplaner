// Automatische Oberflächentests: startet die App im Browser (Chrome, ohne Grafikkarte) und prüft
// Beispielhaus, Bearbeiten, Gewerke, Dachgeschoss, Flügel, Hanghaus und alle Exporte.
// Aufruf: npm test   (CHROME=/pfad/zu/chrome für einen anderen Browser)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const app = join(dirname(fileURLToPath(import.meta.url)), '..', 'app');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.pfb': 'application/octet-stream' };
const srv = createServer(async (q, r) => {
  try { const p = join(app, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(app)) throw 0; r.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' }); r.end(await readFile(p)); }
  catch { r.writeHead(404); r.end(); }
}).listen(0);
const port = srv.address().port;
const exe = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = []; pg.on('pageerror', e => errors.push(String(e)));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FEHLER') + '  ' + m); if (!c) fails++; };
const ev = (f, a) => pg.evaluate(f, a);
const change = () => ev(() => document.querySelector('[data-k="plot.w"]').dispatchEvent(new Event('change')));

await pg.goto(`http://localhost:${port}/index.html?selftest`); await ev(() => localStorage.clear()); await pg.reload(); await pg.waitForTimeout(3000);
ok(await ev(() => window.__hp.S.items.length > 100), 'Beispielhaus mit Einrichtung und Elektro');
ok(await ev(() => document.querySelectorAll('#ltab tr').length > 10), 'Leitungsliste');
ok(await ev(() => window.__hp.costs().total > 100000), 'Kostenschätzung');
for (const m of ['innen', 'grundriss', 'schnitt', 'begehen', 'aussen']) { await pg.click(`button[data-mode=${m}]`); await pg.waitForTimeout(400); }
ok(!errors.length, 'alle Ansichten ohne Fehler');
await ev(() => { const S = window.__hp.S; S.house.floors = 1; S.house.dg = true; S.roofOps.push({ id: 't1', k: 'gaube', face: 0, u: 5, v: .6, w: 2.2, h: 1.4 }); S.wings.push({ id: 'tw', name: 'Flügel', side: 'back', off: 0, w: 4, d: 5, floors: 1, roof: 'flach', pitch: 5, ridge: 'x' }); S.terrain = { on: true, vl: -2.4, vr: -2.4, hl: .3, hr: .3 }; S.house.y0 = .5; S.pv.on = true; S.conn.heat = 'sole'; S.conn.emit = 'hk'; });
await change(); await pg.waitForTimeout(800);
ok(!errors.length, 'Dachgeschoss, Gaube, Flügel, Hanglage, PV, Sole-Wärmepumpe mit Heizkörpern');
for (const g of ['wp', 'gas', 'oel', 'pellet', 'fern', 'sole']) { await ev(g2 => { window.__hp.S.conn.heat = g2; }, g); await change(); await pg.waitForTimeout(300); }
ok(!errors.length && await ev(() => document.querySelector('#pEnergy').textContent.includes('Heizlast')), 'alle Wärmeerzeuger (Wärmepumpe, Gas, Öl, Pellets, Fernwärme, Sole)');
for (const t of ['sanitaer', 'heizung', 'elektro', 'rohbau', 'dach', 'tiefbau', 'galabau', 'innenausbau', 'alle']) { await pg.selectOption('#trade', t); await pg.waitForTimeout(250); }
ok(!errors.length, 'alle Gewerke umschalten');
const ifc = await ev(() => window.__hp.buildIfc());
ok(/FILE_SCHEMA\(\('IFC4'\)\)/.test(ifc) && (ifc.match(/IFCWALL\(/g) || []).length > 20 && /END-ISO-10303-21/.test(ifc), 'IFC-Export');
const dxf = await ev(() => window.__hp.toDxf(window.__hp.allSheets().flatMap(s => s.prims), 'Test'));
ok(/ENTITIES/.test(dxf) && /EOF\s*$/.test(dxf) && (dxf.match(/POLYLINE\r?\n/g) || []).length > 100, 'DXF-Export');
const rep = await ev(() => window.__hp.buildReport());
ok(rep.length > 100000 && /Wohnfläche nach WoFlV/.test(rep) && /Kostenschätzung/.test(rep), 'PDF-Planmappe (HTML)');
ok(!errors.length, 'keine Fehler im Browser' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close(); srv.close();
console.log(fails ? `\n${fails} Test(s) fehlgeschlagen` : '\nAlle Tests bestanden');
process.exit(fails ? 1 : 0);
