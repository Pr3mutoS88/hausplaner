// Hausplaner 3D – Oberfläche, 3D-Modell, Schnitt und Importe
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const NATIVE = window.native || null;
const APP_VERSION = '1.0.0';
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 2) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const sg = n => (n >= 0 ? '+' : '−') + fmt(Math.abs(n));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------- Stammdaten ---------- */
const MED = {
  strom: { n: 'Strom', c: '#d62828', r: .035, mat: 'NAYY-J 4×35 mm² (Anschluss), innen NYM-J' },
  telekom: { n: 'Telekom/Glasfaser', c: '#2e9e4f', r: .025, mat: 'Speedpipe Ø 12 mm / Leerrohr DN 50' },
  wasser: { n: 'Trinkwasser', c: '#1f6fd1', r: .04, mat: 'PE-HD da 32 (Anschluss), innen Verbundrohr' },
  gas: { n: 'Gas', c: '#e0b400', r: .035, mat: 'PE 100 da 32, innen Stahl/Kupfer' },
  abwasser: { n: 'Schmutzwasser', c: '#8a5a2b', r: .08, mat: 'KG-PVC DN 150, innen HT DN 100' },
  regen: { n: 'Regenwasser', c: '#5f8fa8', r: .065, mat: 'KG-PVC DN 125, Fallrohr DN 100' },
  heizung: { n: 'Heizung', c: '#ee7d22', r: .028, mat: 'Verbundrohr 26 mm, FBH PE-Xa 16 mm' }
};
const TYPES = { wohnen: ['Wohnen', '#eadcc4'], kueche: ['Küche', '#f0e0ae'], bad: ['Bad', '#bde0ec'], wc: ['WC', '#cde6ef'], schlafen: ['Schlafen', '#dad3ea'], kind: ['Kinderzimmer', '#ecd3dd'], arbeiten: ['Arbeiten', '#d6e4cc'], flur: ['Flur/Diele', '#e2e2de'], hwr: ['Hauswirtschaft', '#c6dfe0'], technik: ['Technik/HAR', '#d5cfc4'], abstell: ['Abstellraum', '#dcd9d0'], hobby: ['Hobby', '#e5dbc8'] };
const WET = new Set(['kueche', 'bad', 'wc', 'hwr']);
const HEAT = new Set(['wohnen', 'kueche', 'bad', 'wc', 'schlafen', 'kind', 'arbeiten', 'flur', 'hobby', 'hwr']);
const MAINS = { abwasser: { z: -5.5, n: 'Kanal DN 300 (Mischsystem)', r: .17 }, wasser: { z: -1.9, d: 1.6, n: 'Wasser-Versorgungsltg. DN 100', r: .07 }, gas: { z: -1.4, d: 1.1, n: 'Gas-Versorgungsltg. DN 100', r: .06 }, strom: { z: -.9, d: .8, n: 'Niederspannungskabel 0,4 kV', r: .04 }, telekom: { z: -.5, d: .6, n: 'Telekom-/Glasfasertrasse', r: .035 } };
const T = .365, TI = .115, SL = .2, OV = .5, STREET0 = -9;

const R = (id, f, name, type, x, z, w, d) => ({ id, f, name, type, x, z, w, d });
const baseProject = () => ({
  v: 1, name: 'Neues Haus',
  plot: { w: 22, d: 34 },
  house: { x: 5.5, z: 7, w: 11, d: 10, cellar: true, floors: 2, fh: 2.75, roof: 'sattel', pitch: 38, ridge: 'x', color: '#ece7df', roofColor: '#8a3b2b' },
  conn: { off: 2.2, depth: { strom: .7, telekom: .6, gas: 1.0, wasser: 1.4 }, kanal: 3.5, slope: 2, frost: .8, heat: 'wp', regen: 'zisterne', zis: { x: 4, z: 27 }, shaft: { x: 3.8, z: 3.0 } },
  rooms: [], assets: {}, underlays: [], photos: []
});
const sample = () => ({
  ...baseProject(), name: 'Beispielhaus',
  rooms: [
    R('k1', -1, 'Hausanschluss/Technik', 'technik', 0, 0, 4.6, 4.2), R('k2', -1, 'Vorrat', 'abstell', 4.6, 0, 2.9, 4.2), R('k3', -1, 'Waschen', 'hwr', 7.5, 0, 3.5, 4.2), R('k4', -1, 'Hobby', 'hobby', 0, 4.2, 6.5, 5.8), R('k5', -1, 'Keller', 'abstell', 6.5, 4.2, 4.5, 5.8),
    R('e1', 0, 'Küche', 'kueche', 0, 0, 4.2, 4.4), R('e2', 0, 'Diele', 'flur', 4.2, 0, 2.6, 4.4), R('e3', 0, 'WC', 'wc', 6.8, 0, 1.8, 2.2), R('e4', 0, 'HWR', 'hwr', 8.6, 0, 2.4, 2.2), R('e5', 0, 'Garderobe', 'abstell', 6.8, 2.2, 4.2, 2.2), R('e6', 0, 'Wohnen/Essen', 'wohnen', 0, 4.4, 7, 5.6), R('e7', 0, 'Arbeiten', 'arbeiten', 7, 4.4, 4, 5.6),
    R('o1', 1, 'Bad', 'bad', 0, 0, 3.6, 3.4), R('o2', 1, 'Ankleide', 'abstell', 0, 3.4, 3.6, 1.6), R('o3', 1, 'Flur', 'flur', 3.6, 0, 2, 5), R('o4', 1, 'Kind 1', 'kind', 5.6, 0, 5.4, 5), R('o5', 1, 'Schlafen', 'schlafen', 0, 5, 5.5, 5), R('o6', 1, 'Kind 2', 'kind', 5.5, 5, 5.5, 5)
  ]
});
// Liest Projektdaten ein und erzwingt gültige Typen und Wertebereiche. Werte aus Dateien
// landen in HTML, SVG und 3D, deshalb wird hier nichts ungeprüft übernommen.
const N = (v, d, a = -1e4, b = 1e4) => { v = Number(v); return Number.isFinite(v) ? clamp(v, a, b) : d; };
const STR = (v, d = '', n = 120) => typeof v === 'string' ? v.slice(0, n) : d;
const COL = (v, d) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const ONE = (v, list, d) => list.includes(v) ? v : d;
const ID = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : null;
const IMG = v => typeof v === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null;
function migrate(src) {
  const b = baseProject(), s = src && typeof src === 'object' ? src : {}, o = {};
  const P = s.plot || {}, h = s.house || {}, c = s.conn || {}, cd = c.depth || {}, bh = b.house, bc = b.conn;
  o.v = 1; o.name = STR(s.name, b.name, 80) || b.name;
  o.plot = { w: N(P.w, b.plot.w, 8, 200), d: N(P.d, b.plot.d, 10, 300) };
  o.house = { x: N(h.x, bh.x, -50, 200), z: N(h.z, bh.z, -50, 300), w: N(h.w, bh.w, 4, 40), d: N(h.d, bh.d, 4, 40), cellar: h.cellar === undefined ? bh.cellar : !!h.cellar,
    floors: Math.round(N(h.floors, bh.floors, 1, 3)), fh: N(h.fh, bh.fh, 2.4, 3.5), roof: ONE(h.roof, ['sattel', 'pult', 'flach'], bh.roof), pitch: N(h.pitch, bh.pitch, 3, 55),
    ridge: ONE(h.ridge, ['x', 'z'], bh.ridge), color: COL(h.color, bh.color), roofColor: COL(h.roofColor, bh.roofColor) };
  o.conn = { off: N(c.off, bc.off, 0, 40), depth: Object.fromEntries(Object.entries(bc.depth).map(([k, v]) => [k, N(cd[k], v, .2, 3)])), kanal: N(c.kanal, bc.kanal, 1, 8), slope: N(c.slope, bc.slope, .5, 5),
    frost: N(c.frost, bc.frost, .4, 2), heat: ONE(c.heat, ['wp', 'gas'], bc.heat), regen: ONE(c.regen, ['zisterne', 'versickerung', 'kanal'], bc.regen),
    zis: { x: N(c.zis?.x, bc.zis.x, -20, 200), z: N(c.zis?.z, bc.zis.z, -20, 300) }, shaft: { x: N(c.shaft?.x, bc.shaft.x, 0, 40), z: N(c.shaft?.z, bc.shaft.z, 0, 40) } };
  o.rooms = (Array.isArray(s.rooms) ? s.rooms : []).slice(0, 400).map(r => r && ({ id: ID(r.id) || uid('r'), f: Math.round(N(r.f, 0, -1, 2)), name: STR(r.name, 'Raum', 60) || 'Raum', type: TYPES[r.type] ? r.type : 'wohnen', x: N(r.x, 0, -5, 45), z: N(r.z, 0, -5, 45), w: N(r.w, 3, .25, 40), d: N(r.d, 3, .25, 40) })).filter(Boolean);
  o.assets = {};
  for (const [k, a] of Object.entries(s.assets && typeof s.assets === 'object' ? s.assets : {})) {
    const data = IMG(a?.data); if (!ID(k) || !data) continue;
    o.assets[k] = { name: STR(a.name, 'Bild', 120), data, thumb: IMG(a.thumb) || data, w: N(a.w, 1, 1, 20000), h: N(a.h, 1, 1, 20000), ...(a.ptW ? { ptW: N(a.ptW, 0, 1, 50000) } : {}) };
  }
  o.underlays = (Array.isArray(s.underlays) ? s.underlays : []).filter(u => u && o.assets[u.asset]).map(u => ({ id: ID(u.id) || uid('u'), asset: u.asset, f: u.f === 'site' ? 'site' : Math.round(N(u.f, 0, -1, 2)),
    x: N(u.x, 0), z: N(u.z, 0), w: N(u.w, 10, .1, 2000), rot: N(u.rot, 0, -180, 180), op: N(u.op, .65, .05, 1), on: u.on !== false }));
  o.photos = (Array.isArray(s.photos) ? s.photos : []).filter(p => p && o.assets[p.asset]).map(p => ({ id: ID(p.id) || uid('p'), asset: p.asset, room: ID(p.room), m: MED[p.m] ? p.m : null,
    note: STR(p.note, '', 2000), date: typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : '' }));
  return o;
}

/* ---------- Zustand, Speichern ---------- */
let S, filePath = null, dirty = false;
const ui = { mode: 'aussen', f: 0, site: false, tool: 'select', axis: 'x', s: null, detail: true, labels: true, soilT: false, sel: null, cut: 1.25, phFilter: 'all', layers: Object.fromEntries(Object.keys(MED).map(k => [k, true])) };
const LS = 'hausplaner.v1';
try { Object.assign(ui, JSON.parse(localStorage.getItem(LS + '.ui')) || {}); } catch (e) { /* ohne gespeicherte Ansicht */ }
ui.tool = 'select'; ui.sel = null;

// Nur Bilder speichern, die noch benutzt werden; S.assets selbst bleibt für Rückgängig erhalten.
const pack = () => {
  const used = new Set([...S.underlays.map(u => u.asset), ...S.photos.map(p => p.asset)]);
  const assets = Object.fromEntries(Object.entries(S.assets).filter(([k]) => used.has(k)));
  return { format: 'hausplaner', version: 1, app: APP_VERSION, saved: new Date().toISOString(), project: { ...S, assets } };
};
const unpack = txt => {
  const d = typeof txt === 'string' ? JSON.parse(txt) : txt;
  const p = d && d.format === 'hausplaner' ? d.project : d && d.S ? d.S : d;
  if (!p || !p.house || !p.plot) throw new Error('Keine Hausplaner-Datei');
  return migrate(p);
};
let asT = 0;
function persist(sync) {
  clearTimeout(asT); asT = 0;
  const doc = JSON.stringify({ ...pack(), filePath, dirty });
  if (NATIVE) { if (sync) NATIVE.autosaveFlush(doc); else NATIVE.autosaveWrite(doc).catch(() => toast('Automatische Sicherung fehlgeschlagen')); }
  else { try { localStorage.setItem(LS, doc); } catch (e) { toast('Browser-Speicher voll – bitte Projekt speichern.'); } }
}
const saveUi = () => { try { localStorage.setItem(LS + '.ui', JSON.stringify(ui)); } catch (e) { /* egal */ } };
const save = () => { dirty = true; setTitle(); saveUi(); clearTimeout(asT); asT = setTimeout(persist, 700); };
// Beim Schließen eine noch ausstehende Sicherung sofort schreiben
addEventListener('beforeunload', () => { if (asT) persist(true); });
function setTitle() {
  const t = `${S.name || 'Unbenannt'}${dirty && filePath ? ' •' : ''} – Hausplaner 3D`;
  document.title = t; NATIVE?.setTitle(t);
  $('#pname').textContent = (S.name || 'Unbenannt') + (filePath ? ' · ' + filePath.split(/[\\/]/).pop() : ' · nicht gespeichert');
}
let hist = [];
const snapState = () => JSON.stringify(S, (k, v) => k === 'assets' ? undefined : v);
const push = () => { hist.push(snapState()); if (hist.length > 60) hist.shift(); };
function undo() { if (!hist.length) return toast('Nichts zum Rückgängigmachen'); const a = S.assets; S = JSON.parse(hist.pop()); S.assets = a; commit(); }

let tT = 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(tT); tT = setTimeout(() => el.style.display = 'none', 3800); }

