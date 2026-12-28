// Hausplaner 3D – Oberfläche, 3D-Modell, Schnitt und Importe
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { toDxf, toSvg, bounds, chooseScale, offset, medLayer, LAYERS } from './export.js';
import { KINDS, GROUPS, SURFACES, FENCES, GATES, CONN_N, floorY, isBuilding, newObject, newFence, o2w, w2o, corners, aabb, inside, edgePoint, houseRect, roofG, roofRise, objRoof, fenceSegs, fenceLength, fenceHit, routeAround, pathLen, siteChecks, quantities, cutInterval, pondDepth } from './aussen.js';

const NATIVE = window.native || null;
const APP_VERSION = '1.1.0';
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 2) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const sg = n => (n >= 0 ? '+' : '−') + fmt(Math.abs(n));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------- Stammdaten ---------- */
const MED = {
  strom: { n: 'Strom', c: '#e8b400', r: .035, mat: 'NAYY-J 4×35 mm² (Anschluss), innen NYM-J' },
  telekom: { n: 'Telekom/Glasfaser', c: '#2e9e4f', r: .025, mat: 'Speedpipe Ø 12 mm / Leerrohr DN 50' },
  wasser: { n: 'Kaltwasser', c: '#1f6fd1', r: .04, mat: 'PE-HD da 32 (Anschluss), innen Verbundrohr' },
  warmwasser: { n: 'Warmwasser', c: '#e0302a', r: .032, mat: 'Verbundrohr 20 mm, gedämmt' },
  gas: { n: 'Gas', c: '#8e5bd0', r: .035, mat: 'PE 100 da 32, innen Stahl/Kupfer' },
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
  rooms: [], objects: [], fences: [], assets: {}, underlays: [], photos: []
});
// Beispiel-Grundstück: Garage, Gästehaus, Teich, Terrasse, Wege, Bäume und Zaun
function sampleSite(p) {
  const W = p.plot.w, D = p.plot.d, h = p.house;
  const gast = newObject('gaestehaus', 16.5, 28.5, { name: 'Gästehaus', w: 7, d: 5.5 });
  p.objects = [
    newObject('weg', h.x + 5.5, h.z / 2, { name: 'Hauszugang', w: 1.6, d: h.z }),
    newObject('garage', 2.6, 11, { name: 'Garage', w: 3.2, d: 6 }),
    newObject('weg', 2.6, 4, { name: 'Zufahrt Garage', w: 3.2, d: 8, mat: 'pflaster' }),
    newObject('terrasse', h.x + 3.5, h.z + h.d + 2.25, { name: 'Terrasse', w: 6, d: 4.5 }),
    newObject('teich', 6.5, 25.5, { name: 'Gartenteich', w: 4.5, d: 3.2, depth: 1.2 }),
    gast,
    newObject('weg', 16.5, 23.5, { name: 'Weg zum Gästehaus', w: 1.2, d: 6.5 }),
    newObject('beet', 11, 19.5, { name: 'Kräuterbeet', w: 3.5, d: 1.2 }),
    newObject('baum', 2.8, 31, { name: 'Apfelbaum', w: 4, h: 5.5 }),
    newObject('baum', 11.5, 31.5, { name: 'Walnuss', w: 5, d: 5, h: 7 })
  ];
  p.fences = [newFence([[0, 0], [W, 0], [W, D], [0, D]], 'doppelstab', { closed: true, h: 1.2, gates: [{ s: 0, pos: h.x + 5.5, w: 1.0, k: 'tuer' }, { s: 0, pos: 2.6, w: 3.5, k: 'tor' }] })];
  const R2 = (id, name, type, x, z, w, d) => ({ id, f: 0, b: gast.id, name, type, x, z, w, d });
  p.rooms.push(R2('g1', 'Wohnen', 'wohnen', 0, 2.5, 7, 3), R2('g2', 'Duschbad', 'bad', 0, 0, 2.5, 2.5), R2('g3', 'Schlafen', 'schlafen', 2.5, 0, 4.5, 2.5));
  return p;
}
const sample = () => sampleSite({
  ...baseProject(), name: 'Beispielhaus',
  rooms: [
    R('k1', -1, 'Hausanschluss/Technik', 'technik', 0, 0, 4.6, 4.2), R('k2', -1, 'Vorrat', 'abstell', 4.6, 0, 2.9, 4.2), R('k3', -1, 'Waschen', 'hwr', 7.5, 0, 3.5, 4.2), R('k4', -1, 'Hobby', 'hobby', 0, 4.2, 6.5, 5.8), R('k5', -1, 'Keller', 'abstell', 6.5, 4.2, 4.5, 5.8),
    R('e1', 0, 'Küche', 'kueche', 0, 0, 4.2, 4.4), R('e2', 0, 'Diele', 'flur', 4.2, 0, 2.6, 4.4), R('e3', 0, 'WC', 'wc', 6.8, 0, 1.8, 2.2), R('e4', 0, 'HWR', 'hwr', 8.6, 0, 2.4, 2.2), R('e5', 0, 'Garderobe', 'abstell', 6.8, 2.2, 4.2, 2.2), R('e6', 0, 'Wohnen/Essen', 'wohnen', 0, 4.4, 7, 5.6), R('e7', 0, 'Arbeiten', 'arbeiten', 7, 4.4, 4, 5.6),
    R('o1', 1, 'Bad', 'bad', 0, 0, 3.6, 3.4), R('o2', 1, 'Ankleide', 'abstell', 0, 3.4, 3.6, 1.6), R('o3', 1, 'Flur', 'flur', 3.6, 0, 2, 5), R('o4', 1, 'Kind 1', 'kind', 5.6, 0, 5.4, 5), R('o5', 1, 'Schlafen', 'schlafen', 0, 5, 5.5, 5), R('o6', 1, 'Kind 2', 'kind', 5.5, 5, 5.5, 5)
  ]
});
// Räume des Haupthauses (ohne Räume in Nebengebäuden)
const HR = () => S.rooms.filter(r => !r.b);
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
  o.objects = (Array.isArray(s.objects) ? s.objects : s.objects === undefined && s.house ? [newObject('weg', o.house.x + o.house.w / 2, o.house.z / 2, { name: 'Hauszugang', w: 1.6, d: Math.max(.5, o.house.z) })] : []).slice(0, 300).filter(q => q && KINDS[q.k]).map(q => {
    const K = KINDS[q.k], b = newObject(q.k, 0, 0);
    const v = { id: ID(q.id) || b.id, k: q.k, name: STR(q.name, K.n, 60) || K.n, x: N(q.x, 5, -50, 400), z: N(q.z, 5, -50, 400), w: N(q.w, b.w, .3, 60), d: N(q.d, b.d, .3, 60), rot: N(q.rot, 0, -360, 360) };
    if (K.g === 'bau') Object.assign(v, { h: N(q.h, b.h, 1.8, 8), roof: ONE(q.roof, ['sattel', 'pult', 'flach'], b.roof), pitch: N(q.pitch, b.pitch, 2, 55), ridge: ONE(q.ridge, ['x', 'z'], 'x'), col: COL(q.col, b.col), roofCol: COL(q.roofCol, b.roofCol) });
    if (K.g === 'wasser') Object.assign(v, { depth: N(q.depth, b.depth, .2, 3.5), shape: ONE(q.shape, ['oval', 'rect'], b.shape) });
    if (K.g === 'flaeche') v.mat = SURFACES[q.mat] ? q.mat : b.mat;
    if (K.g === 'pflanze') v.h = N(q.h, b.h, .5, 30);
    if (K.can) v.conn = Object.fromEntries(K.can.map(m => [m, q.conn ? !!q.conn[m] : b.conn[m]]));
    return v;
  });
  const PT = p => Array.isArray(p) && p.length === 2 ? [N(p[0], 0, -50, 400), N(p[1], 0, -50, 400)] : null;
  o.fences = (Array.isArray(s.fences) ? s.fences : []).slice(0, 100).map(f => f && ({ id: ID(f.id) || uid('z'), t: FENCES[f.t] ? f.t : 'doppelstab', h: N(f.h, 1.4, .3, 4), closed: !!f.closed,
    pts: (Array.isArray(f.pts) ? f.pts : []).slice(0, 200).map(PT).filter(Boolean),
    gates: (Array.isArray(f.gates) ? f.gates : []).slice(0, 50).map(g => g && ({ s: Math.round(N(g.s, 0, 0, 199)), pos: N(g.pos, 0, 0, 500), w: N(g.w, 1, .5, 8), k: GATES[g.k] ? g.k : 'tuer' })).filter(Boolean) })).filter(f => f && f.pts.length >= 2);
  const bIds = new Set(o.objects.filter(q => KINDS[q.k].rooms).map(q => q.id));
  o.rooms = (Array.isArray(s.rooms) ? s.rooms : []).slice(0, 400).map(r => r && ({ id: ID(r.id) || uid('r'), f: Math.round(N(r.f, 0, -1, 2)), ...(bIds.has(r.b) ? { b: r.b, f: 0 } : {}), name: STR(r.name, 'Raum', 60) || 'Raum', type: TYPES[r.type] ? r.type : 'wohnen', x: N(r.x, 0, -5, 60), z: N(r.z, 0, -5, 60), w: N(r.w, 3, .25, 60), d: N(r.d, 3, .25, 60) })).filter(Boolean);
  o.assets = {};
  for (const [k, a] of Object.entries(s.assets && typeof s.assets === 'object' ? s.assets : {})) {
    const data = IMG(a?.data); if (!ID(k) || !data) continue;
    o.assets[k] = { name: STR(a.name, 'Bild', 120), data, thumb: IMG(a.thumb) || data, w: N(a.w, 1, 1, 20000), h: N(a.h, 1, 1, 20000), ...(a.ptW ? { ptW: N(a.ptW, 0, 1, 50000) } : {}) };
  }
  o.underlays = (Array.isArray(s.underlays) ? s.underlays : []).filter(u => u && o.assets[u.asset]).map(u => ({ id: ID(u.id) || uid('u'), asset: u.asset, f: u.f === 'site' ? 'site' : Math.round(N(u.f, 0, -1, 2)),
    x: N(u.x, 0), z: N(u.z, 0), w: N(u.w, 10, .1, 2000), rot: N(u.rot, 0, -180, 180), op: N(u.op, .65, .05, 1), on: u.on !== false }));
  o.photos = (Array.isArray(s.photos) ? s.photos : []).filter(p => p && o.assets[p.asset]).map(p => ({ id: ID(p.id) || uid('p'), asset: p.asset, room: ID(p.room), obj: ID(p.obj), m: MED[p.m] ? p.m : null,
    note: STR(p.note, '', 2000), date: typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : '' }));
  return o;
}

/* ---------- Zustand, Speichern ---------- */
let S, filePath = null, dirty = false;
const ui = { mode: 'aussen', f: 0, site: false, tool: 'select', axis: 'x', s: null, detail: true, labels: true, soilT: false, sel: null, cut: 1.25, phFilter: 'all', layers: Object.fromEntries(Object.keys(MED).map(k => [k, true])) };
const LS = 'hausplaner.v1';
try { Object.assign(ui, JSON.parse(localStorage.getItem(LS + '.ui')) || {}); } catch (e) { /* ohne gespeicherte Ansicht */ }
ui.tool = 'select'; ui.sel = null;
for (const k of Object.keys(MED)) if (typeof ui.layers[k] !== 'boolean') ui.layers[k] = true;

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
const houseRoof = () => { const h = H(); return { w: h.w, d: h.d, roof: h.roof, pitch: h.pitch, ridge: h.ridge, base: hTop(), ov: OV }; };
const roofY = (lx, lz) => roofG(houseRoof(), lx, lz);
function openings(side, f) {
  const h = H(); if (f < 0) return [];
  const len = (side === 'front' || side === 'back') ? h.w : h.d, top = fH(f) - SL - .3;
  const n = Math.max(1, Math.floor(len / 3.2)); let ops = [];
  for (let i = 0; i < n; i++) { const c = (i + .5) * len / n; ops.push({ a: c - .62, b: c + .62, y0: .9, y1: Math.min(2.2, top) }); }
  if (side === 'front' && f === 0) {
    const fl = HR().find(r => r.f === 0 && r.type === 'flur'); const dc = clamp(fl ? fl.x + fl.w / 2 : len / 2, 1, len - 1);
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
  const rooms = f => HR().filter(r => r.f === f);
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
  // Warmwasser vom Speicher bzw. der Therme über den Schacht zu allen Entnahmestellen
  const yWw = f => fy(f) + .42, wx = sx + .22, wz = sz - .1;
  if (wetF.length) {
    const hiW = Math.max(yF + 2.15, ...wetF.map(yWw)), loW = Math.min(yF + 2.15, ...wetF.map(yWw));
    rts.push({ m: 'warmwasser', scope: 'int', name: 'Warmwasser vom Speicher', pts: [[hX + .15, yF + 1.6, hZ], [hX + .15, yF + 2.15, hZ], [wx, yF + 2.15, hZ], [wx, yF + 2.15, wz]] });
    rts.push({ m: 'warmwasser', scope: 'int', name: 'Warmwasser-Steigleitung', pts: [[wx, loW, wz], [wx, hiW, wz]] });
    fl.forEach(f => rooms(f).filter(r => WET.has(r.type)).forEach(r => { const [x, z] = rc(r), y = yWw(f); rts.push({ m: 'warmwasser', scope: 'int', name: 'Warmwasser ' + r.name, pts: [[wx, y, wz], [x + .15, y, wz], [x + .15, y, z], [x + .15, y + .5, z]] }); }));
  }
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
  // Leitungen zu Nebengebäuden, Teich und Pool
  const site = siteRoutes({ dev, yF, cel, exA, zs, y3, s });
  rts.push(...site.rts); items.push(...site.items);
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
  HR().forEach(r => { if (!fl.includes(r.f)) return; if (r.x < -.01 || r.z < -.01 || r.x + r.w > h.w + .01 || r.z + r.d > h.d + .01) checks.push(['warn', `Raum „${r.name}“ (${fname(r.f)}) liegt außerhalb der Außenwände.`]); });
  fl.forEach(f => { const rs = rooms(f); for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a.x < b.x + b.w - .05 && b.x < a.x + a.w - .05 && a.z < b.z + b.d - .05 && b.z < a.z + a.d - .05) checks.push(['warn', `„${a.name}“ und „${b.name}“ (${fname(f)}) überlappen sich.`]); } });
  const orphan = HR().filter(r => !fl.includes(r.f)).length; if (orphan) checks.push(['info', `${orphan} Räume liegen in Geschossen, die das Haus gerade nicht hat (werden ausgeblendet).`]);
  checks.push(...site.checks, ...siteChecks(S, fmt));
  return { rts, items, checks, ex, exA, zs };
}

