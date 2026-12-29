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
const change = () => ev(() => document.querySelector('[data-k="house.fh"]').dispatchEvent(new Event('change')));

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

// 2.2: Fassade, Anbauten, Nachweise
await pg.click('button[data-mode=aussen]'); await pg.waitForTimeout(300);
await ev(() => { const d = document.querySelector('details.fac'); d.open = true; const set = (k, v) => { const e = d.querySelector(`[data-fac="${k}"]`); e.value = v; e.dispatchEvent(new Event('change')); }; set('mat', 'klinker'); });
await pg.waitForTimeout(300); await ev(() => { const d = document.querySelector('details.fac'), e = d.querySelector('[data-fac="roofMat"]'); e.value = 'ziegel'; e.dispatchEvent(new Event('change')); });
await pg.waitForTimeout(300); await ev(() => { const e = document.querySelector('details.fac [data-fac="upperOn"]'); e.click(); });
await pg.waitForTimeout(300); await ev(() => { document.querySelector('#dSite').open = true; for (const k of ['balkon', 'terrassendach', 'wintergarten', 'vordach', 'markise']) document.querySelector(`[data-add="${k}"]`).click(); });
await pg.waitForTimeout(500); await pg.click('button[data-mode=begehen]'); await pg.waitForTimeout(300); await pg.click('button[data-mode=aussen]'); await pg.waitForTimeout(400);
const fq = await ev(() => ({ rows: window.__hp.facadeQty().rows.length, mat: window.__hp.S.facade.mat, roof: window.__hp.S.facade.roofMat, up: !!window.__hp.S.facade.upper }));
ok(fq.rows >= 5 && fq.mat === 'klinker' && fq.roof === 'ziegel' && fq.up && !errors.length, 'Fassade (Klinker, Obergeschoss abweichend), Dacheindeckung und fünf Anbauten');
const nw = await ev(() => { document.querySelector('#dNach').open = true; const D = window.__hp.din277(), A = window.__hp.abstandsflaechen(), B = window.__hp.barrierefrei(); document.querySelector('#abstShow').click(); return { bgf: D.bgf, nrf: D.nrf, bri: D.bri, areas: A.areas.length, bf: B.length, txt: document.querySelector('#pNach').textContent }; });
ok(nw.bgf > 200 && nw.nrf < nw.bgf && nw.nrf > nw.bgf * .6 && nw.bri > 500 && nw.areas >= 4 && nw.bf >= 5 && /DIN 277/.test(nw.txt) && /Stellplätze/.test(nw.txt) && !errors.length, `Nachweise: BGF ${Math.round(nw.bgf)} m², NRF ${Math.round(nw.nrf)} m², BRI ${Math.round(nw.bri)} m³, Abstandsflächen, Barrierefreiheit`);
await ev(() => document.querySelector('#abstShow').click());
// Etappe 4: Innengestaltung – Stil, Oberflächen, alle neuen Möbel, Deko und Leuchten
await pg.click('button[data-mode=innen]'); await pg.waitForTimeout(400);
await ev(() => { document.querySelector('#dAus').open = true; document.querySelector('#styK').value = 'landhaus'; document.querySelector('#styRooms').click(); document.querySelector('#styFurn').click(); document.querySelector('#styDeco').click(); });
await pg.waitForTimeout(600);
const nNew = await ev(() => { const S = window.__hp.S, L = window.__hp.LIB, r = S.rooms.find(q => q.type === 'wohnen' && !q.b), ks = Object.keys(L).filter(k => L[k].shape); ks.forEach((k, i) => S.items.push({ id: 'n' + i, k, f: r.f, name: L[k].n, x: r.x + .6 + (i % 8) * (r.w - 1.2) / 8, z: r.z + .6 + Math.floor(i / 8) * .3, w: L[k].w, d: Math.max(.05, L[k].d), rot: 0, ...(i % 3 ? {} : { c: '#7fa35a' }) })); return ks.length; });
await change(); for (const m of ['innen', 'begehen', 'schnitt', 'aussen']) { await pg.click(`button[data-mode=${m}]`); await pg.waitForTimeout(400); }
const fin = await ev(() => { const F = window.__hp.finishTable(); return { rooms: window.__hp.S.rooms.filter(r => r.fin).length, tot: F.tot.length, cost: F.cost, paint: F.tot.find(q => q.u === 'l')?.q, cost2: document.querySelector('#pCost').textContent.includes('Materialmengen') }; });
ok(nNew >= 100 && fin.rooms > 8 && fin.tot > 4 && fin.cost > 1000 && fin.paint > 10 && fin.cost2 && !errors.length, `Innengestaltung: Stil „Landhaus“, ${nNew} neue Möbel/Deko/Leuchten, Materialmengen (${Math.round(fin.cost)} € Material)`);
await ev(() => { document.querySelector('#libQ').value = 'pendel'; document.querySelector('#libQ').dispatchEvent(new Event('input')); });
ok(await ev(() => { const vis = [...document.querySelectorAll('#libCats [data-place]')].filter(b => !b.hidden && !b.closest('details').hidden); return vis.length >= 2 && vis.every(b => b.dataset.q.includes('pendel')); }), 'Suche in der Möbelauswahl');
await ev(() => { const S = window.__hp.S; S.items = S.items.filter(i => !/^n\d+$/.test(i.id)); }); await change();
// Etappe 5: Garten, Teich und Außenbeleuchtung
await ev(() => { document.querySelector('#dSite').open = true; });
const g0 = await ev(() => window.__hp.S.objects.length);
await ev(() => { for (const b of document.querySelectorAll('[data-plant]')) b.click(); for (const k of Object.keys(window.__hp.KINDS).filter(k => ['garten', 'licht', 'bewaesserung'].includes(window.__hp.KINDS[k].g))) document.querySelector(`[data-add="${k}"]`).click(); });
await pg.waitForTimeout(800);
const g1 = await ev(() => ({ n: window.__hp.S.objects.length, plants: Object.keys(window.__hp.PLANTS).length }));
for (const m of ['aussen', 'begehen', 'schnitt', 'grundriss']) { await pg.click(`button[data-mode=${m}]`); await pg.waitForTimeout(400); }
await pg.click('#tNight'); await pg.waitForTimeout(800); await pg.click('button[data-mode=aussen]'); await pg.waitForTimeout(600); await pg.click('#tNight'); await pg.waitForTimeout(400);
ok(g1.n - g0 >= 105 && g1.plants >= 75 && !errors.length, `Garten: ${g1.plants} Pflanzenarten und alle Gartenelemente, Leuchten und Bewässerung gesetzt, Nachtansicht`);
await ev(() => { document.querySelector('#gYears').value = 20; document.querySelector('#gYears').dispatchEvent(new Event('input')); }); await pg.waitForTimeout(600);
await pg.click('button[data-mode=grundriss]'); await pg.waitForTimeout(300);
await ev(() => { window.scrollTo(0, 0); document.querySelector('#aMat').value = 'mulch'; document.querySelector('#aMat').dispatchEvent(new Event('change')); document.querySelector('#aDraw').click(); }); await pg.waitForTimeout(500);
await ev(() => window.scrollTo(0, 0)); await pg.waitForTimeout(200);
{ const pts = await ev(() => { const P = window.__hp.S.plot; return [[2, 2], [6, 2], [6, 4.5], [2, 4]].map(([x, z]) => window.__hp.scr(x, z)); }); for (const [x, y] of pts) { await pg.mouse.click(x, y); await pg.waitForTimeout(150); } await pg.mouse.click(pts[0][0], pts[0][1]); await pg.waitForTimeout(500); }
const area = await ev(() => { const o = window.__hp.S.objects.at(-1); return { poly: o.poly?.length, mat: o.mat }; });
ok(area.poly === 4 && area.mat === 'mulch' && !errors.length, 'Freie Gartenfläche (Rindenmulch) im Lageplan gezeichnet');
const pond = await ev(() => { const S = window.__hp.S, t = S.objects.find(o => o.k === 'teich'); window.__hp.ui.selObj = t.id; document.querySelector('[data-k="house.fh"]').dispatchEvent(new Event('change')); return new Promise(r => setTimeout(() => r(document.querySelector('#pSite').textContent), 400)); });
const costTxt = await ev(() => { const c = document.querySelector('#costAll'); if (!c.checked) c.click(); return document.querySelector('#pCost').textContent; });
const dxf3 = await ev(() => window.__hp.toDxf(window.__hp.allSheets().flatMap(s => s.prims), 'Test'));
ok(/Teichfolie/.test(pond) && /Außenbeleuchtung/.test(pond) && /Pflanzen \(Richtpreise/.test(costTxt) && /Außenleuchten/.test(costTxt) && /EOF\s*$/.test(dxf3) && !errors.length, 'Teichrechner, Lichtkreise, Kosten und Pläne für den Garten');
await ev(() => { const u = window.__hp.ui; u.site = false; u.tool = 'select'; u.selObj = null; document.querySelector('[data-k="house.fh"]').dispatchEvent(new Event('change')); }); await pg.waitForTimeout(400);
// Freier Grundriss (2.0): Umwandeln, Wände zeichnen, Bogen, Raum erkennen, Wand ziehen, Speichern
await pg.click('button[data-mode=grundriss]'); await pg.waitForTimeout(400);
await ev(() => { document.querySelector('#freeOn').scrollIntoView(); }); await pg.click('#freeOn'); await pg.waitForTimeout(200); await pg.click('#dlg button[value=ok]'); await pg.waitForTimeout(800);
const fr = await ev(() => { const S = window.__hp.S; return { mode: S.house.mode, walls: S.walls.length, poly: S.rooms.filter(r => r.poly).length, ops: (S.ops || []).filter(o => o.wall).length, wings: S.wings.length }; });
ok(fr.mode === 'frei' && fr.walls > 15 && fr.poly > 5 && fr.ops > 4 && !fr.wings && !errors.length, `Rechteckhaus mit Flügel in Wände umgewandelt (${fr.walls} Wände, ${fr.ops} Öffnungen)`);
const W0 = fr.walls, R0 = await ev(() => window.__hp.S.rooms.length);
const click = async (lx, lz, o = {}) => { const [x, y] = await ev(([a, b]) => { const h = window.__hp.S.house; return window.__hp.scr(h.x + a, h.z + b); }, [lx, lz]); await pg.mouse.click(x, y, o); await pg.waitForTimeout(150); };
await ev(() => { window.scrollTo(0, 0); }); await pg.click('#tools button[data-t=wall]');
const hx0 = await ev(() => window.__hp.S.house.x);
for (const [a, b] of [[-5, 1], [-2, 1], [-3.5, 4], [-5, 1]]) await click(a, b);
await pg.waitForTimeout(400);
const fw = await ev(() => ({ n: window.__hp.S.walls.length, x: window.__hp.S.house.x }));
ok(fw.n === W0 + 3 && Math.abs(fw.x - (hx0 - 5 - .0625 * 0)) < 1, `Wandzug gezeichnet und geschlossen (${fw.n - W0} Wände)`);
const sh = hx0 - fw.x; // Hauskoordinaten haben sich verschoben
await pg.click('#tools button[data-t=roomfind]'); await click(-3.5 + sh, 2 + 0); await pg.waitForTimeout(300); await pg.click('#dlg button[value=ok]'); await pg.waitForTimeout(500);
const rr = await ev(() => { const r = window.__hp.S.rooms.at(-1); return { n: window.__hp.S.rooms.length, k: r.poly?.length }; });
ok(rr.n === R0 + 1 && rr.k === 3, 'Raum aus geschlossenem Wandzug erkannt (Dreieck)');
await pg.click('#tools button[data-t=arc]'); for (const [a, b] of [[-5, 6], [-2, 6], [-3.5, 7.5]]) await click(a + sh, b); await pg.waitForTimeout(400);
ok(await ev(() => !!window.__hp.S.walls.at(-1).m) && !errors.length, 'Bogenwand gezeichnet');
await pg.click('#tools button[data-t=select]');
const tri = await ev(() => { const S = window.__hp.S, ws = S.walls.filter(w => !w.m).slice(-3); return ws.map(w => ({ id: w.id, mid: [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2] })); });
const at = p => ev(([a, b]) => { const h = window.__hp.S.house; return window.__hp.scr(h.x + a, h.z + b); }, p);
{ const [x, y] = await at(tri[0].mid), [x2, y2] = await at([tri[0].mid[0], tri[0].mid[1] - .5]);
  await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move((x + x2) / 2, (y + y2) / 2, { steps: 3 }); await pg.mouse.move(x2, y2, { steps: 3 }); await pg.mouse.up(); await pg.waitForTimeout(500); }
const moved = await ev(id => { const w = window.__hp.S.walls.find(q => q.id === id); return { sel: window.__hp.ui.selWall === id, card: !!document.querySelector('#wallCard'), poly: window.__hp.S.rooms.at(-1).poly }; }, tri[0].id);
const p0 = tri[0].mid; ok(moved.sel && moved.card && moved.poly?.length === 3 && !errors.length, 'Wand ausgewählt und gezogen, Wandkarte sichtbar, Raum folgt');
await pg.click('#tools button[data-t=opening]');
{ const o0 = await ev(() => (window.__hp.S.ops || []).filter(o => o.wall).length), m = await ev(id => { const w = window.__hp.S.walls.find(q => q.id === id); return [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]; }, tri[1].id), [x, y] = await at(m);
  await pg.mouse.click(x, y); await pg.waitForTimeout(300); ok(await ev(() => (window.__hp.S.ops || []).filter(o => o.wall).length) === o0 + 1 && !errors.length, 'Fenster in freie Wand gesetzt'); }
await pg.click('#tools button[data-t=select]');
{ const m = await ev(id => { const w = window.__hp.S.walls.find(q => q.id === id); return [w.a[0] * .8 + w.b[0] * .2, w.a[1] * .8 + w.b[1] * .2]; }, tri[2].id), [x, y] = await at(m); await pg.mouse.click(x, y); await pg.waitForTimeout(300); }
await pg.keyboard.press('Delete'); await pg.waitForTimeout(400);
const nAfterDel = await ev(() => window.__hp.S.walls.length);
ok(await ev(id => !window.__hp.S.walls.some(q => q.id === id), tri[2].id), 'Wand mit Entf gelöscht');
// Etappe 2: Dächer über freien Grundflächen, Fenster in Bogenwänden, Grundstück als Vieleck
await ev(() => { const S = window.__hp.S, w = S.walls.find(q => q.m); S.ops.push({ id: 'arcw', f: w.f, wall: w.id, side: null, k: 'fenster', w: 1, h: 1.2, sill: .9, pos: 1.2 }); });
const roofsOk = [];
for (const r of ['walm', 'zelt', 'mansard', 'sattel', 'pult', 'flach']) { await ev(r2 => { window.__hp.S.house.roof = r2; }, r); await change(); await pg.waitForTimeout(300); roofsOk.push(await ev(() => { const p = window.__hp.houseRoof(); return p.roof === 'flach' || (p.field ? p.rise > .5 : true); })); }
ok(roofsOk.every(Boolean) && !errors.length, 'Walm-, Zelt-, Mansard-, Sattel-, Pult- und Flachdach über freier Grundfläche, Fenster in Bogenwand');
await ev(() => { window.__hp.S.house.roof = 'walm'; }); await change();
await ev(() => { document.querySelector('#plotPoly').scrollIntoView(); }); await pg.click('#plotPoly'); await pg.waitForTimeout(400); await pg.click('#pvAdd'); await pg.waitForTimeout(400);
await ev(() => { const P = window.__hp.S.plot; P.poly[1] = [P.poly[1][0] + 4, P.poly[1][1] - 0]; P.poly[2] = [P.poly[2][0] - 3, P.poly[2][1]]; }); await change();
await pg.click('#bfOn'); await pg.waitForTimeout(400);
const pc = await ev(() => ({ n: window.__hp.S.plot.poly.length, c: window.__hp.plotCheck(), txt: document.querySelector('#pHaus').textContent }));
ok(pc.n === 5 && pc.c.bf && pc.c.grz > .05 && pc.c.grz < .6 && /Baufenster/.test(pc.txt) && !errors.length, `Grundstück als Vieleck mit Baufenster (GRZ ${pc.c.grz.toFixed(2)})`);
for (const m of ['innen', 'schnitt', 'begehen', 'aussen', 'grundriss']) { await pg.click(`button[data-mode=${m}]`); await pg.waitForTimeout(300); }
const dxf2 = await ev(() => window.__hp.toDxf(window.__hp.allSheets().flatMap(s => s.prims), 'Test')), ifc2 = await ev(() => window.__hp.buildIfc()), rep2 = await ev(() => window.__hp.buildReport());
ok(/EOF\s*$/.test(dxf2) && /END-ISO-10303-21/.test(ifc2) && rep2.length > 50000 && !errors.length, 'freier Grundriss: alle Ansichten, DXF, IFC und Planmappe ohne Fehler');
// Etappe 3: Technik an freien Wänden
const tech = await ev(() => { const S = window.__hp.S, ifc = window.__hp.buildIfc(); return { heat: document.querySelector('#pEnergy').textContent.includes('Heizlast'), wfl: document.querySelector('#pRooms').textContent.match(/([\d.,]+) m²Wohnfläche/)?.[1], ifcWalls: (ifc.match(/IFCWALL\(/g) || []).length, tess: /IFCTRIANGULATEDFACESET/.test(ifc), sp: (ifc.match(/IFCSPACE\(/g) || []).length }; });
ok(tech.heat && tech.ifcWalls > 20 && tech.tess && tech.sp > 5 && !errors.length, `Heizlast, Wohnfläche und IFC mit freien Wänden (${tech.ifcWalls} Wände, Walmdach als Dreiecksnetz)`);
const keep = await ev(() => ({ n: window.__hp.S.walls.length, r: window.__hp.S.rooms.filter(r => r.poly).length }));
await pg.reload(); await pg.waitForTimeout(2500);
const back = await ev(() => ({ mode: window.__hp.S.house.mode, n: window.__hp.S.walls.length, r: window.__hp.S.rooms.filter(r => r.poly).length }));
ok(back.mode === 'frei' && back.n === keep.n && back.r === keep.r && nAfterDel < keep.n + 2, 'freier Grundriss bleibt nach Neustart erhalten');
// 2.2: Vorlagen, Import von DXF und IFC, Hilfe
await ev(() => document.querySelector('#dNew').click()); await pg.waitForTimeout(300); await ev(() => document.querySelector('#dlg input[value="sample"]').click()); await pg.click('#dlg button[value=ok]'); await pg.waitForTimeout(800);
const ifcSrc = await ev(() => window.__hp.buildIfc()), dxfSrc = await ev(() => window.__hp.toDxf(window.__hp.floorPrimsF(0), 'EG'));
{ const p1 = ev(t => window.__hp.importIfc(t, 'haus.ifc'), ifcSrc); await pg.waitForTimeout(500); await pg.click('#dlg button[value=ok]'); await p1; await pg.waitForTimeout(800);
  const r = await ev(() => { const S = window.__hp.S; return [-1, 0, 1].map(f => [S.walls.filter(w => w.f === f).length, S.rooms.filter(q => q.f === f && !q.b).length, (S.ops || []).filter(o => o.f === f && o.wall).length]); });
  ok(r[0][0] >= 6 && r[1][0] >= 8 && r[2][0] >= 8 && r[1][1] >= 5 && r[1][2] >= 8 && !errors.length, `IFC-Import (eigener Export): Wände/Räume/Öffnungen je Geschoss ${r.map(x => x.join('/')).join(', ')}`); }
{ const p1 = ev(t => window.__hp.importDxf(t, 'eg.dxf'), dxfSrc); await pg.waitForTimeout(500); await pg.click('#dlg button[value=ok]'); await p1; await pg.waitForTimeout(800);
  const r = await ev(() => { const S = window.__hp.S; return { w: S.walls.filter(w => w.f === 0).length, a: S.walls.filter(w => w.f === 0 && w.k === 'aussen').length, rooms: S.rooms.filter(q => q.f === 0 && !q.b).map(q => q.name) }; });
  ok(r.w >= 10 && r.a >= 4 && r.rooms.includes('Küche') && r.rooms.includes('WC') && !errors.length, `DXF-Import (eigener Export): ${r.w} Wände, Räume ${r.rooms.length} mit Namen aus Texten`); }
for (const k of ['stadtvilla', 'bungalow', 'dhh', 'hanghaus', 'lhaus']) {
  await ev(() => document.querySelector('#dNew').click()); await pg.waitForTimeout(300); await ev(t => document.querySelector(`#dlg input[value="${t}"]`).click(), k); await pg.click('#dlg button[value=ok]'); await pg.waitForTimeout(700);
  for (const m of ['aussen', 'grundriss']) { await pg.click(`button[data-mode=${m}]`); await pg.waitForTimeout(250); }
  const r = await ev(() => ({ n: window.__hp.S.name, rooms: window.__hp.S.rooms.filter(q => !q.b).length, items: window.__hp.S.items.length }));
  ok(r.rooms >= 5 && r.items > 5 && !errors.length, `Vorlage ${r.n}: ${r.rooms} Räume, ${r.items} Elemente`);
}
// 2.3: Umbau – Bestand festhalten, Neues, Abbruch, Ansichten, Pläne, Kosten, Speichern
await ev(() => document.querySelector('#dNew').click()); await pg.waitForTimeout(300); await ev(() => document.querySelector('#dlg input[value="sample"]').click()); await pg.click('#dlg button[value=ok]'); await pg.waitForTimeout(1500);
{ const full = await ev(() => window.__hp.costs().total);
  await ev(() => { document.querySelector('#dUmbau').open = true; document.querySelector('#umStart').click(); }); await pg.waitForTimeout(300); await pg.click('#dlg button[value=ok]'); await pg.waitForTimeout(800);
  const r0 = await ev(() => { const S = window.__hp.S; return { on: !!S.umbau?.on, allB: [...S.walls, ...(S.ops || []), ...S.objects, ...S.wings].every(q => q.ph === 'b'), n: (S.ops || []).length }; });
  ok(r0.on && r0.allB && r0.n > 3, 'Umbau: heutiger Stand als Bestand festgehalten');
  const r1 = await ev(() => { const hp = window.__hp, S = hp.S, op = S.ops.find(o => o.f === 0 && o.k === 'fenster'), obj = S.objects.find(o => o.k !== 'weg');
    hp.setPhase('ops', op.id, 'abbruch'); hp.setPhase('objects', obj.id, 'abbruch');
    S.ops.push({ id: 'neuop', f: 0, ...(op.wall ? { wall: op.wall } : { side: op.side }), k: 'terrasse', pos: op.pos, w: 2.01, h: 2.135, sill: 0 });
    S.objects.push({ ...structuredClone(S.objects.find(o => o.k !== 'weg')), id: 'neuobj', x: 3, z: 3, ph: undefined });
    const M = hp.umbauMeasures(), cs = hp.costsU(); return { zu: M.zumauern, durch: M.durchbruch, ab: M.abbruch_teil || M.abbruch_bau, total: cs.total, um: cs.rows.filter(q => q.g === 'Umbau').length, ab2: S.umbau.ab.ops.length + S.umbau.ab.objects.length, still: S.ops.some(o => o.id === op.id) }; });
  ok(r1.zu === 1 && r1.durch === 1 && r1.ab > 0 && r1.ab2 === 2 && !r1.still, `Umbau: Fenster und Objekt abgebrochen, Durchbruch neu (zumauern ${r1.zu}, Durchbruch ${r1.durch})`);
  ok(r1.um >= 3 && r1.total > 0 && r1.total < full * .5, `Umbau-Kosten nur für Neues und Umbauarbeiten: ${Math.round(r1.total)} € statt ${Math.round(full)} €`);
  await change(); for (const v of ['vor', 'beide', 'nach', 'beide']) { await ev(v2 => document.querySelector(`[data-umv="${v2}"]`).click(), v); await pg.waitForTimeout(500); }
  const r2 = await ev(() => { let g = 0; window.__hp.world.traverse(o => { if (o.userData.umbau) g++; }); const L = window.__hp.allSheets().flatMap(s => s.prims).map(p => p.L); return { g, neu: L.includes('UMBAU_NEU'), ab: L.includes('UMBAU_ABBRUCH') && L.includes('UMBAU_ABBRUCH_K') }; });
  ok(r2.g >= 3 && r2.neu && r2.ab && !errors.length, `Umbau: Ansichten Vorher/Beides/Geplant, ${r2.g} Markierungen in 3D, Pläne mit Neu und Abbruch`);
  const r3 = await ev(() => { const hp = window.__hp, m = hp.migrate(hp.pack()); return { on: m.umbau?.on, ab: m.umbau.ab.ops.length + m.umbau.ab.objects.length, inOps: m.ops.some(o => o.id === 'neuop' && !o.ph), b: m.walls.every(w => w.ph === 'b') }; });
  ok(r3.on && r3.ab === 2 && r3.inOps && r3.b, 'Umbau: Speichern und Laden behält Bestand, Neu und Abbruch');
  await ev(() => document.querySelector('#umEnd').click()); await pg.waitForTimeout(300); await pg.click('#dlg button[value=ok]'); await pg.waitForTimeout(600);
  ok(await ev(() => !window.__hp.S.umbau && window.__hp.S.walls.every(w => !w.ph)) && !errors.length, 'Umbau abschließen: Planung wird zum Bestand');
}
// 2.4: 3D-Export, Leistungsverzeichnis, Plankopf, PV auf Walm/Zelt, Einbauschränke, eigene Modelle
{ const r = await ev(async () => { const hp = window.__hp, glb = await hp.buildGlb(), obj = hp.buildObj(), html = await hp.buildViewer(); const u = new Uint8Array(glb);
    return { glb: glb.byteLength, magic: String.fromCharCode(u[0], u[1], u[2], u[3]), obj: (obj.obj.match(/^f /gm) || []).length, mtl: (obj.mtl.match(/newmtl/g) || []).length, html: html.length, viewer: /ObjectLoader/.test(html) && /MIT License/.test(html) }; });
  ok(r.magic === 'glTF' && r.glb > 100000 && r.obj > 1000 && r.mtl > 5 && r.viewer, `3D-Export: glTF ${Math.round(r.glb / 1024)} kB, OBJ ${r.obj} Dreiecke, ${r.mtl} Materialien, Browser-Ansicht ${Math.round(r.html / 1024)} kB`); }
{ const vp = await browser.newPage({ viewport: { width: 900, height: 600 } }); const verr = []; vp.on('pageerror', e => verr.push(String(e)));
  await vp.setContent(await ev(() => window.__hp.buildViewer())); await vp.waitForFunction(() => !document.getElementById('load'), null, { timeout: 30000 }).catch(() => verr.push('lädt nicht'));
  ok(!verr.length, 'Browser-Ansicht öffnet eigenständig' + (verr.length ? ': ' + verr[0] : '')); await vp.close(); }
{ const r = await ev(() => { const hp = window.__hp; hp.S.pk = { bauherr: 'Familie Muster', ort: 'Musterweg 1', flst: '123/4' }; const L = hp.lvData(), x = hp.lvGaeb(L), xl = hp.lvXlsx(L, true), h = hp.lvHtml(L, false);
    return { lose: L.length, pos: L.reduce((a, c) => a + c.its.length, 0), oz: L[0].its[0].oz, x83: /<GAEB xmlns="http:\/\/www.gaeb.de\/GAEB_DA_XML\/DA83\/3.3">/.test(x) && (x.match(/<Item /g) || []).length, zip: xl[0] === 0x50 && xl[1] === 0x4b, head: h.includes('Familie Muster') && h.includes('123/4'), xml: !new DOMParser().parseFromString(x, 'application/xml').querySelector('parsererror') }; });
  ok(r.lose >= 6 && r.pos > 30 && r.oz === '01.0010' && r.x83 === r.pos && r.zip && r.head && r.xml, `Leistungsverzeichnis: ${r.lose} Gewerke, ${r.pos} Positionen, GAEB X83, Excel, PDF mit Plankopf`); }
{ const html = await ev(() => window.__hp.buildReport()); ok(html.includes('Familie Muster') && html.includes('Flurstück 123/4'), 'Plankopf im Schriftfeld der Planmappe'); }
for (const roof of ['walm', 'zelt']) { await ev(rf => { const S = window.__hp.S; S.house.roof = rf; S.house.pitch = 30; S.pv.on = true; }, roof); await change(); await pg.waitForTimeout(500);
  const pv = await ev(() => { const p = window.__hp.pvNow(); return { f: p.faces.length, n: p.n, kwp: p.kwp }; }); ok(pv.f === 4 && pv.n >= 16 && !errors.length, `PV auf ${roof === 'walm' ? 'Walmdach' : 'Zeltdach'}: ${pv.f} Dachflächen, ${pv.n} Module, ${pv.kwp.toFixed(1)} kWp`); }
{ const r = await ev(() => { const hp = window.__hp, S = hp.S, e = { id: 'eb', k: 'einbauschrank', f: 0, name: 'Einbau', x: 3, z: 3, w: 2.4, d: .62, rot: 0 }; S.items.push(e); hp.fitAdj(e); return { h: e.h, p: hp.itemPrice(e) }; }); await change(); await pg.waitForTimeout(400);
  ok(r.h > 2.3 && r.h < 2.6 && r.p > 3000 && !errors.length, `Einbauschrank bis unter die Decke: ${r.h} m, Richtpreis ${r.p} €`); }
{ const objTxt = 'o Box\nv 0 0 0\nv 100 0 0\nv 100 0 50\nv 0 0 50\nv 0 80 0\nv 100 80 0\nv 100 80 50\nv 0 80 50\nf 1 2 3 4\nf 5 8 7 6\nf 1 5 6 2\nf 2 6 7 3\nf 3 7 8 4\nf 4 8 5 1\n';
  const p1 = ev(t => window.__hp.importModel(new File([t], 'Kommode.obj')), objTxt); await pg.waitForTimeout(600); await pg.click('#dlg button[value=ok]'); await p1; await pg.waitForTimeout(600);
  const r = await ev(() => { const hp = window.__hp, it = hp.S.items.find(i => i.k === 'eigen'), m = hp.migrate(hp.pack()); return it && { w: it.w, h: it.h, keep: m.items.some(i => i.mdl === it.mdl) && !!m.models[it.mdl] }; });
  ok(r && Math.abs(r.w - 1) < .01 && Math.abs(r.h - .8) < .01 && r.keep && !errors.length, 'Eigenes 3D-Modell (OBJ in cm) eingefügt, gespeichert und geladen'); }
// 2.5: Leistung, Nachbarhälfte, zweites Wohnhaus, Flurstück und Gelände aus Geodaten
{ const r = await ev(() => { const hp = window.__hp; hp.build(); let n = 0; hp.world.traverse(o => { if (o.isMesh) n++; }); return n; }); ok(r > 100 && r < 2000, `3D: gleiche Körper zusammengefasst (${r} Netze)`); }
await ev(() => document.querySelector('#dNew').click()); await pg.waitForTimeout(300); await ev(() => document.querySelector('#dlg input[value="sample"]').click()); await pg.click('#dlg button[value=ok]'); await pg.waitForTimeout(1500);
{ await ev(() => { document.querySelector('#dHaus').open = true; document.querySelector('#nbAdd').click(); }); await pg.waitForTimeout(400);
  const r = await ev(() => { const hp = window.__hp, S = hp.S, nb = S.objects.find(o => o.k === 'nachbarhaus'), q = hp.costs().rows.some(x => x.k === 'b_nachbarhaus');
    S.objects.push({ id: 'wh', k: 'wohnhaus', name: 'Einliegerhaus', x: 15, z: 26, w: 8, d: 7, rot: 0, h: 5.6, floors: 2, roof: 'sattel', pitch: 35, ridge: 'x', col: '#ece7df', roofCol: '#8a3b2b', conn: { strom: true, wasser: true, abwasser: true, telekom: true, gas: false } });
    S.rooms.push({ id: 'wr1', b: 'wh', f: 0, name: 'Wohnen', type: 'wohnen', x: 0, z: 0, w: 8, d: 4 }, { id: 'wr2', b: 'wh', f: 1, name: 'Schlafen', type: 'schlafen', x: 0, z: 0, w: 8, d: 7 });
    const m = hp.migrate(hp.pack()); return { nb: !!nb && nb.w === S.house.w, noCost: !q, f: m.rooms.find(x => x.id === 'wr2')?.f, sheets: hp.allSheets().filter(s => /Einliegerhaus/.test(s.title)).length }; });
  await change(); await pg.waitForTimeout(500);
  ok(r.nb && r.noCost && r.f === 1 && r.sheets === 2 && !errors.length, 'Nachbarhälfte (ohne Kosten) und zweites Wohnhaus mit zwei Geschossen und Plänen je Geschoss'); }
{ const E0 = 412000, N0 = 5650000, a = Math.PI / 6, rect = (cx, cy) => [[-10, -17.5], [10, -17.5], [10, 17.5], [-10, 17.5], [-10, -17.5]].map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]);
  const gj = JSON.stringify({ type: 'FeatureCollection', features: [0, 1, 2].map(i => ({ type: 'Feature', properties: { gemarkung: 'Musterdorf', zaehler: String(100 + i) }, geometry: { type: 'Polygon', coordinates: [rect(E0 + i * 25 * Math.cos(a), N0 + i * 25 * Math.sin(a))] } })) });
  const p1 = ev(t => { const hp = window.__hp, g = hp.geoFromGeoJson(t); return hp.importParcel(g.feats, g.crs, 'flurstuecke.geojson'); }, gj); await pg.waitForTimeout(400);
  await ev(() => document.querySelector('#dlg input[name=p][value="1"]').click()); await pg.click('#dlg button[value=ok]'); await pg.waitForTimeout(300);
  await ev(() => document.querySelector('#dlg input[name=e][value="0"]').click()); await pg.click('#dlg button[value=ok]'); await p1; await pg.waitForTimeout(300);
  let xyz = ''; for (let x = -40; x < 60; x += 2) for (let y = -40; y < 60; y += 2) xyz += `32${(E0 + x).toFixed(2)} ${(N0 + y).toFixed(2)} ${(100 + .05 * x + .1 * y).toFixed(2)}\n`;
  await ev(t => window.__hp.importTerrain(t, 'dgm1.xyz'), xyz); await pg.waitForTimeout(400);
  const r = await ev(() => { const S = window.__hp.S; return { area: Math.round(S.plot.w * S.plot.d), north: S.loc.north, lat: S.loc.lat, flst: S.geo?.flst, ter: S.terrain, h0: S.geo?.h0 }; });
  ok(r.area === 700 && Math.abs(r.north - 330) < .5 && Math.abs(r.lat - 50.995) < .01 && r.flst === '101' && r.ter.on && Math.abs(r.ter.vr - r.ter.vl - 1.87) < .1 && r.h0 > 100 && !errors.length,
    `Flurstück aus GeoJSON (UTM 32): ${r.area} m², Rückseite ${r.north}°, Gelände aus XYZ: 0,00 = ${r.h0} m ü. NHN`); }
await pg.keyboard.press('Escape'); await ev(() => document.body.focus()); await pg.keyboard.press('?'); await pg.waitForTimeout(300);
ok(await ev(() => document.querySelector('#dlg').open && /Tastenkürzel/.test(document.querySelector('#dlg').textContent)), 'Übersicht der Tastenkürzel mit ?'); await pg.click('#dlg button[value=ok]');
// 2.6: englische Oberfläche
await ev(() => localStorage.setItem('hp_lang', 'en')); await pg.reload(); await pg.waitForTimeout(3000);
{ await ev(() => document.querySelectorAll('details').forEach(d => d.open = true)); await pg.waitForTimeout(400);
  const r = await ev(() => { let all = 0, de = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.nodeValue.trim(); if (t.length < 3 || !/[a-zA-Z]{3}/.test(t) || n.parentElement.closest('script,style,textarea')) continue; all++; if (/[äöüß]|\b(und|der|die|das|mit|für|nach|oder)\b/.test(t)) de++; }
    return { exp: document.querySelector('#bExport').textContent.trim(), lang: document.documentElement.lang, all, de, sel: document.querySelector('#langSel')?.value }; });
  ok(r.exp === 'Export' && r.lang === 'en' && r.sel === 'en' && r.de / r.all < .03 && !errors.length, `Englische Oberfläche: ${r.all - r.de} von ${r.all} Texten übersetzt`); }
await ev(() => localStorage.setItem('hp_lang', 'de')); await pg.reload(); await pg.waitForTimeout(2500);
ok(await ev(() => document.querySelector('#bExport').textContent.trim() === 'Exportieren'), 'zurück auf Deutsch');
ok(!errors.length, 'keine Fehler im Browser' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close(); srv.close();
console.log(fails ? `\n${fails} Test(s) fehlgeschlagen` : '\nAlle Tests bestanden');
process.exit(fails ? 1 : 0);