function ask(title, html, btns = [['Abbrechen', ''], ['OK', 'ok', 1]], big) {
  return new Promise(res => {
    const d = $('#dlg'); d.className = big ? 'big' : '';
    d.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3><div class="db">${html}</div><menu>${btns.map(([t, v, p]) => `<button value="${v}" class="btn ${p === 1 ? 'pri' : p === 2 ? 'warn' : ''}">${t}</button>`).join('')}</menu></form>`;
    const f = d.querySelector('form');
    d.returnValue = '';
    d.onclose = () => { const fd = Object.fromEntries(new FormData(f)); res(d.returnValue ? { v: d.returnValue, ...fd } : null); };
    d.showModal();
    d.querySelector('[autofocus]')?.focus();
  });
}

/* ---------- Geometrie-Helfer ---------- */
const H = () => S.house, C = () => S.conn;
const FL = () => (H().cellar ? [-1] : []).concat([...Array(H().floors)].map((_, i) => i));
const fH = f => f < 0 ? 2.6 : H().fh;
const fy = f => f < 0 ? .25 - 2.6 : .25 + f * H().fh;
const hTop = () => .25 + H().floors * H().fh;
const fname = f => f === 'site' ? 'Lageplan' : f < 0 ? 'KG' : f === 0 ? 'EG' : f === 1 ? 'OG' : f + '. OG';
const span = () => H().ridge === 'x' ? H().d : H().w;
const roofMax = () => { const h = H(), t = Math.tan(h.pitch * Math.PI / 180); return h.roof === 'sattel' ? span() / 2 * t : h.roof === 'pult' ? span() * t : .8; };
function roofY(lx, lz) {
  const h = H(), t = Math.tan(h.pitch * Math.PI / 180), b = hTop(), o = h.roof === 'flach' ? 0 : OV;
  if (lx < -o || lz < -o || lx > h.w + o || lz > h.d + o) return null;
  const v = h.ridge === 'x' ? lz : lx, Sp = span();
  if (h.roof === 'flach') return b + .3;
  if (h.roof === 'pult') return b + v * t;
  return b + (Sp / 2 - Math.abs(v - Sp / 2)) * t;
}
function openings(side, f) {
  const h = H(); if (f < 0) return [];
  const len = (side === 'front' || side === 'back') ? h.w : h.d, top = fH(f) - SL - .3;
  const n = Math.max(1, Math.floor(len / 3.2)); let ops = [];
  for (let i = 0; i < n; i++) { const c = (i + .5) * len / n; ops.push({ a: c - .62, b: c + .62, y0: .9, y1: Math.min(2.2, top) }); }
  if (side === 'front' && f === 0) {
    const fl = S.rooms.find(r => r.f === 0 && r.type === 'flur'); const dc = clamp(fl ? fl.x + fl.w / 2 : len / 2, 1, len - 1);
    ops = ops.filter(o => o.b < dc - .7 || o.a > dc + .7); ops.push({ a: dc - .55, b: dc + .55, y0: 0, y1: Math.min(2.25, top), door: 1 });
  }
  return ops.sort((a, b) => a.a - b.a);
}
function secS() { if (ui.s != null) return ui.s; const h = H(); return ui.axis === 'x' ? h.x + clamp(C().off, .8, h.w - .8) + .05 : h.z + Math.min(h.d / 2, 3); }

/* ---------- Leitungsführung ---------- */
function compute() {
  const h = H(), c = C(), rts = [], items = [], checks = [], fl = FL(), top = fl[fl.length - 1];
  const cel = h.cellar, fHar = cel ? -1 : 0, yF = fy(fHar), zIn = h.z + T + .25;
  const ex = h.x + clamp(c.off, .8, h.w - .8);
  const sx = h.x + clamp(c.shaft.x, .5, h.w - .5), sz = h.z + clamp(c.shaft.z, .5, h.d - .5);
  const rc = r => [h.x + r.x + r.w / 2, h.z + r.z + r.d / 2];
  const rooms = f => S.rooms.filter(r => r.f === f);
  const W = S.plot.w;
  for (const m in MAINS) {
    const mn = MAINS[m], y = m === 'abwasser' ? -c.kanal + mn.r : -mn.d;
    rts.push({ m, scope: 'main', name: mn.n, pts: [[-14, y, mn.z], [W + 14, y, mn.z]], r: mn.r, lab: mn.n + (m === 'abwasser' ? ` · Sohle −${fmt(c.kanal)} m` : ` · ${fmt(mn.d)} m`) });
  }
  const sup = ['strom', 'telekom', 'wasser']; if (c.heat === 'gas') sup.push('gas');
  const dx = { strom: -.5, telekom: -.2, wasser: .2, gas: .5 };
  const devY = { strom: 1.15, telekom: 1.6, wasser: .6, gas: 1.35 };
  const devN = { strom: 'Hausanschlusskasten + Zählerschrank', telekom: 'APL / Glasfaser-HÜP', wasser: 'Wasserzähler + Hauptabsperrung', gas: 'Gas-HAE + Gaszähler' };
  const yM = -1.25, dev = {};
  sup.forEach(m => {
    const mn = MAINS[m], d = c.depth[m], x = ex + dx[m], dX = ex + dx[m] * 2.6, dY = yF + devY[m];
    const pts = [[x, -mn.d, mn.z], [x, -d, mn.z + .25], [x, -d, h.z - .6]];
    if (cel) pts.push([x, yM, h.z - .35], [ex + dx[m] * .3, yM, h.z - .1], [ex + dx[m] * .3, yM, h.z + T + .1], [dX, yM, zIn], [dX, dY, zIn]);
    else pts.push([x, -d, zIn], [x, yF + .1, zIn], [dX, yF + .1, zIn], [dX, dY, zIn]);
    rts.push({ m, scope: 'ext', name: 'Hausanschlussleitung', pts, depth: d });
    dev[m] = [dX, dY, zIn];
    items.push({ m, f: fHar, t: 'box', lab: devN[m], pos: [dX, dY, zIn + .02], size: m === 'strom' ? [.8, 1.1, .25] : [.38, .38, .2], col: MED[m].c });
  });
  items.push({ f: fHar, t: 'box', lab: cel ? 'Mehrsparten-Hauseinführung (Kellerwand)' : 'Mehrsparten-Hauseinführung (Bodenplatte)', pos: cel ? [ex, yM, h.z + T / 2] : [ex, -.1, zIn], size: cel ? [1.2, .45, T + .12] : [1.2, .3, .6], col: '#6b6f75' });
  const har = rooms(fHar).find(r => r.type === 'technik') || rooms(fHar).find(r => r.type === 'hwr') || rooms(fHar)[0];
  const hX = har ? h.x + har.x + har.w / 2 : sx, hZ = har ? h.z + har.z + har.d - .4 : sz;
  items.push({ m: 'heizung', f: fHar, t: 'box', lab: c.heat === 'gas' ? 'Gas-Brennwerttherme' : 'Wärmepumpe Innenmodul + Speicher', pos: [hX, yF + (c.heat === 'gas' ? 1.4 : .9), hZ], size: c.heat === 'gas' ? [.45, .7, .35] : [.65, 1.8, .65], col: '#ee7d22' });
  if (c.heat === 'gas') rts.push({ m: 'gas', scope: 'int', name: 'Gasleitung zur Therme', pts: [dev.gas, [dev.gas[0], yF + 2.05, zIn], [hX, yF + 2.05, zIn], [hX, yF + 2.05, hZ], [hX, yF + 1.75, hZ]] });
  else {
    const ox = h.x + h.w + 1.4, oz = h.z + h.d * .6, yy = cel ? -.6 : -.7;
    items.push({ m: 'heizung', f: 0, t: 'box', lab: 'Wärmepumpe Außeneinheit', pos: [ox, .5, oz], size: [1.1, 1, .45], col: '#c9ced3', out: 1 });
    rts.push({ m: 'heizung', scope: 'ext', name: 'Verbindungsleitung Außeneinheit', pts: [[ox - .3, .3, oz], [ox - .3, yy, oz], [hX, yy, oz], [hX, yy, hZ], [hX, cel ? yF + 1.9 : yF + .3, hZ]], depth: -yy });
  }
  const yS = f => fy(f) + fH(f) - SL - .1;
  rts.push({ m: 'strom', scope: 'int', name: 'Zuleitung / Steigleitung', pts: [dev.strom, [dev.strom[0], yS(fHar), zIn], [sx - .15, yS(fHar), zIn], [sx - .15, yS(fHar), sz], [sx - .15, yS(top), sz]] });
  fl.forEach(f => {
    items.push({ m: 'strom', f, t: 'box', lab: 'Unterverteilung ' + fname(f), pos: [sx - .15, fy(f) + 1.5, sz], size: [.5, .65, .14], col: MED.strom.c, small: 1 });
    rooms(f).forEach(r => { const [x, z] = rc(r), y = yS(f); rts.push({ m: 'strom', scope: 'int', name: 'Stromkreis ' + r.name, pts: [[sx - .15, y, sz], [x, y, sz], [x, y, z], [x, y - .25, z]] }); });
  });
  const wetF = fl.filter(f => rooms(f).some(r => WET.has(r.type)));
  const yWa = f => fy(f) + .35;
  const lo = Math.min(yF + 2.1, ...wetF.map(yWa)), hi = Math.max(yF + 2.1, ...wetF.map(yWa));
  rts.push({ m: 'wasser', scope: 'int', name: 'Kaltwasser-Steigleitung', pts: [dev.wasser, [dev.wasser[0], yF + 2.1, zIn], [sx + .1, yF + 2.1, zIn], [sx + .1, yF + 2.1, sz]] });
  rts.push({ m: 'wasser', scope: 'int', name: 'Kaltwasser-Steigleitung', pts: [[sx + .1, lo, sz], [sx + .1, hi, sz]] });
  fl.forEach(f => rooms(f).filter(r => WET.has(r.type)).forEach(r => { const [x, z] = rc(r), y = yWa(f); rts.push({ m: 'wasser', scope: 'int', name: 'Wasser ' + r.name, pts: [[sx + .1, y, sz], [x, y, sz], [x, y, z], [x, y + .55, z]] }); }));
  const s = c.slope / 100, yg0 = cel ? fy(-1) - .5 : -.55;
  const exA = clamp(ex + 1.0, h.x + .6, h.x + h.w - .6), fx = sx + .3, fz = sz + .2;
  rts.push({ m: 'abwasser', scope: 'int', name: 'Fallleitung mit Lüftung über Dach', pts: [[fx, yg0, fz], [fx, (roofY(fx - h.x, fz - h.z) ?? hTop()) + .5, fz]] });
  fl.forEach(f => rooms(f).filter(r => WET.has(r.type)).forEach(r => { const [x, z] = rc(r), y = fy(f) + .08; rts.push({ m: 'abwasser', scope: 'int', name: 'Anschluss ' + r.name, pts: [[x, y, z], [x, y, fz], [fx, y, fz]] }); }));
  const y1 = yg0 - s * Math.abs(fx - exA), y2 = y1 - s * Math.abs(fz - h.z);
  rts.push({ m: 'abwasser', scope: 'int', name: 'Grundleitung', pts: [[fx, yg0, fz], [exA, y1, fz], [exA, y2, h.z]] });
  const zs = Math.max(.6, Math.min(1.2, h.z - .8)), y3 = y2 - s * (h.z - zs), yK = -c.kanal + .3, zK = MAINS.abwasser.z, s2 = (y3 - .1 - yK) / (zs - zK);
  rts.push({ m: 'abwasser', scope: 'ext', name: 'Anschlusskanal', pts: [[exA, y2, h.z], [exA, y3, zs], [exA, y3 - .1, zs], [exA, yK, zK]] });
  items.push({ m: 'abwasser', t: 'cyl', lab: 'Revisionsschacht DN 1000', pos: [exA, 0, zs], r: .5, y0: y3 - .25, y1: 0, col: '#8d8a85' });
  if (cel) items.push({ m: 'abwasser', f: -1, t: 'box', lab: 'Rückstauverschluss Typ 3', pos: [exA, y2 + .05, h.z + T + .5], size: [.3, .3, .45], col: MED.abwasser.c });
  const yHt = f => fy(f) + .07;
  rts.push({ m: 'heizung', scope: 'int', name: 'Heizungs-Steigleitung', pts: [[hX, yF + 1.9, hZ], [hX, yF + 2.0, hZ], [sx + .45, yF + 2.0, hZ], [sx + .45, yF + 2.0, sz - .25], [sx + .45, Math.max(yF + 2, yHt(top)), sz - .25]] });
  if (fl[0] < 0) rts.push({ m: 'heizung', scope: 'int', name: 'Heizungs-Steigleitung', pts: [[sx + .45, yHt(-1), sz - .25], [sx + .45, yF + 2, sz - .25]] });
  fl.forEach(f => {
    items.push({ m: 'heizung', f, t: 'box', lab: 'Heizkreisverteiler ' + fname(f), pos: [sx + .45, fy(f) + .55, sz - .25], size: [.5, .6, .12], col: MED.heizung.c, small: 1 });
    rooms(f).filter(r => HEAT.has(r.type) && !(f < 0 && r.type !== 'hobby')).forEach(r => {
      const [x, z] = rc(r), y = yHt(f);
      rts.push({ m: 'heizung', scope: 'int', name: 'Anbindung FBH ' + r.name, pts: [[sx + .45, y, sz - .25], [x, y, sz - .25], [x, y, z]] });
      const x0 = h.x + r.x + .35, x1 = h.x + r.x + r.w - .35, z0 = h.z + r.z + .35, z1 = h.z + r.z + r.d - .35, p = []; let i = 0;
      for (let zz = z0; zz <= z1 + .001; zz += .5, i++) { if (i % 2) p.push([x1, y, zz], [x0, y, zz]); else p.push([x0, y, zz], [x1, y, zz]); }
      if (p.length > 1 && x1 > x0) rts.push({ m: 'heizung', scope: 'int', name: 'FBH ' + r.name, pts: p, fbh: 1 });
    });
  });
  const eave = hTop() - .15, cs = [[h.x - .15, h.z - .15], [h.x + h.w + .15, h.z - .15], [h.x - .15, h.z + h.d + .15], [h.x + h.w + .15, h.z + h.d + .15]];
  const Z = c.zis;
  cs.forEach(([x, z], i) => {
    const p = [[x, eave, z], [x, -.8, z]];
    if (c.regen === 'kanal') p.push([x, -.8, zs + .4], [exA + .25, -.9, zs + .4], [exA + .25, y3 + .2, zs]);
    else p.push([x, -.8, Z.z], [Z.x, -.95, Z.z]);
    rts.push({ m: 'regen', scope: 'ext', name: 'Fallrohr + Grundleitung ' + (i + 1), pts: p, depth: .8 });
  });
  if (c.regen === 'zisterne') {
    items.push({ m: 'regen', t: 'cyl', lab: 'Zisterne ca. 6 m³', pos: [Z.x, 0, Z.z], r: 1.1, y0: -2.8, y1: -.7, col: '#9fb6c4', dome: 1 });
    items.push({ m: 'regen', t: 'box', lab: 'Notüberlauf → Rigole', pos: [Z.x + 2.8, -1.2, Z.z], size: [3, .6, .9], col: '#b7c9d3' });
    rts.push({ m: 'regen', scope: 'ext', name: 'Notüberlauf', pts: [[Z.x + 1.1, -1.0, Z.z], [Z.x + 1.3, -1.05, Z.z]] });
  }
  if (c.regen === 'versickerung') items.push({ m: 'regen', t: 'box', lab: 'Rigole / Versickerung', pos: [Z.x, -1.2, Z.z], size: [4, .8, 1.2], col: '#b7c9d3' });
  const P = S.plot;
  [['links', h.x], ['rechts', P.w - h.x - h.w], ['zur Straße', h.z], ['hinten', P.d - h.z - h.d]].forEach(([n, v]) => {
    if (v < 0) checks.push(['warn', `Haus ragt ${n} über die Grundstücksgrenze (${fmt(v)} m).`]);
    else if (v < 3) checks.push(['warn', `Abstand ${n} nur ${fmt(v)} m – Abstandsfläche nach Landesbauordnung meist mind. 3 m.`]);
  });
  if (c.depth.wasser < c.frost) checks.push(['warn', `Wasserleitung mit ${fmt(c.depth.wasser)} m Überdeckung liegt oberhalb der Frosttiefe (${fmt(c.frost)} m).`]);
  else checks.push(['ok', `Wasserleitung frostfrei: ${fmt(c.depth.wasser)} m Überdeckung (Frosttiefe ${fmt(c.frost)} m).`]);
  if (c.depth.strom < .6) checks.push(['warn', 'Stromkabel: Überdeckung unter 0,60 m – üblich sind 0,60–0,80 m.']);
  if (c.heat === 'gas' && (c.depth.gas < .6 || c.depth.gas > 1.5)) checks.push(['warn', 'Gasleitung: Überdeckung üblich 0,60–1,00 m.']);
  if (c.depth.telekom < .4) checks.push(['warn', 'Telekom/Glasfaser: Überdeckung üblich ≥ 0,60 m.']);
  const ds = sup.map(m => c.depth[m]).sort((a, b) => a - b); if (ds.some((v, i) => i && v - ds[i - 1] < .1)) checks.push(['info', 'Leitungen im Mehrspartengraben eng übereinander – seitlicher Abstand 0,2–0,4 m einhalten.']);
  if (s2 < s) checks.push(['warn', `Anschlusskanal hat nur ${fmt(s2 * 100, 1)} % Gefälle zum Kanal (gefordert ${fmt(s * 100, 1)} %). Kanal zu flach für die Grundleitung → Hebeanlage einplanen.`]);
  else checks.push(['ok', `Freigefälle zum Kanal möglich: ${fmt(s2 * 100, 1)} % (Grundleitung ${fmt(s * 100, 1)} %).`]);
  if (cel && rooms(-1).some(r => WET.has(r.type))) checks.push(['info', 'Entwässerungsgegenstände im Keller liegen unter der Rückstauebene (Straßenoberkante) – Rückstauverschluss Typ 3 oder Hebeanlage nötig.']);
  if (cel) checks.push(['info', 'Hausanschlussraum im Keller an der Straßenseite (DIN 18012): Mehrsparten-Hauseinführung, Zählerplätze, Potentialausgleich.']);
  else if (!har || !['technik', 'hwr'].includes(har.type)) checks.push(['warn', 'Ohne Keller einen Technik- oder HWR-Raum im EG an der Straßenseite als Hausanschlussraum vorsehen.']);
  S.rooms.forEach(r => { if (!fl.includes(r.f)) return; if (r.x < -.01 || r.z < -.01 || r.x + r.w > h.w + .01 || r.z + r.d > h.d + .01) checks.push(['warn', `Raum „${r.name}“ (${fname(r.f)}) liegt außerhalb der Außenwände.`]); });
  fl.forEach(f => { const rs = rooms(f); for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a.x < b.x + b.w - .05 && b.x < a.x + a.w - .05 && a.z < b.z + b.d - .05 && b.z < a.z + a.d - .05) checks.push(['warn', `„${a.name}“ und „${b.name}“ (${fname(f)}) überlappen sich.`]); } });
  const orphan = S.rooms.filter(r => !fl.includes(r.f)).length; if (orphan) checks.push(['info', `${orphan} Räume liegen in Geschossen, die das Haus gerade nicht hat (werden ausgeblendet).`]);
  return { rts, items, checks, ex, exA, zs };
}

/* ---------- 3D-Szene ---------- */
const view = $('#view');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
catch (e) {
  view.innerHTML = '<div style="padding:32px;max-width:60ch;font-size:16px"><h2 style="margin:0 0 10px">3D-Ansicht nicht verfügbar</h2><p>Dieses System stellt kein WebGL bereit. Bitte den Grafiktreiber aktualisieren oder die App mit <code>hausplaner --disable-gpu</code> starten. Schnitt, Leitungsliste und alle Eingaben funktionieren trotzdem.</p></div>';
  renderer = { domElement: document.createElement('canvas'), setPixelRatio() {}, setSize() {}, render() {}, shadowMap: {}, clippingPlanes: [] };
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
view.prepend(renderer.domElement);
const lab = new CSS2DRenderer(); Object.assign(lab.domElement.style, { position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }); view.appendChild(lab.domElement);
const scene = new THREE.Scene();
const dark = matchMedia('(prefers-color-scheme: dark)').matches;
scene.background = new THREE.Color(dark ? '#1a2633' : '#d7e6f2');
scene.add(new THREE.HemisphereLight('#ffffff', '#7a6a55', dark ? 1.1 : 1.4));
const sun = new THREE.DirectionalLight('#fff6e8', dark ? 1.4 : 2.2); sun.position.set(-20, 30, 25); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; scene.add(sun, sun.target);
// Schattenbereich an die Grundstücksgröße anpassen
function fitSun() {
  const P = S.plot, cx = P.w / 2, cz = -(P.d - 9) / 2, r = Math.max(P.w + 28, P.d + 17) / 2 + 4;
  sun.target.position.set(cx, 0, cz); sun.position.set(cx - 20, 32, cz + 25);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 140 + r }); sun.shadow.camera.updateProjectionMatrix();
}
// Modellkoordinaten: x nach rechts, z von der Straße weg. Spiegeln, damit die Straße in der Draufsicht unten liegt.
const world = new THREE.Group(); world.scale.z = -1; scene.add(world);
const fx = new THREE.Group(); fx.scale.z = -1; scene.add(fx);
const pcam = new THREE.PerspectiveCamera(42, 1, .05, 600), ocam = new THREE.OrthographicCamera(-10, 10, 10, -10, .1, 300);
let cam = pcam;
const ctl = new OrbitControls(pcam, renderer.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * .495;
const Wv = (x, y, z) => new THREE.Vector3(x, y, -z);

const mats = {};
const mat = (c, o = {}) => { const k = c + JSON.stringify(o); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: .85, side: THREE.DoubleSide, ...o })); };
const soilTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#8b6a48'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#6e5238'; g.lineWidth = 3; for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 64, 0); g.stroke(); } const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 3); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const soilM = new THREE.MeshStandardMaterial({ map: soilTex, roughness: 1, side: THREE.DoubleSide });
const grassM = new THREE.MeshStandardMaterial({ color: '#7fa35a', roughness: 1, side: THREE.DoubleSide });
const soilMats = [soilM, soilM, grassM, soilM, soilM, soilM];
const cylG = new THREE.CylinderGeometry(1, 1, 1, 12), sphG = new THREE.SphereGeometry(1, 10, 8), boxG = new THREE.BoxGeometry(1, 1, 1);
const SHARED = new Set([cylG, sphG, boxG]);
// Gerendert wird nur, wenn sich etwas geändert hat (spart Akku und Lüfter)
let needRender = true;
const invalidate = () => { needRender = true; };
const texCache = {};
const texFor = id => { if (texCache[id]) return texCache[id]; const t = new THREE.TextureLoader().load(S.assets[id].data, invalidate); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return texCache[id] = t; };
let labels = [], pickables = [];

function add(o, ud = {}) { o.userData = ud; world.add(o); return o; }
function box(w, h, d, c, x, y, z, ud, m) { const g = new THREE.Mesh(boxG, m || mat(c)); g.scale.set(w, h, d); g.position.set(x, y, z); g.castShadow = g.receiveShadow = true; return add(g, ud); }
function label(text, pos, cls = '', ud = {}, col) {
  const d = document.createElement('div'); d.className = 'lbl ' + cls; if (col) d.style.setProperty('--c', col);
  if (Array.isArray(text)) { d.textContent = text[0]; const s = document.createElement('span'); s.textContent = text[1]; d.appendChild(s); } else d.textContent = text;
  const o = new CSS2DObject(d); o.position.set(...pos); add(o, { ...ud, label: 1, pos }); labels.push(o); return o;
}
// Leitungen als Instanzen: ein Zeichenaufruf je Medium statt einer pro Rohrstück
const pipeMats = {};
const pipeMat = m => pipeMats[m] ||= new THREE.MeshStandardMaterial({ color: MED[m].c, roughness: .45, emissive: MED[m].c, emissiveIntensity: .12 });
const UPY = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _sc = new THREE.Vector3(), _m4 = new THREE.Matrix4();
function segMatrix(p, q, r) {
  _a.set(...p); _b.set(...q); const L = _a.distanceTo(_b); if (L < 1e-3) return null;
  _q.setFromUnitVectors(UPY, _b.clone().sub(_a).normalize()); _sc.set(r, L, r);
  return _m4.compose(_a.add(_b).multiplyScalar(.5), _q, _sc).clone();
}
function instanced(geo, m, list, ud) {
  if (!list.length) return; const im = new THREE.InstancedMesh(geo, m, list.length);
  list.forEach((mx, i) => im.setMatrixAt(i, mx)); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); add(im, ud);
}
function clearWorld() {
  labels.forEach(l => l.removeFromParent()); labels = [];
  world.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose(); if (o.userData?.ownMat) o.material.dispose(); });
  world.clear(); pickables = [];
}

function wallPieces(side, f, H0, col, ud) {
  const h = H(), len = (side === 'front' || side === 'back') ? h.w : h.d, y = fy(f), ops = openings(side, f);
  const put = (a, b, y0, y1, c = col, th = T, m) => {
    if (b - a < .01 || y1 - y0 < .01) return; const cx = (a + b) / 2, cy = y + (y0 + y1) / 2, L = b - a, Hh = y1 - y0;
    if (side === 'front') box(L, Hh, th, c, h.x + cx, cy, h.z + T / 2, ud, m); else if (side === 'back') box(L, Hh, th, c, h.x + cx, cy, h.z + h.d - T / 2, ud, m);
    else if (side === 'left') box(th, Hh, L, c, h.x + T / 2, cy, h.z + cx, ud, m); else box(th, Hh, L, c, h.x + h.w - T / 2, cy, h.z + cx, ud, m);
  };
  const glass = mat('#9cc3dc', { transparent: true, opacity: .45, roughness: .1 });
  let x = 0; for (const o of ops) {
    put(x, o.a, 0, H0); if (o.y0 > 0) put(o.a, o.b, 0, Math.min(o.y0, H0)); if (o.y1 < H0) put(o.a, o.b, o.y1, H0);
    if (!o.door && o.y0 < H0) put(o.a, o.b, o.y0, Math.min(o.y1, H0), '#9cc3dc', .04, glass);
    if (o.door) put(o.a, o.b, 0, Math.min(o.y1, H0), '#5b4636', .06); x = o.b;
  }
  put(x, len, 0, H0);
}

function buildRoof() {
  const h = H(), g = new THREE.Group(), p = h.pitch * Math.PI / 180, t = Math.tan(p), b = hTop(), L = h.ridge === 'x' ? h.w : h.d, Sp = span(), m = mat(h.roofColor), wm = mat(h.color);
  const mk = (geo, mm, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.castShadow = o.receiveShadow = true; g.add(o); };
  const gable = pts => { const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(q => s.lineTo(...q)); const geo = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false }); mk(geo, wm, T, b, 0, 0, -Math.PI / 2); mk(geo.clone(), wm, L, b, 0, 0, -Math.PI / 2); };
  if (h.roof === 'sattel') {
    const half = Sp / 2 + OV, len = half / Math.cos(p), yc = b + (-OV * t + Sp / 2 * t) / 2 + .12;
    mk(new THREE.BoxGeometry(L + 2 * OV, .22, len), m, L / 2, yc, (-OV + Sp / 2) / 2, -p); mk(new THREE.BoxGeometry(L + 2 * OV, .22, len), m, L / 2, yc, (Sp / 2 + Sp + OV) / 2, p);
    gable([[0, 0], [Sp, 0], [Sp / 2, Sp / 2 * t]]);
  } else if (h.roof === 'pult') { const len = (Sp + 2 * OV) / Math.cos(p); mk(new THREE.BoxGeometry(L + 2 * OV, .22, len), m, L / 2, b + Sp / 2 * t + .12, Sp / 2, -p); gable([[0, 0], [Sp, 0], [Sp, Sp * t]]); }
  else {
    mk(new THREE.BoxGeometry(L, .3, Sp), mat('#6f7378'), L / 2, b + .15, Sp / 2); const a = .25, ah = .5, y = b + .3 + ah / 2;
    mk(new THREE.BoxGeometry(L, ah, a), wm, L / 2, y, a / 2); mk(new THREE.BoxGeometry(L, ah, a), wm, L / 2, y, Sp - a / 2); mk(new THREE.BoxGeometry(a, ah, Sp), wm, a / 2, y, Sp / 2); mk(new THREE.BoxGeometry(a, ah, Sp), wm, L - a / 2, y, Sp / 2);
  }
  if (h.ridge === 'x') g.position.set(h.x, 0, h.z); else { g.rotation.y = Math.PI / 2; g.position.set(h.x, 0, h.z + h.d); }
  add(g, { roof: 1 });
}

const isCut = () => ui.mode === 'innen' || (ui.mode === 'grundriss' && !ui.site);
let model;
function build() {
  clearWorld(); fitSun(); const h = H(), P = S.plot, fl = FL(), cut = isCut();
  model = compute();
  const X0 = -14, X1 = P.w + 14, Z0 = STREET0, Z1 = P.d + 8, yb = -4.5, yh = h.cellar ? fy(-1) - .3 : yb + 1;
  const sb = (x0, x1, z0, z1, y0, y1) => { if (x1 - x0 < .01 || z1 - z0 < .01) return; const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), y1 < 0 ? soilM : soilMats); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.receiveShadow = true; add(o, { soil: 1 }); };
  sb(X0, X1, Z0, Z1, yb, yh);
  if (h.cellar) { sb(X0, h.x, Z0, Z1, yh, 0); sb(h.x + h.w, X1, Z0, Z1, yh, 0); sb(h.x, h.x + h.w, Z0, h.z, yh, 0); sb(h.x, h.x + h.w, h.z + h.d, Z1, yh, 0); } else sb(X0, X1, Z0, Z1, yh, 0);
  box(X1 - X0, .04, -2.5 - Z0, '#3d4248', (X0 + X1) / 2, .02, (Z0 - 2.5) / 2, { deco: 1 });
  box(X1 - X0, .06, 2.5, '#bdb8ae', (X0 + X1) / 2, .03, -1.25, { deco: 1 });
  for (let x = X0 + 2; x < X1; x += 6) box(2.5, .045, .15, '#f2f2f2', x, .03, (Z0 - 2.5) / 2, { deco: 1 });
  label('Straße', [P.w / 2, .1, (Z0 - 2.5) / 2], 'main', { kind: 'info' });
  const fr = S.rooms.find(r => r.f === 0 && r.type === 'flur'), dxp = h.x + clamp(fr ? fr.x + fr.w / 2 : h.w / 2, 1, h.w - 1);
  if (h.z > .1) box(2.2, .05, h.z, '#cfc9bd', dxp, .025, h.z / 2, { deco: 1 });
  const lp = [[0, 0], [P.w, 0], [P.w, P.d], [0, P.d], [0, 0]].map(([x, z]) => new THREE.Vector3(x, .09, z));
  add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: '#ffffff' })), { deco: 1 });
  for (const [x, z] of [[0, 0], [P.w, 0], [P.w, P.d], [0, P.d]]) box(.12, .5, .12, '#f4f4f4', x, .25, z, { deco: 1 });
  label('Grundstücksgrenze', [0, .6, P.d / 2], '', { kind: 'info' }, '#ffffff');
  [[2.5, P.d - 3.5], [P.w - 3.5, P.d - 6], [P.w - 2.5, P.d - 12]].forEach(([x, z]) => {
    if (x > h.x - 1.5 && x < h.x + h.w + 1.5 && z > h.z - 1.5 && z < h.z + h.d + 1.5) return;
    box(.25, 2, .25, '#6b4a2f', x, 1, z, { tree: 1 }); const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), mat('#5d8a45', { flatShading: true })); cr.position.set(x, 3, z); cr.castShadow = true; add(cr, { tree: 1 });
  });
  // Planunterlagen
  S.underlays.forEach(u => {
    const a = S.assets[u.asset]; if (!a || u.on === false) return;
    const g = new THREE.Group(), hgt = u.w * a.h / a.w;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(u.w, hgt), new THREE.MeshBasicMaterial({ map: texFor(u.asset), transparent: true, opacity: u.op, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = Math.PI / 2; m.renderOrder = 2; m.userData = { ownMat: 1 }; g.add(m);
    g.position.set(u.x, u.f === 'site' ? .1 : fy(u.f) + .05, u.z); g.rotation.y = u.rot * Math.PI / 180;
    add(g, { under: 1, uf: u.f, uid: u.id });
  });
  box(h.w + .2, .25, h.d + .2, '#9a9a95', h.x + h.w / 2, fy(fl[0]) - .125, h.z + h.d / 2, { f: fl[0] });
  const nPh = id => S.photos.filter(p => p.room === id).length;
  fl.forEach(f => {
    const full = fH(f) - SL, Hw = cut && f === ui.f ? Math.min(full, ui.cut) : full, col = f < 0 ? '#b4b3ae' : h.color, ud = { f };
    ['front', 'back', 'left', 'right'].forEach(s => wallPieces(s, f, Hw, col, ud));
    box(h.w, SL, h.d, f < 0 ? '#a3a29d' : h.color, h.x + h.w / 2, fy(f) + fH(f) - SL / 2, h.z + h.d / 2, { ceil: f });
    S.rooms.filter(r => r.f === f).forEach(r => {
      const on = ui.sel === r.id, ty = TYPES[r.type] || TYPES.wohnen;
      const t = box(Math.max(.05, r.w - .02), .03, Math.max(.05, r.d - .02), on ? '#ffb28f' : ty[1], h.x + r.x + r.w / 2, fy(f) + .015, h.z + r.z + r.d / 2, { f, room: r.id }); pickables.push(t);
      const eps = .05, wc = on ? '#ff5a1f' : '#f3f1ed';
      const E = [[r.x, r.z, r.x + r.w, r.z], [r.x, r.z + r.d, r.x + r.w, r.z + r.d], [r.x, r.z, r.x, r.z + r.d], [r.x + r.w, r.z, r.x + r.w, r.z + r.d]];
      E.forEach(([a, b, c2, d2]) => {
        const hor = b === d2; if (hor && (b < eps || b > h.d - eps)) return; if (!hor && (a < eps || a > h.w - eps)) return;
        if (hor) box(c2 - a, Hw, TI, wc, h.x + (a + c2) / 2, fy(f) + Hw / 2, h.z + b, { f }); else box(TI, Hw, d2 - b, wc, h.x + a, fy(f) + Hw / 2, h.z + (b + d2) / 2, { f });
      });
      const n = nPh(r.id);
      label([r.name, fmt(r.w * r.d, 1) + ' m²' + (n ? ` · ${n} Foto${n > 1 ? 's' : ''}` : '')], [h.x + r.x + r.w / 2, fy(f) + .1, h.z + r.z + r.d / 2], 'room', { kind: 'room', f });
    });
  });
  buildRoof();
  const segs = {}, joints = {};
  model.rts.forEach(rt => {
    const M = MED[rt.m], r = rt.r || (rt.fbh ? .014 : M.r);
    for (let i = 1; i < rt.pts.length; i++) { const mx = segMatrix(rt.pts[i - 1], rt.pts[i], r); if (mx) (segs[rt.m] ||= []).push(mx); }
    if (!rt.fbh) for (let i = 1; i < rt.pts.length - 1; i++) (joints[rt.m] ||= []).push(new THREE.Matrix4().compose(new THREE.Vector3(...rt.pts[i]), new THREE.Quaternion(), new THREE.Vector3(r * 1.15, r * 1.15, r * 1.15)));
    if (rt.scope === 'main') label(rt.lab, [S.plot.w + 3, rt.pts[0][1] + .25, rt.pts[0][2]], 'main', { kind: 'main', m: rt.m }, M.c);
  });
  for (const m in MED) { instanced(cylG, pipeMat(m), segs[m] || [], { m }); instanced(sphG, pipeMat(m), joints[m] || [], { m }); }
  model.items.forEach(it => {
    const ud = { m: it.m, f: it.f, item: 1, ymin: it.t === 'cyl' ? it.y0 : it.pos[1] - .5 };
    if (it.t === 'cyl') {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(it.r, it.r, it.y1 - it.y0, 24, 1, !!it.dome), mat(it.col, { roughness: .9 })); o.position.set(it.pos[0], (it.y0 + it.y1) / 2, it.pos[2]); add(o, ud);
      if (it.dome) box(.7, -it.y1, .7, it.col, it.pos[0], it.y1 / 2, it.pos[2], ud);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .05, 20), mat('#555')); lid.position.set(it.pos[0], .03, it.pos[2]); add(lid, ud);
    } else box(...it.size, it.col, ...it.pos, ud, mat(it.col, { roughness: .6 }));
    if (!it.small || ui.mode !== 'aussen') label(it.lab, [it.pos[0], (it.t === 'cyl' ? it.y1 : it.pos[1] + it.size[1] / 2) + .15, it.pos[2]], '', { kind: 'dev', f: it.f, m: it.m, ymin: ud.ymin, out: it.out }, it.col);
  });
  secFrame();
  applyVis();
}

let frame = null;
function secFrame() {
  if (frame) { frame.removeFromParent(); frame.geometry.dispose(); }
  const s = secS(), P = S.plot, y0 = -4.5, y1 = hTop() + roofMax() + 1, pts = ui.axis === 'x' ? [[s - .02, y0, STREET0], [s - .02, y0, P.d + 8], [s - .02, y1, P.d + 8], [s - .02, y1, STREET0], [s - .02, y0, STREET0]] : [[-14, y0, s + .02], [P.w + 14, y0, s + .02], [P.w + 14, y1, s + .02], [-14, y1, s + .02], [-14, y0, s + .02]];
  frame = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: '#ff5a1f' })); add(frame, { secf: 1 });
}

function applyVis() {
  const md = ui.mode, cut = isCut(), f = ui.f, lim = fy(f) + (md === 'grundriss' ? fH(f) : ui.cut) + .05, s = secS();
  soilM.transparent = grassM.transparent = ui.soilT && md !== 'schnitt'; soilM.opacity = grassM.opacity = soilM.transparent ? .22 : 1; soilM.depthWrite = grassM.depthWrite = !soilM.transparent; soilM.needsUpdate = grassM.needsUpdate = true;
  renderer.clippingPlanes = cut ? [new THREE.Plane(new THREE.Vector3(0, -1, 0), lim)] : md === 'schnitt' ? [ui.axis === 'x' ? new THREE.Plane(new THREE.Vector3(-1, 0, 0), s) : new THREE.Plane(new THREE.Vector3(0, 0, -1), -s)] : [];
  world.children.forEach(o => {
    const u = o.userData; let v = true;
    if (u.m && !ui.layers[u.m]) v = false;
    if (u.secf) v = md === 'schnitt';
    if (u.under) v = u.uf === 'site' ? !cut : cut && u.uf === f;
    if (cut) { if (u.roof || u.tree) v = false; if (u.f !== undefined && u.f > f) v = false; if (u.ceil !== undefined && u.ceil >= f) v = false; if (u.ymin !== undefined && u.ymin > lim && !u.out) v = false; }
    if (u.label) {
      if (!ui.labels) v = false;
      if (u.kind === 'room') v = v && cut && u.f === f;
      if (u.kind === 'dev' && cut && u.f !== undefined && u.f !== f) v = false;
      if (u.kind === 'dev' && md === 'aussen' && !ui.soilT && !u.out) v = false;
      if (u.kind === 'main' && !(md === 'schnitt' || ui.soilT)) v = false;
      if (md === 'begehen') v = false; // Beschriftungen würden durch Wände hindurch stören
      if (md === 'grundriss' && ui.site && u.kind !== 'info') v = false;
      if (md === 'schnitt') { const p = u.pos; if (ui.axis === 'x' ? p[0] > s : p[2] < s) v = false; }
    }
    o.visible = v;
  });
  invalidate();
}

/* ---------- Kamera / Modi ---------- */
const walk = { yaw: 0, pitch: 0, pos: new THREE.Vector3(), keys: {} };
const HINTS = {
  aussen: 'Ziehen: drehen · Rechtsklick: verschieben · Rad: zoomen',
  innen: 'Geschoss oben links wählen · Raum anklicken zum Bearbeiten',
  schnitt: 'Lage der Schnittebene unten einstellen · Erdreich wird mitgeschnitten',
  begehen: 'Ziehen: umsehen · W A S D oder Pfeile: gehen'
};
const TOOLHINT = {
  select: 'Raum ziehen: verschieben · Rand rechts/hinten: Größe ändern (Raster 25 cm)',
  siteselect: 'Haus ziehen: auf dem Grundstück verschieben',
  draw: 'Rechteck über den Plan ziehen: neuer Raum',
  sitedraw: 'Rechteck ziehen: Hausumriss festlegen',
  move: 'Unterlage ziehen, bis sie zum Haus passt · Drehung in der Seitenleiste',
  calib: 'Zwei Punkte mit bekanntem Abstand anklicken, z. B. Enden einer Maßkette'
};
function setMode(m, keepCam) {
  ui.mode = m; document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
  if (m !== 'grundriss') ui.site = false;
  const h = H(), cx = h.x + h.w / 2, cz = h.z + h.d / 2, s = secS(), fi = typeof ui.f === 'number' ? ui.f : 0;
  cam = m === 'grundriss' ? ocam : pcam; ctl.enabled = m !== 'grundriss' && m !== 'begehen';
  if (!keepCam) {
    if (m === 'aussen') { pcam.position.copy(Wv(h.x - 12, 13, h.z - 15)); ctl.target.copy(Wv(cx, 2, cz)); }
    if (m === 'innen') { pcam.position.copy(Wv(cx - 6, fy(fi) + 14, h.z - 9)); ctl.target.copy(Wv(cx, fy(fi), cz)); }
    if (m === 'schnitt') { const ty = (hTop() - 3) / 2, d = Math.max(26, (h.z + h.d - STREET0) * 1.25); if (ui.axis === 'x') { pcam.position.copy(Wv(s + d, ty + 2, (STREET0 + h.z + h.d) / 2)); ctl.target.copy(Wv(s, ty, (STREET0 + h.z + h.d) / 2)); } else { pcam.position.copy(Wv(cx, ty + 2, s - d)); ctl.target.copy(Wv(cx, ty, s)); } }
    if (m === 'begehen') { walk.pos.copy(Wv(cx, fy(fi) + 1.65, cz)); walk.yaw = 0; walk.pitch = 0; }
  }
  ctl.maxPolarAngle = m === 'schnitt' || m === 'begehen' ? Math.PI * .9 : Math.PI * .495;
  $('#walk').style.display = m === 'begehen' ? 'grid' : 'none';
  renderFloors(); renderTools(); build(); resize(); save();
}
function setHint() { $('#hint').textContent = ui.mode === 'grundriss' ? TOOLHINT[(ui.site && (ui.tool === 'select' || ui.tool === 'draw') ? 'site' : '') + ui.tool] : HINTS[ui.mode]; }

function resize() {
  const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h); lab.setSize(w, h); pcam.aspect = w / h; pcam.updateProjectionMatrix(); invalidate();
  const hh = H(), P = S.plot, a = w / h;
  const sz = ui.site ? Math.max(P.w, P.d + 9) / 2 + 2 : Math.max(hh.w, hh.d) / 2 + 1.5;
  let hw = sz * a, hv = sz; if (a < 1) { hw = sz; hv = sz / a; }
  Object.assign(ocam, { left: -hw, right: hw, top: hv, bottom: -hv }); ocam.updateProjectionMatrix();
  const cx = ui.site ? P.w / 2 : hh.x + hh.w / 2, cz = ui.site ? (P.d - 9) / 2 : hh.z + hh.d / 2, y = ui.site ? 0 : fy(ui.f);
  ocam.up.set(0, 0, -1); ocam.position.copy(Wv(cx, y + 60, cz)); ocam.lookAt(Wv(cx, y, cz));
}
new ResizeObserver(resize).observe(view);

const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop); const dt = Math.min(clock.getDelta(), .05);
  if (ui.mode === 'begehen') {
    const k = walk.keys, sp = 2.2 * dt, fw = new THREE.Vector3(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw)), rt = new THREE.Vector3(Math.cos(walk.yaw), 0, -Math.sin(walk.yaw));
    if (k.f) walk.pos.addScaledVector(fw, sp); if (k.b) walk.pos.addScaledVector(fw, -sp); if (k.r) walk.pos.addScaledVector(rt, sp); if (k.l) walk.pos.addScaledVector(rt, -sp);
    pcam.position.copy(walk.pos); pcam.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');
    if (k.f || k.b || k.l || k.r || drag?.walk) needRender = true;
  } else if (ctl.enabled) ctl.update();
  if (!needRender || document.hidden) return;
  needRender = false;
  renderer.render(scene, cam); lab.render(scene, cam);
}
ctl.addEventListener('change', invalidate);
document.addEventListener('visibilitychange', invalidate);

/* ---------- Grundriss-Werkzeuge ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const toNdc = e => { const r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); };
const planeY = () => ui.site ? .1 : fy(ui.f) + .05;
const groundAt = e => { toNdc(e); ray.setFromCamera(ndc, cam); const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY()), p)) return null; return { x: p.x, z: -p.z }; };
const snap = v => Math.round(v * 4) / 4;
const levelUnderlays = () => S.underlays.filter(u => u.on !== false && u.f === (ui.site ? 'site' : ui.f));
let drag = null, down = null, raf = 0, calib = [];
const rebuildSoon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; build(); }); };

function drawFx() {
  fx.traverse(o => { o.material?.dispose(); if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose(); });
  fx.clear(); invalidate(); const y = planeY() + .05;
  calib.forEach(p => { const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: '#ff5a1f' })); m.position.set(p.x, y, p.z); m.scale.setScalar(.12 * Math.max(1, (ocam.right - ocam.left) / 20)); fx.add(m); });
  if (calib.length === 2) fx.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(calib.map(p => new THREE.Vector3(p.x, y, p.z))), new THREE.LineBasicMaterial({ color: '#ff5a1f' })));
}
async function finishCalib() {
  const [a, b] = calib, dm = Math.hypot(b.x - a.x, b.z - a.z), us = levelUnderlays(), u = us[us.length - 1];
  if (!u) { calib = []; drawFx(); return toast('Auf dieser Ebene liegt keine Unterlage.'); }
  const r = await ask('Maßstab festlegen', `<p style="margin:0">Abstand der beiden Punkte im Modell: <b>${fmt(dm)} m</b></p><label class="f">Tatsächlicher Abstand laut Plan (m)<input name="d" type="number" step="0.01" min="0.1" autofocus required></label>`);
  calib = []; drawFx();
  const real = r ? parseFloat(String(r.d).replace(',', '.')) : 0; if (!real || dm < .01) return;
  push(); const k = real / dm;
  u.x = a.x + (u.x - a.x) * k; u.z = a.z + (u.z - a.z) * k; u.w *= k;
  ui.tool = 'move'; commit(); toast(`Maßstab gesetzt (Faktor ${fmt(k, 3)}). Jetzt die Unterlage passend verschieben.`);
}

renderer.domElement.addEventListener('pointerdown', e => {
  down = { x: e.clientX, y: e.clientY };
  if (ui.mode === 'begehen') { drag = { walk: 1, x: e.clientX, y: e.clientY, yaw: walk.yaw, pitch: walk.pitch }; renderer.domElement.setPointerCapture(e.pointerId); return; }
  if (ui.mode !== 'grundriss') return;
  const g = groundAt(e); if (!g) return; const h = H(), tool = ui.tool;
  if (tool === 'calib') { calib.push(g); drawFx(); if (calib.length === 2) finishCalib(); return; }
  if (tool === 'move') { const us = levelUnderlays(); if (!us.length) return toast('Auf dieser Ebene liegt keine Unterlage.'); push(); const u = us[us.length - 1]; drag = { under: u, g, o: { x: u.x, z: u.z } }; }
  else if (tool === 'draw') {
    push();
    if (ui.site) { drag = { house: 1, draw: 1, g }; }
    else { const lx = clamp(snap(g.x - h.x), 0, h.w), lz = clamp(snap(g.z - h.z), 0, h.d); const r = { id: uid('r'), f: ui.f, name: 'Raum', type: 'wohnen', x: lx, z: lz, w: .25, d: .25 }; S.rooms.push(r); ui.sel = r.id; drag = { draw: 1, r, x0: lx, z0: lz }; }
  } else if (ui.site) {
    if (g.x >= h.x && g.x <= h.x + h.w && g.z >= h.z && g.z <= h.z + h.d) { push(); drag = { house: 1, g, o: { x: h.x, z: h.z } }; }
  } else {
    const lx = g.x - h.x, lz = g.z - h.z, rs = S.rooms.filter(r => r.f === ui.f); let hit = null, mode = 'move';
    for (const r of rs) { const nx = Math.abs(lx - (r.x + r.w)) < .3 && lz > r.z && lz < r.z + r.d, nz = Math.abs(lz - (r.z + r.d)) < .3 && lx > r.x && lx < r.x + r.w; if (nx || nz) { hit = r; mode = nx && nz ? 'rxz' : nx ? 'rx' : 'rz'; break; } }
    if (!hit) hit = rs.find(r => lx >= r.x && lx <= r.x + r.w && lz >= r.z && lz <= r.z + r.d);
    if (!hit) { ui.sel = null; renderRooms(); renderPhotos(); build(); return; }
    push(); ui.sel = hit.id; drag = { r: hit, mode, lx, lz, o: { ...hit } }; renderRooms(); renderPhotos();
  }
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', e => {
  if (!drag) return;
  if (drag.walk) { walk.yaw = drag.yaw - (e.clientX - drag.x) * .005; walk.pitch = clamp(drag.pitch - (e.clientY - drag.y) * .005, -1.2, 1.2); return; }
  const g = groundAt(e); if (!g) return; const h = H(); drag.moved = true;
  if (drag.under) { drag.under.x = drag.o.x + g.x - drag.g.x; drag.under.z = drag.o.z + g.z - drag.g.z; }
  else if (drag.house && drag.draw) { const x0 = snap(Math.min(drag.g.x, g.x)), z0 = snap(Math.min(drag.g.z, g.z)); h.x = Math.max(0, x0); h.z = Math.max(0, z0); h.w = Math.max(4, snap(Math.abs(g.x - drag.g.x))); h.d = Math.max(4, snap(Math.abs(g.z - drag.g.z))); ui.s = null; }
  else if (drag.house) { h.x = snap(drag.o.x + g.x - drag.g.x); h.z = snap(drag.o.z + g.z - drag.g.z); ui.s = null; }
  else if (drag.draw) { const lx = clamp(snap(g.x - h.x), 0, h.w), lz = clamp(snap(g.z - h.z), 0, h.d), r = drag.r; r.x = Math.min(drag.x0, lx); r.z = Math.min(drag.z0, lz); r.w = Math.max(.25, Math.abs(lx - drag.x0)); r.d = Math.max(.25, Math.abs(lz - drag.z0)); }
  else {
    const dx = g.x - h.x - drag.lx, dz = g.z - h.z - drag.lz, r = drag.r, o = drag.o;
    if (drag.mode === 'move') { r.x = snap(clamp(o.x + dx, 0, h.w - r.w)); r.z = snap(clamp(o.z + dz, 0, h.d - r.d)); }
    if (drag.mode.includes('x')) r.w = Math.max(1, snap(clamp(o.w + dx, 1, h.w - r.x)));
    if (drag.mode === 'rz' || drag.mode === 'rxz') r.d = Math.max(1, snap(clamp(o.d + dz, 1, h.d - r.z)));
  }
  rebuildSoon();
});
renderer.domElement.addEventListener('pointerup', async e => {
  const d = drag; drag = null;
  if (d && d.draw && d.r) {
    if (d.r.w < .75 || d.r.d < .75) { S.rooms = S.rooms.filter(r => r !== d.r); hist.pop(); build(); }
    else {
      const r = d.r, n = S.rooms.filter(q => q.f === r.f).length;
      const a = await ask('Neuer Raum', `<div class="g2"><label class="f">Name<input name="n" value="Raum ${n}" autofocus></label><label class="f">Typ<select name="t">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label></div><p class="note" style="margin:0">${fmt(r.w)} × ${fmt(r.d)} m = ${fmt(r.w * r.d, 1)} m²</p>`);
      if (a) { r.name = a.n || r.name; r.type = a.t; } else { S.rooms = S.rooms.filter(q => q !== r); }
      commit();
    }
  } else if (d && !d.walk) { if (d.moved) commit(); else { hist.pop(); renderRooms(); renderPhotos(); build(); } }
  if (down && !d && ui.mode === 'innen' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) {
    toNdc(e); ray.setFromCamera(ndc, cam); const hit = ray.intersectObjects(pickables.filter(p => p.visible))[0];
    ui.sel = hit ? hit.object.userData.room : null; renderRooms(); renderPhotos(); build();
    if (ui.sel) document.querySelector(`.room[data-id="${ui.sel}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  down = null;
});
renderer.domElement.addEventListener('pointercancel', () => { drag = null; });
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || $('#dlg').open) return;
  const mod = e.ctrlKey || e.metaKey;
  if (!NATIVE && mod) {
    if (e.key === 'z') { e.preventDefault(); undo(); return; }
    if (e.key === 's') { e.preventDefault(); saveProject(e.shiftKey); return; }
    if (e.key === 'o') { e.preventDefault(); openProject(); return; }
    if (e.key === 'i') { e.preventDefault(); $('#fileIn').click(); return; }
  }
  if (e.key === 'Escape' && calib.length) { calib = []; drawFx(); }
  if (ui.mode === 'begehen' && KEYS[e.code]) { walk.keys[KEYS[e.code]] = 1; e.preventDefault(); }
});
addEventListener('keyup', e => { if (KEYS[e.code]) walk.keys[KEYS[e.code]] = 0; });
document.querySelectorAll('#walk button').forEach(b => { const k = b.dataset.k; b.onpointerdown = () => walk.keys[k] = 1; b.onpointerup = b.onpointerleave = () => walk.keys[k] = 0; });