// Leitungen vom Haus zu Nebengebäuden, Teich und Pool sowie Abwasser zum Revisionsschacht.
// Die Gräben laufen rechtwinklig und um das Haus herum; Tiefen wie bei den Hausanschlüssen.
function siteRoutes({ dev, yF, cel, exA, zs, y3, s }) {
  const h = H(), c = C(), rts = [], items = [], checks = [], hr = houseRect(h);
  const DEPTH = { strom: c.depth.strom, telekom: c.depth.telekom, wasser: Math.max(c.depth.wasser, c.frost) };
  const OFF = { strom: -.3, telekom: -.12, wasser: .12, abwasser: .32 };
  const DEVN = { strom: 'Unterverteilung', telekom: 'Netzwerkdose', wasser: 'Wasseranschluss' };
  const yAbw0 = -Math.max(.8, c.frost);
  for (const o of S.objects) {
    const K = KINDS[o.k]; if (!o.conn || !Object.values(o.conn).some(Boolean)) continue;
    const bld = K.g === 'bau', fo = bld ? floorY(o) : 0;
    const oe = edgePoint(o, h.x + h.w / 2, h.z + h.d / 2);
    const out = (p, k = 0) => [p[0] + oe.n[0] * (.45 + k), p[1] + oe.n[1] * (.45 + k)];
    const Q = out(oe.p), Qi = [oe.p[0] - oe.n[0] * .4, oe.p[1] - oe.n[1] * .4];
    const he = edgePoint(hr, Q[0], Q[1]), E = he.p, n = he.n;
    const P0 = [E[0] + n[0] * .5, E[1] + n[1] * .5], Ei = [E[0] - n[0] * .3, E[1] - n[1] * .3];
    const L = (lx, lz) => o2w(o, lx - o.w / 2, lz - o.d / 2);
    const qiL = [oe.local[0] - oe.ln[0] * .4 + o.w / 2, oe.local[1] - oe.ln[1] * .4 + o.d / 2];
    const lPath = (a, b, y) => [a, [b[0], a[1]], b].map(p => { const w = L(...p); return [w[0], y, w[1]]; });
    const oRooms = S.rooms.filter(q => q.b === o.id), devPos = bld ? Qi : out(oe.p, .6);
    if (!bld) items.push({ m: 'strom', f: 0, t: 'box', lab: o.k === 'teich' ? 'Teichpumpe + Filter' : 'Pooltechnik (Pumpe, Filter)', pos: [devPos[0], .3, devPos[1]], size: [.6, .6, .6], col: '#7f8a93', out: 1 });
    for (const m of ['strom', 'telekom', 'wasser']) {
      if (!o.conn[m] || !dev[m]) continue;
      const d = DEPTH[m], k = OFF[m], sh = p => [p[0] + k, -d, p[1] + k], D = dev[m];
      const yI = cel ? yF + 2.25 : -d, inner = [D, [D[0], yI, D[2]], [Ei[0] + k, yI, D[2]], [Ei[0] + k, yI, Ei[1] + k], ...(cel ? [[Ei[0] + k, -d, Ei[1] + k]] : [])];
      const trench = routeAround(h, P0, Q).map(sh);
      const end = bld ? [sh(oe.p), sh(Qi), [Qi[0] + k, fo + (m === 'strom' ? 1.4 : m === 'telekom' ? .4 : .6), Qi[1] + k]] : [[devPos[0] + k, -d, devPos[1] + k], [devPos[0] + k, .2, devPos[1] + k]];
      rts.push({ m, scope: 'site', name: `${MED[m].n} → ${o.name}`, pts: [...inner, ...trench, ...end], depth: d });
      if (bld) items.push({ m, f: 0, t: 'box', lab: `${m === 'strom' && /garage/.test(o.k) ? 'Unterverteilung + Wallbox' : DEVN[m]} ${o.name}`, pos: [Qi[0] + k, fo + (m === 'strom' ? 1.4 : m === 'telekom' ? .4 : .6), Qi[1] + k], size: [.4, .5, .14], col: MED[m].c, small: 1 });
      // Verteilung in die Räume des Nebengebäudes
      if (bld && oRooms.length) {
        const yy = m === 'strom' ? fo + o.h - .15 : fo + .35;
        oRooms.filter(q => m === 'strom' || (m === 'wasser' && WET.has(q.type))).forEach(q => {
          rts.push({ m, scope: 'site', name: `${MED[m].n} ${q.name} (${o.name})`, pts: lPath(qiL, [q.x + q.w / 2, q.z + q.d / 2], yy) });
        });
      }
    }
    if (bld && o.conn.wasser && o.conn.strom && oRooms.some(q => WET.has(q.type))) {
      const dh = [qiL[0] + .45, qiL[1]], [dx2, dz2] = L(...dh);
      items.push({ m: 'warmwasser', f: 0, t: 'box', lab: `Durchlauferhitzer ${o.name}`, pos: [dx2, fo + 1.2, dz2], size: [.3, .45, .15], col: MED.warmwasser.c, small: 1 });
      oRooms.filter(q => WET.has(q.type)).forEach(q => rts.push({ m: 'warmwasser', scope: 'site', name: `Warmwasser ${q.name} (${o.name})`, pts: lPath(dh, [q.x + q.w / 2 + .15, q.z + q.d / 2], fo + .42) }));
    }
    if (o.conn.abwasser) {
      const k = OFF.abwasser, wet = oRooms.filter(q => WET.has(q.type));
      const exitIn = [Qi[0] + k, Qi[1] + k], exitOut = [Q[0] + k, Q[1] + k];
      if (bld) {
        (wet.length ? wet : [null]).forEach(q => {
          const src = q ? [q.x + q.w / 2, q.z + q.d / 2] : [qiL[0], qiL[1]];
          if (q) rts.push({ m: 'abwasser', scope: 'site', name: `Abwasser ${q.name} (${o.name})`, pts: lPath(src, [qiL[0] + k, qiL[1] + k], fo + .06) });
        });
        if (!wet.length) items.push({ m: 'abwasser', f: 0, t: 'box', lab: `Ausguss ${o.name}`, pos: [exitIn[0], fo + .5, exitIn[1]], size: [.4, .3, .3], col: MED.abwasser.c, small: 1 });
      }
      const T0 = [exA + .6, zs], route = routeAround(h, exitOut, T0), len = pathLen(route);
      let acc = 0; const pts3 = route.map((p, i) => { if (i) acc += Math.hypot(p[0] - route[i - 1][0], p[1] - route[i - 1][1]); return [p[0], yAbw0 - s * acc, p[1]]; });
      const yEnd = yAbw0 - s * len, start = bld ? [[exitIn[0], fo + .06, exitIn[1]], [exitIn[0], yAbw0, exitIn[1]]] : [[exitOut[0], -.3, exitOut[1]]];
      rts.push({ m: 'abwasser', scope: 'site', name: `Abwasserleitung ${o.name} → Revisionsschacht`, pts: [...start, ...pts3, [exA, Math.max(yEnd, y3), zs]], slope: s });
      if (yEnd < y3 - .1) checks.push(['warn', `Abwasser von „${o.name}“: Bei ${fmt(s * 100, 1)} % Gefälle käme die Leitung nach ${fmt(len, 1)} m mit ${fmt(-yEnd)} m Tiefe tiefer an als der Revisionsschacht (${fmt(-y3)} m). Eigene Hebeanlage oder Pumpe einplanen, oder näher ans Haus rücken.`]);
      else checks.push(['ok', `Abwasser von „${o.name}“: Freigefälle zum Revisionsschacht möglich (${fmt(len, 1)} m Leitung, ${fmt(s * 100, 1)} %).`]);
    }
    if (o.k === 'gaestehaus' && oRooms.some(q => HEAT.has(q.type))) checks.push(['info', `„${o.name}“: Die Heizung des Nebengebäudes ist nicht mitgeplant (z. B. eigene Wärmepumpe, Klimagerät oder Nahwärmeleitung vom Haupthaus).`]);
  }
  return { rts, items, checks };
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

// Dach für ein Gebäude: q = { w, d, roof, pitch, ridge, base, ov }, Wand- und Dachfarbe, Wanddicke tw.
// Liefert eine Gruppe in Koordinaten ab der linken vorderen Ecke (0..w, 0..d).
function roofGroup(q, wallCol, roofCol, tw) {
  const g = new THREE.Group(), p = q.pitch * Math.PI / 180, t = Math.tan(p), b = q.base, L = q.ridge === 'x' ? q.w : q.d, Sp = q.ridge === 'x' ? q.d : q.w, m = mat(roofCol), wm = mat(wallCol), ov = q.ov, T = tw;
  const OV = ov;
  const mk = (geo, mm, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.castShadow = o.receiveShadow = true; g.add(o); };
  const gable = pts => { const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(q => s.lineTo(...q)); const geo = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false }); mk(geo, wm, T, b, 0, 0, -Math.PI / 2); mk(geo.clone(), wm, L, b, 0, 0, -Math.PI / 2); };
  if (q.roof === 'sattel') {
    const half = Sp / 2 + OV, len = half / Math.cos(p), yc = b + (-OV * t + Sp / 2 * t) / 2 + .12;
    mk(new THREE.BoxGeometry(L + 2 * OV, .22, len), m, L / 2, yc, (-OV + Sp / 2) / 2, -p); mk(new THREE.BoxGeometry(L + 2 * OV, .22, len), m, L / 2, yc, (Sp / 2 + Sp + OV) / 2, p);
    gable([[0, 0], [Sp, 0], [Sp / 2, Sp / 2 * t]]);
  } else if (q.roof === 'pult') { const len = (Sp + 2 * OV) / Math.cos(p); mk(new THREE.BoxGeometry(L + 2 * OV, .22, len), m, L / 2, b + Sp / 2 * t + .12, Sp / 2, -p); gable([[0, 0], [Sp, 0], [Sp, Sp * t]]); }
  else {
    mk(new THREE.BoxGeometry(L, .3, Sp), mat(roofCol), L / 2, b + .15, Sp / 2); const a = Math.min(.25, tw), ah = tw < .2 ? .12 : .5, y = b + .3 + ah / 2;
    mk(new THREE.BoxGeometry(L, ah, a), wm, L / 2, y, a / 2); mk(new THREE.BoxGeometry(L, ah, a), wm, L / 2, y, Sp - a / 2); mk(new THREE.BoxGeometry(a, ah, Sp), wm, a / 2, y, Sp / 2); mk(new THREE.BoxGeometry(a, ah, Sp), wm, L - a / 2, y, Sp / 2);
  }
  if (q.ridge === 'x') return g;
  const w = new THREE.Group(); g.rotation.y = Math.PI / 2; g.position.set(0, 0, q.d); w.add(g); return w;
}
function buildRoof() {
  const h = H(), g = roofGroup(houseRoof(), h.color, h.roofColor, T); g.position.set(h.x, 0, h.z); add(g, { roof: 1 });
}

const isCut = () => ui.mode === 'innen' || (ui.mode === 'grundriss' && !ui.site);

/* ---------- Fluss-Ansicht: leuchtende Teilchen laufen in Flussrichtung durch die Leitungen ---------- */
// v: Geschwindigkeit in m/s (nur zur Anschauung), gap: Abstand der Teilchen in m
const FLOW = {
  strom: { c: '#ffe14d', v: 3.2, gap: .7 }, telekom: { c: '#7cf29a', v: 3.2, gap: 1.1 }, wasser: { c: '#4fb2ff', v: 1.1, gap: .55 }, warmwasser: { c: '#ff4a3d', v: 1.1, gap: .55 },
  heizung: { c: '#ffa24a', v: .55, gap: .8 }, gas: { c: '#c79bff', v: .9, gap: .9 }, abwasser: { c: '#c48a52', v: .5, gap: .9 }, regen: { c: '#9fd0ea', v: .7, gap: .9 }
};
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let flowPaths = {}, flowMeshes = {};
function buildFlow() {
  flowPaths = {}; flowMeshes = {};
  if (!ui.flow || !model) return;
  for (const rt of model.rts) {
    if (!FLOW[rt.m]) continue;
    let pts = rt.pts.map(p => new THREE.Vector3(...p)); if (/Fallleitung/.test(rt.name)) pts.reverse();
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    if (cum.at(-1) < .05) continue;
    (flowPaths[rt.m] ||= []).push({ pts, cum, len: cum.at(-1), r: Math.max(.045, (rt.r || (rt.fbh ? .014 : MED[rt.m].r)) * 1.5), main: rt.scope === 'main' });
  }
  for (const m in flowPaths) {
    const F = FLOW[m], n = flowPaths[m].reduce((a, p) => a + Math.ceil(p.len / F.gap) + 1, 0);
    const im = new THREE.InstancedMesh(sphG, new THREE.MeshBasicMaterial({ color: F.c, toneMapped: false }), n);
    im.frustumCulled = false; im.userData.ownMat = 1; flowMeshes[m] = add(im, { m, flow: 1 });
  }
  stepFlow(reduceMotion ? 0 : clock.elapsedTime);
}
const _fp = new THREE.Vector3(), _fq = new THREE.Quaternion(), _fs = new THREE.Vector3();
function stepFlow(t) {
  for (const m in flowMeshes) {
    const F = FLOW[m], im = flowMeshes[m]; let i = 0;
    for (const p of flowPaths[m]) {
      const v = p.main ? F.v * .4 : F.v; let seg = 1;
      for (let d = (t * v) % F.gap; d < p.len; d += F.gap) {
        while (seg < p.cum.length - 1 && p.cum[seg] < d) seg++;
        const a = p.pts[seg - 1], b = p.pts[seg], L = p.cum[seg] - p.cum[seg - 1] || 1;
        _fp.lerpVectors(a, b, (d - p.cum[seg - 1]) / L); _fs.setScalar(p.r);
        im.setMatrixAt(i++, _m4.compose(_fp, _fq, _fs));
      }
    }
    im.count = i; im.instanceMatrix.needsUpdate = true;
  }
}