/* ---------- Overlays ---------- */
function renderFloors() {
  const fl = FL(); if (!fl.includes(ui.f)) ui.f = fl.includes(0) ? 0 : fl[0];
  const show = ['innen', 'grundriss', 'begehen'].includes(ui.mode);
  const chips = (ui.mode === 'grundriss' ? [`<button class="chip ${ui.site ? 'sel' : ''}" data-site="1">Lageplan</button>`] : [])
    .concat(fl.map(f => `<button class="chip ${f === ui.f && !ui.site ? 'sel' : ''}" data-f="${f}">${fname(f)}</button>`));
  $('#floors').innerHTML = show ? chips.join('') : '';
  $('#floors').querySelectorAll('button').forEach(b => b.onclick = () => {
    if (b.dataset.site) ui.site = true; else { ui.site = false; ui.f = +b.dataset.f; }
    calib = []; drawFx(); renderRooms(); renderUnder(); setMode(ui.mode); if (ui.site) ui.site = true;
  });
}
function renderTools() {
  const el = $('#tools');
  if (ui.mode !== 'grundriss') { el.innerHTML = ''; setHint(); return; }
  const T2 = [['select', ui.site ? 'Haus verschieben' : 'Auswählen'], ['draw', ui.site ? 'Hausumriss zeichnen' : 'Raum zeichnen'], ['move', 'Unterlage verschieben'], ['calib', 'Maßstab (2 Punkte)']];
  el.innerHTML = T2.map(([k, l]) => `<button class="chip tool ${ui.tool === k ? 'sel' : ''}" data-t="${k}">${l}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => { ui.tool = b.dataset.t; calib = []; drawFx(); renderTools(); });
  setHint();
}
function renderLayers() {
  $('#layers').innerHTML = Object.entries(MED).map(([k, m]) => `<button class="chip" data-l="${k}" aria-pressed="${ui.layers[k]}"><i style="background:${m.c}"></i>${m.n}</button>`).join('');
  $('#layers').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.l; ui.layers[k] = !ui.layers[k]; b.setAttribute('aria-pressed', ui.layers[k]); applyVis(); drawSection(); saveUi(); });
}
$('#tLabels').onclick = e => { ui.labels = !ui.labels; e.currentTarget.setAttribute('aria-pressed', ui.labels); applyVis(); saveUi(); };
$('#tSoil').onclick = e => { ui.soilT = !ui.soilT; e.currentTarget.setAttribute('aria-pressed', ui.soilT); applyVis(); saveUi(); };
document.querySelectorAll('#modes button').forEach(b => b.onclick = () => setMode(b.dataset.mode));

/* ---------- Seitenleiste ---------- */
const num = (k, l, v, st = .05, mn = '', mx = '') => `<label class="f">${l}<input type="number" data-k="${k}" value="${v}" step="${st}" min="${mn}" max="${mx}"></label>`;
const sel = (k, l, v, opts) => `<label class="f">${l}<select data-k="${k}">${opts.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
function renderHaus() {
  const h = H(), P = S.plot;
  $('#pHaus').innerHTML = `<div class="h3">Grundstück</div><div class="g2">${num('plot.w', 'Breite (an der Straße) m', P.w, .5, 8, 120)}${num('plot.d', 'Tiefe m', P.d, .5, 10, 200)}</div>
  <div class="h3">Lage des Hauses</div><div class="g2">${num('house.x', 'Abstand linke Grenze m', h.x, .25, 0)}${num('house.z', 'Abstand zur Straße m', h.z, .25, 0)}</div>
  <div class="h3">Baukörper</div><div class="g2">${num('house.w', 'Breite m', h.w, .25, 4, 40)}${num('house.d', 'Tiefe m', h.d, .25, 4, 40)}
  ${sel('house.floors', 'Vollgeschosse', String(h.floors), [['1', '1 (EG)'], ['2', '2 (EG + OG)'], ['3', '3']])}${num('house.fh', 'Geschosshöhe m', h.fh, .05, 2.4, 3.5)}</div>
  <label class="ck"><input type="checkbox" data-k="house.cellar" ${h.cellar ? 'checked' : ''}> Keller (KG, 2,60 m)</label>
  <div class="g2">${sel('house.roof', 'Dachform', h.roof, [['sattel', 'Satteldach'], ['pult', 'Pultdach'], ['flach', 'Flachdach']])}${num('house.pitch', 'Dachneigung °', h.pitch, 1, 3, 55)}
  ${sel('house.ridge', 'First', h.ridge, [['x', 'parallel zur Straße'], ['z', 'senkrecht zur Straße']])}<span></span>
  <label class="f">Fassade<input type="color" data-k="house.color" value="${h.color}"></label><label class="f">Dach<input type="color" data-k="house.roofColor" value="${h.roofColor}"></label></div>`;
  bind('#pHaus');
}
function renderConn() {
  const c = C();
  $('#pConn').innerHTML = `<div class="g2">${num('conn.off', 'Hauseinführung ab linker Hauskante m', c.off, .1, .8)}${num('conn.frost', 'Frosttiefe m', c.frost, .05, .5, 1.5)}</div>
  <div class="h3">Überdeckung der Anschlussleitungen</div><div class="g2">${num('conn.depth.strom', 'Strom m', c.depth.strom, .05, .3, 2)}${num('conn.depth.telekom', 'Telekom m', c.depth.telekom, .05, .3, 2)}${num('conn.depth.wasser', 'Wasser m', c.depth.wasser, .05, .5, 2.5)}${num('conn.depth.gas', 'Gas m', c.depth.gas, .05, .3, 2)}</div>
  <div class="h3">Entwässerung</div><div class="g2">${num('conn.kanal', 'Kanalsohle unter Straße m', c.kanal, .1, 1, 6)}${num('conn.slope', 'Gefälle Grundleitung %', c.slope, .1, .5, 5)}
  ${sel('conn.regen', 'Regenwasser', c.regen, [['zisterne', 'Zisterne + Rigole'], ['versickerung', 'Versickerung'], ['kanal', 'in den Kanal']])}<span></span>
  ${num('conn.zis.x', 'Zisterne/Rigole x m', c.zis.x, .25, 0)}${num('conn.zis.z', 'Zisterne/Rigole Abstand Straße m', c.zis.z, .25, 0)}</div>
  <div class="h3">Haustechnik</div><div class="g2">${sel('conn.heat', 'Wärmeerzeuger', c.heat, [['wp', 'Luft-Wasser-Wärmepumpe'], ['gas', 'Gas-Brennwert (mit Gasanschluss)']])}<span></span>
  ${num('conn.shaft.x', 'Installationsschacht x m', c.shaft.x, .1, 0)}${num('conn.shaft.z', 'Installationsschacht z m', c.shaft.z, .1, 0)}</div>
  <p class="note" style="margin:0">Maße von Schacht und Einführung ab linker vorderer Hausecke (Straßenseite).</p>`;
  bind('#pConn');
}
function renderRooms() {
  const fl = FL(); if (!fl.includes(ui.f)) ui.f = fl.includes(0) ? 0 : fl[0];
  const rs = S.rooms.filter(r => r.f === ui.f);
  $('#pRooms').innerHTML = `<div class="ftabs">${fl.map(f => `<button data-f="${f}" aria-pressed="${f === ui.f}">${fname(f)}</button>`).join('')}</div>
  <p class="note" style="margin:0">x / z ab linker vorderer Hausecke, Breite / Tiefe in m. Im Grundriss auch per Ziehen oder „Raum zeichnen“.</p>
  ${rs.map(r => { const n = S.photos.filter(p => p.room === r.id).length; return `<div class="room ${r.id === ui.sel ? 'on' : ''}" data-id="${esc(r.id)}"><div class="top"><input type="text" data-r="name" value="${esc(r.name)}" aria-label="Raumname"><select data-r="type" aria-label="Raumtyp">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === r.type ? 'selected' : ''}>${v[0]}</option>`).join('')}</select><button class="x" data-del aria-label="Raum löschen">×</button></div>
  <div class="g4">${['x', 'z', 'w', 'd'].map(k => `<label class="f">${{ x: 'x', z: 'z', w: 'Breite', d: 'Tiefe' }[k]}<input type="number" step=".25" data-r="${k}" value="${r[k]}"></label>`).join('')}</div><small>${fmt(r.w * r.d, 1)} m²${WET.has(r.type) ? ' · Wasser + Abwasser' : ''}${HEAT.has(r.type) ? ' · Fußbodenheizung' : ''}${n ? ` · <button class="ph" data-ph>${n} Foto${n > 1 ? 's' : ''}</button>` : ''}</small></div>`; }).join('') || '<p class="note">Noch keine Räume in diesem Geschoss. Im Grundriss mit „Raum zeichnen“ über einen Plan ziehen oder eine Raumliste (CSV) importieren.</p>'}
  <button class="btn" id="addRoom">Raum hinzufügen</button>
  <p class="note" style="margin:0">Raumfläche ${fname(ui.f)}: <b>${fmt(rs.reduce((a, r) => a + r.w * r.d, 0), 1)} m²</b></p>`;
  $('#pRooms').querySelectorAll('.ftabs button').forEach(b => b.onclick = () => { ui.f = +b.dataset.f; ui.site = false; renderRooms(); renderUnder(); if (['innen', 'grundriss', 'begehen'].includes(ui.mode)) setMode(ui.mode); else { renderFloors(); build(); } });
  $('#pRooms').querySelectorAll('.room').forEach(el => {
    const r = S.rooms.find(q => q.id === el.dataset.id);
    el.addEventListener('focusin', () => { if (ui.sel !== r.id) { ui.sel = r.id; el.classList.add('on'); build(); } });
    el.querySelectorAll('[data-r]').forEach(inp => inp.addEventListener('change', () => { push(); const k = inp.dataset.r; r[k] = inp.type === 'number' ? Math.max(k === 'w' || k === 'd' ? .5 : 0, +inp.value || 0) : inp.value; commit(true); }));
    el.querySelector('[data-del]').onclick = () => { push(); S.rooms = S.rooms.filter(q => q !== r); S.photos.forEach(p => { if (p.room === r.id) p.room = null; }); commit(); };
    el.querySelector('[data-ph]')?.addEventListener('click', () => { ui.phFilter = 'room:' + r.id; renderPhotos(); $('#dPlans').open = true; $('#pPhotos').scrollIntoView({ block: 'start' }); });
  });
  $('#addRoom').onclick = () => { push(); const id = uid('r'); S.rooms.push({ id, f: ui.f, name: 'Neuer Raum', type: 'wohnen', x: 0, z: 0, w: 3, d: 3 }); ui.sel = id; commit(); };
}
function bind(sel) {
  document.querySelectorAll(sel + ' [data-k]').forEach(inp => inp.addEventListener('change', () => {
    push(); const ks = inp.dataset.k.split('.'); let o = S; ks.slice(0, -1).forEach(k => o = o[k]); const k = ks.at(-1);
    let v = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? +inp.value : inp.value; if (k === 'floors') v = +v; if (inp.type === 'number' && isNaN(v)) return;
    o[k] = v; ui.s = null; commit();
  }));
}

/* ---------- Unterlagen & Fotos ---------- */
const levelOpts = (v, withSite = true) => (withSite ? [['site', 'Lageplan (Grundstück)']] : []).concat(FL().map(f => [String(f), 'Grundriss ' + fname(f)])).map(([a, b]) => `<option value="${a}" ${String(v) === a ? 'selected' : ''}>${b}</option>`).join('');
function renderUnder() {
  const us = S.underlays;
  $('#pUnder').innerHTML = us.length ? `<div class="h3">Planunterlagen</div>${us.map(u => {
    const a = S.assets[u.asset] || {};
    return `<div class="ul" data-u="${esc(u.id)}"><div class="top"><img src="${esc(a.thumb || a.data || '')}" alt=""><span class="nm" title="${esc(a.name)}">${esc(a.name || 'Plan')}</span><label class="ck" title="anzeigen"><input type="checkbox" data-v="on" ${u.on !== false ? 'checked' : ''}></label><button class="x" data-del aria-label="Unterlage löschen">×</button></div>
    <div class="g2"><label class="f">Ebene<select data-v="f">${levelOpts(u.f)}</select></label><label class="f">Breite im Modell m<input type="number" step="0.01" data-v="w" value="${(+u.w).toFixed(2)}"></label>
    <label class="f">Deckkraft<input type="range" min="0.1" max="1" step="0.05" data-v="op" value="${u.op}"></label><label class="f">Drehung ° <input type="range" min="-180" max="180" step="0.5" data-v="rot" value="${u.rot}"></label></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" data-go="calib">Maßstab festlegen</button><button class="btn" data-go="move">Verschieben</button>${u.f !== 'site' ? '<button class="btn" data-go="draw">Räume nachzeichnen</button>' : ''}</div></div>`;
  }).join('')}` : '';
  $('#pUnder').querySelectorAll('.ul').forEach(el => {
    const u = S.underlays.find(q => q.id === el.dataset.u);
    el.querySelectorAll('[data-v]').forEach(inp => {
      const k = inp.dataset.v;
      inp.addEventListener(inp.type === 'range' ? 'input' : 'change', () => {
        if (inp.type !== 'range') push();
        u[k] = k === 'on' ? inp.checked : k === 'f' ? (inp.value === 'site' ? 'site' : +inp.value) : +inp.value;
        if (inp.type === 'range') { rebuildSoon(); save(); } else commit();
      });
      if (inp.type === 'range') inp.addEventListener('pointerdown', push, { once: false });
    });
    el.querySelector('[data-del]').onclick = () => { push(); S.underlays = S.underlays.filter(q => q !== u); commit(); };
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => focusUnderlay(u, b.dataset.go));
  });
}
function focusUnderlay(u, tool) {
  ui.site = u.f === 'site'; if (!ui.site) ui.f = u.f; ui.tool = tool; calib = []; drawFx();
  setMode('grundriss'); ui.site = u.f === 'site'; renderFloors(); renderTools(); resize(); build();
  view.scrollIntoView({ block: 'nearest' });
}
function phLabel(p) { if (p.room) { const r = S.rooms.find(q => q.id === p.room); return r ? `${r.name} (${fname(r.f)})` : 'Raum gelöscht'; } if (p.m) return 'Anschluss ' + MED[p.m].n; return 'Allgemein'; }
function assignOpts(p) {
  const fl = FL();
  return `<option value="">Allgemein</option>${fl.map(f => `<optgroup label="Räume ${fname(f)}">${S.rooms.filter(r => r.f === f).map(r => `<option value="room:${esc(r.id)}" ${p.room === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`).join('')}<optgroup label="Anschlüsse">${Object.entries(MED).map(([k, m]) => `<option value="m:${k}" ${p.m === k ? 'selected' : ''}>${m.n}</option>`).join('')}</optgroup>`;
}
function renderPhotos() {
  const all = S.photos; if (!all.length) { $('#pPhotos').innerHTML = ''; return; }
  const f = ui.phFilter || 'all';
  const list = all.filter(p => f === 'all' || (f === 'sel' ? p.room && p.room === ui.sel : f.startsWith('room:') ? p.room === f.slice(5) : f === 'conn' ? !!p.m : f === 'gen' ? !p.room && !p.m : true));
  const fr = f.startsWith('room:') ? S.rooms.find(r => r.id === f.slice(5)) : null;
  $('#pPhotos').innerHTML = `<div class="h3">Fotos und Dokumente (${all.length})</div>
  <label class="f">Anzeigen<select id="phF"><option value="all">Alle</option><option value="sel" ${f === 'sel' ? 'selected' : ''}>Ausgewählter Raum</option><option value="conn" ${f === 'conn' ? 'selected' : ''}>Anschlüsse</option><option value="gen" ${f === 'gen' ? 'selected' : ''}>Allgemein</option>${fr ? `<option value="${esc(f)}" selected>${esc(fr.name)}</option>` : ''}</select></label>
  <div class="gal">${list.map(p => { const a = S.assets[p.asset] || {}; return `<button data-p="${esc(p.id)}" title="${esc(p.note || a.name)}"><img src="${esc(a.thumb || a.data || '')}" alt=""><span>${esc(phLabel(p))}</span></button>`; }).join('') || '<p class="note" style="grid-column:1/-1;margin:0">Keine Fotos in dieser Auswahl.</p>'}</div>`;
  $('#phF').onchange = e => { ui.phFilter = e.target.value; renderPhotos(); saveUi(); };
  $('#pPhotos').querySelectorAll('[data-p]').forEach(b => b.onclick = () => openPhoto(S.photos.find(p => p.id === b.dataset.p)));
}
async function openPhoto(p) {
  const a = S.assets[p.asset];
  const r = await ask(a.name || 'Foto', `<img class="lb" src="${esc(a.data)}" alt=""><div class="g2"><label class="f">Zuordnung<select name="as">${assignOpts(p)}</select></label><label class="f">Datum<input type="date" name="dt" value="${esc(p.date || '')}"></label></div><label class="f">Notiz<textarea name="nt" placeholder="z. B. Lage der Hauseinführung, Zählerstand, Mangel …">${esc(p.note || '')}</textarea></label>`,
    [['Löschen', 'del', 2], ['Schließen', ''], ['Übernehmen', 'ok', 1]], true);
  if (!r) return;
  push();
  if (r.v === 'del') S.photos = S.photos.filter(q => q !== p);
  else { p.room = r.as.startsWith('room:') ? r.as.slice(5) : null; p.m = r.as.startsWith('m:') ? r.as.slice(2) : null; p.note = r.nt; p.date = r.dt; }
  commit();
}

/* ---------- Dateien einlesen ---------- */
const MAXPX = 2600;
function canvasFrom(src, w, h, max, keepAlpha) { const k = Math.min(1, max / Math.max(w, h)); const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k); const g = cv.getContext('2d', { willReadFrequently: true }); if (!keepAlpha) { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); } g.drawImage(src, 0, 0, cv.width, cv.height); return cv; }
// Weißes Papier transparent machen, damit Pläne das Modell nicht verdecken
function paperToAlpha(cv) { const g = cv.getContext('2d'), d = g.getImageData(0, 0, cv.width, cv.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const l = Math.min(p[i], p[i + 1], p[i + 2]); if (l > 225) p[i + 3] = Math.round(255 * (255 - l) / 30); } g.putImageData(d, 0, 0); return cv; }
const enc = cv => { const u = cv.toDataURL('image/webp', .88); return u.startsWith('data:image/webp') ? u : cv.toDataURL('image/jpeg', .88); };
function mkAsset(name, srcCanvas, extra = {}) { const id = uid('a'); const th = canvasFrom(srcCanvas, srcCanvas.width, srcCanvas.height, 320, true); S.assets[id] = { name, data: enc(srcCanvas), thumb: enc(th), w: srcCanvas.width, h: srcCanvas.height, ...extra }; return id; }
let pdfjs = null;
async function readPdf(file) {
  if (!pdfjs) { pdfjs = await import('./vendor/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href; }
  const base = new URL('./vendor/pdfjs/', import.meta.url).href;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, enableScripting: false, standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', useSystemFonts: false }).promise;
  let pages = [1];
  if (pdf.numPages > 1) {
    const r = await ask(`„${file.name}“ hat ${pdf.numPages} Seiten`, `<label class="f">Welche Seiten importieren? (z. B. 1 oder 1-3, 5)<input name="p" value="1" autofocus></label>`);
    if (!r) return [];
    pages = [...new Set(String(r.p).split(',').flatMap(s => { const [a, b] = s.split('-').map(x => parseInt(x)); return b ? Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i) : [a]; }))].filter(n => n >= 1 && n <= pdf.numPages);
  }
  const out = [];
  for (const n of pages) {
    const pg = await pdf.getPage(n), v0 = pg.getViewport({ scale: 1 }), sc = Math.min(4, MAXPX / Math.max(v0.width, v0.height)), vp = pg.getViewport({ scale: sc });
    const cv = document.createElement('canvas'); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height); const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext: g, canvas: cv, viewport: vp }).promise;
    out.push({ name: file.name.replace(/\.pdf$/i, '') + (pdf.numPages > 1 ? ` S. ${n}` : ''), cv, ptW: v0.width, isPdf: true });
  }
  return out;
}
async function readImage(file) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error(`„${file.name}“ kann nicht gelesen werden (HEIC/RAW bitte vorher als JPG exportieren).`); }
  const cv = canvasFrom(bmp, bmp.width, bmp.height, MAXPX); bmp.close?.();
  return [{ name: file.name.replace(/\.[^.]+$/, ''), cv, date: file.lastModified ? new Date(file.lastModified) : null }];
}
const isImg = f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|heic)$/i.test(f.name);
const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
const isCsv = f => /\.(csv|txt|tsv)$/i.test(f.name) || f.type === 'text/csv';
const isProj = f => /\.(hausplan|json)$/i.test(f.name);