/* ---------- Außenanlagen in 3D ---------- */
const RAD = Math.PI / 180;
function gbox(g, w, h, d, c, x, y, z, m) { const o = new THREE.Mesh(boxG, m || mat(c)); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
const placed = (o, ud) => { const g = new THREE.Group(); g.position.set(o.x, 0, o.z); g.rotation.y = -o.rot * RAD; return add(g, ud); };
let objPick = [];
function buildBuilding(o, cut) {
  const K = KINDS[o.k], fo = floorY(o), H0 = o.h, t = o.k === 'gaestehaus' ? .3 : .18, w = o.w, d = o.d, ud = { obj: o.id, f: 0 };
  const g = placed(o, ud), gr = placed(o, { roof: 1, obj: o.id });
  gbox(g, w + .1, fo, d + .1, '#a3a29d', 0, fo / 2, 0);
  if (K.open) {
    const xs = [-w / 2 + .1, w / 2 - .1], zs = d > 4 ? [-d / 2 + .1, 0, d / 2 - .1] : [-d / 2 + .1, d / 2 - .1];
    xs.forEach(x => zs.forEach(z => gbox(g, .12, H0, .12, o.col, x, fo + H0 / 2, z)));
    gbox(gr, w + .3, .16, d + .3, o.roofCol, 0, fo + H0 + .08, 0);
  } else {
    const Hw = cut && ui.f === 0 ? Math.min(H0, ui.cut) : H0, wc = mat(o.col);
    gbox(g, w, Hw, t, o.col, 0, fo + Hw / 2, -d / 2 + t / 2, wc); gbox(g, w, Hw, t, o.col, 0, fo + Hw / 2, d / 2 - t / 2, wc);
    gbox(g, t, Hw, d - 2 * t, o.col, -w / 2 + t / 2, fo + Hw / 2, 0, wc); gbox(g, t, Hw, d - 2 * t, o.col, w / 2 - t / 2, fo + Hw / 2, 0, wc);
    const front = -d / 2 - .02, glass = mat('#9cc3dc', { transparent: true, opacity: .55, roughness: .1 });
    if (K.door === 'tor') gbox(g, Math.min(w - .5, 2.5), Math.min(2.1, H0 - .2), .05, '#c9ced3', 0, fo + Math.min(2.1, H0 - .2) / 2, front);
    if (K.door === 'tor2') [-1, 1].forEach(sx => gbox(g, Math.min(w / 2 - .4, 2.5), Math.min(2.1, H0 - .2), .05, '#c9ced3', sx * w / 4, fo + 1.05, front));
    if (K.door === 'tuer') gbox(g, Math.min(1, w - .4), Math.min(2, H0 - .1), .05, '#5b4636', w > 3 ? -w / 4 : 0, fo + Math.min(2, H0 - .1) / 2, front);
    if (K.win) {
      const nw = Math.max(1, Math.floor(w / 2.6));
      for (let i = 0; i < nw; i++) gbox(g, 1, 1.1, .05, '', -w / 2 + (i + .5) * w / nw, fo + 1.45, d / 2 + .02, glass);
      if (w > 3) gbox(g, .9, 1.1, .05, '', w / 4, fo + 1.45, front, glass);
      if (d > 3) [-1, 1].forEach(sx => gbox(g, .05, 1.1, .9, '', sx * (w / 2 + .02), fo + 1.45, 0, glass));
    }
    const rg = roofGroup(objRoof(o), o.col, o.roofCol, t); rg.position.set(-w / 2, 0, -d / 2); gr.add(rg);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
  // Räume im Nebengebäude
  S.rooms.filter(q => q.b === o.id).forEach(q => {
    const on = ui.sel === q.id, ty = TYPES[q.type] || TYPES.wohnen, lx = q.x - w / 2 + q.w / 2, lz = q.z - d / 2 + q.d / 2;
    const tile = gbox(g, Math.max(.05, q.w - .02), .03, Math.max(.05, q.d - .02), on ? '#ffb28f' : ty[1], lx, fo + .015, lz); tile.userData = { room: q.id }; pickables.push(tile);
    const Hi = cut && ui.f === 0 ? Math.min(H0, ui.cut) : H0, wcol = on ? '#ff5a1f' : '#f3f1ed', e = .05;
    [[q.x, q.z, q.x + q.w, q.z], [q.x, q.z + q.d, q.x + q.w, q.z + q.d], [q.x, q.z, q.x, q.z + q.d], [q.x + q.w, q.z, q.x + q.w, q.z + q.d]].forEach(([a, b, c2, d2]) => {
      const hor = b === d2; if (hor && (b < e || b > d - e)) return; if (!hor && (a < e || a > w - e)) return;
      if (hor) gbox(g, c2 - a, Hi, TI, wcol, (a + c2) / 2 - w / 2, fo + Hi / 2, b - d / 2); else gbox(g, TI, Hi, d2 - b, wcol, a - w / 2, fo + Hi / 2, (b + d2) / 2 - d / 2);
    });
    const [X, Z] = o2w(o, lx, lz);
    label([q.name, fmt(q.w * q.d, 1) + ' m²'], [X, fo + .1, Z], 'room', { kind: 'room', f: 0 });
  });
}
function buildWater(o) {
  const g = placed(o, { obj: o.id, water: 1 }), w = o.w, d = o.d, D = o.depth, pool = o.k === 'pool';
  const water = new THREE.MeshStandardMaterial({ color: pool ? '#3fa9d6' : '#3f7fa6', transparent: true, opacity: .82, roughness: .12 });
  if (o.shape === 'oval') {
    const top = new THREE.Mesh(new THREE.CircleGeometry(1, 48), water); top.rotation.x = -Math.PI / 2; top.scale.set(w / 2, d / 2, 1); top.position.y = .03; top.userData = { ownMat: 1 }; g.add(top);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#2b3a33')); bowl.scale.set(w / 2, D, d / 2); g.add(bowl);
    const rim = new THREE.Mesh(new THREE.RingGeometry(.94, 1.1, 48), mat('#9c978d')); rim.rotation.x = -Math.PI / 2; rim.scale.set(w / 2, d / 2, 1); rim.position.y = .045; g.add(rim);
  } else {
    const wt = mat(pool ? '#a9dcec' : '#2b3a33');
    gbox(g, w, .1, d, '', 0, -D - .05, 0, wt); [[w, d / 2], [w, -d / 2]].forEach(([L, z]) => gbox(g, L, D, .1, '', 0, -D / 2, z, wt)); [[-w / 2], [w / 2]].forEach(([x]) => gbox(g, .1, D, d, '', x, -D / 2, 0, wt));
    const top = gbox(g, w - .1, .02, d - .1, '', 0, pool ? -.12 : .02, 0, water); top.userData = { ownMat: 1 };
    const cp = pool ? '#eeeae2' : '#9c978d'; gbox(g, w + .6, .06, .3, cp, 0, .03, -d / 2 - .15); gbox(g, w + .6, .06, .3, cp, 0, .03, d / 2 + .15); gbox(g, .3, .06, d, cp, -w / 2 - .15, .03, 0); gbox(g, .3, .06, d, cp, w / 2 + .15, .03, 0);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function buildSurface(o) {
  const g = placed(o, { obj: o.id, flat: 1 }), sf = SURFACES[o.mat] || SURFACES.pflaster;
  gbox(g, o.w, .06, o.d, sf[1], 0, .03, 0);
  if (o.mat === 'holz') for (let x = -o.w / 2 + .3; x < o.w / 2; x += .6) gbox(g, .02, .065, o.d, '#8e6743', x, .031, 0);
  if (o.mat === 'beet') { let sd = [...o.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0) >>> 0, 7); const rnd = () => (sd = (sd * 1103515245 + 12345) >>> 0) / 4294967296;
    const nB = Math.max(2, Math.round(o.w * o.d / 1.2)); for (let i = 0; i < nB; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.28 + rnd() * .15, 0), mat(rnd() > .5 ? '#5f8f45' : '#7aa457', { flatShading: true })); b.position.set((rnd() - .5) * (o.w - .4), .3, (rnd() - .5) * (o.d - .4)); g.add(b); } }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function buildTree(o) {
  const g = placed(o, { obj: o.id, tree: 1 }), trunk = o.h * .45;
  gbox(g, .28, trunk, .28, '#6b4a2f', 0, trunk / 2, 0);
  const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat('#5d8a45', { flatShading: true })); cr.scale.set(o.w / 2, Math.max(1, (o.h - trunk) / 2 + .3), o.d / 2); cr.position.y = trunk + Math.max(1, (o.h - trunk) / 2); cr.castShadow = true; g.add(cr);
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function buildFence(f) {
  const F = FENCES[f.t], m = mat(F.col, F.op < 1 ? { transparent: true, opacity: F.op } : {}), post = mat('#3a3f44');
  for (const sg of fenceSegs(f)) {
    const g = new THREE.Group(); g.position.set(sg.a[0], 0, sg.a[1]); g.rotation.y = -Math.atan2(sg.dir[1], sg.dir[0]); add(g, { fence: f.id });
    for (const [a, b, kind, gate] of sg.pieces) {
      const L = b - a, mid = (a + b) / 2;
      if (kind === 'zaun') {
        gbox(g, L, f.h, F.t, '', mid, f.h / 2, 0, m);
        if (['doppelstab', 'holz', 'maschendraht'].includes(f.t)) for (let x = a; x <= b + .01; x += Math.max(.5, L / Math.ceil(L / 2.5))) gbox(g, .06, f.h + .06, .06, '', x, (f.h + .06) / 2, 0, post);
      } else {
        const gh = Math.min(f.h, 1.8); gbox(g, L - .08, gh, .05, '#3b4650', mid, gh / 2 + .03, 0);
        [a, b].forEach(x => gbox(g, .12, Math.max(gh, 1.2) + .1, .12, '', x, (Math.max(gh, 1.2) + .1) / 2, 0, post));
      }
    }
    g.traverse(o => { if (o.isMesh) { o.userData.fence = f.id; objPick.push(o); } });
  }
}
function buildSite() {
  objPick = []; const cut = isCut();
  for (const o of S.objects) {
    const G = KINDS[o.k].g;
    if (G === 'bau') buildBuilding(o, cut); else if (G === 'wasser') buildWater(o); else if (G === 'flaeche') buildSurface(o); else buildTree(o);
    const top = G === 'bau' ? floorY(o) + o.h + .6 : G === 'pflanze' ? o.h + .3 : .5;
    label(o.name, [o.x, top, o.z], '', { kind: 'obj' }, '#ff6a2b');
  }
  for (const f of S.fences) buildFence(f);
  // Auswahl hervorheben
  const so = S.objects.find(o => o.id === ui.selObj), sf = S.fences.find(f => f.id === ui.selObj);
  const lineAt = (pts, y) => add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], y, p[1]))), new THREE.LineBasicMaterial({ color: '#ff5a1f', depthTest: false })), { selx: 1 });
  if (so) { const c = corners(so); lineAt([...c, c[0]], .15).renderOrder = 5; }
  if (sf) { lineAt(sf.closed ? [...sf.pts, sf.pts[0]] : sf.pts, .15).renderOrder = 5; sf.pts.forEach(p => { const mk = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: '#ff5a1f' })); mk.position.set(p[0], .2, p[1]); mk.scale.setScalar(.22); add(mk, { selx: 1 }); }); }
}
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
  const lp = [[0, 0], [P.w, 0], [P.w, P.d], [0, P.d], [0, 0]].map(([x, z]) => new THREE.Vector3(x, .09, z));
  add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: '#ffffff' })), { deco: 1 });
  for (const [x, z] of [[0, 0], [P.w, 0], [P.w, P.d], [0, P.d]]) box(.12, .5, .12, '#f4f4f4', x, .25, z, { deco: 1 });
  label('Grundstücksgrenze', [0, .6, P.d / 2], '', { kind: 'info' }, '#ffffff');
  buildSite();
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
    HR().filter(r => r.f === f).forEach(r => {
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
  for (const m in pipeMats) { const pm = pipeMats[m], on = !!ui.flow; if (pm.transparent !== on) { pm.transparent = on; pm.opacity = on ? .4 : 1; pm.needsUpdate = true; } }
  buildFlow();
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
      if (md === 'grundriss' && ui.site && u.kind !== 'info' && u.kind !== 'obj') v = false;
      if (u.kind === 'obj') v = v && md === 'grundriss' && ui.site;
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
  siteselect: 'Ziehen: Haus, Gebäude, Fläche oder Zaun verschieben · Kante rechts/hinten: Größe · R: drehen · Entf: löschen',
  fence: 'Punkte anklicken · Doppelklick oder Enter: fertig · Klick auf ersten Punkt: geschlossen · Esc: abbrechen',
  gate: 'Auf einen Zaun klicken, um dort ein Tor zu setzen',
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
    if (m === 'innen') { const b = curBld(), tx = b ? b.x : cx, tz = b ? b.z : cz, z0 = b ? b.z - b.d / 2 : h.z; pcam.position.copy(Wv(tx - 6, fy(fi) + 14, z0 - 9)); ctl.target.copy(Wv(tx, fy(fi), tz)); }
    if (m === 'schnitt') { const ty = (hTop() - 3) / 2, d = Math.max(26, (h.z + h.d - STREET0) * 1.25); if (ui.axis === 'x') { pcam.position.copy(Wv(s + d, ty + 2, (STREET0 + h.z + h.d) / 2)); ctl.target.copy(Wv(s, ty, (STREET0 + h.z + h.d) / 2)); } else { pcam.position.copy(Wv(cx, ty + 2, s - d)); ctl.target.copy(Wv(cx, ty, s)); } }
    if (m === 'begehen') { walk.pos.copy(Wv(cx, fy(fi) + 1.65, cz)); walk.yaw = 0; walk.pitch = 0; }
  }
  ctl.maxPolarAngle = m === 'schnitt' || m === 'begehen' ? Math.PI * .9 : Math.PI * .495;
  $('#walk').style.display = m === 'begehen' ? 'grid' : 'none';
  renderFloors(); renderTools(); build(); resize(); save();
}
function setHint() { $('#hint').textContent = ui.mode === 'grundriss' ? TOOLHINT[(ui.site && (ui.tool === 'select' || ui.tool === 'draw') ? 'site' : '') + ui.tool] || '' : HINTS[ui.mode]; }
const curBld = () => ui.bld && S.objects.find(o => o.id === ui.bld && KINDS[o.k].rooms);

function resize() {
  const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h); lab.setSize(w, h); pcam.aspect = w / h; pcam.updateProjectionMatrix(); invalidate();
  const hh = H(), P = S.plot, a = w / h;
  const b = !ui.site && curBld();
  const sz = ui.site ? Math.max(P.w, P.d + 9) / 2 + 2 : b ? Math.max(b.w, b.d) / 2 + 1.5 : Math.max(hh.w, hh.d) / 2 + 1.5;
  let hw = sz * a, hv = sz; if (a < 1) { hw = sz; hv = sz / a; }
  Object.assign(ocam, { left: -hw, right: hw, top: hv, bottom: -hv }); ocam.updateProjectionMatrix();
  const cx = ui.site ? P.w / 2 : b ? b.x : hh.x + hh.w / 2, cz = ui.site ? (P.d - 9) / 2 : b ? b.z : hh.z + hh.d / 2, y = ui.site ? 0 : fy(ui.f);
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
  if (ui.flow && !reduceMotion && !document.hidden && Object.keys(flowMeshes).length) { stepFlow(clock.elapsedTime); needRender = true; }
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
let drag = null, down = null, raf = 0, calib = [], draft = null, hover = null;
const rebuildSoon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; build(); }); };

function drawFx() {
  fx.traverse(o => { o.material?.dispose(); if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose(); });
  fx.clear(); invalidate(); const y = planeY() + .05;
  calib.forEach(p => { const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: '#ff5a1f' })); m.position.set(p.x, y, p.z); m.scale.setScalar(.12 * Math.max(1, (ocam.right - ocam.left) / 20)); fx.add(m); });
  if (calib.length === 2) fx.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(calib.map(p => new THREE.Vector3(p.x, y, p.z))), new THREE.LineBasicMaterial({ color: '#ff5a1f' })));
  if (draft) {
    const pts = [...draft.pts, ...(hover ? [hover] : [])];
    if (pts.length > 1) fx.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], .25, p[1]))), new THREE.LineBasicMaterial({ color: '#ff5a1f', depthTest: false })));
    draft.pts.forEach((p, i) => { const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: i ? '#ff5a1f' : '#ffffff' })); m.position.set(p[0], .25, p[1]); m.scale.setScalar(.18); fx.add(m); });
  }
}
// Bearbeitungsraum im Grundriss: Haupthaus (Geschoss ui.f) oder ein Nebengebäude mit Räumen
function space() {
  const o = curBld();
  if (o) return { b: o.id, f: 0, w: o.w, d: o.d, toL: (X, Z) => { const [lx, lz] = w2o(o, X, Z); return [lx + o.w / 2, lz + o.d / 2]; }, rooms: () => S.rooms.filter(r => r.b === o.id) };
  const h = H(); return { b: null, f: ui.f, w: h.w, d: h.d, toL: (X, Z) => [X - h.x, Z - h.z], rooms: () => HR().filter(r => r.f === ui.f) };
}
// Punkt im Lageplan einrasten: 25-cm-Raster, Grundstücksecken und -grenzen
function snapPt(g) {
  const P = S.plot; let x = snap(g.x), z = snap(g.z);
  if (Math.abs(g.x) < .4) x = 0; if (Math.abs(g.x - P.w) < .4) x = P.w; if (Math.abs(g.z) < .4) z = 0; if (Math.abs(g.z - P.d) < .4) z = P.d;
  return [x, z];
}
// Was liegt im Lageplan unter dem Mauszeiger?
function siteHit(g) {
  const h = H(), objs = [...S.objects].reverse(), order = ['bau', 'wasser', 'pflanze'];
  for (const grp of order) for (const o of objs.filter(q => KINDS[q.k].g === grp)) if (inside(o, g.x, g.z, .3)) {
    const [lx, lz] = w2o(o, g.x, g.z); let mode = 'move';
    if (grp !== 'pflanze') { const rx = Math.abs(lx - o.w / 2) < .35, rz = Math.abs(lz - o.d / 2) < .35; mode = rx && rz ? 'rxz' : rx ? 'rx' : rz ? 'rz' : 'move'; }
    return { o, mode };
  }
  let best = null;
  for (const f of S.fences) {
    const vi = f.pts.findIndex(p => Math.hypot(p[0] - g.x, p[1] - g.z) < .5);
    if (vi >= 0 && ui.selObj === f.id) return { f, vi };
    const ht = fenceHit(f, g.x, g.z); if (ht && ht.d < .35 && (!best || ht.d < best.d)) best = { f, vi: -1, d: ht.d };
  }
  if (best) return best;
  if (g.x >= h.x && g.x <= h.x + h.w && g.z >= h.z && g.z <= h.z + h.d) return { house: 1 };
  for (const o of objs.filter(q => KINDS[q.k].g === 'flaeche')) if (inside(o, g.x, g.z, .2)) {
    const [lx, lz] = w2o(o, g.x, g.z), rx = Math.abs(lx - o.w / 2) < .35, rz = Math.abs(lz - o.d / 2) < .35;
    return { o, mode: rx && rz ? 'rxz' : rx ? 'rx' : rz ? 'rz' : 'move' };
  }
  return null;
}
function finishFence(closed) {
  const pts = draft.pts.filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .05);
  draft = null; hover = null; drawFx();
  if (pts.length < 2) return;
  push(); const f = newFence(pts, ui.fenceType || 'doppelstab', { closed: closed && pts.length > 2 }); S.fences.push(f); ui.selObj = f.id; ui.tool = 'select';
  commit(); toast(`Zaun mit ${fmt(fenceLength(f), 1)} m angelegt.`);
}
async function addGateAt(g) {
  let best = null; for (const f of S.fences) { const ht = fenceHit(f, g.x, g.z); if (ht && (!best || ht.d < best.d)) best = { ...ht, f }; }
  if (!best || best.d > .8) return toast('Dort ist kein Zaun – bitte näher an den Zaun klicken.');
  const r = await ask('Tor setzen', `${Object.entries(GATES).map(([k, [n, w]], i) => `<label class="opt"><input type="radio" name="k" value="${k}" ${i ? '' : 'checked'}><span><b>${n}</b> · ${fmt(w)} m</span></label>`).join('')}<label class="f">Breite in m (leer = Standard)<input name="w" type="number" step="0.1" min="0.6" max="8"></label>`, [['Abbrechen', ''], ['Tor setzen', 'ok', 1]]);
  if (!r) return;
  const w = parseFloat(String(r.w).replace(',', '.')) || GATES[r.k][1];
  push(); best.f.gates.push({ s: best.s, pos: clamp(best.pos, w / 2, best.L - w / 2), w: Math.min(w, best.L), k: r.k }); ui.selObj = best.f.id; commit();
}
function pickAt(e) {
  toNdc(e); ray.setFromCamera(ndc, cam);
  const hit = ray.intersectObjects([...pickables, ...objPick].filter(p => { let o = p; while (o && o !== world) { if (!o.visible) return false; o = o.parent; } return true; }))[0];
  if (!hit) return null; let o = hit.object;
  if (o.userData.room) return { room: o.userData.room };
  if (o.userData.fence) return { fence: o.userData.fence };
  while (o && o !== world) { if (o.userData.obj) return { obj: o.userData.obj }; if (o.userData.fence) return { fence: o.userData.fence }; o = o.parent; }
  return null;
}
function selectObj(id, scroll = true) {
  ui.selObj = id; renderSite(); build();
  if (id && scroll) { $('#dSite').open = true; document.querySelector(`[data-oid="${id}"]`)?.scrollIntoView({ block: 'nearest' }); }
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
  else if (ui.site && tool === 'fence') {
    const p = snapPt(g);
    if (!draft) draft = { pts: [] };
    if (draft.pts.length > 2 && Math.hypot(p[0] - draft.pts[0][0], p[1] - draft.pts[0][1]) < .5) return finishFence(true);
    if (e.detail >= 2 && draft.pts.length >= 2) return finishFence(false);
    draft.pts.push(p); drawFx(); return;
  }
  else if (ui.site && tool === 'gate') { addGateAt(g); return; }
  else if (tool === 'draw') {
    push();
    if (ui.site) { drag = { house: 1, draw: 1, g }; }
    else { const sp = space(), [l0, m0] = sp.toL(g.x, g.z), lx = clamp(snap(l0), 0, sp.w), lz = clamp(snap(m0), 0, sp.d); const r = { id: uid('r'), f: sp.f, ...(sp.b ? { b: sp.b } : {}), name: 'Raum', type: 'wohnen', x: lx, z: lz, w: .25, d: .25 }; S.rooms.push(r); ui.sel = r.id; drag = { draw: 1, r, x0: lx, z0: lz, sp }; }
  } else if (ui.site) {
    const hit = siteHit(g);
    if (!hit) { if (ui.selObj) selectObj(null, false); return; }
    push();
    if (hit.house) drag = { house: 1, g, o: { x: h.x, z: h.z } };
    else if (hit.f) { drag = hit.vi >= 0 ? { fence: hit.f, vi: hit.vi } : { fence: hit.f, g, o: hit.f.pts.map(p => [...p]) }; if (ui.selObj !== hit.f.id) selectObj(hit.f.id); }
    else { drag = { obj: hit.o, mode: hit.mode, g, o0: { ...hit.o } }; if (ui.selObj !== hit.o.id) selectObj(hit.o.id); }
  } else {
    const sp = space(), [lx, lz] = sp.toL(g.x, g.z), rs = sp.rooms(); let hit = null, mode = 'move';
    for (const r of rs) { const nx = Math.abs(lx - (r.x + r.w)) < .3 && lz > r.z && lz < r.z + r.d, nz = Math.abs(lz - (r.z + r.d)) < .3 && lx > r.x && lx < r.x + r.w; if (nx || nz) { hit = r; mode = nx && nz ? 'rxz' : nx ? 'rx' : 'rz'; break; } }
    if (!hit) hit = rs.find(r => lx >= r.x && lx <= r.x + r.w && lz >= r.z && lz <= r.z + r.d);
    if (!hit) { ui.sel = null; renderRooms(); renderPhotos(); build(); return; }
    push(); ui.sel = hit.id; drag = { r: hit, mode, lx, lz, o: { ...hit }, sp }; renderRooms(); renderPhotos();
  }
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', e => {
  if (!drag) {
    if (draft && ui.mode === 'grundriss') { const g = groundAt(e); if (g) { hover = snapPt(g); drawFx(); } }
    return;
  }
  if (drag.walk) { walk.yaw = drag.yaw - (e.clientX - drag.x) * .005; walk.pitch = clamp(drag.pitch - (e.clientY - drag.y) * .005, -1.2, 1.2); return; }
  const g = groundAt(e); if (!g) return; const h = H(); drag.moved = true;
  if (drag.under) { drag.under.x = drag.o.x + g.x - drag.g.x; drag.under.z = drag.o.z + g.z - drag.g.z; }
  else if (drag.house && drag.draw) { const x0 = snap(Math.min(drag.g.x, g.x)), z0 = snap(Math.min(drag.g.z, g.z)); h.x = Math.max(0, x0); h.z = Math.max(0, z0); h.w = Math.max(4, snap(Math.abs(g.x - drag.g.x))); h.d = Math.max(4, snap(Math.abs(g.z - drag.g.z))); ui.s = null; }
  else if (drag.house) { h.x = snap(drag.o.x + g.x - drag.g.x); h.z = snap(drag.o.z + g.z - drag.g.z); ui.s = null; }
  else if (drag.fence) {
    if (drag.vi >= 0 && drag.vi !== undefined) drag.fence.pts[drag.vi] = snapPt(g);
    else { const dx = snap(g.x - drag.g.x), dz = snap(g.z - drag.g.z); drag.fence.pts = drag.o.map(p => [p[0] + dx, p[1] + dz]); }
  }
  else if (drag.obj) {
    const o = drag.obj, o0 = drag.o0, dx = g.x - drag.g.x, dz = g.z - drag.g.z, c = Math.cos(o0.rot * RAD), sn = Math.sin(o0.rot * RAD);
    if (drag.mode === 'move') { o.x = snap(o0.x + dx); o.z = snap(o0.z + dz); }
    else {
      const dl = dx * c + dz * sn, dm = -dx * sn + dz * c; let ox = o0.x, oz = o0.z;
      if (drag.mode.includes('x')) { o.w = Math.max(.5, snap(o0.w + dl)); const dw = (o.w - o0.w) / 2; ox += dw * c; oz += dw * sn; }
      if (drag.mode === 'rz' || drag.mode === 'rxz') { o.d = Math.max(.5, snap(o0.d + dm)); const dd = (o.d - o0.d) / 2; ox -= dd * sn; oz += dd * c; }
      o.x = ox; o.z = oz;
    }
  }
  else if (drag.draw) { const [l0, m0] = drag.sp.toL(g.x, g.z), lx = clamp(snap(l0), 0, drag.sp.w), lz = clamp(snap(m0), 0, drag.sp.d), r = drag.r; r.x = Math.min(drag.x0, lx); r.z = Math.min(drag.z0, lz); r.w = Math.max(.25, Math.abs(lx - drag.x0)); r.d = Math.max(.25, Math.abs(lz - drag.z0)); }
  else {
    const sp = drag.sp, [lx, lz] = sp.toL(g.x, g.z), dx = lx - drag.lx, dz = lz - drag.lz, r = drag.r, o = drag.o;
    if (drag.mode === 'move') { r.x = snap(clamp(o.x + dx, 0, sp.w - r.w)); r.z = snap(clamp(o.z + dz, 0, sp.d - r.d)); }
    if (drag.mode.includes('x')) r.w = Math.max(1, snap(clamp(o.w + dx, 1, sp.w - r.x)));
    if (drag.mode === 'rz' || drag.mode === 'rxz') r.d = Math.max(1, snap(clamp(o.d + dz, 1, sp.d - r.z)));
  }
  rebuildSoon();
});
renderer.domElement.addEventListener('pointerup', async e => {
  const d = drag; drag = null;
  if (d && d.draw && d.r) {
    if (d.r.w < .75 || d.r.d < .75) { S.rooms = S.rooms.filter(r => r !== d.r); hist.pop(); build(); }
    else {
      const r = d.r, n = S.rooms.filter(q => q.f === r.f && q.b === r.b).length;
      const a = await ask('Neuer Raum', `<div class="g2"><label class="f">Name<input name="n" value="Raum ${n}" autofocus></label><label class="f">Typ<select name="t">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label></div><p class="note" style="margin:0">${fmt(r.w)} × ${fmt(r.d)} m = ${fmt(r.w * r.d, 1)} m²</p>`);
      if (a) { r.name = a.n || r.name; r.type = a.t; } else { S.rooms = S.rooms.filter(q => q !== r); }
      commit();
    }
  } else if (d && !d.walk) { if (d.moved) commit(); else { hist.pop(); renderRooms(); renderPhotos(); build(); } }
  if (down && !d && (ui.mode === 'innen' || ui.mode === 'aussen') && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) {
    const hit = pickAt(e);
    if (hit?.room) { ui.sel = hit.room; const r = S.rooms.find(q => q.id === hit.room); if (r?.b) ui.bld = r.b; else if (r) { ui.bld = null; ui.f = r.f; } renderRooms(); renderPhotos(); build(); document.querySelector(`.room[data-id="${ui.sel}"]`)?.scrollIntoView({ block: 'nearest' }); }
    else if (hit?.obj || hit?.fence) selectObj(hit.obj || hit.fence);
    else if (ui.sel || ui.selObj) { ui.sel = null; ui.selObj = null; renderRooms(); renderSite(); build(); }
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
    if (e.key === 'e') { e.preventDefault(); exportMenu(); return; }
  }
  if (e.key === 'Escape' && (calib.length || draft)) { calib = []; draft = null; hover = null; drawFx(); }
  if (e.key === 'Enter' && draft) { finishFence(false); return; }
  const so = S.objects.find(o => o.id === ui.selObj), sf = S.fences.find(f => f.id === ui.selObj);
  if ((e.key === 'Delete' || e.key === 'Backspace') && (so || sf)) { e.preventDefault(); removeSel(); return; }
  if (e.code === 'KeyR' && so && ui.mode !== 'begehen' && !mod) { push(); so.rot = ((so.rot + (e.shiftKey ? -15 : 15)) + 540) % 360 - 180; commit(); return; }
  if (ui.mode === 'begehen' && KEYS[e.code]) { walk.keys[KEYS[e.code]] = 1; e.preventDefault(); }
});
addEventListener('keyup', e => { if (KEYS[e.code]) walk.keys[KEYS[e.code]] = 0; });
document.querySelectorAll('#walk button').forEach(b => { const k = b.dataset.k; b.onpointerdown = () => walk.keys[k] = 1; b.onpointerup = b.onpointerleave = () => walk.keys[k] = 0; });