async function handleFiles(files) {
  files = [...files]; if (!files.length) return;
  const proj = files.find(isProj); if (proj) return openProjectText(await proj.text(), null, proj.name);
  for (const f of files.filter(isCsv)) await importCsv(await f.text(), f.name);
  const media = files.filter(f => isImg(f) || isPdf(f));
  const other = files.filter(f => !isImg(f) && !isPdf(f) && !isCsv(f) && !isProj(f));
  if (other.length) toast(`Nicht unterstützt: ${other.map(f => f.name).join(', ')}`);
  if (!media.length) return;
  const anyPdf = media.some(isPdf);
  const guessPlan = anyPdf || media.some(f => /grundriss|plan|lageplan|schnitt|ansicht|eg|og|kg/i.test(f.name));
  const lvl = ui.site ? 'site' : String(ui.f);
  const r = await ask(media.length === 1 ? `„${media[0].name}“ importieren` : `${media.length} Dateien importieren`, `
    <label class="opt"><input type="radio" name="k" value="plan" ${guessPlan ? 'checked' : ''}><span><b>Planunterlage</b><br>Wird maßstäblich unter das Modell gelegt; Räume lassen sich darauf nachzeichnen.
      <span class="g2" style="margin-top:8px"><label class="f">Ebene<select name="lv">${levelOpts(lvl)}</select></label><label class="f">Planmaßstab (nur PDF) 1:<input name="ms" type="number" value="100" min="1" step="1"></label></span></span></label>
    <label class="opt"><input type="radio" name="k" value="photo" ${guessPlan ? '' : 'checked'}><span><b>Foto / Dokument</b><br>Zur Baudokumentation, einem Raum oder Anschluss zugeordnet.
      <label class="f" style="margin-top:8px">Zuordnung<select name="as">${assignOpts({ room: ui.sel })}</select></label></span></label>
    <p class="note" style="margin:0">PDF-Pläne mit bekanntem Maßstab werden automatisch richtig skaliert. Bei Fotos oder Scans danach „Maßstab festlegen“ nutzen.</p>`,
    [['Abbrechen', ''], ['Importieren', 'ok', 1]]);
  if (!r) return;
  toast('Dateien werden gelesen …');
  push();
  let lastU = null, n = 0;
  for (const f of media) {
    let parts = [];
    try { parts = isPdf(f) ? await readPdf(f) : await readImage(f); } catch (e) { toast(e.message || String(e)); continue; }
    for (const p of parts) {
      const aid = mkAsset(p.name, r.k === 'plan' ? paperToAlpha(p.cv) : p.cv, p.ptW ? { ptW: p.ptW } : {}); n++;
      if (r.k === 'plan') { lastU = addUnderlay(aid, r.lv === 'site' ? 'site' : +r.lv, p.ptW ? +r.ms : 0); }
      else S.photos.push({ id: uid('p'), asset: aid, room: r.as.startsWith('room:') ? r.as.slice(5) : null, m: r.as.startsWith('m:') ? r.as.slice(2) : null, note: '', date: p.date ? `${p.date.getFullYear()}-${String(p.date.getMonth() + 1).padStart(2, '0')}-${String(p.date.getDate()).padStart(2, '0')}` : today() });
    }
  }
  if (!n) { hist.pop(); return; }
  commit();
  $('#dPlans').open = true;
  if (lastU) {
    const a = S.assets[lastU.asset];
    focusUnderlay(lastU, a.ptW && r.ms ? 'move' : 'calib');
    toast(a.ptW && +r.ms ? `Plan im Maßstab 1:${r.ms} eingelegt – zum Ausrichten verschieben und drehen.` : 'Plan eingelegt – jetzt zwei Punkte mit bekanntem Abstand anklicken.');
  } else toast(`${n} Foto${n > 1 ? 's' : ''} hinzugefügt.`);
}
function addUnderlay(aid, f, M) {
  const a = S.assets[aid], h = H(), P = S.plot, site = f === 'site';
  const w = M && a.ptW ? a.ptW / 72 * .0254 * M : (site ? Math.max(P.w, P.d) * 1.3 : Math.max(h.w, h.d) * 1.5);
  const u = { id: uid('u'), asset: aid, f, x: site ? P.w / 2 : h.x + h.w / 2, z: site ? P.d / 2 : h.z + h.d / 2, w, rot: 0, op: site ? .85 : .65, on: true };
  S.underlays.push(u); return u;
}