/* ---------- Overlays ---------- */
function renderFloors() {
  const fl = FL(); if (!fl.includes(ui.f)) ui.f = fl.includes(0) ? 0 : fl[0];
  const show = ['innen', 'grundriss', 'begehen'].includes(ui.mode);
  const blds = S.objects.filter(o => KINDS[o.k].rooms), b = curBld();
  if (!b) ui.bld = null;
  const chips = (ui.mode === 'grundriss' ? [`<button class="chip ${ui.site ? 'sel' : ''}" data-site="1">Lageplan</button>`] : [])
    .concat(fl.map(f => `<button class="chip ${f === ui.f && !ui.site && !b ? 'sel' : ''}" data-f="${f}">${fname(f)}</button>`))
    .concat(ui.mode === 'begehen' ? [] : blds.map(o => `<button class="chip ${b === o && !ui.site ? 'sel' : ''}" data-b="${esc(o.id)}">${esc(o.name)}</button>`));
  $('#floors').innerHTML = show ? chips.join('') : '';
  $('#floors').querySelectorAll('button').forEach(b => b.onclick = () => {
    if (b.dataset.site) { ui.site = true; ui.bld = null; } else if (b.dataset.b) { ui.site = false; ui.bld = b.dataset.b; ui.f = 0; } else { ui.site = false; ui.bld = null; ui.f = +b.dataset.f; }
    calib = []; drawFx(); renderRooms(); renderUnder(); setMode(ui.mode); if (ui.site) ui.site = true;
  });
}
function renderTools() {
  const el = $('#tools');
  if (ui.mode !== 'grundriss') { el.innerHTML = ''; setHint(); return; }
  const T2 = ui.site ? [['select', 'Auswählen / verschieben'], ['fence', 'Zaun zeichnen'], ['gate', 'Tor setzen'], ['draw', 'Hausumriss zeichnen'], ['move', 'Unterlage verschieben'], ['calib', 'Maßstab (2 Punkte)']]
    : [['select', 'Auswählen'], ['draw', 'Raum zeichnen'], ['move', 'Unterlage verschieben'], ['calib', 'Maßstab (2 Punkte)']];
  if (!T2.some(t => t[0] === ui.tool)) ui.tool = 'select';
  el.innerHTML = T2.map(([k, l]) => `<button class="chip tool ${ui.tool === k ? 'sel' : ''}" data-t="${k}">${l}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => { ui.tool = b.dataset.t; calib = []; draft = null; hover = null; drawFx(); renderTools(); });
  setHint();
}
function renderLayers() {
  $('#layers').innerHTML = Object.entries(MED).map(([k, m]) => `<button class="chip" data-l="${k}" aria-pressed="${ui.layers[k]}"><i style="background:${m.c}"></i>${m.n}</button>`).join('');
  $('#layers').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.l; ui.layers[k] = !ui.layers[k]; b.setAttribute('aria-pressed', ui.layers[k]); applyVis(); drawSection(); saveUi(); });
}
$('#tLabels').onclick = e => { ui.labels = !ui.labels; e.currentTarget.setAttribute('aria-pressed', ui.labels); applyVis(); saveUi(); };
$('#tFlow').onclick = e => { ui.flow = !ui.flow; e.currentTarget.setAttribute('aria-pressed', ui.flow); build(); drawSection(); saveUi(); if (ui.flow) toast('Fluss: Strom gelb, Kaltwasser blau, Warmwasser rot – Teilchen laufen in Flussrichtung.'); };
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
  const bo = curBld(); if (!bo) ui.bld = null;
  const rs = bo ? S.rooms.filter(r => r.b === bo.id) : HR().filter(r => r.f === ui.f);
  $('#pRooms').innerHTML = `<div class="ftabs">${fl.map(f => `<button data-f="${f}" aria-pressed="${f === ui.f && !bo}">${fname(f)}</button>`).join('')}${S.objects.filter(o => KINDS[o.k].rooms).map(o => `<button data-b="${esc(o.id)}" aria-pressed="${bo === o}">${esc(o.name)}</button>`).join('')}</div>
  <p class="note" style="margin:0">${bo ? `x / z ab linker vorderer Ecke von „${esc(bo.name)}“` : 'x / z ab linker vorderer Hausecke'}, Breite / Tiefe in m. Im Grundriss auch per Ziehen oder „Raum zeichnen“.</p>
  ${rs.map(r => { const n = S.photos.filter(p => p.room === r.id).length; return `<div class="room ${r.id === ui.sel ? 'on' : ''}" data-id="${esc(r.id)}"><div class="top"><input type="text" data-r="name" value="${esc(r.name)}" aria-label="Raumname"><select data-r="type" aria-label="Raumtyp">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === r.type ? 'selected' : ''}>${v[0]}</option>`).join('')}</select><button class="x" data-del aria-label="Raum löschen">×</button></div>
  <div class="g4">${['x', 'z', 'w', 'd'].map(k => `<label class="f">${{ x: 'x', z: 'z', w: 'Breite', d: 'Tiefe' }[k]}<input type="number" step=".25" data-r="${k}" value="${r[k]}"></label>`).join('')}</div><small>${fmt(r.w * r.d, 1)} m²${WET.has(r.type) ? ' · Wasser + Abwasser' : ''}${HEAT.has(r.type) ? ' · Fußbodenheizung' : ''}${n ? ` · <button class="ph" data-ph>${n} Foto${n > 1 ? 's' : ''}</button>` : ''}</small></div>`; }).join('') || '<p class="note">Noch keine Räume in diesem Geschoss. Im Grundriss mit „Raum zeichnen“ über einen Plan ziehen oder eine Raumliste (CSV) importieren.</p>'}
  <button class="btn" id="addRoom">Raum hinzufügen</button>
  <p class="note" style="margin:0">Raumfläche ${bo ? esc(bo.name) : fname(ui.f)}: <b>${fmt(rs.reduce((a, r) => a + r.w * r.d, 0), 1)} m²</b></p>`;
  $('#pRooms').querySelectorAll('.ftabs button').forEach(b => b.onclick = () => { if (b.dataset.b) { ui.bld = b.dataset.b; ui.f = 0; } else { ui.bld = null; ui.f = +b.dataset.f; } ui.site = false; renderRooms(); renderUnder(); if (['innen', 'grundriss', 'begehen'].includes(ui.mode)) setMode(ui.mode); else { renderFloors(); build(); } });
  $('#pRooms').querySelectorAll('.room').forEach(el => {
    const r = S.rooms.find(q => q.id === el.dataset.id);
    el.addEventListener('focusin', () => { if (ui.sel !== r.id) { ui.sel = r.id; el.classList.add('on'); build(); } });
    el.querySelectorAll('[data-r]').forEach(inp => inp.addEventListener('change', () => { push(); const k = inp.dataset.r; r[k] = inp.type === 'number' ? Math.max(k === 'w' || k === 'd' ? .5 : 0, +inp.value || 0) : inp.value; commit(true); }));
    el.querySelector('[data-del]').onclick = () => { push(); S.rooms = S.rooms.filter(q => q !== r); S.photos.forEach(p => { if (p.room === r.id) p.room = null; }); commit(); };
    el.querySelector('[data-ph]')?.addEventListener('click', () => { ui.phFilter = 'room:' + r.id; renderPhotos(); $('#dPlans').open = true; $('#pPhotos').scrollIntoView({ block: 'start' }); });
  });
  $('#addRoom').onclick = () => { push(); const id = uid('r'); S.rooms.push({ id, f: bo ? 0 : ui.f, ...(bo ? { b: bo.id } : {}), name: 'Neuer Raum', type: 'wohnen', x: 0, z: 0, w: Math.min(3, bo ? bo.w : 3), d: Math.min(3, bo ? bo.d : 3) }); ui.sel = id; commit(); };
}
function bind(sel) {
  document.querySelectorAll(sel + ' [data-k]').forEach(inp => inp.addEventListener('change', () => {
    push(); const ks = inp.dataset.k.split('.'); let o = S; ks.slice(0, -1).forEach(k => o = o[k]); const k = ks.at(-1);
    let v = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? +inp.value : inp.value; if (k === 'floors') v = +v; if (inp.type === 'number' && isNaN(v)) return;
    o[k] = v; ui.s = null; commit();
  }));
}

/* ---------- Außenanlagen in der Seitenleiste ---------- */
// Freien Platz für ein neues Objekt suchen: bevorzugt im Garten hinter dem Haus
function freeSpot(w, d) {
  const P = S.plot, h = H(), want = [P.w / 2, Math.min(P.d - d / 2 - 1, h.z + h.d + (P.d - h.z - h.d) / 2)], solid = [houseRect(h), ...S.objects.filter(o => KINDS[o.k].g !== 'flaeche')];
  const cands = [];
  for (let x = w / 2 + .5; x <= P.w - w / 2 - .5; x += .5) for (let z = d / 2 + .5; z <= P.d - d / 2 - .5; z += .5) cands.push([x, z]);
  cands.sort((a, b) => Math.hypot(a[0] - want[0], a[1] - want[1]) - Math.hypot(b[0] - want[0], b[1] - want[1]));
  const free = ([x, z]) => { const A = [x - w / 2 - .5, z - d / 2 - .5, x + w / 2 + .5, z + d / 2 + .5]; return solid.every(o => { const B = aabb(o); return A[2] <= B[0] || B[2] <= A[0] || A[3] <= B[1] || B[3] <= A[1]; }); };
  return cands.find(free) || want;
}
function addObject(k) {
  const K = KINDS[k], [x, z] = freeSpot(K.w, K.d), o = newObject(k, x, z);
  const same = S.objects.filter(q => q.k === k).length; if (same) o.name = `${K.n} ${same + 1}`;
  push(); S.objects.push(o); ui.selObj = o.id;
  if (K.rooms) S.rooms.push({ id: uid('r'), f: 0, b: o.id, name: 'Wohnen', type: 'wohnen', x: 0, z: 0, w: o.w, d: o.d });
  commit(); toast(`${K.n} hinzugefügt – im Grundriss → Lageplan verschieben, drehen (R) oder in der Größe ändern.`);
}
function fenceAlongBorder() {
  const P = S.plot, h = H(); push();
  const f = newFence([[0, 0], [P.w, 0], [P.w, P.d], [0, P.d]], ui.fenceType || 'doppelstab', { closed: true });
  const door = S.objects.find(o => o.k === 'weg' && o.z - o.d / 2 < .5);
  f.gates.push({ s: 0, pos: clamp(door ? door.x : h.x + h.w / 2, .6, P.w - .6), w: 1, k: 'tuer' });
  const gar = S.objects.find(o => /garage|carport|stellplatz/.test(o.k) && o.z - o.d / 2 < 12);
  if (gar) f.gates.push({ s: 0, pos: clamp(gar.x, 1.8, P.w - 1.8), w: 3.5, k: 'tor' });
  S.fences.push(f); ui.selObj = f.id; commit();
}
function removeSel() {
  const id = ui.selObj; if (!id) return; push();
  if (S.objects.some(o => o.id === id)) {
    const gone = new Set(S.rooms.filter(r => r.b === id).map(r => r.id));
    S.rooms = S.rooms.filter(r => r.b !== id); S.objects = S.objects.filter(o => o.id !== id);
    S.photos.forEach(p => { if (gone.has(p.room)) p.room = null; if (p.obj === id) p.obj = null; }); if (ui.bld === id) ui.bld = null;
  } else S.fences = S.fences.filter(f => f.id !== id);
  ui.selObj = null; commit();
}
function dupObj(o) {
  push(); const c = { ...structuredClone(o), id: uid('o'), name: o.name + ' (Kopie)', x: o.x + 1, z: o.z + 1 };
  S.objects.push(c); S.rooms.filter(r => r.b === o.id).forEach(r => S.rooms.push({ ...r, id: uid('r'), b: c.id })); ui.selObj = c.id; commit();
}
function focusSite(id) { ui.selObj = id; ui.site = true; ui.bld = null; ui.tool = 'select'; setMode('grundriss'); renderSite(); view.scrollIntoView({ block: 'nearest' }); }
function renderSite() {
  const el = $('#pSite'); if (!el) return;
  const o2 = (o, k, l, st = .25, extra = '') => `<label class="f">${l}<input type="number" step="${st}" data-o="${k}" value="${+(+o[k]).toFixed(2)}" ${extra}></label>`;
  const optsOf = (list, v) => list.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('');
  const objCard = o => {
    const K = KINDS[o.k], on = ui.selObj === o.id;
    let body = '';
    if (on) {
      body = `<div class="g4">${o2(o, 'x', 'Mitte x')}${o2(o, 'z', 'Mitte z')}${K.g === 'pflanze' ? o2(o, 'w', 'Krone Ø') + o2(o, 'h', 'Höhe', .5) : o2(o, 'w', 'Breite') + o2(o, 'd', 'Tiefe')}</div>`;
      if (K.g !== 'pflanze') body += `<label class="f">Drehung ${fmt(o.rot, 0)}°<input type="range" min="-180" max="180" step="5" data-o="rot" value="${o.rot}"></label>`;
      if (K.g === 'bau') body += `<div class="g2">${o2(o, 'h', 'Wandhöhe m', .1)}<label class="f">Dachform<select data-o="roof">${optsOf([['flach', 'Flachdach'], ['pult', 'Pultdach'], ['sattel', 'Satteldach']], o.roof)}</select></label>
        ${o2(o, 'pitch', 'Dachneigung °', 1)}<label class="f">First<select data-o="ridge">${optsOf([['x', 'entlang der Breite'], ['z', 'entlang der Tiefe']], o.ridge)}</select></label>
        <label class="f">Wände<input type="color" data-o="col" value="${o.col}"></label><label class="f">Dach<input type="color" data-o="roofCol" value="${o.roofCol}"></label></div>`;
      if (K.g === 'wasser') body += `<div class="g2">${o2(o, 'depth', 'Tiefe m', .1)}<label class="f">Form<select data-o="shape">${optsOf([['oval', 'oval / rund'], ['rect', 'rechteckig']], o.shape)}</select></label></div>`;
      if (K.g === 'flaeche') body += `<label class="f">Belag<select data-o="mat">${optsOf(Object.entries(SURFACES).map(([k, v]) => [k, v[0]]), o.mat)}</select></label>`;
      if (K.can) body += `<div class="h3">Anschlüsse vom Haupthaus</div><div style="display:flex;flex-wrap:wrap;gap:4px 14px">${K.can.map(m => `<label class="ck"><input type="checkbox" data-c="${m}" ${o.conn?.[m] ? 'checked' : ''}> ${CONN_N[m]}</label>`).join('')}</div>`;
      if (K.rooms) body += `<p class="note" style="margin:0">Räume: im Grundriss oben links „${esc(o.name)}“ wählen und mit „Raum zeichnen“ aufteilen, oder unter „Räume“.</p>`;
      body += `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" data-a="site">Im Lageplan</button><button class="sm" data-a="dup">Kopieren</button>${K.rooms ? '<button class="sm" data-a="rooms">Räume</button>' : ''}</div>`;
    }
    return `<div class="obj ${on ? 'on' : ''}" data-oid="${esc(o.id)}"><div class="top"><input type="text" data-o="name" value="${esc(o.name)}" aria-label="Name"><small>${K.n}</small><button class="x" data-a="del" aria-label="Löschen">×</button></div>${body}</div>`;
  };
  const fenceCard = (f, i) => {
    const on = ui.selObj === f.id, L = fenceLength(f);
    let body = '';
    if (on) body = `<div class="g2"><label class="f">Art<select data-f="t">${optsOf(Object.entries(FENCES).map(([k, v]) => [k, v.n]), f.t)}</select></label><label class="f">Höhe m<input type="number" step=".1" data-f="h" value="${f.h}"></label></div>
      <label class="ck"><input type="checkbox" data-f="closed" ${f.closed ? 'checked' : ''}> geschlossen (rundherum)</label>
      ${(f.gates || []).map((g, j) => `<div class="top" style="display:flex;gap:6px;align-items:center"><select data-g="${j}" data-gk="k" aria-label="Torart">${optsOf(Object.entries(GATES).map(([k, v]) => [k, v[0]]), g.k)}</select><input type="number" step=".1" data-g="${j}" data-gk="w" value="${g.w}" aria-label="Torbreite" style="width:80px"><small>m</small><button class="x" data-gdel="${j}" aria-label="Tor entfernen">×</button></div>`).join('')}
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" data-a="gate">Tor setzen</button><button class="sm" data-a="site">Im Lageplan</button></div>`;
    return `<div class="obj ${on ? 'on' : ''}" data-oid="${esc(f.id)}" data-fence="1"><div class="top"><b style="flex:1;font-size:14px">${FENCES[f.t].n} ${i + 1}</b><small>${fmt(L, 1)} m · ${f.gates?.length || 0} Tor(e)</small><button class="x" data-a="del" aria-label="Löschen">×</button></div>${body}</div>`;
  };
  const q = quantities(S);
  el.innerHTML = `<div class="h3">Hinzufügen</div>
    ${GROUPS.map(([g, n]) => `<div class="note" style="margin:0">${n}</div><div class="lib">${Object.entries(KINDS).filter(([, K]) => K.g === g).map(([k, K]) => `<button data-add="${k}">${K.n}</button>`).join('')}</div>`).join('')}
    <div class="note" style="margin:0">Zäune</div>
    <div class="g2"><label class="f">Art<select id="fType">${optsOf(Object.entries(FENCES).map(([k, v]) => [k, v.n]), ui.fenceType || 'doppelstab')}</select></label><span></span></div>
    <div class="lib" style="grid-template-columns:1fr 1fr"><button id="fBorder">Entlang der Grenze</button><button id="fDraw">Zaun zeichnen</button></div>
    ${S.objects.length || S.fences.length ? `<div class="h3">Auf dem Grundstück</div>` : ''}
    ${S.objects.map(objCard).join('')}${S.fences.map(fenceCard).join('')}
    <div class="h3">Mengen und Flächen</div>
    <div class="scroll"><table class="qty"><tbody>${q.rows.map(rw => `<tr><td>${esc(rw[0])}</td><td>${esc(rw[1])}</td><td>${esc(rw[2])}</td></tr>`).join('')}
    <tr><td colspan="2">Überbaute Fläche (Haus + Nebengebäude)</td><td>${fmt(q.built, 1)} m² · GRZ ≈ ${fmt(q.grz, 2)}</td></tr>
    <tr><td colspan="2">Mit befestigten Flächen</td><td>${fmt(q.sealed, 1)} m² · ${fmt(q.grz2 * 100, 0)} % des Grundstücks</td></tr></tbody></table></div>
    <p class="note" style="margin:0">GRZ überschlägig; was angerechnet wird, regelt der Bebauungsplan (BauNVO § 19).</p>`;
  el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addObject(b.dataset.add));
  $('#fType').onchange = e => { ui.fenceType = e.target.value; saveUi(); };
  $('#fBorder').onclick = fenceAlongBorder;
  $('#fDraw').onclick = () => { ui.site = true; ui.bld = null; ui.tool = 'fence'; draft = null; setMode('grundriss'); view.scrollIntoView({ block: 'nearest' }); toast('Punkte im Lageplan anklicken, Doppelklick oder Enter beendet den Zaun.'); };
  el.querySelectorAll('.obj').forEach(c => {
    const id = c.dataset.oid, o = S.objects.find(x => x.id === id), f = S.fences.find(x => x.id === id);
    c.querySelector('.top').addEventListener('click', ev => { if (ev.target.closest('input,button,select')) return; selectObj(ui.selObj === id ? null : id, false); });
    c.querySelector('[data-o="name"]')?.addEventListener('focus', () => { if (ui.selObj !== id) { ui.selObj = id; build(); } });
    c.querySelectorAll('[data-o]').forEach(inp => inp.addEventListener(inp.type === 'range' ? 'input' : 'change', () => {
      const k = inp.dataset.o; if (inp.type !== 'range') push();
      let v = inp.type === 'number' || inp.type === 'range' ? +inp.value : inp.value; if (inp.type === 'number' && !Number.isFinite(v)) return;
      if (k === 'name') v = String(v).slice(0, 60) || KINDS[o.k].n;
      if (['w', 'd', 'h', 'depth'].includes(k)) v = Math.max(k === 'depth' ? .2 : .3, v);
      o[k] = v; if (k === 'w' && KINDS[o.k].g === 'pflanze') o.d = v;
      if (inp.type === 'range') { inp.previousSibling.textContent = `Drehung ${fmt(v, 0)}°`; rebuildSoon(); save(); } else commit();
    }));
    c.querySelector('[data-o="rot"]')?.addEventListener('pointerdown', push);
    c.querySelector('[data-o="rot"]')?.addEventListener('change', () => commit());
    c.querySelectorAll('[data-c]').forEach(inp => inp.addEventListener('change', () => { push(); o.conn[inp.dataset.c] = inp.checked; commit(); }));
    c.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('change', () => { push(); const k = inp.dataset.f; f[k] = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? clamp(+inp.value || 1, .3, 4) : inp.value; commit(); }));
    c.querySelectorAll('[data-g]').forEach(inp => inp.addEventListener('change', () => { push(); const g = f.gates[+inp.dataset.g]; if (inp.dataset.gk === 'w') g.w = clamp(+inp.value || 1, .5, 8); else { g.k = inp.value; g.w = GATES[g.k][1]; } commit(); }));
    c.querySelectorAll('[data-gdel]').forEach(b => b.onclick = () => { push(); f.gates.splice(+b.dataset.gdel, 1); commit(); });
    c.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'del') { ui.selObj = id; removeSel(); }
      if (a === 'dup') dupObj(o);
      if (a === 'site') focusSite(id);
      if (a === 'gate') { ui.selObj = id; ui.site = true; ui.bld = null; ui.tool = 'gate'; setMode('grundriss'); view.scrollIntoView({ block: 'nearest' }); }
      if (a === 'rooms') { ui.bld = id; ui.f = 0; ui.site = false; renderRooms(); $('#dRooms').open = true; if (ui.mode === 'grundriss' || ui.mode === 'innen') setMode(ui.mode); $('#pRooms').scrollIntoView({ block: 'start' }); }
    });
  });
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
function phLabel(p) {
  if (p.room) { const r = S.rooms.find(q => q.id === p.room); if (!r) return 'Raum gelöscht'; const o = r.b && S.objects.find(q => q.id === r.b); return `${r.name} (${o ? o.name : fname(r.f)})`; }
  if (p.obj) { const o = S.objects.find(q => q.id === p.obj); return o ? o.name : 'Objekt gelöscht'; }
  if (p.m) return 'Anschluss ' + MED[p.m].n; return 'Allgemein'; }