/* ---------- CSV-Raumliste ---------- */
function parseCsv(text) {
  text = text.replace(/^\uFEFF/, ''); const first = text.split(/\r?\n/)[0];
  const dl = [';', '\t', ','].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === dl) { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return { rows: rows.filter(r => r.some(c => c.trim())), dl };
}
const ALIAS = { name: /^(name|raum|raumname|bezeichnung|room)$/, type: /^(typ|type|nutzung|art)$/, f: /^(geschoss|etage|ebene|floor|stockwerk|level)$/, x: /^(x|pos\.?\s*x|links)$/, z: /^(z|y|pos\.?\s*z|vorne)$/, w: /^(breite|b|w|width)$/, d: /^(tiefe|länge|laenge|l|t|d|depth|length)$/, a: /^(fläche|flaeche|area|m2|m²|qm)$/ };
function guessType(s) {
  s = String(s).toLowerCase();
  const map = [['kueche', /küche|kueche|kochen/], ['bad', /bad|dusch/], ['wc', /wc|toilette|gäste/], ['flur', /flur|diele|gang|treppe|eingang/], ['hwr', /hwr|hauswirt|wasch/], ['technik', /technik|heiz|anschluss|har/], ['abstell', /abstell|vorrat|lager|keller|ankleide|garderobe|speis/], ['kind', /kind/], ['schlafen', /schlaf|eltern/], ['arbeiten', /arbeit|büro|buero|gäste/], ['hobby', /hobby|fitness|sauna/], ['wohnen', /wohn|ess|lounge/]];
  if (TYPES[s]) return s; for (const [k, re] of map) if (re.test(s)) return k; return 'wohnen';
}
function parseFloor(s) {
  s = String(s).toLowerCase().trim(); if (s === '') return null;
  if (/^-?\d+$/.test(s)) return +s;
  if (/kg|keller|ug|unter/.test(s)) return -1; if (/eg|erd/.test(s)) return 0;
  const m = s.match(/(\d)\s*\.?\s*og/); if (m) return +m[1]; if (/og|ober/.test(s)) return 1; if (/dg|dach/.test(s)) return Math.max(1, H().floors);
  return null;
}
async function importCsv(text, name) {
  const { rows, dl } = parseCsv(text); if (rows.length < 2) return toast(`„${name}“: keine Daten gefunden.`);
  const head = rows[0].map(h => h.trim().toLowerCase()), idx = {};
  for (const [k, re] of Object.entries(ALIAS)) { const i = head.findIndex(h => re.test(h)); if (i >= 0) idx[k] = i; }
  if (idx.name === undefined) return toast('CSV braucht eine Spalte „Name“ oder „Raum“.');
  const numv = v => { if (v == null) return NaN; v = String(v).trim().replace(/\s|m²|m2|m$/gi, ''); if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.'); return parseFloat(v); };
  const list = rows.slice(1).map(r => {
    const g = k => idx[k] !== undefined ? r[idx[k]] : undefined;
    const nm = String(g('name') || '').trim(); if (!nm) return null;
    let w = numv(g('w')), d = numv(g('d')); const a = numv(g('a'));
    if (isNaN(w) && isNaN(d) && a > 0) { w = d = Math.round(Math.sqrt(a) * 4) / 4; } else if (isNaN(d) && a > 0 && w > 0) d = Math.round(a / w * 100) / 100; else if (isNaN(w) && a > 0 && d > 0) w = Math.round(a / d * 100) / 100;
    const f = parseFloor(g('f')); return { name: nm, type: guessType(g('type') || nm), f: f ?? 0, x: numv(g('x')), z: numv(g('z')), w: w > 0 ? w : 3, d: d > 0 ? d : 3 };
  }).filter(Boolean);
  if (!list.length) return toast('Keine Räume in der CSV erkannt.');
  const floors = [...new Set(list.map(r => r.f))].sort((a, b) => a - b), auto = list.filter(r => isNaN(r.x) || isNaN(r.z)).length;
  const r = await ask(`Raumliste „${name}“`, `<p style="margin:0">${list.length} Räume in ${floors.map(fname).join(', ')} erkannt${auto ? `, ${auto} ohne Lage – diese werden automatisch angeordnet` : ''}.</p>
    <div class="scroll"><table><thead><tr><th>Name</th><th>Geschoss</th><th>Typ</th><th>Maße</th></tr></thead><tbody>${list.slice(0, 12).map(q => `<tr><td>${esc(q.name)}</td><td>${fname(q.f)}</td><td>${TYPES[q.type][0]}</td><td class="n">${fmt(q.w)} × ${fmt(q.d)}</td></tr>`).join('')}</tbody></table></div>
    ${list.length > 12 ? `<p class="note" style="margin:0">… und ${list.length - 12} weitere</p>` : ''}
    <label class="opt"><input type="radio" name="md" value="rep" checked><span><b>Ersetzen</b> – vorhandene Räume dieser Geschosse entfernen</span></label>
    <label class="opt"><input type="radio" name="md" value="add"><span><b>Ergänzen</b> – zu den vorhandenen Räumen hinzufügen</span></label>`, [['Abbrechen', ''], ['Importieren', 'ok', 1]]);
  if (!r) return;
  push();
  const h = H(); if (floors.includes(-1)) h.cellar = true; const maxF = Math.max(...floors); if (maxF + 1 > h.floors) h.floors = Math.min(3, maxF + 1);
  if (r.md === 'rep') S.rooms = S.rooms.filter(q => !floors.includes(q.f));
  for (const f of floors) {
    let cx = 0, cz = 0, rowD = 0;
    S.rooms.filter(q => q.f === f).forEach(q => { cz = Math.max(cz, q.z + q.d); });
    list.filter(q => q.f === f).forEach(q => {
      if (isNaN(q.x) || isNaN(q.z)) { if (cx + q.w > h.w + .01) { cx = 0; cz += rowD; rowD = 0; } q.x = cx; q.z = cz; cx += q.w; rowD = Math.max(rowD, q.d); }
      S.rooms.push({ id: uid('r'), f, name: q.name, type: q.type, x: +q.x.toFixed(2), z: +q.z.toFixed(2), w: q.w, d: q.d });
    });
  }
  ui.f = floors.includes(0) ? 0 : floors[0];
  commit(); toast(`${list.length} Räume importiert.${auto ? ' Automatisch angeordnete Räume im Grundriss zurechtschieben.' : ''}`);
}

/* ---------- Projekt öffnen / speichern / exportieren ---------- */
async function openProjectText(text, path, name) {
  let p; try { p = unpack(text); } catch (e) { return toast(`„${name || 'Datei'}“ ist kein Hausplaner-Projekt.`); }
  if (dirty && (S.rooms.length || S.underlays.length || S.photos.length)) {
    const r = await ask('Projekt öffnen', `<p style="margin:0">Das aktuelle Projekt wird ersetzt. Ungespeicherte Änderungen lassen sich danach mit „Rückgängig“ nicht wiederherstellen.</p>`, [['Abbrechen', ''], ['Öffnen', 'ok', 1]]);
    if (!r) return;
  }
  S = p; filePath = path; hist = []; ui.s = null; ui.sel = null; Object.keys(texCache).forEach(k => { texCache[k].dispose(); delete texCache[k]; });
  dirty = false; commit(); dirty = false; setTitle(); toast(`„${S.name}“ geöffnet.`);
}
async function openProject() {
  if (NATIVE) { const r = await NATIVE.openProject(); if (r) openProjectText(r.content, r.path, r.path); }
  else $('#projIn').click();
}
async function saveProject(as) {
  const content = JSON.stringify(pack());
  if (NATIVE) {
    try { const p = await NATIVE.saveProject({ path: as ? null : filePath, content, name: S.name }); if (p) { filePath = p; dirty = false; setTitle(); persist(); toast('Gespeichert: ' + p.split(/[\\/]/).pop()); } }
    catch (e) { toast('Speichern fehlgeschlagen: ' + (e.message || e)); }
  } else { download((S.name || 'Hausprojekt') + '.hausplan', content, 'application/json'); dirty = false; setTitle(); }
}
async function newProject() {
  const r = await ask('Neues Projekt', `<label class="f">Name<input name="n" value="Mein Haus" autofocus></label>
    <label class="opt"><input type="radio" name="t" value="empty" checked><span><b>Leer</b> – Grundstück und Haus mit Standardmaßen, keine Räume. Ideal, um einen Plan zu importieren und nachzuzeichnen.</span></label>
    <label class="opt"><input type="radio" name="t" value="sample"><span><b>Beispielhaus</b> – zweigeschossig mit Keller und allen Anschlüssen.</span></label>`, [['Abbrechen', ''], ['Anlegen', 'ok', 1]]);
  if (!r) return;
  hist = []; S = r.t === 'sample' ? sample() : baseProject(); S.name = r.n || S.name; filePath = null; ui.s = null; ui.sel = null; commit();
  if (r.t === 'empty') toast('Tipp: Grundriss als PDF oder Bild ins Fenster ziehen.');
}
function download(name, data, mime) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const safeName = n => String(n).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Export';
async function exportFile(name, data, ext, mime) {
  name = safeName(name);
  if (NATIVE) { try { const p = await NATIVE.exportFile({ name, data, base64: false, ext }); if (p) toast('Exportiert: ' + p.split(/[\\/]/).pop()); } catch (e) { toast('Export fehlgeschlagen: ' + (e.message || e)); } }
  else download(name, data, mime);
}
async function exportPng() {
  renderer.render(scene, cam); lab.render(scene, cam); const url = renderer.domElement.toDataURL('image/png'), b64 = url.split(',')[1];
  if (NATIVE) { const p = await NATIVE.exportFile({ name: `${S.name || 'Haus'} – ${ui.mode}.png`, data: b64, base64: true, ext: 'png' }); if (p) toast('Exportiert: ' + p.split(/[\\/]/).pop()); }
  else { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); download(`${S.name || 'Haus'}.png`, new Blob([u8], { type: 'image/png' })); }
}
function exportSvg() {
  const svg = $('#sec').cloneNode(true); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const st = document.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = 'text{font-family:Archivo,Arial,sans-serif}'; svg.prepend(st);
  const leg = [...document.querySelectorAll('#secLeg li')].map((li, i) => `${i + 1} = ${li.textContent.replace(/^\d+/, '')}`);
  const vb = svg.viewBox.baseVal, extra = leg.length * 18 + 30, H0 = vb.height;
  svg.setAttribute('viewBox', `0 0 ${vb.width} ${H0 + extra}`); svg.setAttribute('height', H0 + extra);
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = `<rect y="${H0}" width="${vb.width}" height="${extra}" fill="#fff"/><text x="12" y="${H0 + 22}" font-size="14" font-weight="700">${esc($('#secTitle').textContent)} – ${esc(S.name)}</text>` + leg.map((t, i) => `<text x="12" y="${H0 + 42 + i * 18}" font-size="12">${esc(t)}</text>`).join('');
  svg.appendChild(g);
  exportFile(`${S.name || 'Haus'} – ${$('#secTitle').textContent.split('·')[0].trim()}.svg`, new XMLSerializer().serializeToString(svg), 'svg', 'image/svg+xml');
}
const csvCell = v => { v = String(v ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const dec = n => String(Math.round(n * 100) / 100).replace('.', ',');
function exportRooms() {
  const rows = [['Name', 'Typ', 'Geschoss', 'x', 'z', 'Breite', 'Tiefe', 'Fläche']].concat(S.rooms.slice().sort((a, b) => a.f - b.f).map(r => [r.name, r.type, fname(r.f), dec(r.x), dec(r.z), dec(r.w), dec(r.d), dec(r.w * r.d)]));
  exportFile(`${S.name || 'Haus'} – Raumliste.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}
function exportLines() {
  const rows = [['Medium', 'Bereich', 'Länge m', 'Lage', 'Material']].concat([...document.querySelectorAll('#ltab tr')].map(tr => [...tr.cells].map(c => c.textContent.replace(/ m$/, '').trim())));
  exportFile(`${S.name || 'Haus'} – Leitungsliste.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}
async function showLicenses() {
  let t = '';
  try { t = await (await fetch(new URL('./vendor/THIRD-PARTY-NOTICES.md', import.meta.url))).text(); } catch (e) { t = 'Die Datei THIRD-PARTY-NOTICES.md wurde nicht gefunden.'; }
  ask('Hinweise zu Bausteinen Dritter', `<p style="margin:0">Hausplaner 3D ${APP_VERSION} · © 2026 Maximilian Baumbach · Alle Rechte vorbehalten. Für die folgenden Bausteine Dritter gelten deren eigene Lizenzen:</p><pre style="white-space:pre-wrap;font-size:12px;background:var(--panel);padding:10px;border-radius:6px;max-height:55vh;overflow:auto">${esc(t)}</pre>`, [['Schließen', 'ok', 1]], true);
}
function renderData() {
  $('#pData').innerHTML = `<label class="f">Projektname<input type="text" id="pnIn" value="${esc(S.name)}"></label>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="dNew">Neu…</button><button class="btn" id="dOpen">Öffnen…</button><button class="btn pri" id="dSave">Speichern</button><button class="btn" id="dSaveAs">Speichern unter…</button></div>
  <div class="h3">Exportieren</div>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="eSvg">Schnitt (SVG)</button><button class="btn" id="ePng">3D-Ansicht (PNG)</button><button class="btn" id="eLines">Leitungsliste (CSV)</button><button class="btn" id="eRooms">Raumliste (CSV)</button></div>
  <p class="note" style="margin:0">Die Raumliste ist zugleich Vorlage für den CSV-Import: in einer Tabellenkalkulation bearbeiten und wieder hineinziehen. Spalten: Name; Typ; Geschoss; x; z; Breite; Tiefe (oder nur Fläche).</p>
  <button class="btn" id="dLic">Lizenzen Dritter</button>
  <p class="note" style="margin:0">${NATIVE ? 'Änderungen werden laufend automatisch gesichert und beim nächsten Start wiederhergestellt.' : 'Im Browser wird automatisch lokal gesichert; zum Weitergeben „Speichern“ nutzen.'} Bilder sind in der .hausplan-Datei enthalten.</p>`;
  $('#pnIn').onchange = e => { S.name = e.target.value.trim() || 'Unbenannt'; save(); };
  $('#dNew').onclick = newProject; $('#dOpen').onclick = openProject; $('#dSave').onclick = () => saveProject(false); $('#dSaveAs').onclick = () => saveProject(true);
  $('#dLic').onclick = showLicenses;
  $('#eSvg').onclick = exportSvg; $('#ePng').onclick = exportPng; $('#eLines').onclick = exportLines; $('#eRooms').onclick = exportRooms;
}

/* ---------- Schnitt (SVG) ---------- */
function secRange() { const P = S.plot; return ui.axis === 'x' ? [-2, P.w + 2] : [STREET0, P.d + 2]; }
function syncSecCtl() { const [a, b] = secRange(), s = secS(), r = $('#secS'); r.min = a; r.max = b; r.value = s; $('#secVal').textContent = (ui.axis === 'x' ? 'x = ' : 'z = ') + fmt(s) + ' m'; $('#axis').value = ui.axis; $('#secDetail').checked = ui.detail; }
$('#axis').onchange = e => { ui.axis = e.target.value; ui.s = null; refresh2D(); secFrame(); applyVis(); if (ui.mode === 'schnitt') setMode('schnitt'); saveUi(); };
$('#secS').oninput = e => { ui.s = +e.target.value; $('#secVal').textContent = (ui.axis === 'x' ? 'x = ' : 'z = ') + fmt(ui.s) + ' m'; drawSection(); secFrame(); applyVis(); saveUi(); };
$('#secHA').onclick = () => { ui.s = null; refresh2D(); secFrame(); applyVis(); saveUi(); };
$('#secDetail').onchange = e => { ui.detail = e.target.checked; drawSection(); saveUi(); };
$('#secSvg').onclick = exportSvg;

function drawSection() {
  if (!model) return;
  const svg = $('#sec'), Wd = Math.max(320, svg.parentElement.clientWidth), h = H(), c = C(), ax = ui.axis, s = secS(), fl = FL(), P = S.plot;
  const U = p => ax === 'x' ? p[2] : p[0], V = p => ax === 'x' ? p[0] : p[2];
  let u0, u1; if (ax === 'x') { u0 = -9.5; u1 = ui.detail ? h.z + h.d + 5 : P.d + 3; } else { u0 = ui.detail ? h.x - 4 : -2; u1 = ui.detail ? h.x + h.w + 5 : P.w + 4; }
  const yT = hTop() + roofMax() + 1.2, yB = -4.3, k = Wd / (u1 - u0), Ht = (yT - yB) * k;
  const X = u => (u - u0) * k, Y = y => (yT - y) * k, o = [], L = [];
  svg.setAttribute('viewBox', `0 0 ${Wd} ${Ht}`); svg.setAttribute('width', Wd); svg.setAttribute('height', Ht);
  const rect = (a, b, y0, y1, fill, st = '') => o.push(`<rect x="${X(Math.min(a, b))}" y="${Y(Math.max(y0, y1))}" width="${Math.abs(b - a) * k}" height="${Math.abs(y1 - y0) * k}" fill="${fill}" ${st}/>`);
  const line = (a, y0, b, y1, col, w = 1, da = '') => o.push(`<line x1="${X(a)}" y1="${Y(y0)}" x2="${X(b)}" y2="${Y(y1)}" stroke="${col}" stroke-width="${w}" ${da ? `stroke-dasharray="${da}"` : ''} stroke-linecap="round"/>`);
  const txt = (x, y, t, sz = 13, col = '#13202c', anc = 'start', wt = 400) => o.push(`<text x="${x}" y="${y}" font-size="${sz}" fill="${col}" text-anchor="${anc}" font-weight="${wt}" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(t)}</text>`);
  o.push(`<defs><pattern id="pS" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#d9c3a5"/><line x1="0" y1="0" x2="0" y2="10" stroke="#b89a76" stroke-width="1.4"/></pattern>
  <pattern id="pC" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#c8c8c3"/><line x1="0" y1="0" x2="0" y2="7" stroke="#8d8d88" stroke-width="1"/></pattern>
  <pattern id="pM" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="8" height="8" fill="#f0d2b2"/><line x1="0" y1="0" x2="0" y2="8" stroke="#d29e72" stroke-width="1"/></pattern></defs>`);
  o.push(`<rect width="${Wd}" height="${Ht}" fill="#f7fafc"/>`);
  rect(u0, u1, 0, yB, 'url(#pS)');
  if (ax === 'x') {
    rect(u0, -2.5, 0, -.35, '#3d4248'); rect(-2.5, 0, 0, -.25, '#a9a49a'); rect(-2.6, -2.45, .12, -.3, '#8a857c'); txt(X((u0 - 2.5) / 2), Y(.2) - 4, 'Straße', 13, '#13202c', 'middle', 600); txt(X(-1.25), Y(.2) - 22, 'Gehweg', 13, '#13202c', 'middle', 600);
    line(0, .6, 0, -.2, '#13202c', 1.2, '5 4'); txt(X(0) + 4, Y(.6), 'Grundstücksgrenze', 13);
  } else if (s < 0) rect(u0, u1, 0, -.35, s < -2.5 ? '#3d4248' : '#a9a49a');
  const hv0 = ax === 'x' ? h.x : h.z, hvl = ax === 'x' ? h.w : h.d, hu0 = ax === 'x' ? h.z : h.x, hu1 = hu0 + (ax === 'x' ? h.d : h.w), inside = s >= hv0 && s <= hv0 + hvl;
  if (inside) {
    const yb = fy(fl[0]) - .25; rect(hu0, hu1, yb, hTop(), '#ffffff');
    const lx = u => ax === 'x' ? s - h.x : u - h.x, lz = u => ax === 'x' ? u - h.z : s - h.z, pts = [];
    for (let i = 0; i <= 80; i++) { const u = hu0 - OV + (hu1 - hu0 + 2 * OV) * i / 80, y = roofY(lx(u), lz(u)); if (y != null && (h.roof !== 'flach' || (u >= hu0 && u <= hu1))) pts.push([u, y]); }
    if (h.roof !== 'flach') {
      o.push(`<polygon points="${[[hu0, hTop()], ...pts.filter(p => p[0] >= hu0 && p[0] <= hu1), [hu1, hTop()]].map(p => X(p[0]) + ',' + Y(p[1])).join(' ')}" fill="#eef1f4"/>`);
      o.push(`<polyline points="${pts.map(p => X(p[0]) + ',' + Y(p[1] + .12)).join(' ')}" fill="none" stroke="${esc(h.roofColor)}" stroke-width="${Math.max(3, .24 * k)}"/>`);
    } else { rect(hu0, hu1, hTop(), hTop() + .3, 'url(#pC)'); rect(hu0, hu0 + .25, hTop() + .3, hTop() + .8, 'url(#pM)'); rect(hu1 - .25, hu1, hTop() + .3, hTop() + .8, 'url(#pM)'); }
    rect(hu0 - .1, hu1 + .1, yb, fy(fl[0]), 'url(#pC)', 'stroke="#555" stroke-width=".6"');
    if (h.cellar) { rect(hu0 - .12, hu0, yb, .05, '#2b2b2b'); rect(hu1, hu1 + .12, yb, .05, '#2b2b2b'); }
    const sides = ax === 'x' ? ['front', 'back'] : ['left', 'right'];
    fl.forEach(f => {
      const y = fy(f), Hw = fH(f) - SL, fill = f < 0 ? 'url(#pC)' : 'url(#pM)';
      rect(hu0, hu1, y + Hw, y + fH(f), 'url(#pC)');
      sides.forEach((sd, i) => {
        const a = i ? hu1 - T : hu0, b = i ? hu1 : hu0 + T, pos = s - hv0, op = openings(sd, f).find(q => pos >= q.a && pos <= q.b);
        if (op) { if (op.y0 > 0) rect(a, b, y, y + op.y0, fill); rect(a, b, y + op.y1, y + Hw, fill); if (!op.door) line((a + b) / 2, y + op.y0, (a + b) / 2, y + op.y1, '#4a90c2', 3); }
        else rect(a, b, y, y + Hw, fill);
        if (f >= 0) rect(i ? hu1 : hu0, i ? hu1 - .12 : hu0 + .12, y, y + Hw, '#f3e39b');
      });
      const es = new Set(); S.rooms.filter(r => r.f === f).forEach(r => {
        const rv0 = hv0 + (ax === 'x' ? r.x : r.z), rvl = ax === 'x' ? r.w : r.d; if (s < rv0 || s > rv0 + rvl) return;
        const ra = hu0 + (ax === 'x' ? r.z : r.x), rb = ra + (ax === 'x' ? r.d : r.w); [ra, rb].forEach(e => { if (e - hu0 > .1 && hu1 - e > .1) es.add(e.toFixed(2)); });
        const cx = X((ra + rb) / 2); if ((rb - ra) * k > r.name.length * 6.5) txt(cx, Y(y + 1.3), r.name, 13, '#13202c', 'middle', 600);
        if ((rb - ra) * k > 50) txt(cx, Y(y + 1.3) + 16, fmt(r.w * r.d, 1) + ' m²', 13, '#5a6774', 'middle');
      });
      es.forEach(e => rect(+e - TI / 2, +e + TI / 2, y, y + Hw, '#e8e2da', 'stroke="#9a948c" stroke-width=".5"'));
      const kx = X(hu1) + 14; o.push(`<path d="M${kx - 5} ${Y(y) - 8} l5 8 l5 -8 z" fill="#13202c"/>`); txt(kx + 9, Y(y) - 1, `OKFF ${fname(f)} ${sg(y)}`, 13, '#13202c', 'start', 600);
    });
    const kx = X(hu1) + 14, ytop = hTop() + roofMax(); txt(kx + 9, Y(ytop) + 4, `${h.roof === 'flach' ? 'OK Attika' : 'First'} ${sg(h.roof === 'flach' ? hTop() + .8 : ytop)}`, 13, '#13202c', 'start', 600);
  } else txt(X((u0 + u1) / 2), Y(hTop() / 2), 'Schnittebene liegt außerhalb des Hauses', 14, '#5a6774', 'middle', 600);
  line(u0, 0, u1, 0, '#13202c', 1.6); txt(8, Y(0) - 40, 'Gelände ±0,00', 13, '#13202c', 'start', 600);
  line(u0, -c.frost, u1, -c.frost, '#1f6fd1', 1, '2 5'); txt(8, Y(-c.frost) - 4, `Frosttiefe −${fmt(c.frost)} m`, 13, '#1f6fd1', 'start', 600);
  line(u0, .02, u1, .02, '#7a3fb0', 1, '9 4'); txt(8, Y(0) - 58, 'Rückstauebene = Straßenoberkante (lila)', 13, '#7a3fb0', 'start', 600);
  let tape = false; const done = {};
  model.rts.forEach(rt => {
    if (!ui.layers[rt.m]) return; const M = MED[rt.m], r = rt.r || (rt.fbh ? .014 : M.r), tol = rt.fbh ? .3 : rt.scope === 'int' ? .6 : 1.3, w = Math.max(1.8, Math.min(10, 2 * r * k));
    for (let i = 1; i < rt.pts.length; i++) {
      const p = rt.pts[i - 1], q = rt.pts[i], vp = V(p) - s, vq = V(q) - s;
      if (Math.abs(vp) <= tol && Math.abs(vq) <= tol) {
        if (Math.abs(U(p) - U(q)) < 1e-3 && Math.abs(p[1] - q[1]) < 1e-3) continue;
        line(U(p), p[1], U(q), q[1], M.c, w);
        if (rt.scope === 'ext' && Math.abs(p[1] - q[1]) < .05 && p[1] < -.3 && Math.abs(U(p) - U(q)) > .5) { line(U(p), p[1] + .3, U(q), q[1] + .3, M.c, 1, '6 4'); if (!tape) { tape = true; L.push([X((U(p) + U(q)) / 2), Y(p[1] + .3), 'Trassenwarnband', '#5a6774']); } }
        if (rt.scope === 'ext' && rt.depth && Math.abs(p[1] + rt.depth) < .01 && Math.abs(q[1] + rt.depth) < .01 && !done[rt.m]) { done[rt.m] = 1; L.push([X((U(p) + U(q)) / 2), Y(p[1]), `${M.n} · Überdeckung ${fmt(rt.depth)} m`, M.c]); }
        if (rt.m === 'abwasser' && rt.scope === 'ext' && Math.abs(U(p) - U(q)) > 1) { const sl = (p[1] - q[1]) / Math.abs(U(p) - U(q)); L.push([X((U(p) + U(q)) / 2), Y((p[1] + q[1]) / 2), sl >= 0 ? `KG DN 150 · Gefälle ${fmt(sl * 100, 1)} %` : `KG DN 150 · steigt ${fmt(-sl * 100, 1)} % → Hebeanlage nötig`, M.c]); }
        if (rt.m === 'abwasser' && rt.name === 'Grundleitung' && !done.gl) { done.gl = 1; L.push([X((U(p) + U(q)) / 2), Y((p[1] + q[1]) / 2), `Grundleitung ${fmt(c.slope, 1)} %`, M.c]); }
      } else if (vp * vq < 0) {
        const t = vp / (vp - vq), u = U(p) + (U(q) - U(p)) * t, y = p[1] + (q[1] - p[1]) * t; o.push(`<circle cx="${X(u)}" cy="${Y(y)}" r="${Math.max(3, r * k)}" fill="${M.c}" stroke="#fff" stroke-width="1"/>`);
        if (rt.scope === 'main') L.push([X(u), Y(y), rt.lab, M.c]);
      }
    }
  });
  model.items.forEach(it => {
    if (it.m && !ui.layers[it.m]) return; const v = V(it.pos);
    if (it.t === 'cyl') { if (Math.abs(v - s) > 1.3) return; const u = U(it.pos), hw = it.r; rect(u - hw, u + hw, it.y0, it.y1, '#ffffff', 'stroke="#55524d" stroke-width="2"'); if (it.dome) rect(u - .35, u + .35, it.y1, 0, '#ffffff', 'stroke="#55524d" stroke-width="1.5"'); L.push([X(u), Y(it.y1 + .1), it.lab, '#55524d']); return; }
    if (Math.abs(v - s) > 1.5) return; const u = U(it.pos), sw = ax === 'x' ? it.size[2] : it.size[0];
    rect(u - sw / 2, u + sw / 2, it.pos[1] - it.size[1] / 2, it.pos[1] + it.size[1] / 2, it.col, 'stroke="#13202c" stroke-width=".8"'); L.push([X(u), Y(it.pos[1] + it.size[1] / 2), it.lab, it.col]);
  });
  const placed = [], leg = [], seen = {};
  L.forEach(([x, y, t, col]) => {
    if (seen[t] || x < 0 || x > Wd) return; const n = seen[t] = leg.push([t, col]); let cx = x, cy = y, g = 0;
    while (placed.some(p => Math.hypot(p[0] - cx, p[1] - cy) < 19) && g++ < 30) { cx += g % 2 ? 19 : 0; cy += g % 2 ? 0 : -19; }
    placed.push([cx, cy]); if (cx !== x || cy !== y) o.push(`<line x1="${x}" y1="${y}" x2="${cx}" y2="${cy}" stroke="${col}" stroke-width="1"/>`);
    o.push(`<circle cx="${cx}" cy="${cy}" r="9" fill="#fff" stroke="${col}" stroke-width="2"/><text x="${cx}" y="${cy + 4}" font-size="11" font-weight="700" text-anchor="middle" fill="#13202c">${n}</text>`);
  });
  $('#secLeg').innerHTML = leg.map(([t, col], i) => `<li><b style="border-color:${col}">${i + 1}</b>${esc(t)}</li>`).join('');
  const sbx = 12, sby = Ht - 14; o.push(`<rect x="${sbx}" y="${sby - 6}" width="${5 * k}" height="6" fill="#13202c"/><rect x="${sbx + k}" y="${sby - 6}" width="${k}" height="6" fill="#fff"/><rect x="${sbx + 3 * k}" y="${sby - 6}" width="${k}" height="6" fill="#fff"/>`);
  txt(sbx + 5 * k + 6, sby, '5 m', 13, '#13202c', 'start', 600);
  svg.innerHTML = o.join('');
  $('#secTitle').textContent = (ax === 'x' ? 'Schnitt A–A' : 'Schnitt B–B') + ` · ${ax === 'x' ? 'x' : 'z'} = ${fmt(s)} m`;
}
new ResizeObserver(() => drawSection()).observe($('#secWrap'));

function renderList() {
  const g = {}; model.rts.forEach(rt => { if (rt.scope === 'main') return; const key = rt.m + '|' + rt.scope; (g[key] || (g[key] = { m: rt.m, scope: rt.scope, len: 0 })).len += rt.pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - rt.pts[i - 1][0], p[1] - rt.pts[i - 1][1], p[2] - rt.pts[i - 1][2]) : a, 0); });
  const c = C(), order = Object.keys(MED), ak = model.rts.find(x => x.name === 'Anschlusskanal');
  $('#ltab').innerHTML = Object.values(g).sort((a, b) => order.indexOf(a.m) - order.indexOf(b.m) || (a.scope === 'ext' ? -1 : 1)).map(r => {
    const M = MED[r.m];
    const lage = r.scope === 'ext' ? (r.m === 'abwasser' ? `Sohle am Schacht ca. ${fmt(-ak.pts[1][1])} m, Kanal −${fmt(c.kanal)} m` : r.m === 'regen' ? 'Überdeckung ca. 0,80 m' : r.m === 'heizung' ? 'frostfrei, ca. 0,60 m' : `Überdeckung ${fmt(c.depth[r.m])} m`) : r.m === 'abwasser' ? `Grundleitung ${fmt(c.slope, 1)} %, Fallleitung über Dach` : r.m === 'heizung' ? 'Estrich (FBH), Schacht' : 'Installationsschacht, Decke/Wand';
    return `<tr><td><span class="sw" style="background:${M.c}"></span>${M.n}</td><td>${r.scope === 'ext' ? 'Anschluss / Außen' : 'Hausinstallation'}</td><td class="n">${fmt(r.len, 1)} m</td><td>${lage}</td><td>${r.scope === 'ext' ? M.mat.split(',')[0] : M.mat.split(',').slice(-1)[0].trim()}</td></tr>`;
  }).join('');
  $('#checks').innerHTML = model.checks.map(([l, t]) => `<li class="${l}">${esc(t)}</li>`).join('');
}
function refresh2D() { syncSecCtl(); drawSection(); renderList(); }

function commit(keepRooms) { save(); if (!keepRooms) renderRooms(); renderHaus(); renderConn(); renderFloors(); renderTools(); renderUnder(); renderPhotos(); renderData(); build(); resize(); refresh2D(); setTitle(); }

/* ---------- Dateien: Drag & Drop, Einfügen, Auswahl ---------- */
let dragDepth = 0;
const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; $('#drop').classList.add('on'); });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('dragleave', e => { if (!hasFiles(e)) return; if (--dragDepth <= 0) { dragDepth = 0; $('#drop').classList.remove('on'); } });
addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth = 0; $('#drop').classList.remove('on'); handleFiles(e.dataTransfer.files); });
addEventListener('paste', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const files = [...(e.clipboardData?.items || [])].filter(i => i.kind === 'file').map(i => i.getAsFile()).filter(Boolean)
    .map((f, i) => f.name && f.name !== 'image.png' ? f : new File([f], `Eingefügt ${today()} ${i + 1}.${(f.type.split('/')[1] || 'png')}`, { type: f.type }));
  if (files.length) { e.preventDefault(); handleFiles(files); }
});
$('#fileIn').onchange = e => { handleFiles(e.target.files); e.target.value = ''; };
$('#projIn').onchange = async e => { const f = e.target.files[0]; if (f) openProjectText(await f.text(), null, f.name); e.target.value = ''; };
$('#bImport').onclick = $('#bImport2').onclick = () => $('#fileIn').click();
$('#bOpen').onclick = openProject; $('#bSave').onclick = () => saveProject(false);
$('#undo').onclick = undo;