function assignOpts(p) {
  const fl = FL();
  const og = (label, list) => `<optgroup label="${esc(label)}">${list.map(r => `<option value="room:${esc(r.id)}" ${p.room === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`;
  return `<option value="">Allgemein</option>${fl.map(f => og('Räume ' + fname(f), HR().filter(r => r.f === f))).join('')}${S.objects.filter(o => KINDS[o.k].rooms).map(o => og('Räume ' + o.name, S.rooms.filter(r => r.b === o.id))).join('')}<optgroup label="Nebengebäude und Garten">${S.objects.filter(o => KINDS[o.k].g !== 'flaeche').map(o => `<option value="obj:${esc(o.id)}" ${p.obj === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</optgroup><optgroup label="Anschlüsse">${Object.entries(MED).map(([k, m]) => `<option value="m:${k}" ${p.m === k ? 'selected' : ''}>${m.n}</option>`).join('')}</optgroup>`;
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
  else { p.room = r.as.startsWith('room:') ? r.as.slice(5) : null; p.obj = r.as.startsWith('obj:') ? r.as.slice(4) : null; p.m = r.as.startsWith('m:') ? r.as.slice(2) : null; p.note = r.nt; p.date = r.dt; }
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
      else S.photos.push({ id: uid('p'), asset: aid, room: r.as.startsWith('room:') ? r.as.slice(5) : null, obj: r.as.startsWith('obj:') ? r.as.slice(4) : null, m: r.as.startsWith('m:') ? r.as.slice(2) : null, note: '', date: p.date ? `${p.date.getFullYear()}-${String(p.date.getMonth() + 1).padStart(2, '0')}-${String(p.date.getDate()).padStart(2, '0')}` : today() });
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
const ALIAS = { bld: /^(gebäude|gebaeude|building|haus)$/, name: /^(name|raum|raumname|bezeichnung|room)$/, type: /^(typ|type|nutzung|art)$/, f: /^(geschoss|etage|ebene|floor|stockwerk|level)$/, x: /^(x|pos\.?\s*x|links)$/, z: /^(z|y|pos\.?\s*z|vorne)$/, w: /^(breite|b|w|width)$/, d: /^(tiefe|länge|laenge|l|t|d|depth|length)$/, a: /^(fläche|flaeche|area|m2|m²|qm)$/ };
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
    const f = parseFloor(g('f')), bn = String(g('bld') || '').trim().toLowerCase(), bo = bn && S.objects.find(o => KINDS[o.k].rooms && o.name.toLowerCase() === bn);
    return { name: nm, type: guessType(g('type') || nm), f: bo ? 0 : f ?? 0, b: bo ? bo.id : null, x: numv(g('x')), z: numv(g('z')), w: w > 0 ? w : 3, d: d > 0 ? d : 3 };
  }).filter(Boolean);
  if (!list.length) return toast('Keine Räume in der CSV erkannt.');
  const floors = [...new Set(list.filter(r => !r.b).map(r => r.f))].sort((a, b) => a - b), bIds = [...new Set(list.filter(r => r.b).map(r => r.b))], auto = list.filter(r => isNaN(r.x) || isNaN(r.z)).length;
  const r = await ask(`Raumliste „${name}“`, `<p style="margin:0">${list.length} Räume in ${[...floors.map(fname), ...bIds.map(id => S.objects.find(o => o.id === id).name)].map(esc).join(', ')} erkannt${auto ? `, ${auto} ohne Lage – diese werden automatisch angeordnet` : ''}.</p>
    <div class="scroll"><table><thead><tr><th>Name</th><th>Geschoss</th><th>Typ</th><th>Maße</th></tr></thead><tbody>${list.slice(0, 12).map(q => `<tr><td>${esc(q.name)}</td><td>${q.b ? esc(S.objects.find(o => o.id === q.b).name) : fname(q.f)}</td><td>${TYPES[q.type][0]}</td><td class="n">${fmt(q.w)} × ${fmt(q.d)}</td></tr>`).join('')}</tbody></table></div>
    ${list.length > 12 ? `<p class="note" style="margin:0">… und ${list.length - 12} weitere</p>` : ''}
    <label class="opt"><input type="radio" name="md" value="rep" checked><span><b>Ersetzen</b> – vorhandene Räume dieser Geschosse entfernen</span></label>
    <label class="opt"><input type="radio" name="md" value="add"><span><b>Ergänzen</b> – zu den vorhandenen Räumen hinzufügen</span></label>`, [['Abbrechen', ''], ['Importieren', 'ok', 1]]);
  if (!r) return;
  push();
  const h = H(); if (floors.includes(-1)) h.cellar = true; const maxF = floors.length ? Math.max(...floors) : 0; if (maxF + 1 > h.floors) h.floors = Math.min(3, maxF + 1);
  if (r.md === 'rep') S.rooms = S.rooms.filter(q => q.b ? !bIds.includes(q.b) : !floors.includes(q.f));
  // Räume je Geschoss bzw. Nebengebäude anordnen, Räume ohne Lage zeilenweise
  for (const key of [...floors.map(f => ({ f })), ...bIds.map(b => ({ b }))]) {
    const bo = key.b && S.objects.find(o => o.id === key.b), maxW = bo ? bo.w : h.w;
    let cx = 0, cz = 0, rowD = 0;
    S.rooms.filter(q => key.b ? q.b === key.b : !q.b && q.f === key.f).forEach(q => { cz = Math.max(cz, q.z + q.d); });
    list.filter(q => key.b ? q.b === key.b : !q.b && q.f === key.f).forEach(q => {
      if (isNaN(q.x) || isNaN(q.z)) { if (cx + q.w > maxW + .01) { cx = 0; cz += rowD; rowD = 0; } q.x = cx; q.z = cz; cx += q.w; rowD = Math.max(rowD, q.d); }
      S.rooms.push({ id: uid('r'), f: key.b ? 0 : key.f, ...(key.b ? { b: key.b } : {}), name: q.name, type: q.type, x: +q.x.toFixed(2), z: +q.z.toFixed(2), w: q.w, d: q.d });
    });
  }
  if (floors.length) ui.f = floors.includes(0) ? 0 : floors[0];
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
  const rows = [['Name', 'Typ', 'Geschoss', 'x', 'z', 'Breite', 'Tiefe', 'Fläche', 'Gebäude']].concat(S.rooms.slice().sort((a, b) => (a.b ? 1 : 0) - (b.b ? 1 : 0) || a.f - b.f).map(r => [r.name, r.type, fname(r.f), dec(r.x), dec(r.z), dec(r.w), dec(r.d), dec(r.w * r.d), r.b ? S.objects.find(o => o.id === r.b)?.name || '' : 'Wohnhaus']));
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
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn pri" id="ePdf">Planmappe (PDF)</button><button class="btn pri" id="eDxf">Zeichnung (DXF für CAD)</button></div>
  <p class="note" style="margin:0">Für Architekt und Planer: PDF in A3 mit Plänen im Maßstab, DXF mit Layern für AutoCAD, ArchiCAD, Allplan, Vectorworks oder LibreCAD (dort auch als DWG speicherbar).</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="eSvg">Schnitt (SVG)</button><button class="btn" id="ePng">3D-Ansicht (PNG)</button><button class="btn" id="eLines">Leitungsliste (CSV)</button><button class="btn" id="eRooms">Raumliste (CSV)</button><button class="btn" id="eSite">Außenanlagen (CSV)</button></div>
  <p class="note" style="margin:0">Die Raumliste ist zugleich Vorlage für den CSV-Import: in einer Tabellenkalkulation bearbeiten und wieder hineinziehen. Spalten: Name; Typ; Geschoss; x; z; Breite; Tiefe (oder nur Fläche).</p>
  <button class="btn" id="dLic">Lizenzen Dritter</button>
  <p class="note" style="margin:0">${NATIVE ? 'Änderungen werden laufend automatisch gesichert und beim nächsten Start wiederhergestellt.' : 'Im Browser wird automatisch lokal gesichert; zum Weitergeben „Speichern“ nutzen.'} Bilder sind in der .hausplan-Datei enthalten.</p>`;
  $('#pnIn').onchange = e => { S.name = e.target.value.trim() || 'Unbenannt'; save(); };
  $('#dNew').onclick = newProject; $('#dOpen').onclick = openProject; $('#dSave').onclick = () => saveProject(false); $('#dSaveAs').onclick = () => saveProject(true);
  $('#dLic').onclick = showLicenses;
  $('#eSvg').onclick = exportSvg; $('#ePdf').onclick = exportPdf; $('#eDxf').onclick = exportDxf; $('#eSite').onclick = exportSite; $('#ePng').onclick = exportPng; $('#eLines').onclick = exportLines; $('#eRooms').onclick = exportRooms;
}

/* ---------- Pläne für Architekt und CAD: Lageplan, Grundrisse, Schnitte ---------- */
const rectP = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const ovalP = (o, n = 40) => Array.from({ length: n }, (_, i) => o2w(o, Math.cos(i / n * 2 * Math.PI) * o.w / 2, Math.sin(i / n * 2 * Math.PI) * o.d / 2));
const projRoute = pts => pts.map(p => [p[0], p[2]]).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .01);
function sitePrims() {
  const P = S.plot, h = H(), out = [], pl = (L, p, c) => out.push({ L, t: 'pl', p, c }), tx = (L, x, y, t, hh = .35, a = 'l') => out.push({ L, t: 'tx', x, y, s: t, h: hh, a });
  pl('GRENZE', rectP(0, 0, P.w, P.d), 1);
  pl('STRASSE', [[-3, 0], [P.w + 3, 0]]); pl('STRASSE', [[-3, -2.5], [P.w + 3, -2.5]]); pl('STRASSE', [[-3, -9], [P.w + 3, -9]]);
  tx('STRASSE', P.w / 2, -6, 'Straße', .7, 'c'); tx('STRASSE', P.w / 2, -1.6, 'Gehweg', .4, 'c');
  pl('HAUS', rectP(h.x, h.z, h.w, h.d), 1);
  if (h.roof !== 'flach') pl('BEMASSUNG', h.ridge === 'x' ? [[h.x, h.z + (h.roof === 'sattel' ? h.d / 2 : h.d)], [h.x + h.w, h.z + (h.roof === 'sattel' ? h.d / 2 : h.d)]] : [[h.x + (h.roof === 'sattel' ? h.w / 2 : h.w), h.z], [h.x + (h.roof === 'sattel' ? h.w / 2 : h.w), h.z + h.d]]);
  tx('TEXT', h.x + h.w / 2, h.z + h.d / 2 + .3, 'Wohnhaus', .6, 'c');
  tx('TEXT', h.x + h.w / 2, h.z + h.d / 2 - .6, `${h.cellar ? 'KG + ' : ''}${FL().filter(f => f >= 0).map(fname).join(' + ')} · First ${sg(hTop() + roofMax())} m`, .35, 'c');
  // Grenzabstände
  const mz = h.z + h.d / 2, mx = h.x + h.w / 2;
  [[[0, mz], [h.x, mz]], [[h.x + h.w, mz], [P.w, mz]], [[mx, 0], [mx, h.z]], [[mx, h.z + h.d], [mx, P.d]]].forEach(([a, b]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .2) return; pl('BEMASSUNG', [a, b]); tx('BEMASSUNG', (a[0] + b[0]) / 2 + .15, (a[1] + b[1]) / 2 + .15, fmt(L), .3, 'c'); });
  tx('BEMASSUNG', P.w / 2, P.d + .5, `Grundstück ${fmt(P.w)} × ${fmt(P.d)} m = ${fmt(P.w * P.d, 0)} m²`, .4, 'c');
  for (const o of S.objects) {
    const K = KINDS[o.k], Lr = { bau: 'NEBENGEBAEUDE', wasser: 'WASSER', flaeche: 'FLAECHEN', pflanze: 'BAEUME' }[K.g];
    if (K.g === 'pflanze') out.push({ L: Lr, t: 'ci', x: o.x, y: o.z, r: o.w / 2 }); else pl(Lr, o.shape === 'oval' ? ovalP(o) : corners(o), 1);
    if (K.g === 'bau' && o.roof !== 'flach') pl('BEMASSUNG', [o2w(o, ...(o.ridge === 'z' ? [o.roof === 'sattel' ? 0 : o.w / 2, -o.d / 2] : [-o.w / 2, o.roof === 'sattel' ? 0 : o.d / 2])), o2w(o, ...(o.ridge === 'z' ? [o.roof === 'sattel' ? 0 : o.w / 2, o.d / 2] : [o.w / 2, o.roof === 'sattel' ? 0 : o.d / 2]))]);
    tx('TEXT', o.x, o.z + (K.g === 'flaeche' ? -.15 : .1), o.name, K.g === 'flaeche' ? .3 : .4, 'c');
    if (K.g === 'bau' || K.g === 'wasser') tx('TEXT', o.x, o.z - .5, K.g === 'bau' ? `${fmt(o.w)} × ${fmt(o.d)} m` : `${fmt(o.depth, 1)} m tief`, .28, 'c');
  }
  for (const f of S.fences) for (const sg2 of fenceSegs(f)) for (const [a, b, kind] of sg2.pieces) pl(kind === 'tor' ? 'TOR' : 'ZAUN', [[sg2.a[0] + sg2.dir[0] * a, sg2.a[1] + sg2.dir[1] * a], [sg2.a[0] + sg2.dir[0] * b, sg2.a[1] + sg2.dir[1] * b]]);
  for (const rt of model.rts) if (rt.scope !== 'int') { let p = projRoute(rt.pts); if (rt.scope === 'main') p = p.map(q => [clamp(q[0], -3, P.w + 3), q[1]]); if (p.length > 1) pl(medLayer(rt.m), p); }
  for (const it of model.items) if (it.t === 'cyl') { out.push({ L: 'TECHNIK', t: 'ci', x: it.pos[0], y: it.pos[2], r: it.r }); tx('TECHNIK', it.pos[0] + it.r + .2, it.pos[2], it.lab, .25); }
  return out;
}
// Grundriss eines Geschosses des Haupthauses (f) oder eines Nebengebäudes (o)
function floorPrims(f, o) {
  const out = [], pl = (L, p, c) => out.push({ L, t: 'pl', p, c }), tx = (L, x, y, t, hh = .3, a = 'c') => out.push({ L, t: 'tx', x, y, s: t, h: hh, a });
  if (o) {
    const t = o.k === 'gaestehaus' ? .3 : .18, W = (lx, lz) => o2w(o, lx - o.w / 2, lz - o.d / 2), fo = floorY(o);
    pl('WAENDE', [[0, 0], [o.w, 0], [o.w, o.d], [0, o.d]].map(p => W(...p)), 1); pl('WAENDE', [[t, t], [o.w - t, t], [o.w - t, o.d - t], [t, o.d - t]].map(p => W(...p)), 1);
    const rs = S.rooms.filter(q => q.b === o.id), seen = new Set();
    rs.forEach(q => {
      pl('RAEUME', rectP(q.x, q.z, q.w, q.d).map(p => W(...p)), 1);
      [[q.x, q.z, q.x + q.w, q.z], [q.x, q.z + q.d, q.x + q.w, q.z + q.d], [q.x, q.z, q.x, q.z + q.d], [q.x + q.w, q.z, q.x + q.w, q.z + q.d]].forEach(([a, b, c2, d2]) => {
        const hor = b === d2, key = [a, b, c2, d2].map(v => v.toFixed(2)).join(); if (seen.has(key)) return; seen.add(key);
        if (hor ? (b < .05 || b > o.d - .05) : (a < .05 || a > o.w - .05)) return;
        pl('WAENDE', (hor ? rectP(a, b - TI / 2, c2 - a, TI) : rectP(a - TI / 2, b, TI, d2 - b)).map(p => W(...p)), 1);
      });
      const [cx, cz] = W(q.x + q.w / 2, q.z + q.d / 2); tx('RAUMTEXT', cx, cz + .1, q.name, .35); tx('RAUMTEXT', cx, cz - .4, fmt(q.w * q.d, 1) + ' m²', .28);
    });
    for (const rt of model.rts) if (rt.scope === 'site') { const p = projRoute(rt.pts.filter(q => inside(o, q[0], q[2], .1) && q[1] > fo - .5)); if (p.length > 1) pl(medLayer(rt.m), p); }
    for (const it of model.items) if (it.f === 0 && inside(o, it.pos[0], it.pos[2], .1)) { pl('TECHNIK', rectP(it.pos[0] - .2, it.pos[2] - .12, .4, .24), 1); tx('TECHNIK', it.pos[0], it.pos[2] + .3, it.lab, .2); }
    tx('BEMASSUNG', ...W(o.w / 2, -.8), `${fmt(o.w)} m`, .3); tx('TEXT', ...W(o.w / 2, o.d + .8), `${o.name} · ${fmt(o.w * o.d, 1)} m² Grundfläche`, Math.min(.45, o.w / 14));
    return out;
  }
  const h = H(), x0 = h.x, z0 = h.z;
  pl('WAENDE', rectP(x0, z0, h.w, h.d), 1); pl('WAENDE', rectP(x0 + T, z0 + T, h.w - 2 * T, h.d - 2 * T), 1);
  ['front', 'back', 'left', 'right'].forEach(side => openings(side, f).forEach(op => {
    const L = op.door ? 'TUER' : 'FENSTER';
    const r4 = side === 'front' ? rectP(x0 + op.a, z0, op.b - op.a, T) : side === 'back' ? rectP(x0 + op.a, z0 + h.d - T, op.b - op.a, T) : side === 'left' ? rectP(x0, z0 + op.a, T, op.b - op.a) : rectP(x0 + h.w - T, z0 + op.a, T, op.b - op.a);
    pl(L, r4, 1);
    if (!op.door) { const m = side === 'front' || side === 'back' ? [[r4[0][0], (r4[0][1] + r4[2][1]) / 2], [r4[1][0], (r4[0][1] + r4[2][1]) / 2]] : [[(r4[0][0] + r4[1][0]) / 2, r4[0][1]], [(r4[0][0] + r4[1][0]) / 2, r4[2][1]]]; pl(L, m); }
  }));
  const seen = new Set();
  HR().filter(q => q.f === f).forEach(q => {
    pl('RAEUME', rectP(x0 + q.x, z0 + q.z, q.w, q.d), 1);
    [[q.x, q.z, q.x + q.w, q.z], [q.x, q.z + q.d, q.x + q.w, q.z + q.d], [q.x, q.z, q.x, q.z + q.d], [q.x + q.w, q.z, q.x + q.w, q.z + q.d]].forEach(([a, b, c2, d2]) => {
      const hor = b === d2, key = [a, b, c2, d2].map(v => v.toFixed(2)).join(); if (seen.has(key)) return; seen.add(key);
      if (hor ? (b < .05 || b > h.d - .05) : (a < .05 || a > h.w - .05)) return;
      pl('WAENDE', hor ? rectP(x0 + a, z0 + b - TI / 2, c2 - a, TI) : rectP(x0 + a - TI / 2, z0 + b, TI, d2 - b), 1);
    });
    const cx = x0 + q.x + q.w / 2, cz = z0 + q.z + q.d / 2;
    tx('RAUMTEXT', cx, cz + .15, q.name, .35); tx('RAUMTEXT', cx, cz - .4, `${fmt(q.w * q.d, 1)} m² · ${TYPES[q.type][0]}`, .26);
  });
  const ylo = fy(f) - .45, yhi = fy(f) + fH(f) + .05;
  for (const rt of model.rts) if (rt.scope === 'int') {
    for (let i = 1; i < rt.pts.length; i++) { const a = rt.pts[i - 1], b = rt.pts[i]; if (a[1] < ylo || a[1] > yhi || b[1] < ylo || b[1] > yhi) continue; if (Math.hypot(a[0] - b[0], a[2] - b[2]) < .01) continue; pl(medLayer(rt.m), [[a[0], a[2]], [b[0], b[2]]]); }
  }
  for (const it of model.items) if (it.f === f && it.t === 'box' && inside(houseRect(h), it.pos[0], it.pos[2], 2.5)) { const [w, , d] = it.size; pl('TECHNIK', rectP(it.pos[0] - w / 2, it.pos[2] - d / 2, w, Math.max(d, .1)), 1); tx('TECHNIK', it.pos[0], it.pos[2] + .35, it.lab, .2); }
  // Außenmaße
  pl('BEMASSUNG', [[x0, z0 - 1], [x0 + h.w, z0 - 1]]); tx('BEMASSUNG', x0 + h.w / 2, z0 - .85, fmt(h.w), .3);
  pl('BEMASSUNG', [[x0 - 1, z0], [x0 - 1, z0 + h.d]]); tx('BEMASSUNG', x0 - 1.3, z0 + h.d / 2, fmt(h.d), .3);
  const area = HR().filter(q => q.f === f).reduce((a, q) => a + q.w * q.d, 0);
  tx('TEXT', x0 + h.w / 2, z0 + h.d + 1, `Grundriss ${fname(f)} · OKFF ${sg(fy(f))} m · Raumfläche ${fmt(area, 1)} m²`, .45);
  return out;
}
// Schnitt für Export erzeugen, ohne die Ansicht dauerhaft zu ändern
function sectionFor(axis, pos, detail) {
  const keep = { axis: ui.axis, s: ui.s, detail: ui.detail, flow: ui.flow };
  Object.assign(ui, { axis, s: pos, detail, flow: false }); drawSection();
  const svgEl = $('#sec').cloneNode(true), meta = { ...secMeta, svg: svgEl, legendHtml: $('#secLeg').innerHTML };
  Object.assign(ui, keep); drawSection(); syncSecCtl();
  return meta;
}
function sectionPrims(m) {
  const out = m.rec.map(p => ({ ...p }));
  out.push({ L: 'ERDREICH', t: 'pl', p: [[m.u0, m.yB], [m.u1, m.yB]] });
  m.callouts.forEach(c => { out.push({ L: 'TEXT', t: 'ci', x: c.x, y: c.y, r: .25 }); out.push({ L: 'TEXT', t: 'tx', x: c.x, y: c.y - .1, s: String(c.n), h: .2, a: 'c' }); });
  m.legend.forEach((t, i) => out.push({ L: 'TEXT', t: 'tx', x: m.u0 + (i % 3) * ((m.u1 - m.u0) / 3), y: m.yB - 1 - Math.floor(i / 3) * .5, s: `${i + 1}  ${t}`, h: .25 }));
  out.push({ L: 'TEXT', t: 'tx', x: m.u0, y: m.yT + .5, s: m.title, h: .5 });
  return out;
}
function allSheets() {
  const fl = FL(), sheets = [{ title: 'Lageplan', prims: sitePrims() }];
  fl.forEach(f => sheets.push({ title: 'Grundriss ' + fname(f), prims: floorPrims(f) }));
  S.objects.filter(o => KINDS[o.k].rooms || KINDS[o.k].g === 'bau' && o.k !== 'carport').forEach(o => sheets.push({ title: 'Grundriss ' + o.name, prims: floorPrims(0, o) }));
  const h = H(), sA = sectionFor('x', null, true), sB = sectionFor('z', h.z + h.d / 2, false);
  sheets.push({ title: sA.title, prims: sectionPrims(sA), sec: sA }, { title: sB.title, prims: sectionPrims(sB), sec: sB });
  return sheets;
}
async function exportDxf() {
  // Anordnung im Modellbereich: oben Lageplan und Grundrisse nebeneinander, darunter die Schnitte
  const sheets = allSheets(), all = [], rows = [sheets.filter(q => !q.sec), sheets.filter(q => q.sec)];
  let y = 0;
  for (const row of rows) {
    let x = 0, rowH = 0;
    for (const sh of row) {
      const b = bounds(sh.prims, 1), w = b[2] - b[0];
      all.push(...offset(sh.prims, x - b[0], y - b[3]), { L: 'TEXT', t: 'tx', x, y: y + 1, s: sh.title, h: .8 });
      x += w + 8; rowH = Math.max(rowH, b[3] - b[1]);
    }
    y -= rowH + 10;
  }
  const txt = toDxf(all, `${S.name} – Hausplaner 3D ${APP_VERSION}`);
  await exportFile(`${S.name || 'Haus'} – Pläne.dxf`, txt, 'dxf', 'application/dxf');
  toast('DXF in Metern exportiert – im CAD-Programm als Einheit „Meter“ wählen.');
}

/* ---------- PDF-Planmappe (A3 quer) ---------- */
function render3D(w = 1800, h = 1000) {
  const keep = { w: view.clientWidth, h: view.clientHeight, mode: ui.mode, pos: pcam.position.clone(), tgt: ctl.target.clone(), labels: ui.labels, soil: ui.soilT };
  const hh = H(), P = S.plot;
  if (ui.mode !== 'aussen') { ui.mode = 'aussen'; ui.site = false; build(); }
  pcam.position.copy(Wv(-8, Math.max(P.w, P.d) * .75, hh.z - 18)); ctl.target.copy(Wv(P.w / 2, 0, P.d * .45)); pcam.lookAt(ctl.target);
  renderer.setSize(w, h, false); pcam.aspect = w / h; pcam.updateProjectionMatrix();
  renderer.render(scene, pcam); const url = renderer.domElement.toDataURL('image/jpeg', .9);
  pcam.position.copy(keep.pos); ctl.target.copy(keep.tgt);
  if (keep.mode !== 'aussen') { ui.mode = keep.mode; build(); }
  resize(); invalidate();
  return url;
}
function tableHtml(head, rows) { return `<table><thead><tr>${head.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
async function buildReport() {
  const sheets = allSheets(), h = H(), P = S.plot, q = quantities(S), d = new Date(), date = d.toLocaleDateString('de-DE');
  const AREA = [400, 236];
  const fills = { HAUS: '#ece7df', NEBENGEBAEUDE: '#e4ded3', WASSER: '#cfe5f3', FLAECHEN: '#ecebe6', BAEUME: '#e3eedc', RAEUME: '#fbfaf7', WAENDE: '#d9d4cc', FENSTER: '#e7f3fa', TECHNIK: '#fff1e6' };
  const head = (title, scale) => `<div class="sf"><b>${esc(S.name)}</b><span>${esc(title)}</span><span>${scale ? `Maßstab 1:${scale} (A3)` : 'ohne Maßstab'} · ${date}</span><span>Erstellt mit Hausplaner 3D ${APP_VERSION} · Planungsentwurf, keine Ausführungsplanung</span></div>`;
  const pages = [];
  const img = render3D();
  const living = HR().filter(r => r.f >= 0 && !['technik', 'abstell'].includes(r.type)).reduce((a, r) => a + r.w * r.d, 0);
  const facts = [['Grundstück', `${fmt(P.w)} × ${fmt(P.d)} m = ${fmt(P.w * P.d, 0)} m²`], ['Haus', `${fmt(h.w)} × ${fmt(h.d)} m, ${h.floors} Vollgeschoss(e)${h.cellar ? ' + Keller' : ''}`], ['Dach', `${{ sattel: 'Satteldach', pult: 'Pultdach', flach: 'Flachdach' }[h.roof]} ${h.roof !== 'flach' ? fmt(h.pitch, 0) + '°' : ''}, First ${sg(hTop() + roofMax())} m`],
    ['Raumfläche Haus (ohne Technik/Abstell)', `${fmt(living, 1)} m²`], ['Nebengebäude', S.objects.filter(isBuilding).map(o => o.name).join(', ') || '–'], ['Überbaute Fläche', `${fmt(q.built, 1)} m² · GRZ ≈ ${fmt(q.grz, 2)}`], ['Befestigte Fläche gesamt', `${fmt(q.sealed, 1)} m² (${fmt(q.grz2 * 100, 0)} %)`], ['Heizung', C().heat === 'wp' ? 'Luft-Wasser-Wärmepumpe' : 'Gas-Brennwert']];
  pages.push(`<section class="page cover"><div class="ct"><h1>${esc(S.name)}</h1><p>Planmappe · ${date}</p></div><img src="${img}" alt=""><div class="facts">${tableHtml(['Kennwert', 'Wert'], facts)}<div><h3>Inhalt</h3><ol>${sheets.map(s2 => `<li>${esc(s2.title)}</li>`).join('')}<li>Leitungsliste und Prüfung</li><li>Räume und Mengen</li></ol></div></div>${head('Deckblatt')}</section>`);
  for (const sh of sheets) {
    if (sh.sec) {
      const m = sh.sec, scale = chooseScale([m.u0, m.yB, m.u1, m.yT], AREA[0], AREA[1] - 40), wmm = (m.u1 - m.u0) * 1000 / scale, hmm = (m.yT - m.yB) * 1000 / scale;
      m.svg.setAttribute('width', wmm + 'mm'); m.svg.setAttribute('height', hmm + 'mm'); m.svg.removeAttribute('style');
      pages.push(`<section class="page"><h2>${esc(sh.title)}</h2><div class="draw">${new XMLSerializer().serializeToString(m.svg)}</div><ol class="leg">${m.legendHtml}</ol>${head(sh.title, scale)}</section>`);
    } else {
      const b = bounds(sh.prims, 1.2), scale = chooseScale(b, AREA[0], AREA[1]), sv = toSvg(sh.prims, b, scale, fills);
      pages.push(`<section class="page"><h2>${esc(sh.title)}</h2><div class="draw">${sv.svg}</div><div class="lay">${[...new Set(sh.prims.map(p => p.L))].filter(L => L.startsWith('LEITUNG_')).map(L => `<span><i style="background:${LAYERS[L][1]}"></i>${MED[L.slice(8).toLowerCase()].n}</span>`).join('')}</div>${head(sh.title, scale)}</section>`);
    }
  }
  pages.push(`<section class="page flow"><h2>Leitungsliste</h2><table>${$('#ltab').closest('table').innerHTML}</table><h2>Prüfung</h2><ul class="chk">${model.checks.map(([l, t]) => `<li class="${l}">${esc(t)}</li>`).join('')}</ul>${head('Leitungsliste und Prüfung')}</section>`);
  const rooms = [...HR().map(r => [fname(r.f), r.name, TYPES[r.type][0], fmt(r.w), fmt(r.d), fmt(r.w * r.d, 1)]), ...S.rooms.filter(r => r.b).map(r => [S.objects.find(o => o.id === r.b)?.name || '', r.name, TYPES[r.type][0], fmt(r.w), fmt(r.d), fmt(r.w * r.d, 1)])];
  pages.push(`<section class="page flow"><div class="cols"><div><h2>Räume</h2>${tableHtml(['Geschoss / Gebäude', 'Raum', 'Nutzung', 'Breite m', 'Tiefe m', 'Fläche m²'], rooms)}</div><div><h2>Außenanlagen und Mengen</h2>${tableHtml(['Objekt', 'Art', 'Menge'], q.rows)}<p>Überbaute Fläche ${fmt(q.built, 1)} m² (GRZ ≈ ${fmt(q.grz, 2)}), befestigt gesamt ${fmt(q.sealed, 1)} m² (${fmt(q.grz2 * 100, 0)} % des Grundstücks).</p></div></div>
    <p class="hint">Tiefen, Materialien und Abstände sind übliche Richtwerte (u. a. DIN 1998, DIN 18012, DIN 1986-100) und ersetzen keine Fach- oder Ausführungsplanung. Trassen und Hauseinführung mit Versorgern und Kommune abstimmen.</p>${head('Räume und Mengen')}</section>`);
  const css = `@page{size:420mm 297mm;margin:0}*{box-sizing:border-box}body{margin:0;font:10pt/1.4 Archivo,Arial,sans-serif;color:#13202c}
@font-face{font-family:Archivo;font-weight:400;src:url(vendor/fonts/archivo-400.woff2)}@font-face{font-family:Archivo;font-weight:600 700;src:url(vendor/fonts/archivo-700.woff2)}
.page{width:420mm;height:297mm;padding:10mm 10mm 32mm;position:relative;page-break-after:always;overflow:hidden}.page.flow{height:auto;min-height:297mm}
h1{font-size:30pt;margin:0}h2{font-size:15pt;margin:0 0 4mm}h3{font-size:11pt;margin:0 0 2mm}
.draw{display:flex;justify-content:center;align-items:center;height:236mm}.draw svg{max-width:400mm}
.sf{position:absolute;right:10mm;bottom:8mm;width:150mm;border:.4mm solid #13202c;display:grid;font-size:8.5pt}.sf>*{padding:1.2mm 3mm;border-top:.2mm solid #13202c}.sf b{border:0;font-size:11pt}
.cover img{width:260mm;height:144mm;object-fit:cover;border-radius:2mm;margin:4mm 0}.cover .ct p{margin:1mm 0 0;color:#5a6774}.facts{display:grid;grid-template-columns:2fr 1fr;gap:10mm}
table{border-collapse:collapse;width:100%;font-size:8.5pt}th,td{border-bottom:.2mm solid #cfd6dd;padding:1.2mm 2mm;text-align:left;vertical-align:top}th{color:#5a6774}
.lay{position:absolute;left:10mm;bottom:10mm;display:flex;gap:5mm;font-size:8.5pt}.lay i{display:inline-block;width:6mm;height:1.2mm;margin-right:1.5mm;vertical-align:middle}
.leg{columns:4;font-size:7.5pt;margin:2mm 0 0;padding-left:5mm;position:absolute;left:10mm;right:170mm;bottom:8mm}.leg b{display:none}
.chk{list-style:none;padding:0;columns:2;font-size:8.5pt}.chk li{break-inside:avoid;margin:0 0 1.5mm;padding:1mm 2mm;border-left:1mm solid #2e9e4f;background:#f2f5f8}.chk li.warn{border-color:#ff5a1f}.chk li.info{border-color:#1f6fd1}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:10mm}.hint{font-size:8pt;color:#5a6774;margin-top:6mm}.sw{display:inline-block;width:2.5mm;height:2.5mm;border-radius:50%;margin-right:1.5mm}`;
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(S.name)} – Planmappe</title><style>${css}</style></head><body>${pages.join('')}</body></html>`;
}
async function exportPdf() {
  toast('Planmappe wird erstellt …');
  const html = await buildReport(), name = safeName(`${S.name || 'Haus'} – Planmappe.pdf`);
  if (NATIVE?.exportPdf) { try { const p = await NATIVE.exportPdf({ html, name }); if (p) toast('Exportiert: ' + p.split(/[\\/]/).pop()); } catch (e) { toast('PDF fehlgeschlagen: ' + (e.message || e)); } return; }
  // Browser: über den Druckdialog als PDF speichern
  const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-10px'; document.body.appendChild(fr);
  fr.srcdoc = html; fr.onload = () => { try { fr.contentWindow.print(); } catch (e) { toast('Drucken nicht möglich.'); } setTimeout(() => fr.remove(), 60000); };
  toast('Im Druckdialog „Als PDF speichern“ und A3 quer wählen.');
}
async function exportMenu() {
  const r = await ask('Exportieren', `
    <label class="opt"><input type="radio" name="k" value="pdf" checked><span><b>Planmappe als PDF (A3 quer)</b><br>Deckblatt mit 3D-Ansicht, Lageplan, alle Grundrisse und zwei Schnitte im Maßstab, Leitungsliste, Prüfung, Räume und Mengen – zum Weitergeben an Architekt, Bauamt oder Versorger.</span></label>
    <label class="opt"><input type="radio" name="k" value="dxf"><span><b>Zeichnung als DXF (CAD)</b><br>Lageplan, Grundrisse und Schnitte in Metern mit Layern je Bauteil und Leitungsart. Öffnet in AutoCAD, ArchiCAD, Allplan, Vectorworks, BricsCAD und LibreCAD; dort auch als DWG speicherbar.</span></label>
    <label class="opt"><input type="radio" name="k" value="svg"><span><b>Aktueller Schnitt als SVG</b></span></label>
    <label class="opt"><input type="radio" name="k" value="png"><span><b>3D-Ansicht als PNG</b></span></label>
    <label class="opt"><input type="radio" name="k" value="csv"><span><b>Listen als CSV</b> – Leitungen, Räume, Außenanlagen</span></label>`, [['Abbrechen', ''], ['Exportieren', 'ok', 1]]);
  if (!r) return;
  ({ pdf: exportPdf, dxf: exportDxf, svg: exportSvg, png: exportPng, csv: async () => { await exportLines(); await exportRooms(); await exportSite(); } })[r.k]();
}
function exportSite() {
  const q = quantities(S), rows = [['Objekt', 'Art', 'Menge / Maße']].concat(q.rows, [['Überbaute Fläche', 'GRZ ' + fmt(q.grz, 2), fmt(q.built, 1) + ' m²'], ['Befestigt gesamt', fmt(q.grz2 * 100, 0) + ' %', fmt(q.sealed, 1) + ' m²']]);
  return exportFile(`${S.name || 'Haus'} – Außenanlagen.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}

/* ---------- Schnitt (SVG) ---------- */
function secRange() { const P = S.plot; return ui.axis === 'x' ? [-2, P.w + 2] : [STREET0, P.d + 2]; }
function syncSecCtl() { const [a, b] = secRange(), s = secS(), r = $('#secS'); r.min = a; r.max = b; r.value = s; $('#secVal').textContent = (ui.axis === 'x' ? 'x = ' : 'z = ') + fmt(s) + ' m'; $('#axis').value = ui.axis; $('#secDetail').checked = ui.detail; }
$('#axis').onchange = e => { ui.axis = e.target.value; ui.s = null; refresh2D(); secFrame(); applyVis(); if (ui.mode === 'schnitt') setMode('schnitt'); saveUi(); };
$('#secS').oninput = e => { ui.s = +e.target.value; $('#secVal').textContent = (ui.axis === 'x' ? 'x = ' : 'z = ') + fmt(ui.s) + ' m'; drawSection(); secFrame(); applyVis(); saveUi(); };
$('#secHA').onclick = () => { ui.s = null; refresh2D(); secFrame(); applyVis(); saveUi(); };
$('#secDetail').onchange = e => { ui.detail = e.target.checked; drawSection(); saveUi(); };
$('#secSvg').onclick = exportSvg;

let secMeta = null;
function drawSection() {
  if (!model) return;
  const svg = $('#sec'), Wd = Math.max(320, svg.parentElement.clientWidth), h = H(), c = C(), ax = ui.axis, s = secS(), fl = FL(), P = S.plot;
  const U = p => ax === 'x' ? p[2] : p[0], V = p => ax === 'x' ? p[0] : p[2];
  let u0, u1; if (ax === 'x') { u0 = -9.5; u1 = ui.detail ? h.z + h.d + 5 : P.d + 3; } else { u0 = ui.detail ? h.x - 4 : -2; u1 = ui.detail ? h.x + h.w + 5 : P.w + 4; }
  const yT = hTop() + roofMax() + 1.2, yB = -4.3, k = Wd / (u1 - u0), Ht = (yT - yB) * k;
  const X = u => (u - u0) * k, Y = y => (yT - y) * k, o = [], L = [];
  svg.setAttribute('viewBox', `0 0 ${Wd} ${Ht}`); svg.setAttribute('width', Wd); svg.setAttribute('height', Ht);
  // Alles, was gezeichnet wird, wird zusätzlich in Metern für DXF und PDF aufgezeichnet
  const rec = []; secMeta = { rec, u0, u1, yT, yB, k, ax, s, title: (ax === 'x' ? 'Schnitt A–A' : 'Schnitt B–B') + ` (${ax} = ${fmt(s)} m)` };
  const medOf = col => Object.keys(MED).find(m => MED[m].c === col);
  const layerOf = (col, def) => medOf(col) ? (def === 'TECHNIK' ? 'TECHNIK' : medLayer(medOf(col))) : def;
  const rect = (a, b, y0, y1, fill, st = '', Lr) => {
    o.push(`<rect x="${X(Math.min(a, b))}" y="${Y(Math.max(y0, y1))}" width="${Math.abs(b - a) * k}" height="${Math.abs(y1 - y0) * k}" fill="${fill}" ${st}/>`);
    if (Lr === null || /^(#ffffff|#f7fafc|url\(#pS\))$/.test(fill)) return;
    rec.push({ L: Lr || layerOf(fill, /^(#3d4248|#a9a49a|#8a857c)$/.test(fill) ? 'STRASSE' : 'SCHNITT'), t: 'pl', c: 1, p: [[a, y0], [b, y0], [b, y1], [a, y1]] });
  };
  const line = (a, y0, b, y1, col, w = 1, da = '', Lr) => { o.push(`<line x1="${X(a)}" y1="${Y(y0)}" x2="${X(b)}" y2="${Y(y1)}" stroke="${col}" stroke-width="${w}" ${da ? `stroke-dasharray="${da}"` : ''} stroke-linecap="round"/>`); rec.push({ L: Lr || layerOf(col, 'SCHNITT'), t: 'pl', p: [[a, y0], [b, y1]] }); };
  const o_push = (svgStr, prim) => { o.push(svgStr); if (prim) rec.push(prim); };
  const o_poly = (pts, col) => { o.push(`<polyline points="${pts.map(p => X(p[0]) + ',' + Y(p[1] + .1)).join(' ')}" fill="none" stroke="${esc(col)}" stroke-width="${Math.max(3, .2 * k)}"/>`); rec.push({ L: 'SCHNITT', t: 'pl', p: pts.map(p => [p[0], p[1] + .1]) }); };
  const txt = (x, y, t, sz = 13, col = '#13202c', anc = 'start', wt = 400) => { o.push(`<text x="${x}" y="${y}" font-size="${sz}" fill="${col}" text-anchor="${anc}" font-weight="${wt}" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(t)}</text>`); rec.push({ L: 'TEXT', t: 'tx', x: x / k + u0, y: yT - y / k, s: t, h: Math.min(.35, sz * .8 / k), a: anc === 'middle' ? 'c' : 'l' }); };
  o.push(`<defs><pattern id="pS" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#d9c3a5"/><line x1="0" y1="0" x2="0" y2="10" stroke="#b89a76" stroke-width="1.4"/></pattern>
  <pattern id="pC" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#c8c8c3"/><line x1="0" y1="0" x2="0" y2="7" stroke="#8d8d88" stroke-width="1"/></pattern>
  <pattern id="pM" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="8" height="8" fill="#f0d2b2"/><line x1="0" y1="0" x2="0" y2="8" stroke="#d29e72" stroke-width="1"/></pattern></defs>`);
  o.push(`<style>.fl{stroke-dasharray:5 11;stroke-linecap:round;animation:fl 1s linear infinite}@keyframes fl{to{stroke-dashoffset:-16}}@media (prefers-reduced-motion:reduce){.fl{animation:none}}</style>`);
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
      rec.push({ L: 'SCHNITT', t: 'pl', p: pts.map(p => [p[0], p[1] + .12]) });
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
      const es = new Set(); HR().filter(r => r.f === f).forEach(r => {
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
  // Außenanlagen im Schnitt
  const VofXZ = (u) => ax === 'x' ? [s, u] : [u, s];
  for (const o of S.objects) {
    const iv = cutInterval(o, ax, s); if (!iv) continue; const [ua, ub] = iv, K = KINDS[o.k], mid = (ua + ub) / 2;
    if (K.g === 'bau') {
      const fo = floorY(o), q = objRoof(o), loc = u => { const [X, Z] = VofXZ(u), [lx, lz] = w2o(o, X, Z); return [lx + o.w / 2, lz + o.d / 2]; };
      rect(ua - .05, ub + .05, -.3, fo, 'url(#pC)');
      if (K.open) { rect(ua, ua + .12, fo, fo + o.h, o.col); rect(ub - .12, ub, fo, fo + o.h, o.col); rect(ua - .15, ub + .15, fo + o.h, fo + o.h + .16, o.roofCol); }
      else {
        rect(ua, ub, fo, fo + o.h, '#ffffff'); const tw = o.k === 'gaestehaus' ? .3 : .18;
        rect(ua, ua + tw, fo, fo + o.h, 'url(#pM)'); rect(ub - tw, ub, fo, fo + o.h, 'url(#pM)');
        const pts = []; for (let i = 0; i <= 50; i++) { const u = ua - .3 + (ub - ua + .6) * i / 50, y = roofG(q, ...loc(u)); if (y != null) pts.push([u, y]); }
        if (o.roof === 'flach') rect(ua, ub, fo + o.h, fo + o.h + .3, o.roofCol);
        else if (pts.length > 1) o_poly(pts, o.roofCol);
      }
      L.push([X(mid), Y(fo + o.h * .6), o.name, '#ff6a2b']);
    } else if (K.g === 'wasser') {
      const bot = []; for (let i = 0; i <= 60; i++) { const u = ua + (ub - ua) * i / 60, [Xw, Zw] = VofXZ(u), dpt = pondDepth(o, Xw, Zw); if (dpt != null) bot.push([u, -dpt]); }
      if (bot.length > 1) {
        if (o.k === 'pool') { rect(ua - .2, ua, -o.depth - .2, 0, 'url(#pC)'); rect(ub, ub + .2, -o.depth - .2, 0, 'url(#pC)'); rect(ua - .2, ub + .2, -o.depth - .2, -o.depth, 'url(#pC)'); }
        const poly = [[bot[0][0], -.03], ...bot, [bot.at(-1)[0], -.03]];
        o_push(`<polygon points="${poly.map(p => X(p[0]) + ',' + Y(p[1])).join(' ')}" fill="#8cc4e4" stroke="#2b3a33" stroke-width="2"/>`, { L: 'WASSER', t: 'pl', c: 1, p: poly });
      }
      L.push([X(mid), Y(0), `${o.name} · ${fmt(o.depth, 1)} m tief`, '#3f7fa6']);
    } else if (K.g === 'flaeche') {
      const sf = SURFACES[o.mat] || SURFACES.pflaster;
      rect(ua, ub, -.08, -.3, '#d9cfb8'); rect(ua, ub, .02, -.08, sf[1]);
      L.push([X(mid), Y(.02), `${o.name} (${sf[0]})`, '#5a6774']);
    } else {
      const [Xc, Zc] = [o.x, o.z], dv = (ax === 'x' ? Xc : Zc) - s, rr = o.w / 2; if (Math.abs(dv) < rr) {
        const u = ax === 'x' ? Zc : Xc, trunk = o.h * .45, rx = rr * Math.sqrt(1 - (dv / rr) ** 2), ry = Math.max(1, (o.h - trunk) / 2 + .3);
        rect(u - .14, u + .14, 0, trunk, '#6b4a2f');
        o_push(`<ellipse cx="${X(u)}" cy="${Y(trunk + ry - .3)}" rx="${rx * k}" ry="${ry * k}" fill="#7fa860" fill-opacity=".75" stroke="#4d7a3c"/>`, { L: 'BAEUME', t: 'pl', c: 1, p: Array.from({ length: 24 }, (_, i) => [u + rx * Math.cos(i / 24 * 2 * Math.PI), trunk + ry - .3 + ry * Math.sin(i / 24 * 2 * Math.PI)]) });
        L.push([X(u), Y(o.h), o.name, '#4d7a3c']);
      }
    }
  }
  for (const f of S.fences) {
    const F = FENCES[f.t];
    for (const sg of fenceSegs(f)) {
      const va = ax === 'x' ? sg.a[0] : sg.a[1], vb = ax === 'x' ? sg.b[0] : sg.b[1]; if ((va - s) * (vb - s) > 0 || va === vb) continue;
      const t = (s - va) / (vb - va), along = t * sg.L, u = ax === 'x' ? sg.a[1] + (sg.b[1] - sg.a[1]) * t : sg.a[0] + (sg.b[0] - sg.a[0]) * t;
      const gate = sg.pieces.find(p => p[2] === 'tor' && along >= p[0] && along <= p[1]);
      const hh = gate ? Math.min(f.h, 1.8) : f.h, tw = Math.max(F.t, 3 / k);
      rect(u - tw / 2, u + tw / 2, -.4, hh, gate ? '#3b4650' : F.col);
      L.push([X(u), Y(hh), gate ? GATES[gate[3].k][0] : `${F.n} ${fmt(f.h, 1)} m`, F.col]);
    }
  }
  line(u0, 0, u1, 0, '#13202c', 1.6, '', 'ERDREICH'); txt(8, Y(0) - 40, 'Gelände ±0,00', 13, '#13202c', 'start', 600);
  line(u0, -c.frost, u1, -c.frost, '#1f6fd1', 1, '2 5', 'BEMASSUNG'); txt(8, Y(-c.frost) - 4, `Frosttiefe −${fmt(c.frost)} m`, 13, '#1f6fd1', 'start', 600);
  line(u0, .02, u1, .02, '#7a3fb0', 1, '9 4', 'BEMASSUNG'); txt(8, Y(0) - 58, 'Rückstauebene = Straßenoberkante (lila)', 13, '#7a3fb0', 'start', 600);
  let tape = false; const done = {};
  model.rts.forEach(rt => {
    if (!ui.layers[rt.m]) return; const M = MED[rt.m], r = rt.r || (rt.fbh ? .014 : M.r), tol = rt.fbh ? .3 : rt.scope === 'int' ? .6 : 1.3, w = Math.max(1.8, Math.min(10, 2 * r * k));
    for (let i = 1; i < rt.pts.length; i++) {
      const p = rt.pts[i - 1], q = rt.pts[i], vp = V(p) - s, vq = V(q) - s;
      if (Math.abs(vp) <= tol && Math.abs(vq) <= tol) {
        if (Math.abs(U(p) - U(q)) < 1e-3 && Math.abs(p[1] - q[1]) < 1e-3) continue;
        line(U(p), p[1], U(q), q[1], M.c, w);
        if (ui.flow && FLOW[rt.m]) { const F = FLOW[rt.m], rev = /Fallleitung/.test(rt.name); o.push(`<line class="fl" x1="${X(rev ? U(q) : U(p))}" y1="${Y(rev ? q[1] : p[1])}" x2="${X(rev ? U(p) : U(q))}" y2="${Y(rev ? p[1] : q[1])}" stroke="${F.c}" stroke-width="${Math.max(1.5, w * .55)}" style="animation-duration:${(1.6 / F.v).toFixed(2)}s"/>`); }
        if (rt.scope === 'ext' && Math.abs(p[1] - q[1]) < .05 && p[1] < -.3 && Math.abs(U(p) - U(q)) > .5) { line(U(p), p[1] + .3, U(q), q[1] + .3, M.c, 1, '6 4'); if (!tape) { tape = true; L.push([X((U(p) + U(q)) / 2), Y(p[1] + .3), 'Trassenwarnband', '#5a6774']); } }
        if (rt.scope === 'ext' && rt.depth && Math.abs(p[1] + rt.depth) < .01 && Math.abs(q[1] + rt.depth) < .01 && !done[rt.m]) { done[rt.m] = 1; L.push([X((U(p) + U(q)) / 2), Y(p[1]), `${M.n} · Überdeckung ${fmt(rt.depth)} m`, M.c]); }
        if (rt.m === 'abwasser' && rt.scope === 'ext' && Math.abs(U(p) - U(q)) > 1) { const sl = (p[1] - q[1]) / Math.abs(U(p) - U(q)); L.push([X((U(p) + U(q)) / 2), Y((p[1] + q[1]) / 2), sl >= 0 ? `KG DN 150 · Gefälle ${fmt(sl * 100, 1)} %` : `KG DN 150 · steigt ${fmt(-sl * 100, 1)} % → Hebeanlage nötig`, M.c]); }
        if (rt.m === 'abwasser' && rt.name === 'Grundleitung' && !done.gl) { done.gl = 1; L.push([X((U(p) + U(q)) / 2), Y((p[1] + q[1]) / 2), `Grundleitung ${fmt(c.slope, 1)} %`, M.c]); }
      } else if (vp * vq < 0) {
        const t = vp / (vp - vq), u = U(p) + (U(q) - U(p)) * t, y = p[1] + (q[1] - p[1]) * t; o.push(`<circle cx="${X(u)}" cy="${Y(y)}" r="${Math.max(3, r * k)}" fill="${M.c}" stroke="#fff" stroke-width="1"/>`); rec.push({ L: medLayer(rt.m), t: 'ci', x: u, y, r: Math.max(.03, r) });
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
  secMeta.legend = leg.map(l => l[0]); secMeta.callouts = placed.map((p, i) => ({ x: p[0] / k + u0, y: yT - p[1] / k, n: i + 1 }));
  const sbx = 12, sby = Ht - 14; o.push(`<rect x="${sbx}" y="${sby - 6}" width="${5 * k}" height="6" fill="#13202c"/><rect x="${sbx + k}" y="${sby - 6}" width="${k}" height="6" fill="#fff"/><rect x="${sbx + 3 * k}" y="${sby - 6}" width="${k}" height="6" fill="#fff"/>`);
  txt(sbx + 5 * k + 6, sby, '5 m', 13, '#13202c', 'start', 600);
  svg.innerHTML = o.join('');
  $('#secTitle').textContent = (ax === 'x' ? 'Schnitt A–A' : 'Schnitt B–B') + ` · ${ax === 'x' ? 'x' : 'z'} = ${fmt(s)} m`;
}
new ResizeObserver(() => drawSection()).observe($('#secWrap'));

function renderList() {
  const g = {}; model.rts.forEach(rt => { if (rt.scope === 'main') return; const key = rt.m + '|' + rt.scope; (g[key] || (g[key] = { m: rt.m, scope: rt.scope, len: 0 })).len += rt.pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - rt.pts[i - 1][0], p[1] - rt.pts[i - 1][1], p[2] - rt.pts[i - 1][2]) : a, 0); });
  const c = C(), order = Object.keys(MED), ak = model.rts.find(x => x.name === 'Anschlusskanal');
  const SC = { ext: 0, int: 1, site: 2 };
  $('#ltab').innerHTML = Object.values(g).sort((a, b) => order.indexOf(a.m) - order.indexOf(b.m) || SC[a.scope] - SC[b.scope]).map(r => {
    const M = MED[r.m];
    const lage = r.scope === 'site' ? (r.m === 'abwasser' ? `ab ${fmt(Math.max(.8, c.frost))} m Tiefe, ${fmt(c.slope, 1)} % Gefälle zum Revisionsschacht` : `Überdeckung ${fmt(r.m === 'wasser' ? Math.max(c.depth.wasser, c.frost) : c.depth[r.m])} m, im Graben`) : r.scope === 'ext' ? (r.m === 'abwasser' ? `Sohle am Schacht ca. ${fmt(-ak.pts[1][1])} m, Kanal −${fmt(c.kanal)} m` : r.m === 'regen' ? 'Überdeckung ca. 0,80 m' : r.m === 'heizung' ? 'frostfrei, ca. 0,60 m' : `Überdeckung ${fmt(c.depth[r.m])} m`) : r.m === 'abwasser' ? `Grundleitung ${fmt(c.slope, 1)} %, Fallleitung über Dach` : r.m === 'heizung' ? 'Estrich (FBH), Schacht' : 'Installationsschacht, Decke/Wand';
    return `<tr><td><span class="sw" style="background:${M.c}"></span>${M.n}</td><td>${{ ext: 'Anschluss / Außen', int: 'Hausinstallation', site: 'Außenanlagen' }[r.scope]}</td><td class="n">${fmt(r.len, 1)} m</td><td>${lage}</td><td>${r.scope !== 'int' ? M.mat.split(',')[0] : M.mat.split(',').slice(-1)[0].trim()}</td></tr>`;
  }).join('');
  $('#checks').innerHTML = model.checks.map(([l, t]) => `<li class="${l}">${esc(t)}</li>`).join('');
}
function refresh2D() { syncSecCtl(); drawSection(); renderList(); }

function commit(keepRooms) { save(); if (!keepRooms) renderRooms(); renderSite(); renderHaus(); renderConn(); renderFloors(); renderTools(); renderUnder(); renderPhotos(); renderData(); build(); resize(); refresh2D(); setTitle(); }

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
$('#bOpen').onclick = openProject; $('#bExport').onclick = exportMenu; $('#bSave').onclick = () => saveProject(false);
$('#undo').onclick = undo;

if (NATIVE) {
  NATIVE.onMenu(a => {
    if (a.startsWith('mode:')) return setMode(['aussen', 'innen', 'grundriss', 'schnitt', 'begehen'][+a.slice(5)]);
    ({ new: newProject, open: openProject, save: () => saveProject(false), saveAs: () => saveProject(true), import: () => $('#fileIn').click(),
      undo: () => { const t = document.activeElement; if (t && /INPUT|TEXTAREA/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox') document.execCommand('undo'); else undo(); }, importCsv: () => { $('#fileIn').accept = '.csv,.txt,.tsv'; $('#fileIn').click(); setTimeout(() => $('#fileIn').accept = '.pdf,image/*,.csv,.txt,.json,.hausplan', 500); }, exportSvg, exportPng, exportLines, exportRooms, exportPdf, exportDxf, exportSite, exportMenu, licenses: showLicenses })[a]?.();
  });
  NATIVE.onOpenFile(f => openProjectText(f.content, f.path, f.path));
}

// Testzugang für automatische Prüfungen (nur mit ?selftest in der Adresse)
if (new URLSearchParams(location.search).has('selftest')) window.__hp = { buildReport, sitePrims, floorPrims, allSheets, toDxf, get S() { return S; } };

/* ---------- Start ---------- */
async function boot() {
  let restored = null, wasDirty = false;
  try {
    const txt = NATIVE ? await NATIVE.autosaveRead() : localStorage.getItem(LS);
    if (txt) { const d = JSON.parse(txt); restored = unpack(d); filePath = typeof d.filePath === 'string' ? d.filePath : null; wasDirty = !!d.dirty; }
  } catch (e) { restored = null; }
  S = restored || sample();
  renderLayers();
  $('#tLabels').setAttribute('aria-pressed', ui.labels); $('#tSoil').setAttribute('aria-pressed', ui.soilT); $('#tFlow').setAttribute('aria-pressed', !!ui.flow);
  commit(); dirty = false; setTitle();
  setMode(ONE(ui.mode, ['aussen', 'innen', 'grundriss', 'schnitt', 'begehen'], 'aussen'));
  dirty = wasDirty; setTitle();
  loop();
  if (!restored) setTimeout(() => toast('Tipp: Grundriss (PDF/Bild), Fotos oder eine Raumliste einfach ins Fenster ziehen.'), 900);
}
boot();