if (NATIVE) {
  NATIVE.onMenu(a => {
    if (a.startsWith('mode:')) return setMode(['aussen', 'innen', 'grundriss', 'schnitt', 'begehen'][+a.slice(5)]);
    ({ new: newProject, open: openProject, save: () => saveProject(false), saveAs: () => saveProject(true), import: () => $('#fileIn').click(),
      undo: () => { const t = document.activeElement; if (t && /INPUT|TEXTAREA/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox') document.execCommand('undo'); else undo(); }, importCsv: () => { $('#fileIn').accept = '.csv,.txt,.tsv'; $('#fileIn').click(); setTimeout(() => $('#fileIn').accept = '.pdf,image/*,.csv,.txt,.json,.hausplan', 500); }, exportSvg, exportPng, exportLines, exportRooms, licenses: showLicenses })[a]?.();
  });
  NATIVE.onOpenFile(f => openProjectText(f.content, f.path, f.path));
}

/* ---------- Start ---------- */
async function boot() {
  let restored = null, wasDirty = false;
  try {
    const txt = NATIVE ? await NATIVE.autosaveRead() : localStorage.getItem(LS);
    if (txt) { const d = JSON.parse(txt); restored = unpack(d); filePath = typeof d.filePath === 'string' ? d.filePath : null; wasDirty = !!d.dirty; }
  } catch (e) { restored = null; }
  S = restored || sample();
  renderLayers();
  $('#tLabels').setAttribute('aria-pressed', ui.labels); $('#tSoil').setAttribute('aria-pressed', ui.soilT);
  commit(); dirty = false; setTitle();
  setMode(ONE(ui.mode, ['aussen', 'innen', 'grundriss', 'schnitt', 'begehen'], 'aussen'));
  dirty = wasDirty; setTitle();
  loop();
  if (!restored) setTimeout(() => toast('Tipp: Grundriss (PDF/Bild), Fotos oder eine Raumliste einfach ins Fenster ziehen.'), 900);
}
boot();
