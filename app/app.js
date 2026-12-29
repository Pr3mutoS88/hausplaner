// Diese Datei wird aus app/src/*.js erzeugt (npm run bundle). Bitte dort ändern.
// Hausplaner 3D – Oberfläche, 3D-Modell, Schnitt und Importe
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toDxf, toSvg, bounds, chooseScale, offset, medLayer, LAYERS } from './export.js';
import { objArea, KINDS, GROUPS, SURFACES, FENCES, GATES, CONN_N, floorY, isBuilding, newObject, newFence, o2w, w2o, corners, aabb, inside, edgePoint, houseRect, roofG, roofRise, objRoof, fenceSegs, fenceLength, fenceHit, routeAround, pathLen, siteChecks, quantities, cutInterval, pondDepth } from './aussen.js';
import { PLANTS, PLANT_TYPES, plantSize, SWITCHING, pondCalc } from './garten.js';
import { STANDARDS, GENS, EMIT, roomLoad, radiatorLen, energyBalance, PRICE_E } from './energie.js';
import { IfcFile, str as ifcStr, real } from './ifc.js';
import { EN } from './sprache-en.js';
import { WALLMAT, FLOORMAT, STYLES, SHADES, RAL, NCS, FURN_CATS, finishQty, FACADE, SOCKEL, ROOFMAT, WINCOL } from './einrichtung.js';
import { stairSteps, LIB, LIBGROUPS, isWallEl, isWallMount, newItem, itemBox, frontDir, roomAt, OPKINDS, newOp, dinSuggest, DIN_NOTE, circuits, itemChecks, stairCalc, PRICES, priceOf, costs, RUNOFF, rainCalc, sunPos, deTime, sunVec, compass, pvRoof, pvFactor, MODULE, terrainY, excavation, refMeasure, polyLen } from './ausbau.js';

const NATIVE = window.native || null;
const APP_VERSION = '2.6.0';
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 2) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const sg = n => (n >= 0 ? '+' : '−') + fmt(Math.abs(n));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------- Sprache der Oberfläche ---------- */
// Deutsch ist die Grundsprache. Für Englisch übersetzt ein Beobachter alle Texte der Oberfläche beim Anzeigen.
// Pläne, Leistungsverzeichnis, Nachweise und andere Ausgaben bleiben deutsch (deutsche Normen und Ämter).
const LANG = (() => { try { return localStorage.getItem('hp_lang') === 'en' ? 'en' : 'de'; } catch (e) { return 'de'; } })();
const I18N_NUM = /[-+−]?\d+(?:[.,]\d+)*/g, I18N_Q = /„([^“]*)“/g;
const numEn = m => /^[-+−]?\d{1,3}(\.\d{3})*,\d+$|^[-+−]?\d+,\d+$/.test(m) ? m.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(m) ? m.replace(/\./g, ',') : m;
function trSeg(s) {
  if (EN[s] !== undefined) return EN[s];
  const names = [], nums = []; const k = s.replace(I18N_Q, (m, n) => { names.push(EN[n] ?? n); return '„*“'; }).replace(I18N_NUM, m => { nums.push(m); return '#'; });
  const t = EN[k]; if (t === undefined) return null;
  let i = 0, j = 0; return t.replace(/„\*“/g, () => '“' + (names[j++] ?? '') + '”').replace(/#/g, () => numEn(nums[i++] ?? '#'));
}
function trText(s) {
  const t = s.trim().replace(/\s+/g, ' '); if (!t || !/[A-Za-zÄÖÜäöüß]/.test(t)) return null;
  let r = trSeg(t);
  if (r === null && t.includes(' · ')) { const parts = t.split(' · '), out = parts.map(p => trSeg(p.trim()) ?? p); if (out.some((p, i) => p !== parts[i])) r = out.join(' · '); }
  if (r === null && /^· /.test(t)) { const x = trSeg(t.slice(2)); if (x !== null) r = '· ' + x; }
  return r === null ? null : (s.match(/^\s*/)[0] + r + s.match(/\s*$/)[0]);
}
const TR_ATTR = ['title', 'placeholder', 'aria-label'];
function trNode(root) {
  const one = n => {
    if (n.nodeType === 3) { const p = n.parentElement; if (!p || p.closest('script,style,textarea,[data-notr]')) return; const v = trText(n.nodeValue); if (v !== null && v !== n.nodeValue) n.nodeValue = v; return; }
    if (n.nodeType !== 1) return; for (const a of TR_ATTR) { const v0 = n.getAttribute(a); if (v0) { const v = trText(v0); if (v !== null && v !== v0) n.setAttribute(a, v); } }
  };
  if (root.nodeType === 3) return one(root); if (root.nodeType !== 1) return; one(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n; while ((n = w.nextNode())) one(n);
}
if (LANG === 'en') {
  document.documentElement.lang = 'en';
  const run = () => { trNode(document.body); new MutationObserver(recs => { for (const r of recs) { if (r.type === 'childList') r.addedNodes.forEach(trNode); else trNode(r.target); } })
    .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: TR_ATTR }); };
  if (document.body) run(); else document.addEventListener('DOMContentLoaded', run);
}
// Umschalten: Stand sichern, Menü des Programms anpassen, neu laden
function setLang(l) {
  try { localStorage.setItem('hp_lang', l); } catch (e) { /* egal */ }
  try { persist(true); } catch (e) { /* egal */ }
  Promise.resolve(NATIVE?.setLang?.(l)).finally(() => location.reload());
}
/* ---------- Stammdaten ---------- */
const MED = {
  strom: { n: 'Strom', c: '#e8b400', r: .035, mat: 'NAYY-J 4×35 mm² (Anschluss), innen NYM-J' },
  telekom: { n: 'Telekom/Glasfaser', c: '#2e9e4f', r: .025, mat: 'Speedpipe Ø 12 mm / Leerrohr DN 50' },
  wasser: { n: 'Kaltwasser', c: '#1f6fd1', r: .04, mat: 'PE-HD da 32 (Anschluss), innen Verbundrohr' },
  warmwasser: { n: 'Warmwasser', c: '#e0302a', r: .032, mat: 'Verbundrohr 20 mm, gedämmt' },
  gas: { n: 'Gas', c: '#8e5bd0', r: .035, mat: 'PE 100 da 32, innen Stahl/Kupfer' },
  oel: { n: 'Heizöl', c: '#6b5a3a', r: .03, mat: 'Füllleitung DN 50 Stahl, Entlüftung DN 50, Saugleitung Cu 8 mm' },
  abwasser: { n: 'Schmutzwasser', c: '#8a5a2b', r: .08, mat: 'KG-PVC DN 150, innen HT DN 100' },
  regen: { n: 'Regenwasser', c: '#5f8fa8', r: .065, mat: 'KG-PVC DN 125, Fallrohr DN 100' },
  heizung: { n: 'Heizung', c: '#ee7d22', r: .028, mat: 'Verbundrohr 26 mm, FBH PE-Xa 16 mm' }
};
const TYPES = { wohnen: ['Wohnen', '#eadcc4'], kueche: ['Küche', '#f0e0ae'], bad: ['Bad', '#bde0ec'], wc: ['WC', '#cde6ef'], schlafen: ['Schlafen', '#dad3ea'], kind: ['Kinderzimmer', '#ecd3dd'], arbeiten: ['Arbeiten', '#d6e4cc'], flur: ['Flur/Diele', '#e2e2de'], hwr: ['Hauswirtschaft', '#c6dfe0'], technik: ['Technik/HAR', '#d5cfc4'], abstell: ['Abstellraum', '#dcd9d0'], hobby: ['Hobby', '#e5dbc8'], garage: ['Garage', '#c9c9c4'] };
const WET = new Set(['kueche', 'bad', 'wc', 'hwr']);
const HEAT = new Set(['wohnen', 'kueche', 'bad', 'wc', 'schlafen', 'kind', 'arbeiten', 'flur', 'hobby', 'hwr']);
const MAINS = { abwasser: { z: -5.5, n: 'Kanal DN 300 (Mischsystem)', r: .17 }, wasser: { z: -1.9, d: 1.6, n: 'Wasser-Versorgungsltg. DN 100', r: .07 }, gas: { z: -1.4, d: 1.1, n: 'Gas-Versorgungsltg. DN 100', r: .06 }, strom: { z: -.9, d: .8, n: 'Niederspannungskabel 0,4 kV', r: .04 }, telekom: { z: -.5, d: .6, n: 'Telekom-/Glasfasertrasse', r: .035 } };
const T = .365, TI = .115, SL = .2, OV = .5, STREET0 = -9;
const WALLK = { aussen: { n: 'Außenwand', t: .365 }, innen: { n: 'Innenwand (tragend)', t: .175 }, trocken: { n: 'Trockenbauwand', t: .125 }, brand: { n: 'Brandwand', t: .24 } };

const R = (id, f, name, type, x, z, w, d) => ({ id, f, name, type, x, z, w, d });
const baseProject = () => ({
  v: 1, name: 'Neues Haus',
  plot: { w: 22, d: 34 },
  house: { x: 5.5, z: 7, w: 11, d: 10, cellar: true, dg: false, knee: 1.0, floors: 2, fh: 2.75, roof: 'sattel', pitch: 38, ridge: 'x', color: '#ece7df', roofColor: '#8a3b2b' },
  conn: { off: 2.2, depth: { strom: .7, telekom: .6, gas: 1.0, wasser: 1.4 }, kanal: 3.5, slope: 2, frost: .8, heat: 'wp', emit: 'fbh', regen: 'zisterne', zis: { x: 4, z: 27 }, shaft: { x: 3.8, z: 3.0 } },
  rooms: [], walls: [], objects: [], fences: [], assets: {}, underlays: [], photos: [], roofOps: [], wings: [], phases: [], diary: [], offers: [], budget: 0,
  items: [], ops: null, prices: {}, variants: [], asbuilt: [],
  loc: { lat: 51.2, lon: 10.4, north: 0, place: '' }, pv: { on: false, faces: [true, true, true, true, true, true, true, true] }, terrain: { on: false, vl: 0, vr: 0, hl: 0, hr: 0 },
  rain: { mm: 750, persons: 4, garden: 80, storm: 30, pore: .35, kf: 1e-5 },
  energy: { std: 'geg', te: -12, persons: 4, bat: 0, gt: 3500 }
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
  const I = (k, f, x, z, extra) => newItem(k, f, null, x, z, extra);
  p.items = [
    I('treppe', -1, 4.7, 2.55, { name: 'Kellertreppe', d: 3.7 }), I('treppe', 0, 4.7, 2.55, { name: 'Treppe EG–OG', d: 3.7 }),
    I('innentuer', 0, 4.2, 2.6, { name: 'Tür Küche', rot: 90 }), I('innentuer', 0, 7.6, 2.2, { name: 'Tür WC' }), I('innentuer', 0, 9.8, 2.2, { name: 'Tür HWR' }),
    I('innentuer', 0, 4.6, 4.4, { name: 'Tür Wohnen' }), I('innentuer', 0, 9, 4.4, { name: 'Tür Arbeiten' }), I('innentuer', 0, 6.8, 3.3, { name: 'Tür Garderobe', rot: 90 }),
    I('innentuer', 1, 3.6, 1.9, { name: 'Tür Bad', rot: 90 }), I('innentuer', 1, 5.6, 2.2, { name: 'Tür Kind 1', rot: 90 }), I('innentuer', 1, 4.1, 5, { name: 'Tür Schlafen' }), I('innentuer', 1, 5.1, 5, { name: 'Tür Kind 2' }),
    I('kueche', 0, 2.1, .4, { rot: 180, w: 3.4 }), I('kuehlschrank', 0, .4, 2.3, { rot: 90 }), I('essplatz', 0, 2.4, 6.4), I('sofa', 0, 3.2, 9.4), I('couchtisch', 0, 3.2, 8.3), I('tvmoebel', 0, 3.2, 4.75, { rot: 180 }),
    I('kamin', 0, 6.3, 9.45), I('schreibtisch', 0, 9, 9.5), I('regal', 0, 10.75, 6.6, { rot: -90 }), I('wc', 0, 7.7, .4, { rot: 180 }), I('waschtisch', 0, 8.37, 1.8, { rot: -90, w: .6, d: .45 }), I('waschmaschine', 0, 9, .4, { rot: 180 }), I('trockner', 0, 9.7, .4, { rot: 180 }), I('garderobe', 0, 10.8, 3.3, { rot: -90, w: 1.6 }),
    I('doppelbett', 1, 2.75, 8.9), I('schrank', 1, .31, 7, { rot: 90, w: 2.4 }), I('wanne', 1, 1.75, .45, { rot: 180 }), I('waschtisch', 1, .3, 2.5, { rot: 90, w: 1.2 }), I('wc', 1, 3.2, 2.8, { rot: -90 }), I('dusche', 1, 3.13, .5, { rot: 180 }),
    I('kinderbett', 1, 10, 1.2, { rot: -90 }), I('schreibtisch', 1, 7.5, .45, { rot: 180 }), I('kinderbett', 1, 10, 8.8, { rot: -90 }), I('schreibtisch', 1, 7.5, 9.55)
  ];
  p.asbuilt = [{ id: 'asb1', m: 'wasser', name: 'Hausanschluss Wasser', date: '2026-09-15', depth: 1.4, pts: [[h.x + 2.4, 0], [h.x + 2.4, h.z]], note: 'Trassenwarnband 0,4 m über Rohr. Foto vor dem Verfüllen.' }];
  const R2 = (id, name, type, x, z, w, d) => ({ id, f: 0, b: gast.id, name, type, x, z, w, d });
  p.rooms.push(R2('g1', 'Wohnen', 'wohnen', 0, 2.5, 7, 3), R2('g2', 'Duschbad', 'bad', 0, 0, 2.5, 2.5), R2('g3', 'Schlafen', 'schlafen', 2.5, 0, 4.5, 2.5));
  return p;
}
const sample = () => sampleSite({
  ...baseProject(), name: 'Beispielhaus',
  rooms: [
    R('k1', -1, 'Hausanschluss/Technik', 'technik', 0, 0, 4.6, 4.2), R('k2', -1, 'Vorrat', 'abstell', 4.6, 0, 2.9, 4.2), R('k3', -1, 'Waschen', 'hwr', 7.5, 0, 3.5, 4.2), R('k4', -1, 'Hobby', 'hobby', 0, 4.2, 6.5, 5.8), R('k5', -1, 'Keller', 'abstell', 6.5, 4.2, 4.5, 5.8),
    R('e1', 0, 'Küche', 'kueche', 0, 0, 4.2, 4.4), R('e2', 0, 'Diele', 'flur', 4.2, 0, 2.6, 4.4), R('e3', 0, 'WC', 'wc', 6.8, 0, 1.8, 2.2), R('e4', 0, 'HWR', 'hwr', 8.6, 0, 2.4, 2.2), R('e5', 0, 'Garderobe', 'abstell', 6.8, 2.2, 4.2, 2.2), R('e6', 0, 'Wohnen/Essen', 'wohnen', 0, 4.4, 7, 5.6), R('e7', 0, 'Arbeiten', 'arbeiten', 7, 4.4, 4, 5.6),
    R('o1', 1, 'Bad', 'bad', 0, 0, 3.6, 3.4), R('o2', 1, 'Ankleide', 'abstell', 0, 3.4, 3.6, 1.6), R('o3', 1, 'Flur', 'flur', 3.6, 0, 2, 5), R('o4', 1, 'Kind 1', 'kind', 5.6, 0, 5.4, 5), R('o5', 1, 'Schlafen', 'schlafen', 0, 5, 4.6, 5), R('o6', 1, 'Kind 2', 'kind', 4.6, 5, 6.4, 5)
  ]
});
// Räume des Haupthauses (ohne Räume in Nebengebäuden)
const HR = () => S.rooms.filter(r => !r.b);
// Liest Projektdaten ein und erzwingt gültige Typen und Wertebereiche. Werte aus Dateien
// landen in HTML, SVG und 3D, deshalb wird hier nichts ungeprüft übernommen.
const N = (v, d, a = -1e4, b = 1e4) => { v = Number(v); return Number.isFinite(v) ? clamp(v, a, b) : d; };
const PTS = (p, min) => Array.isArray(p) && p.length >= min && p.length <= 400 && p.every(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)) ? p.map(q => [clamp(q[0], -60, 120), clamp(q[1], -60, 120)]) : null;
const STR = (v, d = '', n = 120) => typeof v === 'string' ? v.slice(0, n) : d;
// Oberflächen eines Raums (2.0)
const FIN = f => { if (!f || typeof f !== 'object') return null; const o = {};
  if (f.wall) o.wall = { m: WALLMAT[f.wall.m] ? f.wall.m : 'farbe', c: COL(f.wall.c, '#f3f1ed'), code: STR(f.wall.code, '', 30) };
  if (f.floor && FLOORMAT[f.floor.m]) o.floor = { m: f.floor.m, ...(COL(f.floor.c, null) ? { c: f.floor.c } : {}) };
  if (f.ceil) o.ceil = { c: COL(f.ceil.c, '#f6f5f1'), code: STR(f.ceil.code, '', 30) };
  if (Number.isFinite(+f.tileH) && +f.tileH > 0) { o.tileH = clamp(+f.tileH, .1, 3); o.tileC = COL(f.tileC, '#e8e6e1'); }
  return Object.keys(o).length ? o : null; };
const COL = (v, d) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const ONE = (v, list, d) => list.includes(v) ? v : d;
const ID = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : null;
const IMG = v => typeof v === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null;
// Umbau: abgebrochene Bauteile werden mit den übrigen geprüft und danach wieder getrennt abgelegt
const AB_KEYS = ['walls', 'ops', 'objects', 'wings', 'fences', 'rooms', 'items'];
const PHX = q => ({ ...(q.ph === 'b' ? { ph: 'b' } : {}), ...(q._ab ? { _ab: 1 } : {}), ...(typeof q.nm0 === 'string' && q.nm0 ? { nm0: q.nm0.slice(0, 60) } : {}) });
function umbauMerge(s) {
  const A = s.umbau?.on && s.umbau.ab; if (!A || typeof A !== 'object') return s; const m = { ...s };
  for (const k of AB_KEYS) if (Array.isArray(A[k]) && A[k].length) m[k] = [...(Array.isArray(s[k]) ? s[k] : k === 'ops' ? [] : []), ...A[k].filter(Boolean).map(q => ({ ...q, _ab: 1 }))];
  return m;
}
function umbauSplit(o, s) {
  if (!s.umbau?.on) { for (const k of AB_KEYS) if (Array.isArray(o[k])) o[k] = o[k].filter(q => !q._ab).map(q => { delete q.ph; return q; }); return; }
  const ab = {}; for (const k of AB_KEYS) { const L = Array.isArray(o[k]) ? o[k] : []; ab[k] = L.filter(q => q._ab).map(q => { delete q._ab; q.ph = 'b'; return q; }); if (Array.isArray(o[k])) o[k] = L.filter(q => !q._ab); }
  o.umbau = { on: true, ab, ...(s.umbau.date && /^\d{4}-\d{2}-\d{2}$/.test(s.umbau.date) ? { date: s.umbau.date } : {}) };
}
function migrate(src) {
  const b = baseProject(), s = umbauMerge(src && typeof src === 'object' ? src : {}), o = {};
  const P = s.plot || {}, h = s.house || {}, c = s.conn || {}, cd = c.depth || {}, bh = b.house, bc = b.conn;
  o.v = 1; o.name = STR(s.name, b.name, 80) || b.name;
  o.plot = { w: N(P.w, b.plot.w, 8, 200), d: N(P.d, b.plot.d, 10, 300), ...(PTS(P.poly, 3) ? { poly: PTS(P.poly, 3).map(([x, z]) => [Math.max(0, x), Math.max(0, z)]) } : {}), ...(P.bf ? { bf: { on: !!P.bf.on, front: N(P.bf.front, 3, 0, 50), side: N(P.bf.side, 3, 0, 50) } } : {}) };
  o.house = { x: N(h.x, bh.x, -50, 200), z: N(h.z, bh.z, -50, 300), w: N(h.w, bh.w, 4, 40), d: N(h.d, bh.d, 4, 40), cellar: h.cellar === undefined ? bh.cellar : !!h.cellar,
    floors: Math.round(N(h.floors, bh.floors, 1, 3)), fh: N(h.fh, bh.fh, 2.4, 3.5), roof: ONE(h.roof, ['sattel', 'walm', 'zelt', 'mansard', 'pult', 'flach'], bh.roof), pitch: N(h.pitch, bh.pitch, 3, 55),
    ridge: ONE(h.ridge, ['x', 'z'], bh.ridge), dg: !!h.dg, knee: N(h.knee, 1, 0, 2), y0: N(h.y0, 0, -3, 5), color: COL(h.color, bh.color), roofColor: COL(h.roofColor, bh.roofColor), ...(h.mode === 'frei' ? { mode: 'frei' } : {}) };
  o.conn = { off: N(c.off, bc.off, 0, 40), depth: Object.fromEntries(Object.entries(bc.depth).map(([k, v]) => [k, N(cd[k], v, .2, 3)])), kanal: N(c.kanal, bc.kanal, 1, 8), slope: N(c.slope, bc.slope, .5, 5),
    frost: N(c.frost, bc.frost, .4, 2), heat: ONE(c.heat, Object.keys(GENS), bc.heat), emit: ONE(c.emit, ['fbh', 'hk'], 'fbh'), regen: ONE(c.regen, ['zisterne', 'versickerung', 'kanal'], bc.regen),
    zis: { x: N(c.zis?.x, bc.zis.x, -20, 200), z: N(c.zis?.z, bc.zis.z, -20, 300) }, shaft: { x: N(c.shaft?.x, bc.shaft.x, 0, 40), z: N(c.shaft?.z, bc.shaft.z, 0, 40) } };
  o.objects = (Array.isArray(s.objects) ? s.objects : s.objects === undefined && s.house ? [newObject('weg', o.house.x + o.house.w / 2, o.house.z / 2, { name: 'Hauszugang', w: 1.6, d: Math.max(.5, o.house.z) })] : []).slice(0, 300).filter(q => q && KINDS[q.k]).map(q => {
    const K = KINDS[q.k], b = newObject(q.k, 0, 0);
    const v = { id: ID(q.id) || b.id, k: q.k, name: STR(q.name, K.n, 60) || K.n, x: N(q.x, 5, -50, 400), z: N(q.z, 5, -50, 400), w: N(q.w, b.w, .3, 60), d: N(q.d, b.d, .3, 60), rot: N(q.rot, 0, -360, 360) };
    if (K.floors) v.floors = Math.round(N(q.floors, K.floors, 1, 3));
    if (K.g === 'bau') Object.assign(v, { h: N(q.h, b.h, 1.8, 10), roof: ONE(q.roof, ['sattel', 'pult', 'flach'], b.roof), pitch: N(q.pitch, b.pitch, 2, 55), ridge: ONE(q.ridge, ['x', 'z'], 'x'), col: COL(q.col, b.col), roofCol: COL(q.roofCol, b.roofCol) });
    if (K.g === 'wasser') Object.assign(v, { depth: N(q.depth, b.depth, .2, 3.5), shape: ONE(q.shape, ['oval', 'rect'], b.shape) });
    if (K.g === 'flaeche') v.mat = SURFACES[q.mat] ? q.mat : b.mat;
    if (K.g === 'pflanze' && !K.plant) v.h = N(q.h, b.h, .5, 30);
    if (K.plant) { v.sp = PLANTS[q.sp] ? q.sp : 'feldahorn'; v.h = PLANTS[v.sp].h; if (Number.isFinite(+q.n) && +q.n > 1) v.n = Math.round(clamp(+q.n, 1, 500)); }
    if (['garten', 'licht', 'bewaesserung', 'anbau'].includes(K.g)) v.h = N(q.h, b.h, .01, 8);
    if (K.g === 'licht') { v.circ = ['A', 'B', 'C', 'D'].includes(q.circ) ? q.circ : 'A'; v.sw = SWITCHING[q.sw] ? q.sw : 'daemmerung'; }
    if (q.k === 'teich') { if (q.zones === false) v.zones = false; v.tech = Object.fromEntries(['pumpe', 'filter', 'skimmer', 'uv', 'bachlauf', 'licht'].map(k => [k, !!q.tech?.[k]])); }
    if (K.g === 'flaeche' && PTS(q.poly, 3)) v.poly = PTS(q.poly, 3);
    if (K.can) v.conn = Object.fromEntries(K.can.map(m => [m, q.conn ? !!q.conn[m] : b.conn[m]]));
    return Object.assign(v, PHX(q));
  });
  const PT = p => Array.isArray(p) && p.length === 2 ? [N(p[0], 0, -50, 400), N(p[1], 0, -50, 400)] : null;
  o.fences = (Array.isArray(s.fences) ? s.fences : []).slice(0, 100).map(f => f && ({ ...PHX(f), id: ID(f.id) || uid('z'), t: FENCES[f.t] ? f.t : 'doppelstab', h: N(f.h, 1.4, .3, 4), closed: !!f.closed,
    pts: (Array.isArray(f.pts) ? f.pts : []).slice(0, 200).map(PT).filter(Boolean),
    gates: (Array.isArray(f.gates) ? f.gates : []).slice(0, 50).map(g => g && ({ s: Math.round(N(g.s, 0, 0, 199)), pos: N(g.pos, 0, 0, 500), w: N(g.w, 1, .5, 8), k: GATES[g.k] ? g.k : 'tuer' })).filter(Boolean) })).filter(f => f && f.pts.length >= 2);
  const bIds = new Set(o.objects.filter(q => KINDS[q.k].rooms).map(q => q.id)), bFl = id => (o.objects.find(q => q.id === id)?.floors || 1) - 1;
  o.rooms = (Array.isArray(s.rooms) ? s.rooms : []).slice(0, 400).map(r => r && ({ ...PHX(r), id: ID(r.id) || uid('r'), f: Math.round(N(r.f, 0, -1, 2)), ...(bIds.has(r.b) ? { b: r.b, f: Math.round(N(r.f, 0, 0, bFl(r.b))) } : {}), name: STR(r.name, 'Raum', 60) || 'Raum', type: TYPES[r.type] ? r.type : 'wohnen', ...(EMIT[r.heat] ? { heat: r.heat } : {}), ...(PTS(r.poly, 3) ? { poly: PTS(r.poly, 3) } : {}), ...(FIN(r.fin) ? { fin: FIN(r.fin) } : {}), x: N(r.x, 0, -40, 80), z: N(r.z, 0, -40, 80), w: N(r.w, 3, .25, 60), d: N(r.d, 3, .25, 60) })).filter(Boolean);
  const IT = q => { const L = LIB[q.k], v = { id: ID(q.id) || uid('i'), k: q.k, f: Math.round(N(q.f, 0, -1, 2)), name: STR(q.name, L.n, 60) || L.n, x: N(q.x, 0, -5, 80), z: N(q.z, 0, -5, 80), w: N(q.w, L.w || .16, .05, 12), d: N(q.d, L.d || .16, .05, 12), rot: N(q.rot, 0, -360, 360) };
    if (bIds.has(q.b)) { v.b = q.b; v.f = Math.round(N(q.f, 0, 0, bFl(q.b))); } if (q.auto) v.auto = true; if (COL(q.c, null)) v.c = q.c;
    if (L.adj) { v.h = N(q.h, L.h, .05, 6); if (L.slope) v.h2 = N(q.h2, Math.min(v.h, .9), .3, v.h); if (L.shape === 'einbau') v.doors = Math.round(N(q.doors, 0, 0, 12)); }
    if (q.k === 'eigen') { if (!ID(q.mdl) || !s.models?.[q.mdl]) return null; v.mdl = q.mdl; }
    return Object.assign(v, PHX(q)); };
  o.items = (Array.isArray(s.items) ? s.items : []).slice(0, 3000).filter(q => q && LIB[q.k] && (!q.b || bIds.has(q.b))).map(IT).filter(Boolean);
  const P2 = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) ? [N(p[0], 0, -60, 120), N(p[1], 0, -60, 120)] : null;
  o.walls = (Array.isArray(s.walls) ? s.walls : []).slice(0, 1500).filter(q => q && P2(q.a) && P2(q.b) && WALLK[q.k]).map(q => ({ ...PHX(q), id: ID(q.id) || uid('w'), f: Math.round(N(q.f, 0, -1, 2)), a: P2(q.a), b: P2(q.b), ...(P2(q.m) ? { m: P2(q.m) } : {}), k: q.k, t: N(q.t, WALLK[q.k].t, .05, 1) }));
  const wIds = new Set(o.walls.map(q => q.id));
  o.ops = Array.isArray(s.ops) ? s.ops.slice(0, 600).filter(q => q && OPKINDS[q.k] && (['front', 'back', 'left', 'right'].includes(q.side) || wIds.has(q.wall))).map(q => ({ ...PHX(q), id: ID(q.id) || uid('w'), f: Math.round(N(q.f, 0, -1, 2)), side: q.wall && wIds.has(q.wall) ? null : q.side, ...(wIds.has(q.wall) ? { wall: q.wall } : {}), k: q.k, pos: N(q.pos, 1, 0, 60), w: N(q.w, 1.2, .4, 8), h: N(q.h, 1.4, .3, 3), sill: N(q.sill, .9, 0, 2) })) : null;
  if (STYLES[s.style]) o.style = s.style;
  if (s.permit && typeof s.permit === 'object') { const P = s.permit; o.permit = { we: Math.round(N(P.we, 1, 1, 20)), perWE: N(P.perWE, 2, 0, 4), extra: Math.round(N(P.extra, 0, 0, 20)), abstF: N(P.abstF, .4, .2, 1), abstMin: N(P.abstMin, 3, 0, 10) }; }
  if (s.facade && typeof s.facade === 'object') { const f = s.facade; o.facade = { mat: FACADE[f.mat] ? f.mat : 'putz', col: COL(f.col, FACADE[f.mat]?.col || '#efe9df'), sockel: SOCKEL[f.sockel] ? f.sockel : 'putz_dunkel', sockelH: N(f.sockelH, .5, 0, 1.5), win: COL(f.win, '#f4f4f2'), roll: !!f.roll, sill: !!f.sill, roofMat: ROOFMAT[f.roofMat] ? f.roofMat : null, upper: f.upper && FACADE[f.upper.mat] ? { mat: f.upper.mat, col: COL(f.upper.col, FACADE[f.upper.mat].col) } : null }; }
  o.prices = {}; for (const [k] of PRICES) if (Number.isFinite(s.prices?.[k])) o.prices[k] = N(s.prices[k], 0, 0, 1e7);
  const L0 = s.loc || {}; o.loc = { lat: N(L0.lat, 51.2, -66, 66), lon: N(L0.lon, 10.4, -180, 180), north: N(L0.north, 0, -360, 360), place: STR(L0.place, '', 80) };
  o.pv = { on: !!s.pv?.on, faces: Array.from({ length: 8 }, (_, i) => s.pv?.faces?.[i] !== false) };
  const T0 = s.terrain || {}; o.terrain = { on: !!T0.on, vl: N(T0.vl, 0, -20, 20), vr: N(T0.vr, 0, -20, 20), hl: N(T0.hl, 0, -20, 20), hr: N(T0.hr, 0, -20, 20) };
  o.wings = (Array.isArray(s.wings) ? s.wings : []).slice(0, 8).filter(q => q && ['front', 'back', 'left', 'right'].includes(q.side)).map(q => ({ ...PHX(q), id: ID(q.id) || uid('f'), name: STR(q.name, 'Anbau', 40) || 'Anbau', side: q.side, off: N(q.off, 0, -30, 60), w: N(q.w, 5, 2, 40), d: N(q.d, 4, 2, 30), floors: Math.round(N(q.floors, 1, 1, 3)), roof: ONE(q.roof, ['sattel', 'pult', 'flach'], 'flach'), pitch: N(q.pitch, 30, 3, 55), ridge: ONE(q.ridge, ['x', 'z'], 'x') }));
  const DATE = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
  o.phases = (Array.isArray(s.phases) ? s.phases : []).slice(0, 60).filter(Boolean).map(q => ({ id: ID(q.id) || uid('ph'), name: STR(q.name, 'Bauabschnitt', 60) || 'Bauabschnitt', start: DATE(q.start), days: Math.round(N(q.days, 7, 1, 730)), done: !!q.done }));
  o.diary = (Array.isArray(s.diary) ? s.diary : []).slice(0, 2000).filter(Boolean).map(q => ({ id: ID(q.id) || uid('tb'), date: DATE(q.date), title: STR(q.title, '', 120), note: STR(q.note, '', 4000), phase: ID(q.phase) }));
  o.offers = (Array.isArray(s.offers) ? s.offers : []).slice(0, 300).filter(Boolean).map(q => ({ id: ID(q.id) || uid('an'), g: STR(q.g, 'Sonstiges', 40), firm: STR(q.firm, '', 80), amount: N(q.amount, 0, 0, 1e8), date: DATE(q.date), status: ONE(q.status, ['offen', 'beauftragt', 'abgelehnt'], 'offen'), note: STR(q.note, '', 500) }));
  o.budget = N(s.budget, 0, 0, 1e9);
  o.roofOps = (Array.isArray(s.roofOps) ? s.roofOps : []).slice(0, 40).filter(q => q && ['dachfenster', 'gaube'].includes(q.k)).map(q => ({ id: ID(q.id) || uid('d'), k: q.k, face: q.face ? 1 : 0, u: N(q.u, 2, -5, 60), v: N(q.v, 1.5, 0, 30), w: N(q.w, q.k === 'gaube' ? 2.2 : .78, .4, 12), h: N(q.h, q.k === 'gaube' ? 1.4 : 1.18, .4, 3) }));
  const EN = s.energy || {}; o.energy = { std: STANDARDS[EN.std] ? EN.std : 'geg', te: N(EN.te, -12, -30, 5), persons: Math.round(N(EN.persons, 4, 1, 20)), bat: N(EN.bat, 0, 0, 100), gt: N(EN.gt, 3500, 1500, 6000) };
  const RN = s.rain || {}; o.rain = { mm: N(RN.mm, 750, 200, 3000), persons: Math.round(N(RN.persons, 4, 0, 30)), garden: N(RN.garden, 80, 0, 5000), storm: N(RN.storm, 30, 5, 100), pore: N(RN.pore, .35, .2, .97), kf: N(RN.kf, 1e-5, 1e-7, 1e-2) };
  o.asbuilt = (Array.isArray(s.asbuilt) ? s.asbuilt : []).slice(0, 300).map(a => a && MED[a.m] && ({ id: ID(a.id) || uid('b'), m: a.m, name: STR(a.name, MED[a.m].n, 80) || MED[a.m].n, date: typeof a.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : '',
    depth: N(a.depth, .8, 0, 8), note: STR(a.note, '', 2000), pts: (Array.isArray(a.pts) ? a.pts : []).slice(0, 200).map(PT).filter(Boolean) })).filter(a => a && a.pts.length);
  // Varianten: gespeicherte Stände ohne Bilder und ohne eigene Varianten
  o.variants = (Array.isArray(s.variants) ? s.variants : []).slice(0, 20).filter(v => v && v.p && v.p.house).map(v => ({ id: ID(v.id) || uid('v'), name: STR(v.name, 'Variante', 60) || 'Variante', date: STR(v.date, '', 30), p: v.p }));
  o.assets = {};
  for (const [k, a] of Object.entries(s.assets && typeof s.assets === 'object' ? s.assets : {})) {
    const data = IMG(a?.data); if (!ID(k) || !data) continue;
    o.assets[k] = { name: STR(a.name, 'Bild', 120), data, thumb: IMG(a.thumb) || data, w: N(a.w, 1, 1, 20000), h: N(a.h, 1, 1, 20000), ...(a.ptW ? { ptW: N(a.ptW, 0, 1, 50000) } : {}) };
  }
  o.underlays = (Array.isArray(s.underlays) ? s.underlays : []).filter(u => u && o.assets[u.asset]).map(u => ({ id: ID(u.id) || uid('u'), asset: u.asset, f: u.f === 'site' ? 'site' : Math.round(N(u.f, 0, -1, 2)),
    x: N(u.x, 0), z: N(u.z, 0), w: N(u.w, 10, .1, 2000), rot: N(u.rot, 0, -180, 180), op: N(u.op, .65, .05, 1), on: u.on !== false }));
  o.photos = (Array.isArray(s.photos) ? s.photos : []).filter(p => p && o.assets[p.asset]).map(p => ({ id: ID(p.id) || uid('p'), asset: p.asset, room: ID(p.room), obj: ID(p.obj), asb: ID(p.asb), dia: ID(p.dia), m: MED[p.m] ? p.m : null,
    note: STR(p.note, '', 2000), date: typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : '' }));
  if (s.pk && typeof s.pk === 'object') { const pk = {}; for (const k of ['bauherr', 'ort', 'gemarkung', 'flur', 'flst', 'stand', 'verfasser']) { const v = STR(s.pk[k], '', 120); if (v) pk[k] = v; } if (Object.keys(pk).length) o.pk = pk; }
  o.models = {}; for (const [k, m] of Object.entries(s.models && typeof s.models === 'object' ? s.models : {})) {
    if (!ID(k) || !m || !['glb', 'obj'].includes(m.kind) || typeof m.data !== 'string' || m.data.length > 40e6) continue; if (m.kind === 'glb' && !/^[A-Za-z0-9+/=]+$/.test(m.data.slice(0, 2000))) continue;
    o.models[k] = { name: STR(m.name, 'Modell', 80) || 'Modell', kind: m.kind, data: m.data, w: N(m.w, 1, .01, 50), d: N(m.d, 1, .01, 50), h: N(m.h, 1, .01, 50) };
  }
  if (s.geo && typeof s.geo === 'object' && Number.isFinite(+s.geo.E0)) { const G = s.geo, n = k => Number.isFinite(+G[k]) ? +G[k] : 0; o.geo = { zone: G.zone === 33 ? 33 : 32, E0: n('E0'), N0: n('N0'), ux: n('ux'), uy: n('uy'), vx: n('vx'), vy: n('vy'), dx: n('dx'), flst: STR(G.flst, '', 60), ...(Number.isFinite(+G.h0) && G.h0 !== null ? { h0: +G.h0 } : {}) }; }
  umbauSplit(o, s);
  return o;
}

/* ---------- Hausvorlagen (2.2) ---------- */
// Räume je Geschoss als [Name, Typ, x, z, Breite, Tiefe] in Hauskoordinaten (ab linker vorderer Außenecke)
const tplRooms = (fl) => Object.entries(fl).flatMap(([f, list]) => list.map(([n, t, x, z, w, d], i) => R(`t${f}${i}`, +f, n, t, x, z, w, d)));
const tplSite = (p, garage) => { const h = p.house; p.objects = [newObject('weg', h.x + Math.min(2.5, h.w / 3), h.z / 2, { name: 'Hauszugang', w: 1.4, d: h.z }), ...(garage ? [newObject(garage, h.x + h.w + 2.6, h.z + 3, { name: garage === 'carport' ? 'Carport' : 'Garage' }), newObject('weg', h.x + h.w + 2.6, h.z / 2, { name: 'Zufahrt', w: 3.2, d: h.z, mat: 'pflaster' })] : []), newObject('terrasse', h.x + h.w / 2, h.z + h.d + 2, { name: 'Terrasse', w: Math.min(6, h.w - 1), d: 3.5 })]; return p; };
const TEMPLATES = {
  stadtvilla: { n: 'Stadtvilla', d: '10 × 10 m, zwei Vollgeschosse, Walmdach, ca. 150 m² Wohnfläche', make: () => tplSite({ ...baseProject(), name: 'Stadtvilla', plot: { w: 20, d: 30 },
    house: { ...baseProject().house, x: 4, z: 6, w: 10, d: 10, cellar: false, floors: 2, roof: 'walm', pitch: 22, color: '#f2f0eb', roofColor: '#3b3e42' }, facade: { ...FAC0, col: '#f2f0eb', win: '#383e42', roofMat: 'ziegel_anthrazit' },
    rooms: tplRooms({ 0: [['Diele', 'flur', 0, 0, 3.5, 4.5], ['WC', 'wc', 3.5, 0, 1.8, 2.2], ['HWR', 'hwr', 3.5, 2.2, 1.8, 2.3], ['Arbeiten', 'arbeiten', 5.3, 0, 4.7, 4.5], ['Wohnen', 'wohnen', 0, 4.5, 6, 5.5], ['Küche / Essen', 'kueche', 6, 4.5, 4, 5.5]],
      1: [['Kind 2', 'kind', 0, 0, 4, 5.5], ['Bad', 'bad', 4, 0, 3, 3], ['Ankleide', 'abstell', 4, 3, 3, 2.5], ['Flur', 'flur', 7, 0, 3, 5.5], ['Eltern', 'schlafen', 0, 5.5, 5, 4.5], ['Kind 1', 'kind', 5, 5.5, 5, 4.5]] }) }, 'garage') },
  bungalow: { n: 'Bungalow', d: '14 × 11 m, ebenerdig und barrierearm, Walmdach, ca. 135 m²', make: () => tplSite({ ...baseProject(), name: 'Bungalow', plot: { w: 24, d: 30 },
    house: { ...baseProject().house, x: 4, z: 6, w: 14, d: 11, cellar: false, floors: 1, roof: 'walm', pitch: 25, color: '#efe9df', roofColor: '#a54a32' }, facade: { ...FAC0, roofMat: 'ziegel' },
    rooms: tplRooms({ 0: [['Küche', 'kueche', 0, 0, 4, 5], ['Diele', 'flur', 4, 0, 2.5, 5], ['WC', 'wc', 6.5, 0, 2, 2.5], ['HWR', 'hwr', 6.5, 2.5, 2, 2.5], ['Bad', 'bad', 8.5, 0, 2.5, 5], ['Gast / Büro', 'arbeiten', 11, 0, 3, 5], ['Wohnen / Essen', 'wohnen', 0, 5, 8, 6], ['Schlafen', 'schlafen', 8, 5, 6, 6]] }) }, 'carport') },
  dhh: { n: 'Doppelhaushälfte', d: '6,5 × 11 m, zwei Geschosse, Satteldach, schmales Grundstück', make: () => tplSite({ ...baseProject(), name: 'Doppelhaushälfte', plot: { w: 9, d: 32 },
    house: { ...baseProject().house, x: 0, z: 6, w: 6.5, d: 11, cellar: true, floors: 2, roof: 'sattel', pitch: 40, ridge: 'z', color: '#efe9df', roofColor: '#8a3b2b' },
    rooms: tplRooms({ '-1': [['Technik', 'technik', 0, 0, 3.2, 4.5], ['Keller', 'abstell', 3.2, 0, 3.3, 4.5], ['Hobby', 'hobby', 0, 4.5, 6.5, 6.5]],
      0: [['Diele', 'flur', 0, 0, 2.5, 4.5], ['WC', 'wc', 2.5, 0, 1.6, 2], ['HWR', 'hwr', 2.5, 2, 1.6, 2.5], ['Küche', 'kueche', 4.1, 0, 2.4, 4.5], ['Wohnen / Essen', 'wohnen', 0, 4.5, 6.5, 6.5]],
      1: [['Kind 1', 'kind', 0, 0, 3.25, 4.5], ['Kind 2', 'kind', 3.25, 0, 3.25, 4.5], ['Bad', 'bad', 0, 4.5, 3, 3], ['Flur', 'flur', 3, 4.5, 3.5, 3], ['Eltern', 'schlafen', 0, 7.5, 6.5, 3.5]] }) }, null) },
  hanghaus: { n: 'Haus am Hang', d: 'Gelände hinten 3 m höher, Untergeschoss zur Talseite offen, Satteldach', make: () => { const p = sample(); p.name = 'Haus am Hang'; p.terrain = { on: true, vl: 0, vr: 0, hl: 3, hr: 3 }; return p; } },
  lhaus: { n: 'Winkelhaus (L-Form)', d: '11 × 9 m mit Flügel 5 × 5 m, Satteldächer', make: () => { const p = tplSite({ ...baseProject(), name: 'Winkelhaus', plot: { w: 24, d: 32 },
    house: { ...baseProject().house, x: 4, z: 6, w: 11, d: 9, cellar: false, floors: 2, roof: 'sattel', pitch: 38, color: '#efe9df', roofColor: '#8a3b2b' },
    rooms: tplRooms({ 0: [['Diele', 'flur', 0, 0, 3, 4], ['WC', 'wc', 3, 0, 1.8, 2], ['Küche', 'kueche', 4.8, 0, 6.2, 4], ['Wohnen / Essen', 'wohnen', 0, 4, 11, 5], ['Arbeiten', 'arbeiten', 6, 9, 5, 5]], 1: [['Bad', 'bad', 0, 0, 3, 4], ['Flur', 'flur', 3, 0, 2, 9], ['Kind 1', 'kind', 5, 0, 6, 4], ['Eltern', 'schlafen', 0, 4, 5, 5], ['Kind 2', 'kind', 5, 4, 6, 5]] }) }, 'garage');
    p.wings = [{ id: 'wl', name: 'Flügel', side: 'back', off: 6, w: 5, d: 5, floors: 1, roof: 'sattel', pitch: 38, ridge: 'z' }]; return p; } }
};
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
  const mu = new Set(S.items.map(i => i.mdl).filter(Boolean)), models = Object.fromEntries(Object.entries(S.models || {}).filter(([k]) => mu.has(k)));
  return { format: 'hausplaner', version: 1, app: APP_VERSION, saved: new Date().toISOString(), project: { ...S, assets, models } };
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
const snapState = () => JSON.stringify(S, (k, v) => k === 'assets' || k === 'models' ? undefined : v);
const push = () => { hist.push(snapState()); if (hist.length > 60) hist.shift(); };
function undo() { if (!hist.length) return toast('Nichts zum Rückgängigmachen'); const a = S.assets, md = S.models; S = JSON.parse(hist.pop()); S.assets = a; S.models = md; commit(); }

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
// Dachgeschoss (ausgebaut, mit Kniestock) als oberstes Geschoss über den Vollgeschossen
const hasDG = () => H().dg && H().roof !== 'flach';
const isDG = f => hasDG() && f === H().floors;
const FL = () => (H().cellar ? [-1] : []).concat([...Array(H().floors + (hasDG() ? 1 : 0))].map((_, i) => i));
const fH = f => f < 0 ? 2.6 : isDG(f) ? 2.4 : H().fh;
const fy = f => (H().y0 || 0) + (f < 0 ? .25 - 2.6 : .25 + f * H().fh);
const hTop = () => (H().y0 || 0) + .25 + H().floors * H().fh + (hasDG() ? H().knee : 0);
const fname = f => f === 'site' ? 'Lageplan' : f < 0 ? 'KG' : isDG(f) ? 'DG' : f === 0 ? 'EG' : f === 1 ? 'OG' : f + '. OG';
const span = () => H().ridge === 'x' ? H().d : H().w;
const roofMax = () => { if (!simpleRoof()) return houseRoof().rise || .8; const h = H(), t = Math.tan(h.pitch * Math.PI / 180); return h.roof === 'sattel' ? span() / 2 * t : h.roof === 'pult' ? span() * t : .8; };
let roofCache = { k: '' };
const houseRoof = () => {
  const h = H(), p = { w: h.w, d: h.d, roof: h.roof, pitch: h.pitch, ridge: h.ridge, base: hTop(), ov: OV }; if (simpleRoof()) return p;
  const k = JSON.stringify([h.roof, h.pitch, h.ridge, h.w, h.d, h.mode, h.floors, S.walls.filter(w => w.k === 'aussen')]);
  if (roofCache.k !== k) { const R = fieldRoof(); roofCache = { k, R, rise: R ? roofRiseOf(R.fp, R.f) : 0 }; }
  return roofCache.R ? { ...p, field: roofCache.R.f, eaves: roofCache.R.eaves, fp: roofCache.R.fp, rise: roofCache.rise } : p;
};
const roofY = (lx, lz) => roofG(houseRoof(), lx, lz);
function openings(side, f) {
  const h = H();
  if (isDG(f)) return [];
  const pass = wingDoors(side, f);
  if (pass.length) return [...(S.ops ? S.ops.filter(o => o.f === f && o.side === side).map(o => ({ a: o.pos - o.w / 2, b: o.pos + o.w / 2, y0: o.sill, y1: Math.min(fH(f) - SL - .05, o.sill + o.h), door: OPKINDS[o.k].door, id: o.id, k: o.k })) : autoOpenings(side, f)).filter(o => !pass.some(p => o.b > p.a - .3 && o.a < p.b + .3)), ...pass].sort((a, b) => a.a - b.a);
  if (S.ops) return S.ops.filter(o => o.f === f && o.side === side).map(o => ({ a: o.pos - o.w / 2, b: o.pos + o.w / 2, y0: o.sill, y1: Math.min(fH(f) - SL - .05, o.sill + o.h), door: OPKINDS[o.k].door || o.k === 'terrasse' && 0, id: o.id, k: o.k })).sort((a, b) => a.a - b.a);
  return autoOpenings(side, f);
}
// Innentüren in der Hauswand zu einem Flügel (Durchgang)
function wingDoors(side, f) {
  const h = H(), line = { front: 0, back: h.d, left: 0, right: h.w }[side], hor = side === 'front' || side === 'back';
  return S.items.filter(i => i.k === 'innentuer' && !i.b && i.f === f && (Math.abs(i.rot) % 180 < 1) === hor && Math.abs((hor ? i.z : i.x) - line) < .2 && S.wings.some(q => wingOnFloor(q, f) && q.side === side))
    .map(i => { const c = hor ? i.x : i.z; return { a: c - i.w / 2, b: c + i.w / 2, y0: 0, y1: 2.01, door: 1, pass: 1 }; });
}
// Hanggeschoss: Geländehöhe vor einer Kellerwand über dem Kellerfußboden (negativ = Wand liegt frei)
function sideGround(side) {
  const h = H(), mid = { front: [h.x + h.w / 2, h.z - .5], back: [h.x + h.w / 2, h.z + h.d + .5], left: [h.x - .5, h.z + h.d / 2], right: [h.x + h.w + .5, h.z + h.d / 2] }[side];
  return tY(...mid) - fy(-1);
}
function cellarOpenings(side) {
  const h = H(), g = sideGround(side), len = side === 'front' || side === 'back' ? h.w : h.d, top = fH(-1) - SL - .1, ops = [];
  if (g > 1.6) return ops;
  for (const r of HR().filter(q => q.f === -1 && q.type === 'garage')) {
    const on = side === 'front' ? r.z < .05 : side === 'back' ? r.z + r.d > h.d - .05 : side === 'left' ? r.x < .05 : r.x + r.w > h.w - .05; if (!on || g > .2) continue;
    const c = side === 'front' || side === 'back' ? r.x + r.w / 2 : r.z + r.d / 2, w = Math.min(2.75, (side === 'front' || side === 'back' ? r.w : r.d) - .4); ops.push({ a: c - w / 2, b: c + w / 2, y0: 0, y1: Math.min(2.125, top), door: 1, garage: 1 });
  }
  const y0 = Math.max(.9, g + .2); if (top - y0 < .5) return ops;
  const n = Math.max(1, Math.floor(len / 3.2));
  for (let i = 0; i < n; i++) { const c = (i + .5) * len / n; if (!ops.some(o => c > o.a - .9 && c < o.b + .9)) ops.push({ a: c - .62, b: c + .62, y0, y1: top }); }
  return ops.sort((a, b) => a.a - b.a);
}
// Automatische Fenster: gleichmäßig verteilt, Haustür an der Diele
function autoOpenings(side, f) {
  const h = H(); if (f < 0) return S.terrain.on || (h.y0 || 0) > .8 ? cellarOpenings(side) : []; if (isDG(f)) return [];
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

/* ---------- Gebäudeflügel (L-, U-, T-Form) ---------- */
// Rechteck eines Flügels in Hauskoordinaten [x0, z0, x1, z1]
function wingRect(q) { const h = H(); return q.side === 'back' ? [q.off, h.d, q.off + q.w, h.d + q.d] : q.side === 'front' ? [q.off, -q.d, q.off + q.w, 0] : q.side === 'left' ? [-q.d, q.off, 0, q.off + q.w] : [h.w, q.off, h.w + q.d, q.off + q.w]; }
const wingOnFloor = (q, f) => f >= 0 && f < q.floors && !isDG(f);
const polyEdgeDist = (x, z, p) => Math.min(...p.map((q, i) => { const r = p[(i + 1) % p.length], ab = [r[0] - q[0], r[1] - q[1]], L2 = ab[0] ** 2 + ab[1] ** 2 || 1, t = clamp(((x - q[0]) * ab[0] + (z - q[1]) * ab[1]) / L2, 0, 1); return Math.hypot(x - q[0] - ab[0] * t, z - q[1] - ab[1] * t); }));
const inHouse = (lx, lz, f, tol = 0) => { const h = H();
  if (isFree()) { const fp = footprint(f ?? (FL().find(q => q >= 0) ?? 0)); if (!fp) return false; const ins = inPoly(lx, lz, fp); return tol > 0 ? ins || polyEdgeDist(lx, lz, fp) <= tol : tol < 0 ? ins && polyEdgeDist(lx, lz, fp) >= -tol : ins; } if (lx >= -tol && lx <= h.w + tol && lz >= -tol && lz <= h.d + tol) return true; return S.wings.some(q => (f === undefined || wingOnFloor(q, f)) && inRect(lx, lz, wingRect(q).map((v, i) => v + (i < 2 ? -tol : tol)))); };
function houseBox() { const h = H(); let b = [0, 0, h.w, h.d]; for (const q of S.wings) { const w = wingRect(q); b = [Math.min(b[0], w[0]), Math.min(b[1], w[1]), Math.max(b[2], w[2]), Math.max(b[3], w[3])]; } return b; }
// Flügel in 3D: Außenwände mit Fenstern, Decken, Dach
function buildWings(cut) {
  const h = H();
  for (const q of S.wings) {
    const [x0, z0, x1, z1] = wingRect(q), W = x1 - x0, D = z1 - z0, glass = mat('#9cc3dc', { transparent: true, opacity: .45, roughness: .1 });
    box(W + .2, .25, D + .2, '#9a9a95', h.x + (x0 + x1) / 2, fy(0) - .125, h.z + (z0 + z1) / 2, { f: 0 });
    for (let f = 0; f < q.floors && FL().includes(f) && !isDG(f); f++) {
      const full = fH(f) - SL, Hw = cut && f === ui.f ? Math.min(full, ui.cut) : full, y = fy(f), ud = { f };
      // Außenwände ohne die Seite am Haus
      const walls = [['front', x0, z0, x1, z0], ['back', x0, z1, x1, z1], ['left', x0, z0, x0, z1], ['right', x1, z0, x1, z1]].filter(([sd]) => sd !== { front: 'back', back: 'front', left: 'right', right: 'left' }[q.side]);
      for (const [sd, a0, b0, a1, b1] of walls) {
        const hor = b0 === b1, L = hor ? a1 - a0 : b1 - b0, n = Math.max(1, Math.floor(L / 3.2)), inset = sd === 'front' || sd === 'left' ? T / 2 : -T / 2;
        const put = (p, q2, y0, y1, c, th = T, m) => { if (q2 - p < .01 || y1 - y0 < .01) return; if (hor) box(q2 - p, y1 - y0, th, c, h.x + a0 + (p + q2) / 2, y + (y0 + y1) / 2, h.z + b0 + inset, ud, m); else box(th, y1 - y0, q2 - p, c, h.x + a0 + inset, y + (y0 + y1) / 2, h.z + b0 + (p + q2) / 2, ud, m); };
        let pos = 0; for (let i = 0; i < n; i++) { const c = (i + .5) * L / n, a = c - .62, b = c + .62, top = Math.min(2.2, Hw); put(pos, a, 0, Hw, h.color); put(a, b, 0, Math.min(.9, Hw), h.color); if (Hw > top) put(a, b, top, Hw, h.color); if (Hw > .9) put(a, b, .9, Math.min(top, Hw), '#9cc3dc', .04, glass); pos = b; }
        put(pos, L, 0, Hw, h.color);
      }
      if (f === q.floors - 1 || true) box(W, SL, D, h.color, h.x + (x0 + x1) / 2, y + fH(f) - SL / 2, h.z + (z0 + z1) / 2, { ceil: f });
    }
    const base = fy(q.floors - 1) + fH(q.floors - 1), g = roofGroup({ w: W, d: D, roof: q.roof, pitch: q.pitch, ridge: q.ridge, base, ov: q.roof === 'flach' ? 0 : .4 }, h.color, h.roofColor, T);
    g.position.set(h.x + x0, 0, h.z + z0); add(g, { roof: 1 });
  }
}

/* ---------- Dachgeschoss: lichte Höhe, Dachfenster, Gauben ---------- */
// Gaube bzw. Dachfenster in Hauskoordinaten: a entlang First, b ab Außenwand nach innen
function roofOpGeo(q) {
  const h = H(), p = houseRoof(), t = Math.tan(p.pitch * RAD), Sp = p.ridge === 'x' ? h.d : h.w, sgn = q.face ? -1 : 1, b0 = q.face ? Sp - q.v : q.v;
  const M = (a, b) => p.ridge === 'x' ? [a, b] : [b, a];
  const y0 = roofG(p, ...M(q.u, b0)) ?? p.base, top = y0 + q.h + .3, depth = p.roof === 'pult' && q.face ? 0 : Math.max(.3, (q.h + .3) / Math.max(.05, t)), b1 = b0 + sgn * depth;
  return { p, M, sgn, b0, b1, y0, top, a0: q.u - q.w / 2, a1: q.u + q.w / 2 };
}
const inRect = (x, z, r4) => x >= r4[0] && x <= r4[2] && z >= r4[1] && z <= r4[3];
function dormerRects() { return S.roofOps.filter(q => q.k === 'gaube').map(q => { const g = roofOpGeo(q), A = g.M(g.a0, Math.min(g.b0, g.b1)), B = g.M(g.a1, Math.max(g.b0, g.b1)); return { r: [A[0], A[1], B[0], B[1]], top: g.top }; }); }
// Lichte Höhe über dem Fußboden an einem Punkt (Hauskoordinaten)
function clearAt(f, lx, lz, dorm = dormerRects()) {
  if (!isDG(f)) return fH(f) - SL;
  let y = (roofG(houseRoof(), lx, lz) ?? hTop()) - .2;
  for (const d of dorm) if (inRect(lx, lz, d.r)) y = Math.max(y, d.top - .2);
  return Math.max(0, y - fy(f));
}
// Wohnfläche nach WoFlV: unter 1 m lichter Höhe nicht, 1–2 m zur Hälfte, ab 2 m voll; Keller und Nebenräume im Keller nicht
function woflv(r) {
  if (r.type === 'garage') return { area: 0, full: 0, half: 0, none: roomArea(r), keller: 1 };
  if (r.b) return { area: roomArea(r), full: roomArea(r), half: 0, none: 0 };
  if (r.f < 0) return { area: 0, full: 0, half: 0, none: roomArea(r), keller: 1 };
  const st = .1, dorm = dormerRects(); let full = 0, half = 0, none = 0;
  for (let x = r.x + st / 2; x < r.x + r.w; x += st) for (let z = r.z + st / 2; z < r.z + r.d; z += st) { if (r.poly && !inPoly(x, z, r.poly)) continue; const c = clearAt(r.f, x, z, dorm); if (c >= 2) full += st * st; else if (c >= 1) half += st * st; else none += st * st; }
  return { area: full + half / 2, full, half, none };
}
function woflvAll() {
  const rows = [], add = (name, where, a, note) => rows.push({ name, where, a, note });
  for (const r of HR().filter(q => FL().includes(q.f))) { const w = woflv(r); add(r.name, fname(r.f), w.area, w.keller ? 'Kellerraum, zählt nicht' : w.half || w.none ? `${fmt(w.full, 1)} m² voll, ${fmt(w.half, 1)} m² zur Hälfte, ${fmt(w.none, 1)} m² unter 1 m` : ''); }
  const terr = S.objects.filter(o => o.k === 'terrasse').reduce((a, o) => a + o.w * o.d, 0); if (terr) add('Terrassen', 'außen', terr / 4, `${fmt(terr, 1)} m² zu einem Viertel`);
  const gast = S.objects.filter(o => KINDS[o.k].rooms).map(o => ({ name: o.name, a: S.rooms.filter(r => r.b === o.id).reduce((a, r) => a + roomArea(r), 0) }));
  return { rows, total: rows.reduce((a, q) => a + q.a, 0), gast };
}

/* ---------- Heizlast je Raum (Überschlag) ---------- */
const emitOf = r => r.heat || C().emit || 'fbh';
const heatedRoom = r => HEAT.has(r.type) && !(r.f < 0 && r.type !== 'hobby');
function roomLoads() {
  const h = H(), E = S.energy, out = {}, fl = FL(), lowest = fl.find(f => f >= 0) ?? 0, top = fl[fl.length - 1];
  for (const r of HR()) {
    if (!fl.includes(r.f) || !heatedRoom(r)) continue;
    if (r.poly && isFree()) { out[r.id] = freeRoomLoad(r, top, lowest); continue; }
    const ext = [], hh = fH(r.f) - SL, opsIn = (side, a, b) => openings(side, r.f).filter(o => (o.a + o.b) / 2 > a && (o.a + o.b) / 2 < b).reduce((s2, o) => s2 + (o.b - o.a) * (o.y1 - o.y0), 0);
    const outside = (x, z) => !inHouse(x, z, r.f), inW = r.x < -.01 || r.z < -.01 || r.x + r.w > h.w + .01 || r.z + r.d > h.d + .01;
    if (outside(r.x + r.w / 2, r.z - .3)) ext.push({ side: 'front', len: r.w, h: hh, win: inW ? r.w * .3 : opsIn('front', r.x, r.x + r.w) });
    if (outside(r.x + r.w / 2, r.z + r.d + .3)) ext.push({ side: 'back', len: r.w, h: hh, win: inW ? r.w * .3 : opsIn('back', r.x, r.x + r.w) });
    if (outside(r.x - .3, r.z + r.d / 2)) ext.push({ side: 'left', len: r.d, h: hh, win: inW ? r.d * .3 : opsIn('left', r.z, r.z + r.d) });
    if (outside(r.x + r.w + .3, r.z + r.d / 2)) ext.push({ side: 'right', len: r.d, h: hh, win: inW ? r.d * .3 : opsIn('right', r.z, r.z + r.d) });
    out[r.id] = { ...roomLoad({ type: r.type, area: roomArea(r), height: hh, ext, top: r.f === top, bottom: r.f === lowest && !(h.cellar && fl.includes(-1) && false), std: E.std, te: E.te }), ext };
  }
  for (const r of S.rooms.filter(q => q.b && heatedRoom(q))) {
    const o = S.objects.find(q => q.id === r.b); if (!o) continue; const ext = [];
    if (r.z < .05) ext.push({ len: r.w, h: o.h, win: 1.5 }); if (r.z + r.d > o.d - .05) ext.push({ len: r.w, h: o.h, win: 1.5 }); if (r.x < .05) ext.push({ len: r.d, h: o.h, win: 0 }); if (r.x + r.w > o.w - .05) ext.push({ len: r.d, h: o.h, win: 0 });
    out[r.id] = { ...roomLoad({ type: r.type, area: roomArea(r), height: o.h, ext, top: true, bottom: true, std: E.std, te: E.te }), ext };
  }
  return out;
}
// Schornsteine: von Kaminöfen und Schornstein-Elementen sowie Pellet- und Gaskessel bis über das Dach
function chimneys() {
  const h = H(), p = houseRoof(), list = [], ridgeY = p.base + roofRise(p);
  // Feste Brennstoffe (1. BImSchV § 19): mindestens 40 cm über First bzw. 1 m über Dachfläche; Brennwert-Abgasleitung: 40 cm über Dachfläche
  const top = (lx, lz, brennwert) => { const ry = roofG(p, lx, lz) ?? p.base, dr = p.roof === 'flach' ? 0 : Math.max(0, ridgeY - ry) / Math.tan(Math.max(5, h.pitch) * RAD); return { y: p.roof === 'flach' ? p.base + (brennwert ? .7 : 1.3) : brennwert ? ry + .4 : Math.max(ridgeY + .4, ry + 1.0), dr }; };
  for (const it of S.items.filter(i => LIB[i.k]?.flue && !i.b && FL().includes(i.f))) {
    const [bx, bz] = it.k === 'kamin' ? o2w(it, 0, it.d / 2 + .25) : [it.x, it.z], t = top(bx, bz);
    list.push({ name: it.k === 'kamin' ? 'Schornstein ' + it.name : it.name, x: h.x + bx, z: h.z + bz, lx: bx, lz: bz, y0: fy(it.f) + (it.k === 'kamin' ? .9 : 0), f: it.f, top: t.y, dr: t.dr, src: it.k });
  }
  if (GENS[C().heat]?.flue) { const cel = h.cellar, bx = clamp(C().shaft.x + .9, .4, h.w - .4), bz = clamp(C().shaft.z, .4, h.d - .4), t = top(bx, bz, C().heat === 'gas' || C().heat === 'oel'); list.push({ name: C().heat === 'gas' ? 'Abgasleitung Gaskessel' : C().heat === 'oel' ? 'Abgasleitung Ölkessel' : 'Schornstein Pelletkessel', x: h.x + bx, z: h.z + bz, lx: bx, lz: bz, y0: fy(cel ? -1 : 0) + 1.6, f: cel ? -1 : 0, top: t.y, dr: t.dr, src: C().heat, thin: C().heat === 'gas' || C().heat === 'oel' }); }
  return list;
}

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
  const loads = roomLoads(), loadSum = Object.values(loads).reduce((a, q) => a + q.W, 0), genKw = energyBalance({ H: 1, load: loadSum, persons: S.energy.persons, gen: c.heat, emit: c.emit }).size;
  const GEN = { wp: ['Wärmepumpe Innenmodul + Speicher', [.65, 1.8, .65], .9], sole: ['Sole-Wärmepumpe + Speicher', [.65, 1.8, .7], .9], gas: ['Gas-Brennwertkessel', [.45, .7, .35], 1.4], oel: ['Öl-Brennwertkessel', [.6, 1.0, .65], .5], pellet: ['Pelletkessel + Pufferspeicher', [.8, 1.6, .8], .8], fern: ['Fernwärme-Übergabestation', [.6, 1, .35], 1.2] }[c.heat];
  items.push({ m: 'heizung', f: fHar, t: 'box', lab: `${GEN[0]} · ${genKw} kW`, pos: [hX, yF + GEN[2], hZ], size: GEN[1], col: '#ee7d22' });
  if (c.heat === 'pellet') items.push({ m: 'heizung', f: fHar, t: 'box', lab: 'Pelletlager (Gewebetank)', pos: [clamp(hX - 1.6, h.x + .9, h.x + h.w - .9), yF + .9, hZ - .4], size: [1.5, 1.8, 1.5], col: '#b8a27a' });
  if (c.heat === 'oel') {
    const eb = energyBalance({ H: 1, load: loadSum, persons: S.energy.persons, gen: 'oel', emit: c.emit }), L0 = Math.max(3000, eb.tank || 3000), n = Math.ceil(L0 / 1500);
    if (cel) { const tx = clamp(hX - 1.8, h.x + 1.3, h.x + h.w - 1.3), tz = h.z + T + .5; items.push({ m: 'oel', f: -1, t: 'box', lab: `Heizöltank ${n} × 1.500 l (doppelwandig)`, pos: [tx, yF + .8, tz], size: [Math.min(3.2, n * .75), 1.6, .8], col: '#cfc7b2' });
      rts.push({ m: 'oel', scope: 'int', name: 'Füll- und Entlüftungsleitung', pts: [[tx, yF + 2.0, h.z], [tx, yF + 2.0, tz]] }); rts.push({ m: 'oel', scope: 'int', name: 'Ölsaugleitung zum Kessel', pts: [[tx, yF + 1.6, tz], [tx, yF + 2.1, tz], [hX, yF + 2.1, tz], [hX, yF + 2.1, hZ], [hX, yF + 1.0, hZ]], r: .015 }); }
    else { const ox = h.x + h.w + 2.2, oz = h.z + h.d / 2; items.push({ m: 'oel', t: 'cyl', lab: `Erdtank ca. ${fmt(L0 / 1000, 1)} m³`, pos: [ox, 0, oz], r: .9, y0: -2.2, y1: -.6, col: '#cfc7b2', dome: 1 });
      rts.push({ m: 'oel', scope: 'ext', name: 'Ölsaugleitung vom Erdtank', pts: [[ox, -.8, oz], [hX, -.8, oz], [hX, -.8, hZ], [hX, yF + .5, hZ]], r: .015 }); }
  }
  if (c.heat === 'fern') { const yy = -1.0; rts.push({ m: 'heizung', scope: 'ext', name: 'Fernwärme-Hausanschluss (Vor- und Rücklauf)', pts: [[ex + .9, yy, -2.3], [ex + .9, yy, zIn], ...(cel ? [[ex + .9, yF + 2.05, zIn]] : [[ex + .9, yF + .3, zIn]]), [hX, cel ? yF + 2.05 : yF + .3, zIn], [hX, cel ? yF + 2.05 : yF + .3, hZ]], r: .06 }); rts.push({ m: 'heizung', scope: 'main', name: 'Fernwärmeleitung', pts: [[-14, -1.1, -2.3], [W + 14, -1.1, -2.3]], r: .09, lab: 'Fernwärmeleitung · 1,10 m' }); }
  if (c.heat === 'sole') {
    const e2 = energyBalance({ H: 1, load: loadSum, persons: S.energy.persons, gen: 'sole', emit: c.emit }), n = Math.max(1, e2.sondes), P0 = S.plot, gz = Math.min(P0.d - 3, h.z + h.d + 4);
    for (let i = 0; i < n; i++) { const x = clamp(3 + i * 6, 3, P0.w - 3), z = gz; rts.push({ m: 'heizung', scope: 'ext', name: `Erdsonde ${i + 1} (${fmt(e2.sonde / n, 0)} m)`, pts: [[x, -4.3, z], [x, -1.2, z], [x, -1.2, h.z + h.d + .6], [hX, -1.2, h.z + h.d + .6], [hX, cel ? yF + 1.9 : yF + .3, hZ]], r: .05 }); items.push({ m: 'heizung', t: 'cyl', lab: `Erdsonde ${i + 1}`, pos: [x, 0, z], r: .2, y0: -1.3, y1: 0, col: '#ee7d22' }); }
  }
  if (c.heat === 'gas') rts.push({ m: 'gas', scope: 'int', name: 'Gasleitung zur Therme', pts: [dev.gas, [dev.gas[0], yF + 2.05, zIn], [hX, yF + 2.05, zIn], [hX, yF + 2.05, hZ], [hX, yF + 1.75, hZ]] });
  else if (c.heat === 'wp') {
    const ox = h.x + h.w + 1.4, oz = h.z + h.d * .6, yy = cel ? -.6 : -.7;
    items.push({ m: 'heizung', f: 0, t: 'box', lab: 'Wärmepumpe Außeneinheit', pos: [ox, .5, oz], size: [1.1, 1, .45], col: '#c9ced3', out: 1 });
    rts.push({ m: 'heizung', scope: 'ext', name: 'Verbindungsleitung Außeneinheit', pts: [[ox - .3, .3, oz], [ox - .3, yy, oz], [hX, yy, oz], [hX, yy, hZ], [hX, cel ? yF + 1.9 : yF + .3, hZ]], depth: -yy });
  }
  const yS = f => fy(f) + fH(f) - SL - .1;
  rts.push({ m: 'strom', scope: 'int', name: 'Zuleitung / Steigleitung', pts: [dev.strom, [dev.strom[0], yS(fHar), zIn], [sx - .15, yS(fHar), zIn], [sx - .15, yS(fHar), sz], [sx - .15, yS(top), sz]] });
  fl.forEach(f => {
    items.push({ m: 'strom', f, t: 'box', lab: 'Unterverteilung ' + fname(f), pos: [sx - .15, fy(f) + 1.5, sz], size: [.5, .65, .14], col: MED.strom.c, small: 1 });
    rooms(f).forEach(r => {
      const [x, z] = rc(r), y = isDG(f) ? fy(f) + 2.1 : yS(f), els = S.items.filter(i => !i.b && i.f === f && LIB[i.k].g === 'elektro' && i.x >= r.x - .1 && i.x <= r.x + r.w + .1 && i.z >= r.z - .1 && i.z <= r.z + r.d + .1);
      if (!els.length) { rts.push({ m: 'strom', scope: 'int', name: 'Stromkreis ' + r.name, pts: [[sx - .15, y, sz], [x, y, sz], [x, y, z], [x, y - .25, z]] }); return; }
      // Zuleitung zur Raummitte, von dort Stichleitungen zu jedem Element (Unterputz, senkrecht zur Dose)
      rts.push({ m: 'strom', scope: 'int', name: 'Stromkreis ' + r.name, pts: [[sx - .15, y, sz], [x, y, sz], [x, y, z]] });
      for (const it of els) { if (it.k === 'netz' || it.k === 'tv') continue; const X = h.x + it.x, Zz = h.z + it.z, yt = LIB[it.k].y === 'decke' ? y : fy(f) + LIB[it.k].y + .05;
        rts.push({ m: 'strom', scope: 'int', name: `${LIB[it.k].n} ${r.name}`, pts: LIB[it.k].y === 'decke' ? [[x, y, z], [X, y, z], [X, y, Zz]] : [[x, y, z], [X, y, z], [X, y, Zz], [X, yt, Zz]], r: .012 }); }
      for (const it of els.filter(i => i.k === 'netz' || i.k === 'tv')) { const X = h.x + it.x, Zz = h.z + it.z; rts.push({ m: 'telekom', scope: 'int', name: `${LIB[it.k].n} ${r.name}`, pts: [[sx - .3, y - .05, sz], [X, y - .05, sz], [X, y - .05, Zz], [X, fy(f) + .35, Zz]], r: .012 }); }
    });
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
    rooms(f).filter(r => heatedRoom(r) && emitOf(r) === 'hk').forEach(r => {
      // Heizkörper unter einem Fenster an der Außenwand, Größe aus der Heizlast bei 55 °C Vorlauf
      const L0 = loads[r.id], ld = L0 ? L0.W : 600, wall = L0?.ext?.[0]; let px, pz, along;
      if (wall) { const ops = openings(wall.side, f).filter(o => !o.door && (o.a + o.b) / 2 > (wall.side === 'front' || wall.side === 'back' ? r.x : r.z) && (o.a + o.b) / 2 < (wall.side === 'front' || wall.side === 'back' ? r.x + r.w : r.z + r.d));
        const c0 = ops.length ? (ops[0].a + ops[0].b) / 2 : (wall.side === 'front' || wall.side === 'back' ? r.x + r.w / 2 : r.z + r.d / 2);
        along = wall.side === 'front' || wall.side === 'back'; px = along ? c0 : wall.side === 'left' ? T + .08 : h.w - T - .08; pz = along ? (wall.side === 'front' ? T + .08 : h.d - T - .08) : c0; }
      else { along = true; px = r.x + r.w / 2; pz = r.z + .12; }
      const rl = radiatorLen(ld, 55), X = h.x + px, Zz = h.z + pz, y = fy(f) + .05;
      items.push({ m: 'heizung', f, t: 'box', lab: `Heizkörper ${r.name} · ${fmt(ld / 1000, 1)} kW`, pos: [X, fy(f) + .45, Zz], size: along ? [rl.len, .6, .1] : [.1, .6, rl.len], col: '#f3f1ec', small: 1, hk: 1 });
      for (const [k, dd] of [['Vorlauf', -.05], ['Rücklauf', .05]]) rts.push({ m: 'heizung', scope: 'int', name: `Heizkörper ${r.name} ${k}`, pts: [[sx + .45 + dd, y, sz - .25], [X + dd, y, sz - .25], [X + dd, y, Zz], [X + dd, fy(f) + .2, Zz]] });
    });
    rooms(f).filter(r => heatedRoom(r) && emitOf(r) === 'fbh').forEach(r => {
      const [x, z] = rc(r), y = yHt(f);
      rts.push({ m: 'heizung', scope: 'int', name: 'Anbindung FBH ' + r.name, pts: [[sx + .45, y, sz - .25], [x, y, sz - .25], [x, y, z]] });
      const x0 = h.x + r.x + .35, x1 = h.x + r.x + r.w - .35, z0 = h.z + r.z + .35, z1 = h.z + r.z + r.d - .35, p = []; let i = 0;
      for (let zz = z0; zz <= z1 + .001; zz += .5, i++) { let a = x0, b = x1; if (r.poly) { const iv = polyRow(r.poly, zz - h.z, .35); if (!iv) continue; a = h.x + iv[0]; b = h.x + iv[1]; } if (i % 2) p.push([b, y, zz], [a, y, zz]); else p.push([a, y, zz], [b, y, zz]); }
      if (p.length > 1 && x1 > x0) rts.push({ m: 'heizung', scope: 'int', name: 'FBH ' + r.name, pts: p, fbh: 1 });
    });
  });
  const eave = hTop() - .15, fpw = isFree() && footprint(FL().filter(f => f >= 0 && !isDG(f)).at(-1) ?? 0, .15), cs = fpw ? [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => fpw.reduce((m, p) => a * p[0] + b * p[1] > a * m[0] + b * m[1] ? p : m)).filter((p, i, A) => A.findIndex(q => q === p) === i).map(([x, z]) => [h.x + x, h.z + z]) : [[h.x - .15, h.z - .15], [h.x + h.w + .15, h.z - .15], [h.x - .15, h.z + h.d + .15], [h.x + h.w + .15, h.z + h.d + .15]];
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
  HR().forEach(r => { if (!fl.includes(r.f)) return; if (![[r.x + .02, r.z + .02], [r.x + r.w - .02, r.z + .02], [r.x + .02, r.z + r.d - .02], [r.x + r.w - .02, r.z + r.d - .02], [r.x + r.w / 2, r.z + r.d / 2]].every(([a, b]) => inHouse(a, b, r.f))) checks.push(['warn', `Raum „${r.name}“ (${fname(r.f)}) liegt außerhalb der Außenwände.`]); });
  fl.forEach(f => { const rs = rooms(f); for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a.x < b.x + b.w - .05 && b.x < a.x + a.w - .05 && a.z < b.z + b.d - .05 && b.z < a.z + a.d - .05) checks.push(['warn', `„${a.name}“ und „${b.name}“ (${fname(f)}) überlappen sich.`]); } });
  const orphan = HR().filter(r => !fl.includes(r.f)).length; if (orphan) checks.push(['info', `${orphan} Räume liegen in Geschossen, die das Haus gerade nicht hat (werden ausgeblendet).`]);
  checks.push(...site.checks, ...siteChecks(S, fmt), ...allItemChecks());
  if (S.terrain.on) { const T = S.terrain, ys = [T.vl, T.vr, T.hl, T.hr], dh = Math.max(...ys) - Math.min(...ys), ex = excavation(T, S.plot, h, h.cellar ? fy(-1) - .35 : -.6);
    if (dh > .01) checks.push(['info', `Gelände: ${fmt(dh)} m Höhenunterschied auf dem Grundstück, am Haus ${fmt(ex.min)} bis ${fmt(ex.max)} m.`]);
    if (ex.max > (h.y0 || 0) + .25) checks.push(['warn', `Gelände liegt am Haus bis ${fmt(ex.max)} m über ±0 – Abgrabung, Abdichtung und Drainage der erdberührten Wände planen.`]);
    if (ex.min < -.5) checks.push(['info', `Gelände fällt am Haus bis ${fmt(ex.min)} m ab – Sockel sichtbar, Zugang mit Stufen oder Rampe.`]); }
  if (c.regen === 'zisterne') { const rc = rainNow(); checks.push(['info', `Regenwasser: Zisterne mit etwa ${rc.tank} m³ empfohlen (Ertrag ${fmt(rc.yield, 0)} m³/Jahr), Rigole für den Überlauf ca. ${fmt(rc.rig, 1)} m³.`]); }
  for (const rt of rts) if (!rt.fbh && rt.pts.length > 2) { let p = rt.pts.filter((q, i) => !i || Math.hypot(q[0] - rt.pts[i - 1][0], q[1] - rt.pts[i - 1][1], q[2] - rt.pts[i - 1][2]) > 1e-3);
    for (let k = 0; k < 3; k++) p = p.filter((q, i) => { if (!i || i === p.length - 1) return true; const a = p[i - 1], b = p[i + 1], u = [q[0] - a[0], q[1] - a[1], q[2] - a[2]], v = [b[0] - q[0], b[1] - q[1], b[2] - q[2]]; return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) > 1e-6; });
    rt.pts = p; }
  // Leitungen im Erdreich folgen dem Gelände (Überdeckung bleibt gleich)
  if (S.terrain.on) { const hb = houseBox(); for (const rt of rts) if (rt.scope === 'ext' || rt.scope === 'site') rt.pts = rt.pts.map(q => { const inB = q[0] > h.x + hb[0] - .05 && q[0] < h.x + hb[2] + .05 && q[2] > h.z + hb[1] - .05 && q[2] < h.z + hb[3] + .05;
    if (q[1] >= .1 || q[2] < 0) return q; if (!inB) return [q[0], q[1] + tY(q[0], q[2]), q[2]];
    // Hauseinführung: auf Höhe des Geländes an der nächsten Wand, aber nicht unter den Kellerboden
    if (q[1] > fy(0)) return q; const wx = clamp(q[0], h.x + hb[0], h.x + hb[2]), wz = clamp(q[2], h.z + hb[1], h.z + hb[3]), ex2 = [[h.x + hb[0], wz], [h.x + hb[2], wz], [wx, h.z + hb[1]], [wx, h.z + hb[3]]].sort((a, b) => Math.hypot(a[0] - q[0], a[1] - q[2]) - Math.hypot(b[0] - q[0], b[1] - q[2]))[0];
    return [q[0], Math.max(h.cellar ? fy(-1) + .3 : q[1] - 3, Math.min(q[1], q[1] + tY(...ex2))), q[2]]; }); }
  const chs = chimneys();
  for (const ch of chs) {
    const ridgeY = houseRoof().base + roofRise(houseRoof());
    checks.push(ch.top >= ridgeY + .39 || houseRoof().roof === 'flach' ? ['ok', `${ch.name}: Mündung ${fmt(ch.top - ridgeY)} m über First (Richtwert 1. BImSchV: firstnah, mind. 0,40 m).`] : ['warn', `${ch.name}: Mündung liegt unter First + 0,40 m.`]);
    if (H().roof !== 'flach' && !['gas', 'oel'].includes(ch.src) && ch.dr > 2.3) checks.push(['info', `${ch.name}: ${fmt(ch.dr)} m vom First entfernt – firstnah anordnen, sonst muss der Schornstein sehr hoch werden.`]);
    const above = HR().filter(r => r.f > ch.f && FL().includes(r.f) && ch.lx > r.x && ch.lx < r.x + r.w && ch.lz > r.z && ch.lz < r.z + r.d);
    if (above.length) checks.push(['info', `${ch.name} läuft durch ${above.map(r => `„${r.name}“ (${fname(r.f)})`).join(', ')} – Platz für den Schornsteinschacht einplanen.`]);
  }
  for (const it of S.items.filter(i => i.k === 'kamin' && !i.b)) {
    checks.push(['info', `${it.name}: Verbrennungsluft von außen zuführen (raumluftunabhängiger Ofen), bei Lüftungsanlage Unterdruckwächter; Abnahme durch den Schornsteinfeger.`]);
    const b = itemBox(it), [fx2, fz2] = frontDir(it), zone = [b[0] + Math.min(0, fx2) * .8, b[1] + Math.min(0, fz2) * .8, b[2] + Math.max(0, fx2) * .8, b[3] + Math.max(0, fz2) * .8];
    const near = S.items.filter(i => i !== it && !i.b && i.f === it.f && LIB[i.k].g === 'moebel').find(i => { const q = itemBox(i); return q[0] < zone[2] && q[2] > zone[0] && q[1] < zone[3] && q[3] > zone[1]; });
    if (near) checks.push(['warn', `${it.name}: ${near.name} steht im Strahlungsbereich – mind. 0,80 m Abstand zu brennbaren Möbeln.`]);
  }
  if (cel) {
    const free = ['front', 'back', 'left', 'right'].filter(sd => sideGround(sd) < 1.6);
    if (free.length && (S.terrain.on || (h.y0 || 0) > .8)) checks.push(['info', `Hanggeschoss: Kellerwand ${free.map(sd => ({ front: 'zur Straße', back: 'hinten', left: 'links', right: 'rechts' })[sd]).join(', ')} liegt ganz oder teilweise frei – dort Fenster, bei Gelände auf Fußbodenhöhe auch Türen; erdberührte Wände abdichten (DIN 18533) und Drainage vorsehen.`]);
    for (const r of rooms(-1).filter(q => q.type === 'garage')) {
      const sides = ['front', 'back', 'left', 'right'].filter(sd => (sd === 'front' ? r.z < .05 : sd === 'back' ? r.z + r.d > h.d - .05 : sd === 'left' ? r.x < .05 : r.x + r.w > h.w - .05)), ok = sides.filter(sd => sideGround(sd) <= .2);
      if (!sides.length) checks.push(['warn', `Garage „${r.name}“ im Keller liegt an keiner Außenwand – kein Tor möglich.`]);
      else if (!ok.length) checks.push(['warn', `Garage „${r.name}“: Gelände vor dem Tor liegt ${fmt(Math.min(...sides.map(sideGround)))} m über dem Garagenboden – abgraben oder Haus höher setzen (Rampe höchstens ca. 15 % Neigung).`]);
      else checks.push(['info', `Garage „${r.name}“ im Untergeschoss: Entwässerungsrinne vor dem Tor, Lüftung nach Garagenverordnung, Tür zum Haus feuerhemmend und rauchdicht (T30-RS).`]);
    }
  }
  if (c.heat === 'oel') checks.push(['info', 'Heizöl: Tank doppelwandig oder mit Auffangwanne, Anzeige- und Prüfpflichten nach AwSV (je nach Größe und Bundesland), Füllstutzen gut erreichbar für das Tankfahrzeug. Neue Öl- und Gasheizungen brauchen nach dem Gebäudemodernisierungsgesetz ab 2029 einen steigenden Anteil Bio-Brennstoff.']);
  if (c.heat === 'gas') checks.push(['info', 'Neue Gasheizungen brauchen nach dem Gebäudemodernisierungsgesetz ab 2029 einen steigenden Anteil Biogas bzw. klimaneutralen Gases (Biotreppe) – Gastarif und Kosten entsprechend einplanen.']);
  if (c.heat === 'pellet') checks.push(['info', 'Pellets: Lagerraum oder Gewebetank für etwa einen Jahresbedarf, Befüllung per Schlauch von der Straße (max. ca. 30 m).']);
  if (c.heat === 'sole') checks.push(['info', 'Erdsonden brauchen eine wasserrechtliche Erlaubnis; Abstand zwischen Sonden mind. 6 m, zur Grenze meist mind. 3 m.']);
  if (c.heat === 'wp' && HR().some(r => heatedRoom(r) && emitOf(r) === 'hk')) checks.push(['info', 'Wärmepumpe mit Heizkörpern: Vorlauf 55 °C senkt die Effizienz; größere Heizkörper oder Fußbodenheizung bevorzugen.']);
  return { rts, items, checks, ex, exA, zs, loads, chs };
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
    const oRooms = S.rooms.filter(q => q.b === o.id), devPos = bld ? Qi : K.g !== 'wasser' ? [o.x, o.z] : out(oe.p, .6);
    if (K.g === 'wasser') items.push({ m: 'strom', f: 'site', t: 'box', lab: o.k === 'teich' ? 'Teichpumpe + Filter' : 'Pooltechnik (Pumpe, Filter)', pos: [devPos[0], .3, devPos[1]], size: [.6, .6, .6], col: '#7f8a93', out: 1 });
    for (const m of ['strom', 'telekom', 'wasser']) {
      if (!o.conn[m] || !dev[m]) continue;
      const d = DEPTH[m], k = OFF[m], sh = p => [p[0] + k, -d, p[1] + k], D = dev[m];
      const yI = cel ? yF + 2.25 : -d, inner = [D, [D[0], yI, D[2]], [Ei[0] + k, yI, D[2]], [Ei[0] + k, yI, Ei[1] + k], ...(cel ? [[Ei[0] + k, -d, Ei[1] + k]] : [])];
      const trench = routeAround(h, P0, Q).map(sh);
      const end = bld ? [sh(oe.p), sh(Qi), [Qi[0] + k, fo + (m === 'strom' ? 1.4 : m === 'telekom' ? .4 : .6), Qi[1] + k]] : [[devPos[0] + k, -d, devPos[1] + k], [devPos[0] + k, .2, devPos[1] + k]];
      rts.push({ m, scope: 'site', name: `${MED[m].n} → ${o.name}`, pts: [...inner, ...trench, ...end], depth: d });
      if (bld) items.push({ m, f: 'site', t: 'box', lab: `${m === 'strom' && /garage/.test(o.k) ? 'Unterverteilung + Wallbox' : DEVN[m]} ${o.name}`, pos: [Qi[0] + k, fo + (m === 'strom' ? 1.4 : m === 'telekom' ? .4 : .6), Qi[1] + k], size: [.4, .5, .14], col: MED[m].c, small: 1 });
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
      items.push({ m: 'warmwasser', f: 'site', t: 'box', lab: `Durchlauferhitzer ${o.name}`, pos: [dx2, fo + 1.2, dz2], size: [.3, .45, .15], col: MED.warmwasser.c, small: 1 });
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
        if (!wet.length) items.push({ m: 'abwasser', f: 'site', t: 'box', lab: `Ausguss ${o.name}`, pos: [exitIn[0], fo + .5, exitIn[1]], size: [.4, .3, .3], col: MED.abwasser.c, small: 1 });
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
const hemi = new THREE.HemisphereLight('#ffffff', '#7a6a55', dark ? 1.1 : 1.4); scene.add(hemi);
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
    if (o.door) put(o.a, o.b, 0, Math.min(o.y1, H0), o.garage ? '#a2a8ae' : '#5b4636', .06); x = o.b;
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
  if (!simpleRoof()) return buildFieldRoof();
  const h = H(), g = roofGroup(houseRoof(), h.color, h.roofColor, T); g.position.set(h.x, 0, h.z); add(g, { roof: 1 });
}

const isCut = () => ui.mode === 'innen' || (ui.mode === 'grundriss' && !ui.site);

/* ---------- Fluss-Ansicht: leuchtende Teilchen laufen in Flussrichtung durch die Leitungen ---------- */
// v: Geschwindigkeit in m/s (nur zur Anschauung), gap: Abstand der Teilchen in m
const FLOW = {
  strom: { c: '#ffe14d', v: 3.2, gap: .7 }, telekom: { c: '#7cf29a', v: 3.2, gap: 1.1 }, wasser: { c: '#4fb2ff', v: 1.1, gap: .55 }, warmwasser: { c: '#ff4a3d', v: 1.1, gap: .55 },
  heizung: { c: '#ffa24a', v: .55, gap: .8 }, gas: { c: '#c79bff', v: .9, gap: .9 }, oel: { c: '#a8875a', v: .3, gap: .9 }, abwasser: { c: '#c48a52', v: .5, gap: .9 }, regen: { c: '#9fd0ea', v: .7, gap: .9 }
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
const placed = (o, ud) => { const g = new THREE.Group(); g.position.set(o.x, tY(o.x, o.z), o.z); g.rotation.y = -o.rot * RAD; return add(g, ud); };
let objPick = [];
function buildBuilding(o, cut) {
  const K = KINDS[o.k], fo = floorY(o), H0 = o.h, t = K.rooms ? .3 : .18, w = o.w, d = o.d, ud = { obj: o.id, f: 0 };
  const nf = o.floors || 1, selB = curBld() === o, bf = selB ? clamp(ui.f || 0, 0, nf - 1) : 0;
  const g = placed(o, ud), gr = placed(o, { roof: 1, obj: o.id });
  gbox(g, w + .1, fo, d + .1, '#a3a29d', 0, fo / 2, 0);
  if (K.open) {
    const xs = [-w / 2 + .1, w / 2 - .1], zs = d > 4 ? [-d / 2 + .1, 0, d / 2 - .1] : [-d / 2 + .1, d / 2 - .1];
    xs.forEach(x => zs.forEach(z => gbox(g, .12, H0, .12, o.col, x, fo + H0 / 2, z)));
    gbox(gr, w + .3, .16, d + .3, o.roofCol, 0, fo + H0 + .08, 0);
  } else {
    const Hw = cut ? (nf > 1 && selB ? Math.min(H0, bf * BFH + Math.min(BFH, ui.cut)) : ui.f === 0 ? Math.min(H0, ui.cut) : H0) : H0, wc = mat(o.col);
    for (let k = 1; k < nf; k++) if (!cut || k <= bf) gbox(g, w - 2 * t, .2, d - 2 * t, '#d9d4cc', 0, fo + k * BFH - .1, 0);
    gbox(g, w, Hw, t, o.col, 0, fo + Hw / 2, -d / 2 + t / 2, wc); gbox(g, w, Hw, t, o.col, 0, fo + Hw / 2, d / 2 - t / 2, wc);
    gbox(g, t, Hw, d - 2 * t, o.col, -w / 2 + t / 2, fo + Hw / 2, 0, wc); gbox(g, t, Hw, d - 2 * t, o.col, w / 2 - t / 2, fo + Hw / 2, 0, wc);
    const front = -d / 2 - .02, glass = mat('#9cc3dc', { transparent: true, opacity: .55, roughness: .1 });
    if (K.door === 'tor') gbox(g, Math.min(w - .5, 2.5), Math.min(2.1, H0 - .2), .05, '#c9ced3', 0, fo + Math.min(2.1, H0 - .2) / 2, front);
    if (K.door === 'tor2') [-1, 1].forEach(sx => gbox(g, Math.min(w / 2 - .4, 2.5), Math.min(2.1, H0 - .2), .05, '#c9ced3', sx * w / 4, fo + 1.05, front));
    if (K.door === 'tuer') gbox(g, Math.min(1, w - .4), Math.min(2, H0 - .1), .05, '#5b4636', w > 3 ? -w / 4 : 0, fo + Math.min(2, H0 - .1) / 2, front);
    if (K.win) {
      const nw = Math.max(1, Math.floor(w / 2.6)), rows = nf > 1 ? nf : Math.max(1, Math.floor((H0 + .3) / 2.7));
      for (let k = 0; k < rows; k++) { const y = fo + k * (nf > 1 ? BFH : 2.7) + 1.45; if (y + .55 > fo + Hw + .01) continue;
        for (let i = 0; i < nw; i++) gbox(g, 1, 1.1, .05, '', -w / 2 + (i + .5) * w / nw, y, d / 2 + .02, glass);
        if (w > 3 && (k > 0 || K.door !== 'tuer' || w > 5)) gbox(g, .9, 1.1, .05, '', w / 4, y, front, glass);
        if (d > 3) [-1, 1].forEach(sx => gbox(g, .05, 1.1, .9, '', sx * (w / 2 + .02), y, 0, glass)); }
    }
    const rg = roofGroup(objRoof(o), o.col, o.roofCol, t); rg.position.set(-w / 2, 0, -d / 2); gr.add(rg);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
  // Räume im Nebengebäude
  const FO = fo;
  S.rooms.filter(q => q.b === o.id && (nf < 2 || (q.f || 0) === bf || !cut)).forEach(q => {
    const on = ui.sel === q.id, ty = TYPES[q.type] || TYPES.wohnen, lx = q.x - w / 2 + q.w / 2, lz = q.z - d / 2 + q.d / 2, fo = FO + (q.f || 0) * BFH;
    const tile = gbox(g, Math.max(.05, q.w - .02), .03, Math.max(.05, q.d - .02), on ? '#ffb28f' : ty[1], lx, fo + .015, lz); tile.userData = { room: q.id }; pickables.push(tile);
    const Hi = nf > 1 ? (cut ? Math.min(BFH, ui.cut) : BFH - .2) : cut && ui.f === 0 ? Math.min(H0, ui.cut) : H0, wcol = on ? '#ff5a1f' : '#f3f1ed', e = .05;
    [[q.x, q.z, q.x + q.w, q.z], [q.x, q.z + q.d, q.x + q.w, q.z + q.d], [q.x, q.z, q.x, q.z + q.d], [q.x + q.w, q.z, q.x + q.w, q.z + q.d]].forEach(([a, b, c2, d2]) => {
      const hor = b === d2; if (hor && (b < e || b > d - e)) return; if (!hor && (a < e || a > w - e)) return;
      for (const [p0, q0, door] of splitSeg(hor ? a : b, hor ? c2 : d2, doorCuts(q.f || 0, o.id, hor, hor ? b : a, hor ? a : b, hor ? c2 : d2))) { const y0 = door ? 2.01 : 0, hh = Hi - y0; if (hh <= .01 || q0 - p0 < .01) continue; if (hor) gbox(g, q0 - p0, hh, TI, wcol, (p0 + q0) / 2 - w / 2, fo + y0 + hh / 2, b - d / 2); else gbox(g, TI, hh, q0 - p0, wcol, a - w / 2, fo + y0 + hh / 2, (p0 + q0) / 2 - d / 2); }
    });
    const [X, Z] = o2w(o, lx, lz);
    label([q.name, fmt(q.w * q.d, 1) + ' m²'], [X, fo + .1, Z], 'room', { kind: 'room', f: q.f || 0 });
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
    const g = new THREE.Group(); g.position.set(sg.a[0], tY(sg.a[0], sg.a[1]), sg.a[1]); g.rotation.y = -Math.atan2(sg.dir[1], sg.dir[0]); add(g, { fence: f.id });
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
  objPick = []; nightLights = []; const cut = isCut();
  for (const o of S.objects) {
    const K = KINDS[o.k], G = K.g;
    if (G === 'bau') buildBuilding(o, cut); else if (G === 'wasser') { buildWater(o); buildPondExtra(o); } else if (G === 'flaeche') { if (o.poly) buildPolySurface(o); else buildSurface(o); }
    else if (K.plant) buildPlant(o); else if (G === 'anbau') buildAnbau(o); else if (G === 'garten') buildGardenEl(o); else if (G === 'bewaesserung') buildIrrigation(o); else if (G === 'licht') buildLight(o); else buildTree(o);
    if (K.plant || G === 'licht' || G === 'bewaesserung' || G === 'anbau' || (G === 'garten' && !['pergola', 'spielturm', 'hochbeet'].includes(o.k))) continue; // kleine Dinge ohne Schild
    const top = G === 'bau' ? floorY(o) + o.h + .6 : G === 'pflanze' ? o.h + .3 : G === 'garten' ? o.h + .4 : .5;
    label(o.name, [o.x, top, o.z], '', { kind: 'obj' }, '#ff6a2b');
  }
  for (const f of S.fences) buildFence(f);
  // Auswahl hervorheben
  const so = S.objects.find(o => o.id === ui.selObj), sf = S.fences.find(f => f.id === ui.selObj);
  const lineAt = (pts, y) => add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], y, p[1]))), new THREE.LineBasicMaterial({ color: '#ff5a1f', depthTest: false })), { selx: 1 });
  if (so) { const c = corners(so); lineAt([...c, c[0]], .15).renderOrder = 5; }
  if (sf) { lineAt(sf.closed ? [...sf.pts, sf.pts[0]] : sf.pts, .15).renderOrder = 5; sf.pts.forEach(p => { const mk = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: '#ff5a1f' })); mk.position.set(p[0], .2, p[1]); mk.scale.setScalar(.22); add(mk, { selx: 1 }); }); }
}
/* ---------- Garten, Teich und Außenbeleuchtung in 3D (2.0) ---------- */
const seeded = s => { let sd = [...String(s)].reduce((a, ch) => a * 31 + ch.charCodeAt(0) >>> 0, 7); return () => (sd = (sd * 1103515245 + 12345) >>> 0) / 4294967296; };
const gblob = (g, r, x, y, z, col, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(col, { flatShading: true })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
const gcone = (g, r, h, x, y, z, col, seg = 6) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(col, { flatShading: true })); m.position.set(x, y + h / 2, z); m.castShadow = true; g.add(m); return m; };
const gcyl = (g, rt, rb, h, x, y, z, col, seg = 12, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m || mat(col)); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const lampMat = () => mat('#fff3c4', { emissive: '#ffd98a', emissiveIntensity: ui.night ? 2.5 : .5 });
function buildPlant(o) {
  const p = PLANTS[o.sp] || PLANTS.feldahorn, g = placed(o, { obj: o.id, tree: 1 }), R = seeded(o.id), sz = plantSize(p, ui.gy ?? 5), H0 = sz.h, B = sz.b, col = p.col, bl = p.bl;
  const flowers = (cx, cy, cz, r, n) => { if (!bl) return; for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, e = R() * Math.PI / 2; gblob(g, .04 + r * .03, cx + Math.cos(a) * Math.cos(e) * r, cy + Math.sin(e) * r * .8, cz + Math.sin(a) * Math.cos(e) * r, bl); } };
  if (['baum', 'kleinbaum', 'obst'].includes(p.t)) {
    const trunk = p.form === 'kugel' ? Math.min(2.2, H0 * .55) : H0 * (p.t === 'baum' ? .38 : .32); gcyl(g, .06 + H0 * .01, .09 + H0 * .012, trunk, 0, 0, 0, '#6b4a2f', 8);
    const ch = Math.max(.6, H0 - trunk), cw = p.form === 'schmal' ? B * .5 : B;
    if (p.form === 'schmal') gblob(g, 1, 0, trunk + ch / 2, 0, col, cw / 2, ch / 2, cw / 2);
    else { gblob(g, 1, 0, trunk + ch / 2, 0, col, cw / 2, ch / 2, cw / 2); gblob(g, 1, cw * .18, trunk + ch * .65, -cw * .1, col, cw / 3, ch / 3, cw / 3); }
    flowers(0, trunk + ch / 2, 0, cw / 2, p.t === 'obst' ? 14 : 10);
  } else if (p.t === 'hecke') { gbox(g, Math.max(.4, B), H0, Math.max(.4, B * .7), col, 0, H0 / 2, 0); }
  else if (p.t === 'gras') { const n = 9; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = B * .18 * R(); const c = gcone(g, .03 + B * .05, H0 * (.75 + R() * .25), Math.cos(a) * r, 0, Math.sin(a) * r, col, 4); c.rotation.set(Math.sin(a) * .25, 0, -Math.cos(a) * .25); } }
  else if (p.t === 'kletter') { for (const sx of [-1, 1]) gbox(g, .03, H0, .03, '#8a6845', sx * B / 2, H0 / 2, .05); for (let y = .4; y < H0; y += .4) gbox(g, B, .02, .02, '#8a6845', 0, y, .05); gblob(g, 1, 0, H0 * .55, 0, col, B / 2, H0 / 2, .2); flowers(0, H0 * .55, -.1, B / 2, 12); }
  else if (p.t === 'wasser') { if (p.zone === 'tief') for (let i = 0; i < 5; i++) { const pad = new THREE.Mesh(new THREE.CircleGeometry(.12 + R() * .1, 12), mat(col)); pad.rotation.x = -Math.PI / 2; pad.position.set((R() - .5) * B, .045, (R() - .5) * B); g.add(pad); if (bl && i % 2 === 0) gblob(g, .06, pad.position.x, .09, pad.position.z, bl); }
    else { for (let i = 0; i < 7; i++) gcone(g, .02, H0 * (.6 + R() * .4), (R() - .5) * B * .6, 0, (R() - .5) * B * .6, col, 4); flowers(0, H0 * .8, 0, B / 4, 3); } }
  else if (p.t === 'bodendecker') { for (let i = 0; i < 5; i++) gblob(g, B / 3, (R() - .5) * B * .6, H0 * .4, (R() - .5) * B * .6, col, 1, H0 / (B / 1.5), 1); flowers(0, H0 * .6, 0, B / 2, 6); }
  else { // Sträucher, Rosen, Stauden, Farne, Kräuter
    const n = p.form === 'kugel' ? 1 : p.t === 'staude' || p.t === 'kraut' || p.t === 'farn' ? 3 : 4;
    for (let i = 0; i < n; i++) gblob(g, 1, n > 1 ? (R() - .5) * B * .35 : 0, H0 * .5, n > 1 ? (R() - .5) * B * .35 : 0, col, B / 2 * (n > 1 ? .8 : 1), H0 / 2, B / 2 * (n > 1 ? .8 : 1));
    flowers(0, H0 * .55, 0, B / 2, p.t === 'staude' || p.t === 'rose' || p.t === 'bluehstrauch' ? 12 : 4);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function buildGardenEl(o) {
  const K = KINDS[o.k], g = placed(o, { obj: o.id, garden: 1 }), w = o.w, d = o.d, h = o.h, c = K.col, B = (bw, bh, bd, x, y, z, col = c, m) => gbox(g, bw, bh, bd, col, x, y, z, m);
  switch (o.k) {
    case 'gartentreppe': { const n = Math.max(2, Math.round(h / .15)); for (let i = 0; i < n; i++) B(w, (i + 1) * h / n, d / n, 0, (i + 1) * h / n / 2, -d / 2 + (i + .5) * d / n); break; }
    case 'stuetzmauer': B(w, h, d, 0, h / 2, 0); B(w + .05, .06, d + .05, 0, h + .03, 0, '#d0cbc2'); break;
    case 'hochbeet': for (const s of [-1, 1]) { B(w, h, .05, 0, h / 2, s * (d / 2 - .025)); B(.05, h, d, s * (w / 2 - .025), h / 2, 0); } B(w - .1, .05, d - .1, 0, h - .1, 0, '#4a3524'); { const R = seeded(o.id); for (let i = 0; i < Math.round(w * d * 4); i++) gblob(g, .1 + R() * .06, (R() - .5) * (w - .3), h, (R() - .5) * (d - .3), R() > .5 ? '#5f8f45' : '#7aa457'); } break;
    case 'pergola': for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.12, h, .12, sx * (w / 2 - .06), h / 2, sz * (d / 2 - .06)); for (const sz of [-1, 1]) B(w + .3, .2, .08, 0, h - .1, sz * (d / 2 - .06)); for (let x = -w / 2; x <= w / 2 + .01; x += .5) B(.05, .14, d + .3, x, h + .07, 0); break;
    case 'sichtschutz': B(w, h, d, 0, h / 2, 0); for (let y = .2; y < h; y += .2) B(w + .01, .01, d + .01, 0, y, 0, '#6f5236'); break;
    case 'sonnenschirm': gcyl(g, .025, .025, h, 0, 0, 0, '#8d9399'); { const s = new THREE.Mesh(new THREE.ConeGeometry(w / 2, .5, 8, 1, true), mat(c)); s.position.y = h - .2; g.add(s); } B(.5, .08, .5, 0, .04, 0, '#3b3f44'); break;
    case 'loungeset': B(w, .4, .8, 0, .2, d / 2 - .4); B(w, .35, .15, 0, .55, d / 2 - .075); B(.8, .4, d - .8, -w / 2 + .4, .2, -.4); B(.15, .35, d, -w / 2 + .075, .55, 0); B(.9, .3, .6, .4, .15, -.4, '#8a6845'); break;
    case 'gartentisch': B(w * .75, .04, d * .5, 0, h - .02, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.05, h, .05, sx * (w * .375 - .05), h / 2, sz * (d * .25 - .05)); for (let i = 0; i < 3; i++) for (const sz of [-1, 1]) { const x = -w * .25 + i * w * .25; B(.45, .05, .45, x, .45, sz * (d / 2 - .25), '#5b5048'); B(.45, .45, .04, x, .7, sz * (d / 2 - .04), '#5b5048'); } break;
    case 'liege': B(w, .08, d * .7, 0, .35, -d * .15); { const back = B(w, .08, d * .35, 0, .55, d / 2 - .25); back.rotation.x = -.6; } for (const sz of [-1, 1]) B(w, .3, .04, 0, .15, sz * d * .45, '#8d9399'); break;
    case 'grill': B(w, .85, d, 0, .425, 0, '#3b3f44'); B(w, .05, d, 0, .9, 0, '#6d6a66'); B(w * .6, .25, d * .8, 0, 1.0, 0, c); break;
    case 'feuerschale': gcyl(g, w / 2, w / 4, .25, 0, .1, 0, c, 16); gcyl(g, .08, .12, .1, 0, 0, 0, '#3b3f44'); if (ui.night) gblob(g, w / 4, 0, .38, 0, '#ff7a3d').material = mat('#ff7a3d', { emissive: '#ff5a1f', emissiveIntensity: 2 }); break;
    case 'spielturm': for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.1, h, .1, sx * .7, h / 2, sz * .7 - d / 2 + .8); B(1.5, .06, 1.5, 0, 1.4, -d / 2 + .8); { const r = new THREE.Mesh(new THREE.ConeGeometry(1.1, .8, 4), mat('#c0392b')); r.position.set(0, h - .2, -d / 2 + .8); r.rotation.y = Math.PI / 4; g.add(r); } { const s = B(.5, .03, 2.0, .2, .75, .6, '#3fa9d6'); s.rotation.x = .62; } break;
    case 'trampolin': { const t = gcyl(g, w / 2, w / 2, .05, 0, h - .05, 0, '#2f3234', 32); const ring = new THREE.Mesh(new THREE.TorusGeometry(w / 2, .05, 6, 32), mat('#3fa9d6')); ring.rotation.x = Math.PI / 2; ring.position.y = h; g.add(ring); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; B(.05, h, .05, Math.cos(a) * w / 2.1, h / 2, Math.sin(a) * w / 2.1, '#8d9399'); } void t; break; }
    case 'sandkasten': for (const s of [-1, 1]) { B(w, h, .08, 0, h / 2, s * (d / 2 - .04)); B(.08, h, d, s * (w / 2 - .04), h / 2, 0); } B(w - .16, .04, d - .16, 0, h - .08, 0, '#e3cf9a'); break;
    case 'kompost': B(w, h, d, 0, h / 2, 0); for (let y = .15; y < h; y += .15) B(w + .01, .02, d + .01, 0, y, 0, '#3a4630'); break;
    case 'regentonne': gcyl(g, w / 2, w / 2.3, h, 0, 0, 0, c, 16); break;
    case 'gartenbank': B(w, .05, .45, 0, .45, 0); B(w, .4, .05, 0, .72, d / 2 - .05); for (const sx of [-1, 1]) B(.06, .45, .45, sx * (w / 2 - .1), .225, 0, '#3b3f44'); break;
    case 'vogeltraenke': gcyl(g, .1, .15, h - .1, 0, 0, 0, c); gcyl(g, w / 2, w / 3, .1, 0, h - .1, 0, c, 18); { const wv = new THREE.Mesh(new THREE.CircleGeometry(w / 2 - .04, 18), mat('#3f7fa6')); wv.rotation.x = -Math.PI / 2; wv.position.y = h - .01; g.add(wv); } break;
    default: B(w, h, d, 0, h / 2, 0);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function buildIrrigation(o) {
  const K = KINDS[o.k], g = placed(o, { obj: o.id, irr: 1 });
  if (o.k === 'regner') { gcyl(g, .05, .05, .1, 0, 0, 0, '#3b3f44'); if (ui.mode !== 'begehen') { const r = new THREE.Mesh(new THREE.RingGeometry(K.r - .05, K.r, 48), new THREE.MeshBasicMaterial({ color: '#3fa9d6', transparent: true, opacity: .5, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.y = .06; g.add(r); } }
  else if (o.k === 'zapfsaeule') { gbox(g, .12, o.h, .12, '#5b6f7a', 0, o.h / 2, 0); gbox(g, .05, .05, .12, '#c8c8c3', 0, o.h - .2, -.1); }
  else if (o.k === 'tropfschlauch') gbox(g, o.w, .02, .02, '#2f3234', 0, .01, 0);
  else gbox(g, .2, .25, .15, '#3b6e8f', 0, .3, 0);
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
let nightLights = [];
function buildLight(o) {
  const K = KINDS[o.k], g = placed(o, { obj: o.id, lamp: 1 }), h = o.h, c = '#3b3f44', lm = lampMat(); let ly = h;
  switch (o.k) {
    case 'poller': gcyl(g, .07, .08, h - .12, 0, 0, 0, c, 12); gcyl(g, .075, .075, .1, 0, h - .12, 0, '', 12, lm); gcyl(g, .09, .09, .02, 0, h - .02, 0, c, 12); ly = h - .07; break;
    case 'mastleuchte': gcyl(g, .05, .07, h, 0, 0, 0, c, 10); gcyl(g, .2, .12, .15, 0, h, 0, c, 14); gcyl(g, .18, .18, .02, 0, h - .01, 0, '', 14, lm); ly = h - .05; break;
    case 'spiessstrahler': gbox(g, .02, .2, .02, c, 0, .1, 0); { const s = gcyl(g, .05, .06, .12, 0, .2, 0, c, 10); s.rotation.x = -.6; } ly = .3; break;
    case 'bodenstrahler': gcyl(g, .07, .07, .02, 0, 0, 0, '', 14, lm); ly = .05; break;
    case 'wandleuchte_a': gbox(g, .03, h, .03, '#8d9399', 0, h / 2, .05); gbox(g, .15, .2, .12, '', 0, h, 0, lm); gbox(g, .18, .03, .15, c, 0, h + .11, 0); break;
    case 'lichterkette': { const n = Math.max(6, Math.round(o.w * 3)); for (const sx of [-1, 1]) gbox(g, .06, h, .06, '#8a6845', sx * o.w / 2, h / 2, 0); for (let i = 0; i <= n; i++) { const t = i / n, x = -o.w / 2 + t * o.w, y = h - .05 - Math.sin(t * Math.PI) * .45; gblob(g, .035, x, y, 0, '#fff3c4').material = lm; } ly = h - .3; break; }
    case 'teichleuchte': gcyl(g, .06, .06, .04, 0, -.05, 0, '', 12, lm); ly = 0; break;
    case 'stufenleuchte': gbox(g, .1, .05, .03, '', 0, .25, 0, lm); ly = .25; break;
    default: gbox(g, .1, h, .1, c, 0, h / 2, 0);
  }
  if (ui.night && nightLights.length < 24) { const L = new THREE.PointLight('#ffd9a0', Math.min(6, K.lm / 120), Math.max(4, Math.sqrt(K.lm) / 3), 1.6); L.position.set(0, ly + .1, 0); g.add(L); nightLights.push(L); }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
// freie Gartenfläche (Vieleck relativ zur Objektmitte)
function buildPolySurface(o) {
  const g = placed(o, { obj: o.id, flat: 1 }), sf = SURFACES[o.mat] || SURFACES.pflaster, sh = new THREE.Shape(o.poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: false }), m = new THREE.Mesh(geo, mat(sf[1])); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; g.add(m);
  if (['beet', 'wiese'].includes(o.mat)) { const R = seeded(o.id), b = polyBox(o.poly), n = Math.min(80, Math.round(objArea(o) * (o.mat === 'beet' ? 1 : 2))); for (let i = 0; i < n; i++) { const x = b[0] + R() * (b[2] - b[0]), z = b[1] + R() * (b[3] - b[1]); if (!inPoly(x, z, o.poly)) continue; gblob(g, o.mat === 'beet' ? .2 + R() * .1 : .06, x, .12, z, o.mat === 'wiese' ? ['#f2bfd0', '#f0c419', '#f6f3ea', '#8a75c8'][i % 4] : R() > .5 ? '#5f8f45' : '#7aa457'); } }
  g.traverse(q => { if (q.isMesh) objPick.push(q); });
}
// Teichzonen: Sumpfpflanzen am Rand und Stufen im Erdreich-Schnitt
function buildPondExtra(o) {
  if (o.k !== 'teich' || o.zones === false) return; const g = placed(o, { obj: o.id, water: 1 }), R = seeded(o.id + 'z');
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + R() * .2, rx = o.w / 2 * .85, rz = o.d / 2 * .85; if (R() > .55) continue; gcone(g, .02, .5 + R() * .5, Math.cos(a) * rx, 0, Math.sin(a) * rz, '#6b8f46', 4); }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function applyNight() {
  const n = !!ui.night; scene.background = new THREE.Color(n ? '#0b1420' : dark ? '#1a2633' : '#d7e6f2');
  hemi.intensity = n ? .12 : dark ? 1.1 : 1.4; applySun();
}
/* ---------- Seitenleiste: Pflanzen, Gartenflächen, Teich und Licht ---------- */
function plantLib() {
  const groups = Object.entries(PLANT_TYPES).map(([t, n]) => { const ps = Object.entries(PLANTS).filter(([, p]) => p.t === t); return ps.length ? `<details class="libcat" data-pt="${t}" ${ui.plOpen === t ? 'open' : ''}><summary>${n} <small>${ps.length}</small></summary><div class="lib">${ps.map(([k, p]) => `<button data-plant="${k}" data-q="${esc((p.de + ' ' + p.bot + ' ' + n).toLowerCase())}" title="${esc(p.bot)} · ${fmt(p.h)} × ${fmt(p.b)} m · ${esc(p.licht)}">${esc(p.de)}<br><small><i>${esc(p.bot)}</i></small></button>`).join('')}</div></details>` : ''; }).join('');
  return `<div class="note" style="margin:0">Pflanzen (${Object.keys(PLANTS).length} Arten mit Endgröße)</div><input type="search" id="plQ" placeholder="Pflanze suchen, deutsch oder botanisch …" value="${esc(ui.plQ || '')}" style="width:100%"><div id="plCats">${groups}</div>
  <label class="f">Wuchs nach ${ui.gy ?? 5} Jahren<input type="range" id="gYears" min="0" max="25" step="1" value="${ui.gy ?? 5}"></label>
  <div class="lib"><button data-add="baum">Baum (frei)</button></div>`;
}
function bindGardenLib(el) {
  const filt = () => { const q = (ui.plQ || '').trim().toLowerCase(); el.querySelectorAll('#plCats [data-plant]').forEach(b => { b.hidden = !!q && !b.dataset.q.includes(q); }); el.querySelectorAll('#plCats details').forEach(d => { const any = [...d.querySelectorAll('[data-plant]')].some(b => !b.hidden); d.hidden = !any; if (q) d.open = any; }); };
  $('#plQ').oninput = e => { ui.plQ = e.target.value; filt(); }; filt();
  el.querySelectorAll('#plCats details').forEach(d => d.ontoggle = () => { if (d.open && !ui.plQ) ui.plOpen = d.dataset.pt; });
  el.querySelectorAll('[data-plant]').forEach(b => b.onclick = () => addObject('pflanze', { sp: b.dataset.plant }));
  $('#gYears').oninput = e => { ui.gy = +e.target.value; e.target.previousSibling.textContent = `Wuchs nach ${ui.gy} Jahren`; rebuildSoon(); };
  $('#gYears').onchange = () => saveUi();
  $('#aMat').onchange = e => { ui.areaMat = e.target.value; saveUi(); };
  $('#aDraw').onclick = () => { ui.areaMat = $('#aMat').value; ui.site = true; ui.bld = null; ui.tool = 'area'; draft = null; setMode('grundriss'); view.scrollIntoView({ block: 'nearest' }); toast('Ecken der Fläche im Lageplan anklicken, Klick auf den ersten Punkt oder Doppelklick beendet sie.'); };
}
function finishArea(pts) {
  if (pts.length < 3) return toast('Eine Fläche braucht mindestens drei Ecken.');
  const b = polyBox(pts), cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, mt = ui.areaMat || 'rasen';
  push(); const o = newObject('beet', cx, cz, { name: SURFACES[mt][0], mat: mt, w: Math.max(.3, b[2] - b[0]), d: Math.max(.3, b[3] - b[1]), poly: pts.map(([x, z]) => [x - cx, z - cz]) }); S.objects.push(o); ui.selObj = o.id; ui.tool = 'select';
  commit(); toast(`${SURFACES[mt][0]}: ${fmt(objArea(o), 1)} m² angelegt.`);
}
function gardenCard(o) {
  const K = KINDS[o.k], opts = (list, v) => list.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('');
  if (K.plant) { const p = PLANTS[o.sp], sz = plantSize(p, ui.gy ?? 5);
    return `<label class="f">Art<select data-gd="sp">${Object.entries(PLANT_TYPES).map(([t, n]) => `<optgroup label="${n}">${Object.entries(PLANTS).filter(([, q]) => q.t === t).map(([k, q]) => `<option value="${k}" ${k === o.sp ? 'selected' : ''}>${esc(q.de)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <p class="note" style="margin:0"><i>${esc(p.bot)}</i> · Endgröße ${fmt(p.h)} m hoch, ${fmt(p.b)} m breit · nach ${ui.gy ?? 5} Jahren etwa ${fmt(sz.h)} × ${fmt(sz.b)} m · ${esc(p.licht)} · Blüte ${esc(p.bluete)} · ca. ${eur(p.price)} je Pflanze${p.t === 'hecke' ? ' · 3–4 Pflanzen je Meter' : ''}${p.zone ? ' · für die Teichzone' : ''}</p>
    <label class="f">Anzahl (gleiche Pflanzen an dieser Stelle)<input type="number" min="1" max="500" step="1" data-gd="n" value="${o.n || 1}"></label>`; }
  if (K.g === 'licht') { const W = Math.round(K.lm / 100);
    return `<div class="g2"><label class="f">Stromkreis<select data-gd="circ">${opts(['A', 'B', 'C', 'D'].map(c => [c, 'Kreis ' + c]), o.circ)}</select></label><label class="f">Schaltung<select data-gd="sw">${opts(Object.entries(SWITCHING), o.sw)}</select></label></div>
    <p class="note" style="margin:0">${K.lm} lm, etwa ${W} W LED · Leitung im Erdreich (NYY-J 3 × 1,5 mm², 60 cm tief, mit Trassenband) vom Haus${o.sw === 'smart' ? ' · Smart Home: Aktor in der Verteilung vorsehen; Auswahl des Systems mit der Elektrofachkraft' : ''}.</p>`; }
  if (K.g === 'garten' || K.g === 'bewaesserung' || K.g === 'anbau') return `${K.hint ? `<p class="note" style="margin:0">${esc(K.hint)}</p>` : ''}<div class="g2"><label class="f">Höhe m<input type="number" step=".05" data-o="h" value="${+(+o.h).toFixed(2)}"></label>${K.price ? `<p class="note" style="margin:0;align-self:end">Richtpreis ${eur(K.price)}${K.r ? ` · Wurfweite ${fmt(K.r)} m` : ''}</p>` : ''}</div>`;
  if (o.k === 'teich') { const c = pondCalc(o), t = o.tech || {};
    return `<label class="ck"><input type="checkbox" data-gd="zones" ${o.zones !== false ? 'checked' : ''}> mit Sumpf-, Flach- und Tiefwasserzone</label>
    <div style="display:flex;flex-wrap:wrap;gap:4px 14px">${[['pumpe', 'Pumpe'], ['filter', 'Filter'], ['skimmer', 'Skimmer'], ['uv', 'UV-Klärer'], ['bachlauf', 'Bachlauf'], ['licht', 'Beleuchtung']].map(([k, n]) => `<label class="ck"><input type="checkbox" data-tech="${k}" ${t[k] ? 'checked' : ''}> ${n}</label>`).join('')}</div>
    <table class="tbl"><tbody><tr><td>Wasserfläche / Volumen</td><td>${fmt(c.A, 1)} m² · ca. ${fmt(c.vol, 1)} m³</td></tr><tr><td>Teichfolie (mit Rand)</td><td>${fmt(c.folieL, 1)} × ${fmt(c.folieB, 1)} m = ${fmt(c.folie, 1)} m²</td></tr><tr><td>Schutzvlies</td><td>${fmt(c.vlies, 1)} m²</td></tr><tr><td>Aushub</td><td>ca. ${fmt(c.aushub, 1)} m³</td></tr><tr><td>Uferrand</td><td>${fmt(c.rand, 1)} m</td></tr>
    ${t.pumpe || t.filter ? `<tr><td>Pumpe / Filter</td><td>${t.pumpe ? `ca. ${c.pump} l/h` : '–'} / ${t.filter ? `für ${fmt(c.vol, 0)} m³` : '–'}</td></tr>` : ''}${t.uv ? `<tr><td>UV-Klärer</td><td>ca. ${c.uv} W</td></tr>` : ''}</tbody></table>
    <ul class="chk">${c.hints.map(h => `<li class="${/sichern/.test(h) ? 'warn' : 'info'}">${esc(h)}</li>`).join('')}</ul>${(t.pumpe || t.filter || t.uv || t.licht || t.bachlauf) && !o.conn?.strom ? '<p class="note" style="margin:0"><b>Technik braucht Strom</b> – unten „Strom“ anhaken.</p>' : ''}`; }
  return '';
}
function bindGardenCard(c, o) {
  c.querySelectorAll('[data-gd]').forEach(inp => inp.addEventListener('change', () => { push(); const k = inp.dataset.gd;
    if (k === 'sp') { const p = PLANTS[inp.value]; o.sp = inp.value; if (o.name === PLANTS[o.sp]?.de || !o.name || KINDS[o.k].plant) o.name = p.de; o.w = o.d = p.b; o.h = p.h; }
    else if (k === 'n') { const n = Math.round(clamp(+inp.value || 1, 1, 500)); if (n > 1) o.n = n; else delete o.n; }
    else if (k === 'zones') { if (inp.checked) delete o.zones; else o.zones = false; }
    else o[k] = inp.value; commit(); }));
  c.querySelectorAll('[data-tech]').forEach(inp => inp.addEventListener('change', () => { push(); o.tech ||= {}; o.tech[inp.dataset.tech] = inp.checked; if (inp.checked && o.conn && 'strom' in o.conn) o.conn.strom = true; commit(); }));
}
function gardenSummary() {
  const L = S.objects.filter(o => KINDS[o.k].g === 'licht'); if (!L.length) return '';
  const by = {}; for (const o of L) { (by[o.circ || 'A'] ||= []).push(o); }
  return `<div class="h3">Außenbeleuchtung</div><table class="tbl"><thead><tr><th>Kreis</th><th>Leuchten</th><th>Leistung</th><th>Schaltung</th></tr></thead><tbody>${Object.entries(by).sort().map(([c, os]) => `<tr><td>${c}</td><td>${os.length}</td><td>ca. ${Math.round(os.reduce((a, o) => a + KINDS[o.k].lm / 100, 0))} W</td><td>${[...new Set(os.map(o => SWITCHING[o.sw]))].map(esc).join(', ')}</td></tr>`).join('')}</tbody></table>
  <p class="note" style="margin:0">Außenstromkreise mit FI-Schutzschalter (30 mA), Leuchten mindestens IP44, im Boden IP67. Smart-Home-Steuerung ist hier nur als Hinweis vermerkt. Nachtansicht: Knopf „Nacht“ oben rechts.</p>`;
}
// Anbauten: Balkon, Glasdach, Wintergarten, Vordach, Markise (lokal: vorn −z, Hausseite +z)
function buildAnbau(o) {
  const g = placed(o, { obj: o.id, anbau: 1 }), w = o.w, d = o.d, h = o.h, c = KINDS[o.k].col, B = (bw, bh, bd, x, y, z, col = c, m) => gbox(g, bw, bh, bd, col, x, y, z, m), glass = mat('#bcd6e3', { transparent: true, opacity: .35, roughness: .05 });
  switch (o.k) {
    case 'balkon': B(w, .2, d, 0, h - .1, 0, '#b9b4ab'); for (const sx of [-1, 1]) B(.12, h - .2, .12, sx * (w / 2 - .1), (h - .2) / 2, -d / 2 + .1, '#8d9399'); B(w, 1.0, .02, 0, h + .5, -d / 2 + .02, '', glass); for (const sx of [-1, 1]) B(.02, 1.0, d, sx * w / 2, h + .5, 0, '', glass); B(w, .05, .06, 0, h + 1.02, -d / 2 + .02, '#8d9399'); break;
    case 'terrassendach': for (const sx of [-1, 1]) B(.12, h - .1, .12, sx * (w / 2 - .06), (h - .1) / 2, -d / 2 + .06); B(w, .16, .12, 0, h - .1, -d / 2 + .06); B(w, .16, .12, 0, h + .15, d / 2 - .06); { const roof = B(w, .02, d, 0, h + .03, 0, '', glass); roof.rotation.x = Math.atan2(.25, d); } for (let x = -w / 2; x <= w / 2 + .01; x += w / Math.max(2, Math.round(w / .8))) B(.06, .1, d, x, h + .05, 0); break;
    case 'wintergarten': B(w, .15, d, 0, .075, 0, '#b9b4ab'); for (const [x, z, ww, dd] of [[0, -d / 2, w, .02], [-w / 2, 0, .02, d], [w / 2, 0, .02, d]]) B(ww, h - .15, dd, x, .15 + (h - .15) / 2, z, '', glass); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.08, h, .08, sx * (w / 2 - .04), h / 2, sz * (d / 2 - .04)); for (let x = -w / 2; x <= w / 2 + .01; x += 1) B(.05, .05, d, x, h, 0); { const roof = B(w, .02, d, 0, h + .1, 0, '', glass); roof.rotation.x = Math.atan2(.3, d); } break;
    case 'vordach': B(w, .08, d, 0, h, 0, '', glass); B(w, .06, .06, 0, h - .03, -d / 2 + .03); for (const sx of [-1, 1]) { const s = B(.03, .03, d * 1.1, sx * (w / 2 - .1), h + .35, 0, '#8d9399'); s.rotation.x = -.45; } break;
    case 'markise': B(w, .25, .25, 0, h, d / 2 - .12, '#e8e6e1'); { const tuch = B(w, .01, d, 0, h - .4, 0); tuch.rotation.x = -Math.atan2(.6, d); } B(w, .2, .03, 0, h - .9, -d / 2, c); break;
    default: B(w, h, d, 0, h / 2, 0);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
/* ---------- Innenausbau in 3D: Möbel, Elektro, Türen, Treppen ---------- */
const tY = (x, z) => terrainY(S.terrain, S.plot, x, z);
// Lage eines Elements im Modell: Haupthaus (Geschoss f) oder Nebengebäude b
const BFH = 2.75; // Geschosshöhe in Nebengebäuden mit mehreren Geschossen
function itemXf(it) {
  if (it.b) { const o = S.objects.find(q => q.id === it.b); if (!o) return null; const [x, z] = o2w(o, it.x - o.w / 2, it.z - o.d / 2); return { x, z, y: tY(o.x, o.z) + floorY(o) + (it.f || 0) * BFH, rot: o.rot + it.rot, fh: o.floors > 1 ? BFH : o.h, ud: { bitem: o.id, ...(o.floors > 1 ? { bf: it.f || 0 } : {}) } }; }
  const h = H(); return { x: h.x + it.x, z: h.z + it.z, y: fy(it.f), rot: it.rot, fh: fH(it.f), ud: { f: it.f } };
}
function furnGroup(it, g, fh = 2.75) {
  if (LIB[it.k].shape) return furnShape(it, g, fh);
  const L = LIB[it.k], w = it.w, d = it.d, c = it.c || L.col, B = (bw, bh, bd, x, y, z, col = c, m) => gbox(g, bw, bh, bd, col, x, y, z, m);
  switch (it.k) {
    case 'sofa': case 'sessel': B(w, .42, d, 0, .21, 0); B(w, .45, .2, 0, .62, d / 2 - .1); B(.18, .25, d, -w / 2 + .09, .55, 0); B(.18, .25, d, w / 2 - .09, .55, 0); break;
    case 'bett': case 'doppelbett': case 'kinderbett': B(w, .32, d, 0, .16, 0, '#8a6d4f'); B(w - .06, .16, d - .08, 0, .4, 0, '#f4f1ea'); B(w - .2, .1, .35, 0, .53, d / 2 - .3, '#ffffff'); B(w - .04, .04, d * .55, 0, .5, -d * .18, c); B(w, .7, .06, 0, .35, d / 2 - .03, '#8a6d4f'); break;
    case 'essplatz': { const tw = Math.max(.8, w - .8), td = Math.max(.6, d - 1); B(tw, .04, td, 0, .73, 0); [[-.35, 1], [.35, 1]].forEach(([s]) => B(.05, .71, .05, s * tw, .355, 0)); const nc = Math.max(1, Math.round(tw / .6)); for (let i = 0; i < nc; i++) { const x = -tw / 2 + (i + .5) * tw / nc; B(.42, .45, .42, x, .225, -td / 2 - .3, '#8c7a66'); B(.42, .45, .42, x, .225, td / 2 + .3, '#8c7a66'); } break; }
    case 'couchtisch': case 'schreibtisch': B(w, .04, d, 0, L.h - .02, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.05, L.h - .04, .05, sx * (w / 2 - .05), (L.h - .04) / 2, sz * (d / 2 - .05)); break;
    case 'kueche': B(w, .86, d, 0, .43, 0); B(w, .04, d + .02, 0, .9, 0, '#6d6a66'); B(w, .7, .35, 0, 1.85, d / 2 - .175); break;
    case 'insel': B(w, .86, d, 0, .43, 0); B(w + .04, .04, d + .04, 0, .9, 0, '#6d6a66'); break;
    case 'wanne': B(w, .58, d, 0, .29, 0); B(w - .14, .02, d - .14, 0, .585, 0, '#bfe2f0'); break;
    case 'dusche': B(w, .06, d, 0, .03, 0, '#e8eef0'); B(.01, 2, d, -w / 2, 1, 0, '#cfe6f0', mat('#cfe6f0', { transparent: true, opacity: .35 })); B(w, 2, .01, 0, 1, -d / 2, '#cfe6f0', mat('#cfe6f0', { transparent: true, opacity: .35 })); break;
    case 'wc': B(w * .9, .4, d * .7, 0, .2, -d * .1); B(w, .45, .18, 0, .6, d / 2 - .09); break;
    case 'waschtisch': B(w, .16, d, 0, .78, 0); B(w * .8, .55, d * .8, 0, .4, 0, '#d8d2c8'); break;
    default: B(w, L.h, d, 0, L.h / 2, 0);
  }
}
function buildItems(cut) {
  const fl = FL(), selId = ui.selItem;
  for (const it of S.items) {
    const L = LIB[it.k], X = itemXf(it); if (!X) continue;
    if (!it.b && !fl.includes(it.f)) continue;
    const g = new THREE.Group(); g.position.set(X.x, X.y, X.z); g.rotation.y = -X.rot * RAD;
    if (!tradeItem(it.k)) continue;
    const ud = { ...X.ud, item2: it.id, ...(L.g === 'elektro' ? { m: 'strom' } : {}) };
    if (L.g === 'moebel' || L.g === 'deko' || L.g === 'licht') furnGroup(it, g, X.fh);
    else if (L.g === 'elektro') {
      if (L.y === 'decke') { const top = X.fh - SL - .02, yy = cut && !it.b && it.f === ui.f ? Math.min(top, ui.cut - .06) : top; const m = new THREE.Mesh(new THREE.CylinderGeometry(it.k === 'rwm' ? .06 : .16, it.k === 'rwm' ? .06 : .16, .04, 20), new THREE.MeshStandardMaterial({ color: L.col, emissive: it.k === 'leuchte' ? '#ffcc33' : '#000', emissiveIntensity: it.k === 'leuchte' ? .8 : 0 })); m.position.y = yy; m.userData.ownMat = 1; g.add(m); }
      else { gbox(g, .085, .085, .025, L.col, 0, L.y, 0); if (it.k !== 'steckdose' && it.k !== 'schalter') gbox(g, .03, .03, .01, it.k === 'netz' ? '#2e9e4f' : it.k === 'herd' ? '#d9534f' : it.k === 'tv' ? '#5b7fb8' : '#f0b44c', 0, L.y, -.015); }
      if (ui.mode === 'grundriss' && ui.elSym !== false) { const m = new THREE.Mesh(new THREE.CircleGeometry(.11, 16), new THREE.MeshBasicMaterial({ color: L.col === '#f5f2e9' ? '#c9a400' : L.col })); m.rotation.x = -Math.PI / 2; m.position.set(0, .05, it.k === 'leuchte' || it.k === 'rwm' ? 0 : -.08); m.userData.ownMat = 1; g.add(m); }
    } else if (it.k === 'innentuer') {
      gbox(g, it.w - .08, 2.0, .04, L.col, 0, 1.0, 0);
      const arc = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; arc.push(new THREE.Vector3(-it.w / 2 + Math.cos(a) * (it.w - .08), .06, -Math.sin(a) * (it.w - .08))); }
      arc.push(new THREE.Vector3(-it.w / 2, .06, 0)); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(arc), new THREE.LineBasicMaterial({ color: '#7a6a55' })));
    } else if (L.stair) {
      const st = stairSteps(it, X.fh), wood = mat(L.col), side = mat('#d9d4cc');
      for (const sp of st.steps) { const sh = new THREE.Shape(sp.poly.map(([x, z]) => new THREE.Vector2(x, -z))); const th = st.wendel ? .05 : sp.y; const geo = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }); const m = new THREE.Mesh(geo, st.wendel || sp.landing ? wood : side); m.rotation.x = -Math.PI / 2; m.position.y = sp.y - th; m.castShadow = m.receiveShadow = true; g.add(m); if (!st.wendel) { const t2 = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: false }), wood); t2.rotation.x = -Math.PI / 2; t2.position.y = sp.y - .02; g.add(t2); } }
      if (st.wendel) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, X.fh, 12), mat('#6d737a')); post.position.y = X.fh / 2; g.add(post); }
    }
    g.traverse(o => { if (o.isMesh) { o.userData.item2 = it.id; pickables.push(o); } });
    add(g, ud);
    if (it.id === selId) { const c = corners(it).map(([a, b]) => { const h = H(); return it.b ? null : [h.x + a, h.z + b]; }); if (c[0]) add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([...c, c[0]].map(p => new THREE.Vector3(p[0], X.y + .08, p[1]))), new THREE.LineBasicMaterial({ color: '#ff5a1f', depthTest: false })), { selx: 1, f: it.f }).renderOrder = 6; }
    if (ui.mode === 'grundriss' && L.g === 'elektro' && !it.b && it.f === ui.f && !ui.site && ui.labels && ui.elSym !== false) label(L.sym, [X.x, X.y + .1, X.z], 'el', { kind: 'el', f: it.f });
  }
}
// Innenwand im Dachgeschoss unter der Dachschräge (Profil folgt der lichten Höhe)
function dgWall([x0, z0, x1, z1], f, cap, col) {
  const h = H(), L = Math.hypot(x1 - x0, z1 - z0); if (L < .05) return; const n = Math.max(2, Math.ceil(L / .5)), dorm = dormerRects(), pts = [new THREE.Vector2(0, 0), new THREE.Vector2(L, 0)];
  for (let i = n; i >= 0; i--) { const t = i / n; pts.push(new THREE.Vector2(L * t, Math.max(.05, Math.min(cap, clearAt(f, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, dorm) + .15)))); }
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: TI, bevelEnabled: false }); geo.translate(0, 0, -TI / 2);
  const m = new THREE.Mesh(geo, mat(col)); m.position.set(h.x + x0, fy(f), h.z + z0); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.castShadow = m.receiveShadow = true; add(m, { f });
}
// Dachfenster und Gauben
function buildRoofOps() {
  const h = H(); if (h.roof === 'flach' || !simpleRoof()) return; const glass = mat('#7fa9c4', { roughness: .1, metalness: .2 });
  for (const q of S.roofOps) {
    const g = roofOpGeo(q), p = g.p, cp = Math.cos(p.pitch * RAD), W = (a, b) => { const [lx, lz] = g.M(a, b); return [h.x + lx, h.z + lz]; };
    if (q.k === 'dachfenster') {
      const sl = q.h * cp, bm = g.b0 + g.sgn * sl / 2, [X, Z] = W(q.u, bm), y = (roofG(p, ...g.M(q.u, bm)) ?? p.base) + .12 + .13 / cp;
      const m = new THREE.Mesh(boxG, glass); m.scale.set(p.ridge === 'x' ? q.w : q.h, .06, p.ridge === 'x' ? q.h : q.w); m.position.set(X, y, Z);
      const ang = p.pitch * RAD * g.sgn; m.rotation.set(p.ridge === 'x' ? -ang : 0, 0, p.ridge === 'x' ? 0 : ang); add(m, { roof: 1 });
    } else {
      const grp = new THREE.Group(), w = q.w, d = Math.abs(g.b1 - g.b0), hh = g.top - g.y0, wallC = mat(h.color), roofC = mat(h.roofColor);
      const [X, Z] = W(q.u, g.b0); grp.position.set(X, g.y0, Z); grp.rotation.y = p.ridge === 'x' ? (g.sgn > 0 ? 0 : Math.PI) : (g.sgn > 0 ? Math.PI / 2 : -Math.PI / 2);
      gbox(grp, w, hh, .15, '', 0, hh / 2, .075, wallC); gbox(grp, w - .4, q.h, .05, '', 0, .3 + q.h / 2, .02, glass);
      gbox(grp, w + .3, .15, d + .3, '', 0, hh + .07, d / 2, roofC);
      for (const sx of [-1, 1]) { const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(d, hh), new THREE.Vector2(0, hh)]); const geo = new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: false }); const m = new THREE.Mesh(geo, wallC); m.rotation.y = -Math.PI / 2; m.position.set(sx * w / 2 + (sx > 0 ? 0 : .12), 0, 0); grp.add(m); }
      add(grp, { roof: 1 });
    }
  }
}
// Decke mit Treppenöffnung
function slabWithHoles(f, col, ud) {
  const h = H(), y = fy(f) + fH(f) - SL / 2;
  const holes = S.items.filter(i => LIB[i.k]?.stair && !i.b && i.f === f).map(i => { const b = itemBox(i); return [Math.max(0, b[0]), Math.max(0, b[1]), Math.min(h.w, b[2]), Math.min(h.d, b[3])]; });
  let rects = [[0, 0, h.w, h.d]];
  for (const o of holes) rects = rects.flatMap(q => { if (o[0] >= q[2] || o[2] <= q[0] || o[1] >= q[3] || o[3] <= q[1]) return [q]; const out = []; if (o[1] > q[1]) out.push([q[0], q[1], q[2], o[1]]); if (o[3] < q[3]) out.push([q[0], o[3], q[2], q[3]]); const z0 = Math.max(q[1], o[1]), z1 = Math.min(q[3], o[3]); if (o[0] > q[0]) out.push([q[0], z0, o[0], z1]); if (o[2] < q[2]) out.push([o[2], z0, q[2], z1]); return out; });
  for (const [a, b, c2, d2] of rects) if (c2 - a > .01 && d2 - b > .01) box(c2 - a, SL, d2 - b, col, h.x + (a + c2) / 2, y, h.z + (b + d2) / 2, ud);
}
// Wandstück einer Raumkante mit Türöffnungen
function doorCuts(f, b, hor, line, a, c2) {
  return S.items.filter(i => i.k === 'innentuer' && i.f === f && (i.b || null) === (b || null) && ((Math.abs(i.rot) % 180 < 1) === hor) && Math.abs((hor ? i.z : i.x) - line) < .15).map(i => { const c = hor ? i.x : i.z; return [c - i.w / 2, c + i.w / 2]; }).filter(([p, q]) => q > a && p < c2).sort((u, v) => u[0] - v[0]);
}
function splitSeg(a, c2, cuts) { const out = []; let x = a; for (const [p, q] of cuts) { if (p > x) out.push([x, Math.min(p, c2), 0]); out.push([Math.max(p, a), Math.min(q, c2), 1]); x = Math.max(x, q); } if (x < c2) out.push([x, c2, 0]); return out; }
// Photovoltaik auf dem Hausdach
function buildPv() {
  if (!S.pv.on) return; if (!simpleRoof()) return buildPvField(); const h = H(), p = houseRoof(), faces = pvRoof(p, S.loc.north, S.loc.lat), pm = mat('#1d2a44', { roughness: .3, metalness: .2 });
  const t = Math.tan(p.pitch * RAD), cp = Math.cos(p.pitch * RAD), ov = p.roof === 'flach' ? 0 : p.ov, Sp = p.ridge === 'x' ? h.d : h.w, Lr = (p.ridge === 'x' ? h.w : h.d) + 2 * ov;
  faces.forEach((F, fi) => {
    if (F.flat || !S.pv.faces[fi]) { if (!F.flat) return; }
    for (let i = 0; i < F.cols; i++) for (let j = 0; j < F.rows; j++) {
      const u = -ov + (Lr - F.cols * MODULE.w) / 2 + (i + .5) * MODULE.w;
      let v, y, rx = 0, rz = 0;
      if (F.flat) { const rowD = MODULE.h * Math.cos(15 * RAD) + .9; v = .4 + (j + .5) * rowD; y = p.base + .3 + .35; rx = -15 * RAD; }
      else { const sj = .4 + (j + .5) * MODULE.h, back = fi === 1; v = back ? Sp + ov - sj * cp : -ov + sj * cp; y = (roofG(p, p.ridge === 'x' ? u : v, p.ridge === 'x' ? v : u) ?? p.base) + .12 + .13 / cp; if (p.ridge === 'x') rx = back ? p.pitch * RAD : -p.pitch * RAD; else rz = back ? -p.pitch * RAD : p.pitch * RAD; }
      const lx = p.ridge === 'x' ? u : v, lz = p.ridge === 'x' ? v : u;
      const m = new THREE.Mesh(boxG, pm); m.scale.set(p.ridge === 'x' ? MODULE.w * .97 : MODULE.h * .97, .04, p.ridge === 'x' ? MODULE.h * .97 : MODULE.w * .97); m.position.set(h.x + lx, y, h.z + lz); m.rotation.set(rx, 0, rz); m.castShadow = true; add(m, { roof: 1 });
    }
  });
  void t;
}
// Gelände: Fläche über dem Grundstück, Haus ausgespart
function buildTerrain() {
  const T = S.terrain; if (!T.on) return; const P = S.plot, h = H();
  const xs = [...new Set([0, P.w, h.x, h.x + h.w, ...Array.from({ length: Math.ceil(P.w) }, (_, i) => i)].filter(v => v >= 0 && v <= P.w))].sort((a, b) => a - b);
  const zs = [...new Set([0, P.d, h.z, h.z + h.d, ...Array.from({ length: Math.ceil(P.d) }, (_, i) => i)].filter(v => v >= 0 && v <= P.d))].sort((a, b) => a - b);
  const pos = [], idx = [], V = (x, z) => { pos.push(x, tY(x, z) + .01, z); return pos.length / 3 - 1; };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2; if (cx > h.x && cx < h.x + h.w && cz > h.z && cz < h.z + h.d) continue;
    const a = V(xs[i], zs[j]), b = V(xs[i + 1], zs[j]), c = V(xs[i + 1], zs[j + 1]), d = V(xs[i], zs[j + 1]); idx.push(a, b, c, a, c, d);
  }
  const skirt = (pts, col) => { for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i]; const y0 = tY(x0, z0), y1 = tY(x1, z1); if (Math.abs(y0) < .01 && Math.abs(y1) < .01) continue; const k = pos.length / 3; pos.push(x0, y0, z0, x1, y1, z1, x1, 0, z1, x0, 0, z0); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); } void col; };
  const ring = (x0, z0, x1, z1, n) => { const o = []; for (let i = 0; i <= n; i++) o.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); return o; };
  skirt([...ring(0, 0, P.w, 0, 20), ...ring(P.w, 0, P.w, P.d, 20).slice(1), ...ring(P.w, P.d, 0, P.d, 20).slice(1), ...ring(0, P.d, 0, 0, 20).slice(1)]);
  if (!h.cellar) skirt([...ring(h.x, h.z, h.x + h.w, h.z, 10), ...ring(h.x + h.w, h.z, h.x + h.w, h.z + h.d, 10).slice(1), ...ring(h.x + h.w, h.z + h.d, h.x, h.z + h.d, 10).slice(1), ...ring(h.x, h.z + h.d, h.x, h.z, 10).slice(1)]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, grassM); m.receiveShadow = true; add(m, { soil: 1, terrain: 1 });
}
// Bestandsleitungen (wie gebaut) gestrichelt in ihrer Tiefe
function buildAsbuilt() {
  for (const a of S.asbuilt) {
    const M = MED[a.m], list = [];
    for (let i = 1; i < a.pts.length; i++) {
      const [x0, z0] = a.pts[i - 1], [x1, z1] = a.pts[i], L = Math.hypot(x1 - x0, z1 - z0);
      for (let s0 = 0; s0 < L; s0 += .6) { const s1 = Math.min(L, s0 + .4), p = t => [x0 + (x1 - x0) * t / L, 0, z0 + (z1 - z0) * t / L]; const A = p(s0), B = p(s1); A[1] = tY(A[0], A[2]) - a.depth; B[1] = tY(B[0], B[2]) - a.depth; const mx = segMatrix(A, B, .07); if (mx) list.push(mx); }
    }
    instanced(cylG, new THREE.MeshStandardMaterial({ color: M.c, emissive: M.c, emissiveIntensity: .35 }), list, { m: a.m, asb: a.id });
    const [x, z] = a.pts[Math.floor(a.pts.length / 2)]; label(`Bestand: ${a.name} · ${a.date ? a.date.split('-').reverse().join('.') + ' · ' : ''}${fmt(a.depth)} m tief`, [x, tY(x, z) - a.depth + .3, z], '', { kind: 'asb', m: a.m }, M.c);
  }
}
// Nordpfeil am Grundstück
function buildNorth() {
  const P = S.plot, a = -S.loc.north * RAD, dx = Math.sin(a), dz = Math.cos(a), cx = P.w + 2.5, cz = P.d - 2.5, L = 1.6;
  const shape = new THREE.Shape([new THREE.Vector2(0, L), new THREE.Vector2(.5, -L * .6), new THREE.Vector2(0, -L * .3), new THREE.Vector2(-.5, -L * .6)]);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#c0392b', side: THREE.DoubleSide })); m.userData.ownMat = 1;
  const g = new THREE.Group(); g.position.set(cx, .12, cz); m.rotation.x = Math.PI / 2; g.add(m); g.rotation.y = Math.atan2(dx, dz) * -1 + Math.PI; add(g, { deco: 1, north: 1 });
  label('N', [cx + dx * (L + .5), .3, cz + dz * (L + .5)], 'main', { kind: 'obj' });
}
let model;
function build() {
  if (umView() === 'vor' && !umSwapping) { umSwap('vor', build); model = compute(); return; }
  clearWorld(); fitSun(); const h = H(), P = S.plot, fl = FL(), cut = isCut();
  model = compute();
  const X0 = -14, X1 = P.w + 14, Z0 = STREET0, Z1 = P.d + 8, yb = -4.5, yh = h.cellar ? fy(-1) - .3 : yb + 1;
  const sb = (x0, x1, z0, z1, y0, y1) => { if (x1 - x0 < .01 || z1 - z0 < .01) return; const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), y1 < 0 ? soilM : soilMats); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.receiveShadow = true; add(o, { soil: 1 }); };
  sb(X0, X1, Z0, Z1, yb, yh);
  const tTop = S.terrain.on ? Math.min(0, S.terrain.vl, S.terrain.vr, S.terrain.hl, S.terrain.hr) : 0;
  const upper = (x0, x1, z0, z1, top) => { if (h.cellar) { sb(x0, Math.min(x1, h.x), z0, z1, yh, top); sb(Math.max(x0, h.x + h.w), x1, z0, z1, yh, top); const a = Math.max(x0, h.x), b = Math.min(x1, h.x + h.w); if (b > a) { sb(a, b, z0, Math.min(z1, h.z), yh, top); sb(a, b, Math.max(z0, h.z + h.d), z1, yh, top); } } else sb(x0, x1, z0, z1, yh, top); };
  if (tTop < 0) { upper(X0, 0, Z0, Z1, 0); upper(P.w, X1, Z0, Z1, 0); upper(0, P.w, Z0, 0, 0); upper(0, P.w, P.d, Z1, 0); upper(0, P.w, 0, P.d, tTop); } else upper(X0, X1, Z0, Z1, 0);
  buildTerrain(); buildAsbuilt(); buildNorth();
  box(X1 - X0, .04, -2.5 - Z0, '#3d4248', (X0 + X1) / 2, .02, (Z0 - 2.5) / 2, { deco: 1 });
  box(X1 - X0, .06, 2.5, '#bdb8ae', (X0 + X1) / 2, .03, -1.25, { deco: 1 });
  for (let x = X0 + 2; x < X1; x += 6) box(2.5, .045, .15, '#f2f2f2', x, .03, (Z0 - 2.5) / 2, { deco: 1 });
  label('Straße', [P.w / 2, .1, (Z0 - 2.5) / 2], 'main', { kind: 'info' });
  buildPlot();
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
  if (isFree()) buildFree(cut); else box(h.w + .2, .25, h.d + .2, '#9a9a95', h.x + h.w / 2, fy(fl[0]) - .125, h.z + h.d / 2, { f: fl[0] });
  const nPh = id => S.photos.filter(p => p.room === id).length;
  if (!isFree()) fl.forEach(f => {
    const dgF = isDG(f), full = dgF ? h.knee : fH(f) - SL, Hw = cut && f === ui.f ? Math.min(full, ui.cut) : full, col = f < 0 ? '#b4b3ae' : h.color, ud = { f };
    ['front', 'back', 'left', 'right'].forEach(s => wallPieces(s, f, Hw, col, ud));
    if (!dgF) slabWithHoles(f, f < 0 ? '#a3a29d' : h.color, { ceil: f });
    HR().filter(r => r.f === f).forEach(r => {
      const on = ui.sel === r.id, ty = TYPES[r.type] || TYPES.wohnen;
      const t = box(Math.max(.05, r.w - .02), .03, Math.max(.05, r.d - .02), on ? '#ffb28f' : ty[1], h.x + r.x + r.w / 2, fy(f) + .015, h.z + r.z + r.d / 2, { f, room: r.id }); pickables.push(t);
      const eps = .05, wc = on ? '#ff5a1f' : '#f3f1ed';
      const E = [[r.x, r.z, r.x + r.w, r.z], [r.x, r.z + r.d, r.x + r.w, r.z + r.d], [r.x, r.z, r.x, r.z + r.d], [r.x + r.w, r.z, r.x + r.w, r.z + r.d]];
      E.forEach(([a, b, c2, d2]) => {
        const hor = b === d2; if (hor && (b < eps || b > h.d - eps)) return; if (!hor && (a < eps || a > h.w - eps)) return;
        const lo = hor ? a : b, hi = hor ? c2 : d2;
        if (dgF) { dgWall(hor ? [a, b, c2, b] : [a, b, a, d2], f, cut && f === ui.f ? ui.cut : 99, wc); return; }
        for (const [p, q, door] of splitSeg(lo, hi, doorCuts(f, null, hor, hor ? b : a, lo, hi))) {
          const y0 = door ? 2.01 : 0, hh = Hw - y0; if (hh <= .01 || q - p < .01) continue;
          if (hor) box(q - p, hh, TI, wc, h.x + (p + q) / 2, fy(f) + y0 + hh / 2, h.z + b, { f }); else box(TI, hh, q - p, wc, h.x + a, fy(f) + y0 + hh / 2, h.z + (p + q) / 2, { f });
        }
      });
      const n = nPh(r.id);
      label([r.name, fmt(roomArea(r), 1) + ' m²' + (n ? ` · ${n} Foto${n > 1 ? 's' : ''}` : '')], [h.x + r.x + r.w / 2, fy(f) + .1, h.z + r.z + r.d / 2], 'room', { kind: 'room', f });
    });
  });
  if (!isFree()) { buildRoof(); buildWings(cut); } buildRoofOps(); buildPv(); buildItems(cut); buildFinishes(cut); buildFacade(); buildAbst(); if (FAC().roofMat) applyRoofCover(world); buildUmbau(); mergeStatic(world);
  for (const ch of model.chs || []) { const w2 = ch.thin ? .2 : .45; box(w2, ch.top - ch.y0, w2, ch.thin ? '#b7bcc2' : '#9b8f84', ch.x, (ch.y0 + ch.top) / 2, ch.z, { chim: 1, f: ch.f }); if (!ch.thin) box(w2 + .1, .08, w2 + .1, '#6d655d', ch.x, ch.top + .04, ch.z, { chim: 1, roof: 1 }); label(ch.name, [ch.x, ch.top + .3, ch.z], '', { kind: 'dev', out: 1, m: 'heizung' }, '#8a6d55'); }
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
  applyVis(); applySun();
}

let frame = null;
function secFrame() {
  if (frame) { frame.removeFromParent(); frame.geometry.dispose(); }
  const s = secS(), P = S.plot, y0 = -4.5, y1 = hTop() + roofMax() + 1, pts = ui.axis === 'x' ? [[s - .02, y0, STREET0], [s - .02, y0, P.d + 8], [s - .02, y1, P.d + 8], [s - .02, y1, STREET0], [s - .02, y0, STREET0]] : [[-14, y0, s + .02], [P.w + 14, y0, s + .02], [P.w + 14, y1, s + .02], [-14, y1, s + .02], [-14, y0, s + .02]];
  frame = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: '#ff5a1f' })); add(frame, { secf: 1 });
}

function applyVis() {
  const md = ui.mode, cut = isCut(), f = ui.f, lim = fy(f) + (md === 'grundriss' ? (isDG(f) ? 6 : fH(f)) : ui.cut) + .05, s = secS();
  soilM.transparent = grassM.transparent = ui.soilT && md !== 'schnitt'; soilM.opacity = grassM.opacity = soilM.transparent ? .22 : 1; soilM.depthWrite = grassM.depthWrite = !soilM.transparent; soilM.needsUpdate = grassM.needsUpdate = true;
  renderer.clippingPlanes = cut ? [new THREE.Plane(new THREE.Vector3(0, -1, 0), lim)] : md === 'schnitt' ? [ui.axis === 'x' ? new THREE.Plane(new THREE.Vector3(-1, 0, 0), s) : new THREE.Plane(new THREE.Vector3(0, 0, -1), -s)] : [];
  world.children.forEach(o => {
    const u = o.userData; let v = true;
    if (u.m && !ui.layers[u.m]) v = false;
    if (u.secf) v = md === 'schnitt';
    if (u.under) v = u.uf === 'site' ? !cut : cut && u.uf === f;
    if (cut && u.bf !== undefined) { const ob = curBld(); if (ob?.id === u.bitem ? u.bf !== ui.f : u.bf > 0) v = false; }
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
      if (u.kind === 'asb') v = v && ((md === 'grundriss' && ui.site) || md === 'schnitt' || (md === 'aussen' && ui.soilT));
      if (md === 'schnitt') { const p = u.pos; if (ui.axis === 'x' ? p[0] > s : p[2] < s) v = false; }
    }
    o.visible = v;
  });
  invalidate();
}

// Viele kleine Körper mit gleichem Material zu einem zusammenfassen: weniger Zeichenaufrufe, flüssiger auf schwacher Grafik
function mergeStatic(root) {
  const pick = new Set(pickables), opk = new Set(objPick); let saved = 0;
  const visit = parent => {
    const groups = new Map();
    for (const o of parent.children) {
      if (o.children.length && !o.isMesh) { visit(o); continue; }
      if (!o.isMesh || o.isInstancedMesh || o.children.length || opk.has(o) || Array.isArray(o.material) || o.material.transparent || o.renderOrder || o.morphTargetInfluences) continue;
      const g = o.geometry, sig = Object.keys(g.attributes).sort().join() + (g.index ? '|i' : '|n');
      const key = o.material.uuid + sig + JSON.stringify(o.userData) + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + (o.visible ? 1 : 0);
      (groups.get(key) || groups.set(key, []).get(key)).push(o);
    }
    for (const list of groups.values()) {
      if (list.length < 3) continue;
      const geos = list.map(o => { o.updateMatrix(); const g = o.geometry.clone(); g.clearGroups(); return g.applyMatrix4(o.matrix); }), mg = mergeGeometries(geos); geos.forEach(g => g.dispose()); if (!mg) continue;
      const m = new THREE.Mesh(mg, list[0].material); m.userData = list[0].userData; m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.visible = list[0].visible;
      const wasPick = list.some(o => pick.has(o)); for (const o of list) parent.remove(o); parent.add(m); if (wasPick) pickables.push(m); saved += list.length - 1;
    }
  };
  visit(root); if (saved) pickables = pickables.filter(o => o.parent);
}
/* ---------- Freier Grundriss (2.0): Wände als Linien und Bögen ---------- */
// Wand: { id, f, a: [x, z], b: [x, z], m?: [x, z] (Punkt auf dem Bogen), k: Wandart, t: Dicke } in Hauskoordinaten
const isFree = () => H().mode === 'frei';
const wallsOf = f => S.walls.filter(w => w.f === f);
const V2 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1]], add: (a, b) => [a[0] + b[0], a[1] + b[1]], mul: (a, s) => [a[0] * s, a[1] * s], len: a => Math.hypot(a[0], a[1]), dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) };
// Kreis durch drei Punkte; null, wenn sie auf einer Linie liegen
function arc3(a, m, b) {
  const d = 2 * (a[0] * (m[1] - b[1]) + m[0] * (b[1] - a[1]) + b[0] * (a[1] - m[1])); if (Math.abs(d) < 1e-6) return null;
  const s = p => p[0] * p[0] + p[1] * p[1], cx = (s(a) * (m[1] - b[1]) + s(m) * (b[1] - a[1]) + s(b) * (a[1] - m[1])) / d, cz = (s(a) * (b[0] - m[0]) + s(m) * (a[0] - b[0]) + s(b) * (m[0] - a[0])) / d;
  const ang = p => Math.atan2(p[1] - cz, p[0] - cx), a0 = ang(a), am = ang(m), ab = ang(b), norm = x => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  let sw = norm(ab - a0); if (norm(am - a0) > sw) sw -= 2 * Math.PI; // Richtung so, dass m auf dem Bogen liegt
  return { c: [cx, cz], r: Math.hypot(a[0] - cx, a[1] - cz), a0, sw };
}
// Achse einer Wand als Punktfolge (Bögen in Stücken von höchstens 0,4 m)
function wallPath(w) {
  if (!w.m) return [w.a, w.b]; const A = arc3(w.a, w.m, w.b); if (!A) return [w.a, w.b];
  const n = Math.max(4, Math.ceil(Math.abs(A.sw) * A.r / .4)), out = [];
  for (let i = 0; i <= n; i++) { const t = A.a0 + A.sw * i / n; out.push([A.c[0] + Math.cos(t) * A.r, A.c[1] + Math.sin(t) * A.r]); }
  return out;
}
// Punkt und Richtung bei Laufweg s entlang der Achse
function pathAt(p, s) {
  let acc = 0; for (let i = 1; i < p.length; i++) { const L = V2.dist(p[i], p[i - 1]); if (acc + L >= s || i === p.length - 1) { const t = L ? clamp((s - acc) / L, 0, 1) : 0, d = V2.mul(V2.sub(p[i], p[i - 1]), 1 / (L || 1)); return { p: V2.add(p[i - 1], V2.mul(V2.sub(p[i], p[i - 1]), t)), d }; } acc += L; }
  return { p: p[0], d: [1, 0] };
}
// Abstand eines Punkts zur Wandachse und Lage entlang der Achse
function wallDist(w, x, z) {
  const p = wallPath(w); let best = { d: 1e9, s: 0 }, acc = 0;
  for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], ab = V2.sub(b, a), L = V2.len(ab) || 1e-9, t = clamp(((x - a[0]) * ab[0] + (z - a[1]) * ab[1]) / (L * L), 0, 1), q = V2.add(a, V2.mul(ab, t)), d = Math.hypot(x - q[0], z - q[1]); if (d < best.d) best = { d, s: acc + t * L, q }; acc += L; }
  return best;
}
const polyArea = p => p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
const polyCentroid = p => { let a = 0, cx = 0, cz = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length], k = q[0] * r[1] - r[0] * q[1]; a += k; cx += (q[0] + r[0]) * k; cz += (q[1] + r[1]) * k; }); return Math.abs(a) < 1e-9 ? p[0] : [cx / (3 * a), cz / (3 * a)]; };
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const polyBox = p => [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))];
const roomArea = r => r.poly ? Math.abs(polyArea(r.poly)) : r.w * r.d;
const roomCenter = r => r.poly ? polyCentroid(r.poly) : [r.x + r.w / 2, r.z + r.d / 2];
const roomHas = (r, x, z) => r.poly ? inPoly(x, z, r.poly) : x >= r.x && x <= r.x + r.w && z >= r.z && z <= r.z + r.d;
// Vieleck um d nach außen versetzen (Gehrung an den Ecken, begrenzt)
function offsetPoly(p, d) {
  const s = Math.sign(polyArea(p)) || 1, n = p.length;
  return p.map((q, i) => {
    const a = p[(i - 1 + n) % n], b = p[(i + 1) % n], e1 = V2.sub(q, a), e2 = V2.sub(b, q), n1 = V2.mul([e1[1], -e1[0]], s / (V2.len(e1) || 1)), n2 = V2.mul([e2[1], -e2[0]], s / (V2.len(e2) || 1));
    const m = V2.add(n1, n2), ml = V2.len(m) || 1, cos = (n1[0] * n2[0] + n1[1] * n2[1]); return V2.add(q, V2.mul(m, d / ml * Math.min(2.5, Math.SQRT2 / Math.sqrt(Math.max(.16, 1 + cos)))));
  });
}
// Ebener Graph aus Wandachsen: Flächen (Räume) finden
function wallFaces(walls) {
  const segs = []; for (const w of walls) { const p = wallPath(w); for (let i = 1; i < p.length; i++) segs.push([p[i - 1], p[i]]); }
  // an Schnittpunkten teilen
  const cuts = segs.map(() => [0, 1]);
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const [a, b] = segs[i], [c, d] = segs[j], r = V2.sub(b, a), q = V2.sub(d, c), den = r[0] * q[1] - r[1] * q[0]; if (Math.abs(den) < 1e-9) continue;
    const ca = V2.sub(c, a), t = (ca[0] * q[1] - ca[1] * q[0]) / den, u = (ca[0] * r[1] - ca[1] * r[0]) / den, e = 1e-6;
    if (t > -e && t < 1 + e && u > -e && u < 1 + e) { cuts[i].push(clamp(t, 0, 1)); cuts[j].push(clamp(u, 0, 1)); }
  }
  const nodes = [], key = p => { let k = nodes.findIndex(n => V2.dist(n, p) < .03); if (k < 0) { nodes.push(p); k = nodes.length - 1; } return k; }, edges = new Set(), adj = new Map();
  segs.forEach(([a, b], i) => { const ts = [...new Set(cuts[i].map(t => Math.round(t * 1e6) / 1e6))].sort((x, y) => x - y); for (let k = 1; k < ts.length; k++) { const u = key(V2.add(a, V2.mul(V2.sub(b, a), ts[k - 1]))), v = key(V2.add(a, V2.mul(V2.sub(b, a), ts[k]))); if (u === v) continue; const id = u < v ? u + ',' + v : v + ',' + u; if (edges.has(id)) continue; edges.add(id); for (const [x, y] of [[u, v], [v, u]]) { if (!adj.has(x)) adj.set(x, []); adj.get(x).push(y); } } });
  for (const [u, list] of adj) list.sort((x, y) => Math.atan2(nodes[x][1] - nodes[u][1], nodes[x][0] - nodes[u][0]) - Math.atan2(nodes[y][1] - nodes[u][1], nodes[y][0] - nodes[u][0]));
  const used = new Set(), faces = [];
  for (const [u, list] of adj) for (const v of list) {
    if (used.has(u + '>' + v)) continue; const poly = []; let a = u, b = v, guard = 0;
    while (!used.has(a + '>' + b) && guard++ < 5000) { used.add(a + '>' + b); poly.push(nodes[a]); const nb = adj.get(b), i = nb.indexOf(a), c = nb[(i - 1 + nb.length) % nb.length]; a = b; b = c; }
    if (poly.length > 2) faces.push(poly);
  }
  return faces.map(p => ({ p, area: polyArea(p) }));
}
// Raumfläche an einem Punkt: kleinste geschlossene Fläche, die ihn enthält
function faceAt(f, x, z) { const fs = wallFaces(wallsOf(f)).filter(q => q.area > .2 && inPoly(x, z, q.p)).sort((a, b) => a.area - b.area); return fs[0]?.p || null; }
// Grundfläche eines Geschosses aus den Außenwänden (Achsen)
function footprintAxis(f) {
  const ws = wallsOf(f).filter(w => w.k === 'aussen'); if (!ws.length) return null;
  // äußerer Rand des Wandgraphen = Fläche mit negativem Umlaufsinn und größter Fläche
  const fs = wallFaces(ws).filter(q => q.area < -.5).sort((a, b) => a.area - b.area); return fs[0] ? [...fs[0].p].reverse() : null;
}
const fpCache = new Map();
const wallsHash = f => { let s = 0, n = 0; for (const w of S.walls) if (w.f === f) { n++; s += w.a[0] * 1.3 + w.a[1] * 2.7 + w.b[0] * 3.1 + w.b[1] * 4.9 + (w.m ? w.m[0] * 5.3 + w.m[1] * 6.7 : 0) + w.t * 7.1 + (w.k === 'aussen' ? 11 : 0); } return n + ':' + s.toFixed(5); };
function footprint(f, out = 0) { const k = f + '|' + out + '|' + wallsHash(f); if (fpCache.has(k)) return fpCache.get(k); if (fpCache.size > 200) fpCache.clear(); const r = footprint0(f, out); fpCache.set(k, r); return r; }
function footprint0(f, out = 0) { const p = footprintAxis(f); if (!p) return null; const t = Math.max(...wallsOf(f).filter(w => w.k === 'aussen').map(w => w.t)); return offsetPoly(p, t / 2 + out); }
// Hauskoordinaten neu ausrichten: kleinste Ecke auf (0,0), Hausmaße = umschließendes Rechteck
function normalizeFree() {
  if (!isFree() || !S.walls.length) return; const h = H(); let b = [1e9, 1e9, -1e9, -1e9];
  for (const w of S.walls) for (const p of wallPath(w)) b = [Math.min(b[0], p[0] - w.t / 2), Math.min(b[1], p[1] - w.t / 2), Math.max(b[2], p[0] + w.t / 2), Math.max(b[3], p[1] + w.t / 2)];
  const dx = Math.round(-b[0] * 1e4) / 1e4, dz = Math.round(-b[1] * 1e4) / 1e4; if (Math.abs(dx) > 1e-6 || Math.abs(dz) > 1e-6) {
    const mv = p => p && [p[0] + dx, p[1] + dz];
    for (const w of [...S.walls, ...(S.umbau?.ab?.walls || [])]) { w.a = mv(w.a); w.b = mv(w.b); if (w.m) w.m = mv(w.m); }
    for (const r of HR()) { r.x += dx; r.z += dz; if (r.poly) r.poly = r.poly.map(mv); }
    for (const it of S.items.filter(i => !i.b)) { it.x += dx; it.z += dz; }
    for (const a of S.underlays.filter(u => u.f !== 'site')) { a.x -= dx; a.z -= dz; }
    h.x -= dx; h.z -= dz; C().shaft.x += dx; C().shaft.z += dz; C().off = Math.max(.8, C().off + dx);
  }
  h.x = Math.round(h.x * 1e4) / 1e4; h.z = Math.round(h.z * 1e4) / 1e4; h.w = Math.max(2, Math.round((b[2] - b[0]) * 1e4) / 1e4); h.d = Math.max(2, Math.round((b[3] - b[1]) * 1e4) / 1e4); refreshRooms();
}
// Rechteckhaus (mit Flügeln) in Wände umwandeln
function toFree() {
  const h = H(); if (isFree()) return; S.walls = [];
  const OPS = Object.fromEntries(FL().map(f => [f, Object.fromEntries(['front', 'back', 'left', 'right'].map(sd => [sd, openings(sd, f)]))])); S.ops = [];
  const W = (f, a, b, k, t) => S.walls.push({ id: uid('w'), f, a, b, k, t: t ?? WALLK[k].t, ...(umbauOn() ? { ph: 'b' } : {}) });
  for (const f of FL().filter(q => !isDG(q))) {
    const o = T / 2, pts = [[o, o], [h.w - o, o], [h.w - o, h.d - o], [o, h.d - o]];
    pts.forEach((p, i) => W(f, p, pts[(i + 1) % 4], 'aussen', T));
    for (const q of S.wings.filter(q => wingOnFloor(q, f))) { const [a, b, c2, d2] = wingRect(q), sd = q.side, x0 = sd === 'right' ? a - o : a + o, x1 = sd === 'left' ? c2 + o : c2 - o, z0 = sd === 'back' ? b - o : b + o, z1 = sd === 'front' ? d2 + o : d2 - o, P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; [[0, 1, 'front'], [1, 2, 'right'], [2, 3, 'back'], [3, 0, 'left']].filter(([, , sd]) => sd !== { front: 'back', back: 'front', left: 'right', right: 'left' }[q.side]).forEach(([i, j]) => W(f, P[i], P[j], 'aussen', T)); }
    // Innenwände aus den Raumkanten: gleiche Linien zusammenfassen, Enden an die Außenwandachse kürzen
    const lines = new Map(), AW = S.walls.filter(w => w.f === f && w.k === 'aussen');
    for (const r of HR().filter(q => q.f === f)) for (const [hor, c, s0, s1] of [[1, r.z, r.x, r.x + r.w], [1, r.z + r.d, r.x, r.x + r.w], [0, r.x, r.z, r.z + r.d], [0, r.x + r.w, r.z, r.z + r.d]]) {
      const key = hor + ':' + Math.round(c * 100); if (!lines.has(key)) lines.set(key, { hor, c, iv: [] }); lines.get(key).iv.push([s0, s1]);
    }
    for (const { hor, c, iv } of lines.values()) {
      iv.sort((x, y) => x[0] - y[0]); const merged = []; for (const q of iv) { const m = merged.at(-1); if (m && q[0] <= m[1] + .01) m[1] = Math.max(m[1], q[1]); else merged.push([...q]); }
      for (const [s0, s1] of merged) {
        const P = s => hor ? [s, c] : [c, s], mid = P((s0 + s1) / 2);
        if (AW.some(w => wallDist(w, mid[0], mid[1]).d < T / 2 + .05)) continue;
        const fix = p => { const hit = AW.map(w => ({ w, q: wallDist(w, p[0], p[1]) })).filter(x => x.q.d < T / 2 + .02).sort((x, y) => x.q.d - y.q.d)[0]; return hit ? [Math.round(hit.q.q[0] * 1e4) / 1e4, Math.round(hit.q.q[1] * 1e4) / 1e4] : p; };
        const a = fix(P(s0)), b = fix(P(s1)); if (V2.dist(a, b) > .1) W(f, a, b, 'innen', TI);
      }
    }
    // Fenster und Türen an die Außenwände hängen
    const fw = S.walls.filter(w => w.f === f && w.k === 'aussen').slice(0, 4), sideW = { front: fw[0], right: fw[1], back: fw[2], left: fw[3] };
    for (const side of ['front', 'back', 'left', 'right']) for (const op of OPS[f][side]) {
      const w = sideW[side], c = (op.a + op.b) / 2, s = side === 'front' ? c - o : side === 'back' ? (h.w - o) - c : side === 'right' ? c - o : (h.d - o) - c;
      S.ops.push({ id: uid('o'), f, wall: w.id, pos: s, k: op.door ? (op.garage ? 'tuer' : 'tuer') : op.y0 < .1 ? 'bodentief' : 'fenster', w: op.b - op.a, h: op.y1 - op.y0, sill: op.y0, side: null });
    }
  }
  S.ops = (S.ops || []).filter(o => o.wall); S.wings = []; h.mode = 'frei'; h.dg = false;
  for (const r of HR()) r.poly = [[r.x, r.z], [r.x + r.w, r.z], [r.x + r.w, r.z + r.d], [r.x, r.z + r.d]];
  normalizeFree();
}
// Öffnungen einer Wand (Lage entlang der Achse)
const wallOps = w => (S.ops || []).filter(o => o.wall === w.id);
// Innentüren (Elemente) auf einer geraden Wand als Öffnung
function innerDoors(w) {
  const d = V2.sub(w.b, w.a), L = V2.len(d) || 1, ang = Math.atan2(d[1], d[0]) * 180 / Math.PI;
  return S.items.filter(i => i.k === 'innentuer' && !i.b && i.f === w.f && (x => Math.min(x, 180 - x))((((i.rot - ang) % 180) + 180) % 180) < 5).map(i => ({ i, q: wallDist(w, i.x, i.z) })).filter(({ q }) => q.d < w.t / 2 + .15 && q.s > .05 && q.s < L - .05).map(({ i, q }) => ({ pos: q.s, w: Math.min(i.w, 1.2), sill: 0, h: 2.01, inner: 1, k: 'tuer' }));
}
// Quader entlang einer Richtung
function obox(len, hgt, th, col, cx, cy, cz, ang, ud, m) { const g = new THREE.Mesh(boxG, m || mat(col)); g.scale.set(len, hgt, th); g.position.set(cx, cy, cz); g.rotation.y = -ang; g.castShadow = g.receiveShadow = true; return add(g, ud); }
// Wände eines Geschosses in 3D
function buildFreeWalls(f, Hw, ud) {
  const h = H(), glass = mat('#9cc3dc', { transparent: true, opacity: .45, roughness: .1 }), ends = wallsOf(f).flatMap(w => [w.a, w.b]);
  for (const w of wallsOf(f)) {
    const p = wallPath(w), col = w.id === ui.selWall ? '#ff8a5c' : w.k === 'aussen' ? (f < 0 ? '#b4b3ae' : h.color) : '#f3f1ed', ops = p.length === 2 ? [...wallOps(w), ...innerDoors(w)] : wallOps(w); let acc = 0;
    const joinA = ends.filter(q => V2.dist(q, w.a) < .03).length > 1, joinB = ends.filter(q => V2.dist(q, w.b) < .03).length > 1;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], L = V2.dist(a, b), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), d = [(b[0] - a[0]) / (L || 1), (b[1] - a[1]) / (L || 1)];
      const ext0 = i === 1 && joinA && p.length === 2 ? w.t / 2 : 0, ext1 = i === p.length - 1 && joinB && p.length === 2 ? w.t / 2 : 0;
      const piece = (s0, s1, y0, y1, c = col, th = w.t, m) => { if (s1 - s0 < .005 || y1 - y0 < .005) return; const mid = (s0 + s1) / 2; obox(s1 - s0, y1 - y0, th, c, h.x + a[0] + d[0] * mid, fy(f) + (y0 + y1) / 2, h.z + a[1] + d[1] * mid, ang, { ...ud, wall: w.id }, m); };
      let s = -ext0; const cutsHere = ops.map(o => [Math.max(s, o.pos - o.w / 2 - acc), Math.min(L + ext1, o.pos + o.w / 2 - acc), o]).filter(([x, y]) => y - x > .005).sort((x, y) => x[0] - y[0]); acc += L;
      for (const [o0, o1, o] of cutsHere) {
        piece(s, o0, 0, Hw); const y1 = Math.min(Hw, o.sill + o.h);
        if (o.sill > 0) piece(o0, o1, 0, Math.min(o.sill, Hw)); if (Hw > y1) piece(o0, o1, y1, Hw);
        if (y1 > o.sill && !o.inner) { if (OPKINDS[o.k]?.door) piece(o0, o1, o.sill, y1, '#5b4636', .06); else piece(o0, o1, o.sill, y1, '#9cc3dc', .04, glass); }
        s = o1;
      }
      piece(s, L + ext1, 0, Hw);
    }
  }
}
// Decke bzw. Bodenplatte als Vieleck mit Treppenöffnungen
function polySlab(poly, y, th, col, ud, holes = []) {
  const sh = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const r of holes) sh.holes.push(new THREE.Path([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]].map(([x, z]) => new THREE.Vector2(x, -z))));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }), m = new THREE.Mesh(geo, mat(col)); m.rotation.x = -Math.PI / 2; m.position.set(H().x, y, H().z); m.castShadow = m.receiveShadow = true; return add(m, ud);
}
function buildFree(cut) {
  const h = H(), fl = FL().filter(f => !isDG(f));
  const fp0 = footprint(fl[0], .1); if (fp0) polySlab(fp0, fy(fl[0]) - .25, .25, '#9a9a95', { f: fl[0] });
  for (const f of fl) {
    const full = fH(f) - SL, Hw = cut && f === ui.f ? Math.min(full, ui.cut) : full;
    buildFreeWalls(f, Hw, { f });
    const fp = footprint(f); if (fp) polySlab(fp, fy(f) + fH(f) - SL, SL, f < 0 ? '#a3a29d' : h.color, { ceil: f }, S.items.filter(i => LIB[i.k]?.stair && !i.b && i.f === f).map(itemBox));
    for (const r of HR().filter(q => q.f === f)) {
      const on = ui.sel === r.id, ty = TYPES[r.type] || TYPES.wohnen, poly = r.poly || [[r.x, r.z], [r.x + r.w, r.z], [r.x + r.w, r.z + r.d], [r.x, r.z + r.d]];
      const t = polySlab(poly, fy(f), .03, on ? '#ffb28f' : ty[1], { f, room: r.id }); pickables.push(t);
      const [cx, cz] = roomCenter(r), n = S.photos.filter(p => p.room === r.id).length;
      label([r.name, fmt(roomArea(r), 1) + ' m²' + (n ? ` · ${n} Foto${n > 1 ? 's' : ''}` : '')], [h.x + cx, fy(f) + .1, h.z + cz], 'room', { kind: 'room', f });
    }
  }
  // Dach: bei rechteckigem Grundriss wie bisher, sonst vorerst Flachdach (Walm- und Zeltdach folgen)
  const top = fl[fl.length - 1], fp = footprint(top), rect = fp && fp.length === 4 && fp.every((q, i) => { const r = fp[(i + 1) % 4]; return Math.abs(q[0] - r[0]) < .01 || Math.abs(q[1] - r[1]) < .01; });
  if (!simpleRoof()) buildFieldRoof(); else if (rect || (h.roof === 'flach' && !fp)) { const keep = { x: h.x, z: h.z, w: h.w, d: h.d }; if (fp) { const b = polyBox(fp); Object.assign(h, { x: h.x + b[0], z: h.z + b[1], w: b[2] - b[0], d: b[3] - b[1] }); } try { buildRoof(); } finally { Object.assign(h, keep); } } else if (fp) { const fr = offsetPoly(fp, .3); polySlab(fr, hTop(), .3, h.roofColor, { roof: 1 }); }
}
// Wand am Punkt (Hauskoordinaten) im aktuellen Geschoss
function wallHit(lx, lz) { let best = null; for (const w of wallsOf(ui.f)) { const d = wallDist(w, lx, lz); if (d.d < w.t / 2 + .15 && (!best || d.d < best.d)) best = { w, d: d.d, s: d.s }; } return best; }
// Zeichnen: Punkt fangen (Wandenden, Raster 5 cm, Winkel 15°)
function snapWallPt(lx, lz, prev, free, skip) {
  for (const w of S.walls.filter(q => q.f === ui.f)) for (const e of [w.a, w.b]) if (Math.hypot(e[0] - lx, e[1] - lz) < .3 && !(skip && V2.dist(e, skip) < .03)) return [...e];
  if (prev && !free) { const d = [lx - prev[0], lz - prev[1]], L = Math.hypot(...d), a = Math.round(Math.atan2(d[1], d[0]) / (Math.PI / 12)) * (Math.PI / 12), Lr = Math.round(L * 20) / 20; return [prev[0] + Math.cos(a) * Lr, prev[1] + Math.sin(a) * Lr]; }
  return [Math.round(lx * 20) / 20, Math.round(lz * 20) / 20];
}
function finishWalls(closed) {
  const d = draft; draft = null; hover = null; drawFx(); if (!d || d.pts.length < 2) return;
  const h = H(), loc = d.pts.map(p => [p[0] - h.x, p[1] - h.z]), k = ui.wallK || autoKind(ui.f, loc);
  push(); if (closed) loc.push(loc[0]);
  for (let i = 1; i < loc.length; i++) if (V2.dist(loc[i], loc[i - 1]) > .05) S.walls.push({ id: uid('w'), f: ui.f, a: loc[i - 1], b: loc[i], k, t: WALLK[k].t });
  normalizeFree(); commit(); toast(`${loc.length - 1} ${WALLK[k].n}${loc.length > 2 ? 'abschnitte' : ''} gezeichnet.`);
}
async function addRoomAt(lx, lz) {
  const poly = faceAt(ui.f, lx, lz); if (!poly) return toast('Hier ist keine geschlossene Fläche – Wände müssen einen Raum umschließen.');
  const n = HR().filter(r => r.f === ui.f).length, a = await ask('Raum erkannt', `<p class="note" style="margin:0">${fmt(Math.abs(polyArea(poly)), 1)} m² (bis Wandachse)</p><div class="g2"><label class="f">Name<input name="n" value="Raum ${n + 1}" autofocus></label><label class="f">Typ<select name="t">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${t[0]}</option>`).join('')}</select></label></div>`);
  if (!a) return; const b = polyBox(poly); push();
  S.rooms = S.rooms.filter(r => !(r.f === ui.f && !r.b && r.poly && inPoly(...polyCentroid(r.poly), poly)));
  S.rooms.push({ id: uid('r'), f: ui.f, name: (a.n || '').trim() || 'Raum', type: a.t, x: b[0], z: b[1], w: b[2] - b[0], d: b[3] - b[1], poly }); commit();
}
function renderWallCard() {
  const w = S.walls.find(q => q.id === ui.selWall); if (!w) return '';
  const L = pathLen(wallPath(w));
  return `<div class="obj on selcard" id="wallCard"><div class="top"><b>${WALLK[w.k].n}</b><small>${fname(w.f)}${w.m ? ' · Bogen' : ''}</small></div><div class="g4">
    <label class="f">Art<select data-w="k">${Object.entries(WALLK).map(([k, q]) => `<option value="${k}" ${w.k === k ? 'selected' : ''}>${q.n}</option>`).join('')}</select></label>
    <label class="f">Dicke m<input type="number" step=".005" data-w="t" value="${w.t}"></label><label class="f">Länge m<input type="number" step=".05" data-w="len" value="${Math.round(L * 100) / 100}" ${w.m ? 'disabled' : ''}></label><span></span></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" id="wCopy">Auf alle Geschosse kopieren</button>${w.m ? '<button class="sm" id="wStraight">Gerade machen</button>' : ''}<button class="sm" id="wDel">Löschen</button></div>
    ${phaseBtns('walls', w)}<p class="note" style="margin:0">Enden ziehen verschiebt sie samt angeschlossener Wände, Mitte ziehen verschiebt die Wand. Entf löscht.</p></div>`;
}
function bindWallCard() {
  const w = S.walls.find(q => q.id === ui.selWall), el = $('#wallCard'); if (!w || !el) return;
  el.querySelectorAll('[data-w]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.w;
    if (k === 'k') { w.k = inp.value; w.t = WALLK[w.k].t; } else if (k === 't') w.t = clamp(+inp.value || .1, .05, 1);
    else { const L = Math.max(.1, +inp.value || .1), d = V2.sub(w.b, w.a), l0 = V2.len(d) || 1, nb = V2.add(w.a, V2.mul(d, L / l0)); for (const q of S.walls.filter(q => q.f === w.f && q !== w)) { if (V2.dist(q.a, w.b) < .03) q.a = [...nb]; if (V2.dist(q.b, w.b) < .03) q.b = [...nb]; } w.b = nb; }
    normalizeFree(); commit(); });
  $('#wCopy').onclick = () => { push(); for (const f of FL().filter(q => q !== w.f && q >= 0 && !isDG(q))) if (!S.walls.some(q => q.f === f && V2.dist(q.a, w.a) < .03 && V2.dist(q.b, w.b) < .03)) S.walls.push({ ...w, id: uid('w'), f, ph: undefined }); commit(); toast('Wand in alle Vollgeschosse kopiert.'); };
  $('#wStraight')?.addEventListener('click', () => { push(); delete w.m; commit(); });
  $('#wDel').onclick = () => { push(); S.walls = S.walls.filter(q => q !== w); S.ops = (S.ops || []).filter(o => o.wall !== w.id); ui.selWall = null; normalizeFree(); commit(); };
}
// Fenster und Türen an freien Wänden finden
function freeOpHit(lx, lz) {
  for (const o of (S.ops || []).filter(q => q.wall && q.f === ui.f)) { const w = S.walls.find(q => q.id === o.wall); if (!w) continue; const d = wallDist(w, lx, lz); if (d.d < w.t / 2 + .2 && Math.abs(d.s - o.pos) <= o.w / 2 + .05) return o; }
  return null;
}
// Wand oder Wandende ziehen; angeschlossene Enden wandern mit
function dragWall(d, lx, lz, free) {
  const w = d.wall, orig = id => d.o.find(q => q.id === id), ow = orig(w.id); if (!ow) return;
  if (d.end === 'm') { w.m = [Math.round(lx * 20) / 20, Math.round(lz * 20) / 20]; return; }
  let moves;
  if (d.end) moves = [[ow[d.end], snapWallPt(lx, lz, null, free, w[d.end])]];
  else { const dx = Math.round((lx - d.lx) * 20) / 20, dz = Math.round((lz - d.lz) * 20) / 20; moves = [[ow.a, [ow.a[0] + dx, ow.a[1] + dz]], [ow.b, [ow.b[0] + dx, ow.b[1] + dz]]]; if (ow.m) w.m = [ow.m[0] + dx, ow.m[1] + dz]; }
  for (const q of wallsOf(w.f)) { const oq = orig(q.id); if (!oq) continue; for (const k of ['a', 'b']) for (const [from, to] of moves) if (V2.dist(oq[k], from) < .03) q[k] = [...to]; }
}
// Bogenwand aus drei Klicks: Anfang, Ende, Punkt auf dem Bogen
function finishArc() {
  const d = draft; draft = null; hover = null; drawFx(); const h = H(), [a, b, m] = d.pts.map(p => [p[0] - h.x, p[1] - h.z]);
  if (V2.dist(a, b) < .3 || !arc3(a, m, b)) return toast('Bogen nicht möglich – drei Punkte dürfen nicht auf einer Linie liegen.');
  const k = ui.wallK || autoKind(ui.f, [a, m, b]); push(); S.walls.push({ id: uid('w'), f: ui.f, a, b, m, k, t: WALLK[k].t }); normalizeFree(); commit(); toast('Bogenwand gezeichnet.');
}
// nächsten Wandpunkt über Länge und Winkel setzen
async function wallByLength() {
  const d = draft, h = H(), p = d.pts.at(-1), q = d.pts.at(-2), a0 = q ? Math.round(Math.atan2(p[1] - q[1], p[0] - q[0]) * 180 / Math.PI) : 0;
  const r = await ask('Wand nach Maß', `<div class="g2"><label class="f">Länge m<input name="l" type="number" step=".01" value="4" autofocus></label><label class="f">Richtung ° (0 = nach rechts, 90 = nach hinten)<input name="a" type="number" step="1" value="${a0}"></label></div>`);
  if (!r || draft !== d) return; const L = clamp(+r.l || 0, .05, 80), A = (+r.a || 0) * Math.PI / 180; d.pts.push([p[0] + Math.cos(A) * L, p[1] + Math.sin(A) * L]); drawFx();
}
// Wandart ohne Vorgabe: innerhalb der Außenwände Innenwand, sonst Außenwand
function autoKind(f, pts) { const fp = footprintAxis(f); if (!fp) return 'aussen'; const mids = pts.slice(1).map((p, i) => [(p[0] + pts[i][0]) / 2, (p[1] + pts[i][1]) / 2]); return mids.every(m => inPoly(m[0], m[1], fp)) ? 'innen' : 'aussen'; }
// Raumumrisse nach Wandänderungen neu bestimmen
function refreshRooms() {
  for (const r of HR().filter(q => q.poly)) { const p = faceAt(r.f, ...polyCentroid(r.poly)); if (p) { const b = polyBox(p); Object.assign(r, { poly: p, x: b[0], z: b[1], w: b[2] - b[0], d: b[3] - b[1] }); } }
}
// Planzeichnung: Wände als Umrisse, Öffnungen, Räume als Vielecke
function freePrims(f, x0, z0, pl, tx) {
  const W = p => [x0 + p[0], z0 + p[1]];
  for (const w of wallsOf(f)) {
    const p = wallPath(w), n = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = V2.sub(b, a), L = V2.len(d) || 1; return [-d[1] / L, d[0] / L]; }), t = w.t / 2;
    if (p.length > 2) { for (const o of wallOps(w)) { const s0 = o.pos - o.w / 2, s1 = o.pos + o.w / 2, seg = [pathAt(p, s0).p, ...p.filter((q, i) => { const s = pathLen(p.slice(0, i + 1)); return s > s0 && s < s1; }), pathAt(p, s1).p]; pl(OPKINDS[o.k]?.door ? 'TUER' : 'FENSTER', seg.map(W)); for (const s of [s0, s1]) { const q = pathAt(p, s); pl(OPKINDS[o.k]?.door ? 'TUER' : 'FENSTER', [W(V2.add(q.p, V2.mul([-q.d[1], q.d[0]], t))), W(V2.sub(q.p, V2.mul([-q.d[1], q.d[0]], t)))]); } }
      pl('WAENDE', p.map((q, i) => W(V2.add(q, V2.mul(n[i], t))))); pl('WAENDE', p.map((q, i) => W(V2.sub(q, V2.mul(n[i], t))))); pl('WAENDE', [W(V2.add(p[0], V2.mul(n[0], t))), W(V2.sub(p[0], V2.mul(n[0], t)))]); pl('WAENDE', [W(V2.add(p.at(-1), V2.mul(n.at(-1), t))), W(V2.sub(p.at(-1), V2.mul(n.at(-1), t)))]); continue; }
    const [a, b] = p, d = V2.mul(V2.sub(b, a), 1 / (V2.dist(a, b) || 1)), nn = n[0], ops = wallOps(w).map(o => [o.pos - o.w / 2, o.pos + o.w / 2, o]).sort((x, y) => x[0] - y[0]), L = V2.dist(a, b);
    const quad = (s0, s1) => [V2.add(V2.add(a, V2.mul(d, s0)), V2.mul(nn, t)), V2.add(V2.add(a, V2.mul(d, s1)), V2.mul(nn, t)), V2.sub(V2.add(a, V2.mul(d, s1)), V2.mul(nn, t)), V2.sub(V2.add(a, V2.mul(d, s0)), V2.mul(nn, t))].map(W);
    let s = 0; for (const [o0, o1, o] of ops) { if (o0 > s) pl('WAENDE', quad(s, o0), 1); const door = OPKINDS[o.k]?.door, q = quad(o0, o1); pl(door ? 'TUER' : 'FENSTER', q, 1); if (!door) pl('FENSTER', [W(V2.add(a, V2.mul(d, o0))), W(V2.add(a, V2.mul(d, o1)))]); s = o1; }
    if (L > s) pl('WAENDE', quad(s, L), 1);
  }
  for (const w of wallsOf(f).filter(q => q.k === 'aussen')) { const P = wallPath(w), L = pathLen(P), m = pathAt(P, L / 2), nn = [-m.d[1], m.d[0]], o = inHouse(...V2.add(m.p, V2.mul(nn, .6)), f) ? -1 : 1, q = W(V2.add(m.p, V2.mul(nn, o * (w.t / 2 + .45)))); tx('BEMASSUNG', q[0], q[1], fmt(L) + ' m', .22); }
  for (const q of HR().filter(r => r.f === f)) {
    const poly = q.poly || [[q.x, q.z], [q.x + q.w, q.z], [q.x + q.w, q.z + q.d], [q.x, q.z + q.d]], [cx, cz] = W(polyCentroid(poly));
    pl('RAEUME', poly.map(W), 1); tx('RAUMTEXT', cx, cz + .15, q.name, .35); tx('RAUMTEXT', cx, cz - .4, `${fmt(roomArea(q), 1)} m² · ${TYPES[q.type][0]}`, .26);
  }
}
// längstes Stück einer Zeile z innerhalb eines Vielecks, mit Randabstand
function polyRow(p, z, m = 0) { const xs = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if ((a[1] - z) * (b[1] - z) < 0) xs.push(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1])); }); xs.sort((a, b) => a - b); let best = null; for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] - 2 * m > .2 && (!best || xs[i + 1] - xs[i] > best[1] - best[0])) best = [xs[i] + m, xs[i + 1] - m]; return best; }
// Heizlast eines Vieleck-Raums: Außenwandanteile aus den Raumkanten, Fenster aus den Öffnungen der angrenzenden Außenwände
function freeRoomLoad(r, top, lowest) {
  const E = S.energy, hh = fH(r.f) - SL, P = polyArea(r.poly) < 0 ? [...r.poly].reverse() : r.poly, ext = [], used = new Set();
  const AW = wallsOf(r.f).filter(w => w.k === 'aussen');
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length], L = V2.dist(a, b); if (L < .05) return; const d = V2.mul(V2.sub(b, a), 1 / L), n = [d[1], -d[0]], m = V2.mul(V2.add(a, b), .5); // n zeigt nach außen
    const o = V2.add(m, V2.mul(n, .5)); if (inHouse(o[0], o[1], r.f)) return;
    let win = 0; for (const w of AW) for (const op of wallOps(w)) { if (used.has(op.id)) continue; const c = pathAt(wallPath(w), op.pos).p, ab = V2.sub(b, a), t = clamp(((c[0] - a[0]) * ab[0] + (c[1] - a[1]) * ab[1]) / (L * L), 0, 1); if (V2.dist(c, V2.add(a, V2.mul(ab, t))) < w.t / 2 + .4) { win += op.w * op.h; used.add(op.id); } }
    ext.push({ side: Math.abs(n[0]) > Math.abs(n[1]) ? (n[0] > 0 ? 'right' : 'left') : (n[1] > 0 ? 'back' : 'front'), len: L, h: hh, win });
  });
  return { ...roomLoad({ type: r.type, area: roomArea(r), height: hh, ext, top: r.f === top, bottom: r.f === lowest, std: E.std, te: E.te }), ext };
}
/* ---------- Dächer über beliebigen Grundflächen (2.0): Walm, Zelt, Mansard, Sattel, Pult ---------- */
const ROOFS = [['sattel', 'Satteldach'], ['walm', 'Walmdach'], ['zelt', 'Zeltdach'], ['mansard', 'Mansarddach'], ['pult', 'Pultdach'], ['flach', 'Flachdach']];
const MANS = { pitch: 70, rise: 2.3 }; // unterer Teil des Mansarddachs
// Grundfläche des Dachs (Außenkante der obersten Wände) in Hauskoordinaten
function roofFootprint() {
  const h = H(); if (!isFree()) return [[0, 0], [h.w, 0], [h.w, h.d], [0, h.d]];
  const top = FL().filter(f => f >= 0 && !isDG(f)).at(-1) ?? 0; return footprint(top);
}
const isRectPoly = p => p && p.length === 4 && p.every((q, i) => { const r = p[(i + 1) % 4]; return Math.abs(q[0] - r[0]) < .01 || Math.abs(q[1] - r[1]) < .01; });
// Dächer, die Gauben, Dachfenster und PV-Belegung kennen: Sattel, Pult und Flach über einem Rechteck
const simpleRoof = () => ['sattel', 'pult', 'flach'].includes(H().roof) && (!isFree() || isRectPoly(roofFootprint()));
// Höhenfeld des Dachs über der Traufe: liefert (lx, lz) → Höhe über Traufhöhe
function roofField(fp, kind, pitch, ridge, ov = OV) {
  const t = Math.tan(pitch * RAD), P = polyArea(fp) < 0 ? [...fp].reverse() : fp, n = P.length;
  const E = P.map((a, i) => { const b = P[(i + 1) % n], d = V2.sub(b, a), L = V2.len(d) || 1; return { a, n: [-d[1] / L, d[0] / L], d: [d[0] / L, d[1] / L] }; });
  const cross = (u, v) => u[0] * v[1] - u[1] * v[0], reflex = E.map((e, i) => cross(E[(i - 1 + n) % n].d, e.d) < -1e-6);
  const D = (i, x, z) => (x - E[i].a[0]) * E[i].n[0] + (z - E[i].a[1]) * E[i].n[1];
  // kleinster Abstand zu den Wänden, deren Dachfläche diesen Punkt erreicht (gerades Skelett, für L-, U- und T-Formen genau)
  const arg = (x, z) => { let m = Infinity, k = -1; for (let i = 0; i < n; i++) { const d = D(i, x, z); if (d < -ov - .05 || d >= m) continue; if (reflex[i] && d < D((i - 1 + n) % n, x, z) - 1e-9) continue; if (reflex[(i + 1) % n] && d < D((i + 1) % n, x, z) - 1e-9) continue; m = d; k = i; } return k; };
  // kleinster Abstand zu den Wänden, deren Dachfläche diesen Punkt erreicht (gerades Skelett, für L-, U- und T-Formen genau)
  const dist = (x, z) => { const k = arg(x, z); return k < 0 ? 0 : D(k, x, z); };
  const b = polyBox(P), axis = ridge === 'x' ? 1 : 0, v0 = b[axis], v1 = b[axis + 2], Sp = v1 - v0, vm = (v0 + v1) / 2, V = (x, z) => axis ? z : x;
  // Jedes Feld: Höhe f(x, z), Fläche lab(x, z) und Kehle/Grat zwischen zwei Flächen als lineare Funktion (Nullstelle = Kante)
  const mk = (f, lab = () => 0, cut = () => null) => Object.assign(f, { lab, cut });
  if (kind === 'flach') return mk(() => .3);
  if (kind === 'pult') return mk((x, z) => (V(x, z) - v0) * t);
  if (kind === 'sattel') return mk((x, z) => (Sp / 2 - Math.abs(V(x, z) - vm)) * t, (x, z) => V(x, z) < vm ? 0 : 1, () => (x, z) => V(x, z) - vm);
  const edgeCut = (a, c) => (x, z) => D(a, x, z) - D(c, x, z);
  if (kind === 'mansard') {
    const t1 = Math.tan(MANS.pitch * RAD), dm = MANS.rise / t1;
    return mk((x, z) => { const d = dist(x, z); return d < dm ? d * t1 : MANS.rise + (d - dm) * t; }, (x, z) => { const k = arg(x, z); return k * 2 + (k >= 0 && D(k, x, z) >= dm ? 1 : 0); },
      (a, c) => (a >> 1) === (c >> 1) ? (x, z) => D(a >> 1, x, z) - dm : edgeCut(a >> 1, c >> 1));
  }
  if (kind === 'zelt') {
    const c = polyCentroid(P), dc = E.map((e, i) => D(i, ...c)), hc = Math.min(...dc) * t;
    if (hc > 0 && dc.every(d => d > 0)) { // Spitze über der Mitte, ebene Dreiecke zu jeder Wand
      const ratio = (i, x, z) => -((x - c[0]) * E[i].n[0] + (z - c[1]) * E[i].n[1]) / dc[i], top = (x, z) => { let k = 0, m = -Infinity; for (let i = 0; i < n; i++) { const r = ratio(i, x, z); if (r > m) { m = r; k = i; } } return k; };
      return mk((x, z) => hc * (1 - Math.max(0, ratio(top(x, z), x, z))), top, (a, q) => (x, z) => ratio(a, x, z) - ratio(q, x, z));
    }
  }
  return mk((x, z) => dist(x, z) * t, arg, edgeCut); // Walmdach (auch Zelt bei nicht sternförmiger Fläche)
}
// höchster Punkt eines Dachs über der Traufe
function roofRiseOf(fp, f) { const b = polyBox(fp); let m = 0; for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) { const x = b[0] + (b[2] - b[0]) * i / 40, z = b[1] + (b[3] - b[1]) * j / 40; if (inPoly(x, z, fp)) m = Math.max(m, f(x, z)); } return m; }
// Dachparameter des Hauses; bei freiem oder nicht rechteckigem Dach mit Höhenfeld (roofG nutzt es)
function fieldRoof() {
  const h = H(), fp = roofFootprint(); if (!fp) return null;
  const ov = h.roof === 'flach' ? 0 : OV, f = roofField(fp, h.roof, h.pitch, h.ridge, ov), eaves = offsetPoly(polyArea(fp) < 0 ? [...fp].reverse() : fp, ov);
  return { fp, eaves, f, ov };
}
// Dachfläche als Netz: Traufvieleck in Dreiecke zerlegen, gleichmäßig verfeinern, Höhe aus dem Feld
function roofMesh(poly, f, y0, maxEdge = 1.2) {
  const v2 = poly.map(([x, z]) => new THREE.Vector2(x, z)); let tris = THREE.ShapeUtils.triangulateShape(v2, []).map(t => t.map(i => poly[i]));
  let longest = 0; for (const t of tris) for (let i = 0; i < 3; i++) longest = Math.max(longest, V2.dist(t[i], t[(i + 1) % 3]));
  const lv = Math.min(5, Math.max(0, Math.ceil(Math.log2(longest / maxEdge))));
  for (let k = 0; k < lv; k++) tris = tris.flatMap(([a, b, c]) => { const ab = V2.mul(V2.add(a, b), .5), bc = V2.mul(V2.add(b, c), .5), ca = V2.mul(V2.add(c, a), .5); return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]; });
  // Dreiecke an Graten und Kehlen genau teilen, damit jede Dachfläche eben bleibt
  const out = [], split = (tri, depth) => {
    const c = V2.mul(V2.add(V2.add(tri[0], tri[1]), tri[2]), 1 / 3), labs = [...tri, c].map(p => f.lab(...p)), other = labs.find(l => l !== labs[0]);
    if (other === undefined || depth > 10) return out.push(tri);
    const g = f.cut(labs[0], other); if (!g) return out.push(tri);
    const s = tri.map(p => g(...p)), A = [], B = [];
    for (let i = 0; i < 3; i++) { const p = tri[i], q = tri[(i + 1) % 3], sp = s[i], sq = s[(i + 1) % 3]; (sp >= 0 ? A : B).push(p); if ((sp >= 0) !== (sq >= 0) && Math.abs(sp - sq) > 1e-12) { const x = V2.add(p, V2.mul(V2.sub(q, p), sp / (sp - sq))); A.push(x); B.push(x); } }
    if (A.length < 3 || B.length < 3) return out.push(tri);
    for (const Q of [A, B]) for (let i = 1; i < Q.length - 1; i++) split([Q[0], Q[i], Q[i + 1]], depth + 1);
  };
  tris.forEach(tr => split(tr, 0));
  const pos = new Float32Array(out.length * 9); let o = 0;
  for (const t of out) for (const [x, z] of t) { pos[o++] = x; pos[o++] = y0 + f(x, z); pos[o++] = z; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// senkrechtes Band unter einer Linie bis zur Dachfläche (Giebel, Kniestock, Traufblende)
function ribbon(pts, yA, yB, step = .25) {
  const P = []; for (let i = 1; i < pts.length; i++) { const L = V2.dist(pts[i - 1], pts[i]), n = Math.max(1, Math.ceil(L / step)); for (let k = i === 1 ? 0 : 1; k <= n; k++) P.push(V2.add(pts[i - 1], V2.mul(V2.sub(pts[i], pts[i - 1]), k / n))); }
  const pos = []; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], a0 = yA(a), a1 = yB(a), b0 = yA(b), b1 = yB(b); if (a1 - a0 < .01 && b1 - b0 < .01) continue; pos.push(a[0], a0, a[1], b[0], b0, b[1], b[0], Math.max(b0, b1), b[1], a[0], a0, a[1], b[0], Math.max(b0, b1), b[1], a[0], Math.max(a0, a1), a[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function buildFieldRoof() {
  const h = H(), R = fieldRoof(); if (!R) return; const base = hTop(), grp = new THREE.Group(), mm = mat(h.roofColor), wm = mat(h.color);
  const put = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; grp.add(o); };
  if (h.roof === 'flach') {
    const sh = new THREE.Shape(R.fp.map(([x, z]) => new THREE.Vector2(x, -z))), geo = new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: false }), o = new THREE.Mesh(geo, mm); o.rotation.x = -Math.PI / 2; o.position.y = base; o.castShadow = o.receiveShadow = true; grp.add(o);
    const ring = [...R.fp, R.fp[0]], inner = offsetPoly(R.fp, -.25); put(ribbon(ring, () => base + .3, () => base + .8), wm); put(ribbon([...inner, inner[0]], () => base + .3, () => base + .8), wm);
  } else {
    put(roofMesh(R.eaves, R.f, base + .2), mm); put(roofMesh(R.eaves, R.f, base), mat('#d9d2c6'));
    const ring = [...R.eaves, R.eaves[0]]; put(ribbon(ring, p => base + R.f(...p), p => base + R.f(...p) + .2), mat('#6d4c3d'));
    // Giebel und Wandstücke bis unter das Dach (Außenkante der obersten Geschosswände)
    const ring2 = [...R.fp, R.fp[0]]; put(ribbon(ring2, () => base, p => base + Math.max(0, R.f(...p) - .02)), wm);
  }
  grp.position.set(h.x, 0, h.z); add(grp, { roof: 1 });
}
// PV auf Walm- und Zeltdächern (auch bei freiem Grundriss): Reihen parallel zur Traufe, nur ganz innerhalb einer Dachfläche
function pvField() {
  const h = H(); if (!['walm', 'zelt'].includes(h.roof)) return [];
  const p = houseRoof(); if (!p.field || !p.fp) return [];
  const P = polyArea(p.fp) < 0 ? [...p.fp].reverse() : p.fp, n = P.length, cp = Math.cos(p.pitch * RAD), m = .4, step = .05;
  const yb = 1080 - (S.loc.lat - 48) * 25, c = polyCentroid(P), ev = p.eaves;
  const inEaves = (x, z) => { let k = false; for (let i = 0, j = ev.length - 1; i < ev.length; j = i++) if ((ev[i][1] > z) !== (ev[j][1] > z) && x < (ev[j][0] - ev[i][0]) * (z - ev[i][1]) / (ev[j][1] - ev[i][1]) + ev[i][0]) k = !k; return k; };
  const faces = [];
  for (let k = 0; k < n; k++) {
    const a = P[k], b = P[(k + 1) % n], L = V2.dist(a, b); if (L < 1.5) continue;
    const d = V2.mul(V2.sub(b, a), 1 / L); let nn = [-d[1], d[0]]; if ((c[0] - a[0]) * nn[0] + (c[1] - a[1]) * nn[1] < 0) nn = [-nn[0], -nn[1]];
    const at = (u, v) => [a[0] + d[0] * u + nn[0] * v, a[1] + d[1] * u + nn[1] * v], own = (u, v) => { const q = at(u, v); return inEaves(...q) && p.field.lab(...q) === k; };
    const mods = [], ov = p.ov ?? OV;
    for (let j = 0; ; j++) {
      const v0 = -ov + (m + j * MODULE.h) * cp, v1 = v0 + MODULE.h * cp; if (j > 40) break;
      if (!own(L / 2, v1 + .3 * cp)) { if (![...Array(21)].some((_, i) => own(-ov + (L + 2 * ov) * i / 20, v1 + .3 * cp))) break; }
      let seg = null; const segs = [];
      for (let u = -ov; u <= L + ov + 1e-6; u += step) { const ok = own(u, v0 + .02) && own(u, v1 + .3 * cp); if (ok) { if (!seg) seg = [u, u]; seg[1] = u; } else if (seg) { segs.push(seg); seg = null; } }
      if (seg) segs.push(seg);
      for (const [s0, s1] of segs) { const cnt = Math.floor((s1 - s0 - 2 * m) / MODULE.w); if (cnt < 1) continue; const u0 = (s0 + s1) / 2 - cnt * MODULE.w / 2;
        for (let i = 0; i < cnt; i++) { const [x, z] = at(u0 + (i + .5) * MODULE.w, (v0 + v1) / 2); mods.push({ x, z, y: p.base + p.field(x, z) }); } }
    }
    if (!mods.length) continue;
    const dir = (Math.atan2(-nn[0], -nn[1]) / RAD + 360) % 360, az = (S.loc.north + dir + 360) % 360, f = pvFactor(az, p.pitch), kwp = mods.length * MODULE.kwp;
    faces.push({ side: k, az, tilt: p.pitch, n: mods.length, kwp, f, kwh: kwp * yb * f, mods, d, nn });
  }
  return faces.slice(0, 8);
}
function buildPvField() {
  const faces = pvField(), h = H(), pm = mat('#1d2a44', { roughness: .3, metalness: .2 }), cp = Math.cos(H().pitch * RAD), sp = Math.sin(H().pitch * RAD);
  faces.forEach((F, fi) => {
    if (!S.pv.faces[fi]) return;
    const X = new THREE.Vector3(F.d[0], 0, F.d[1]), Z = new THREE.Vector3(F.nn[0] * cp, sp, F.nn[1] * cp), Y = new THREE.Vector3().crossVectors(Z, X); if (Y.y < 0) { X.negate(); Y.negate(); }
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    for (const md of F.mods) { const m = new THREE.Mesh(boxG, pm); m.scale.set(MODULE.w * .97, .04, MODULE.h * .97); m.quaternion.copy(q); m.position.set(h.x + md.x, md.y + .12 + .13 / cp, h.z + md.z); m.castShadow = true; add(m, { roof: 1 }); }
  });
}
/* ---------- Grundstück als Vieleck und Baufenster (2.0) ---------- */
// Grenze in Lageplan-Koordinaten (x ab linker Ecke an der Straße, z von der Straße weg)
const plotPoly = () => { const P = S.plot; return P.poly?.length >= 3 ? P.poly : [[0, 0], [P.w, 0], [P.w, P.d], [0, P.d]]; };
const plotArea = () => Math.abs(polyArea(plotPoly()));
// Breite und Tiefe folgen dem Vieleck, damit Gelände, Straße und Ansicht passen
function plotNorm() { const P = S.plot; if (!P.poly) return; P.poly = P.poly.map(([x, z]) => [Math.max(0, Math.round(x * 100) / 100), Math.max(0, Math.round(z * 100) / 100)]); const b = polyBox(P.poly); P.w = Math.max(8, b[2]); P.d = Math.max(10, b[3]); }
// Vieleck mit je Kante eigenem Abstand nach innen versetzen
function insetEdges(p, ds) {
  const P = polyArea(p) < 0 ? [...p].reverse() : p, D = polyArea(p) < 0 ? [...ds].reverse().map((d, i, a) => a[(i + a.length - 1) % a.length]) : ds, n = P.length;
  const L = P.map((a, i) => { const b = P[(i + 1) % n], d = V2.sub(b, a), l = V2.len(d) || 1, nn = [-d[1] / l, d[0] / l]; return { a: V2.add(a, V2.mul(nn, D[i])), d }; });
  return L.map((e, i) => { const f = L[(i - 1 + n) % n], den = f.d[0] * e.d[1] - f.d[1] * e.d[0]; if (Math.abs(den) < 1e-9) return e.a; const w = V2.sub(e.a, f.a), t = (w[0] * e.d[1] - w[1] * e.d[0]) / den; return V2.add(f.a, V2.mul(f.d, t)); });
}
// Baufenster: Abstand zur Straße (Kanten an der Straße) und zu den übrigen Grenzen
function baufenster() {
  const B = S.plot.bf; if (!B?.on) return null; const p = plotPoly(), n = p.length;
  const ds = p.map((a, i) => { const b = p[(i + 1) % n]; return Math.max(a[1], b[1]) < .5 ? B.front : B.side; });
  return insetEdges(p, ds);
}
// Grundfläche des Hauses im Lageplan (mit Flügeln als einzelne Rechtecke)
function housePolysWorld() {
  const h = H(); if (isFree()) { const fp = footprint(FL().find(f => f >= 0) ?? 0); return fp ? [fp.map(([x, z]) => [h.x + x, h.z + z])] : []; }
  return [[[h.x, h.z], [h.x + h.w, h.z], [h.x + h.w, h.z + h.d], [h.x, h.z + h.d]], ...S.wings.map(q => { const [a, b, c2, d2] = wingRect(q); return [[h.x + a, h.z + b], [h.x + c2, h.z + b], [h.x + c2, h.z + d2], [h.x + a, h.z + d2]]; })];
}
// Prüfung: Haus im Baufenster, Grundflächenzahl
function plotCheck() {
  const bf = baufenster(), hp = housePolysWorld(), area = hp.reduce((s, p) => s + Math.abs(polyArea(p)), 0), grz = area / (plotArea() || 1);
  let out = 0; if (bf) for (const p of hp) for (const [x, z] of p) if (!inPoly(x, z, bf)) { out = Math.max(out, Math.min(...bf.map((q, i) => { const r = bf[(i + 1) % bf.length], ab = V2.sub(r, q), L2 = ab[0] ** 2 + ab[1] ** 2 || 1, t = clamp(((x - q[0]) * ab[0] + (z - q[1]) * ab[1]) / L2, 0, 1); return V2.dist([x, z], V2.add(q, V2.mul(ab, t))); }))); }
  return { bf, area, grz, out };
}
function buildPlot() {
  const lp = [...plotPoly(), plotPoly()[0]].map(([x, z]) => new THREE.Vector3(x, .09, z));
  add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: '#ffffff' })), { deco: 1 });
  plotPoly().forEach(([x, z], i) => box(.12, .5, .12, ui.selPv === i ? '#ff5a1f' : '#f4f4f4', x, .25, z, { deco: 1 }));
  const bf = baufenster(); if (bf) add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(bf.map(([x, z]) => new THREE.Vector3(x, .1, z))), new THREE.LineDashedMaterial({ color: '#d1361f', dashSize: .5, gapSize: .3 })), { deco: 1 }).computeLineDistances();
}
function renderPlotCard() {
  const P = S.plot, B = P.bf || { on: false, front: 3, side: 3 }, c = plotCheck();
  return `<div style="margin:0 0 6px"><button class="btn" id="geoBtn">Flurstück und Gelände aus amtlichen Daten …</button>${S.geo ? `<small class="note" style="display:block;margin-top:3px">Flurstück ${esc(S.geo.flst || '')} · UTM ${S.geo.zone}${S.geo.h0 !== undefined ? ` · 0,00 = ${fmt(S.geo.h0, 2)} m ü. NHN` : ''}</small>` : ''}</div>
  <label class="ck"><input type="checkbox" id="plotPoly" ${P.poly ? 'checked' : ''}> Grundstück mit freien Ecken (Vieleck)</label>
  ${P.poly ? `<div class="pvList">${P.poly.map(([x, z], i) => `<div class="g4" data-pv="${i}"><label class="f">Ecke ${i + 1} x m<input type="number" step=".1" data-c="0" value="${x}"></label><label class="f">z m<input type="number" step=".1" data-c="1" value="${z}"></label><span></span><button class="x" data-del aria-label="Ecke löschen" ${P.poly.length < 4 ? 'disabled' : ''}>×</button></div>`).join('')}</div>
  <button class="btn" id="pvAdd">+ Ecke</button><p class="note" style="margin:0">x ab linker Ecke an der Straße, z von der Straße weg. Im Lageplan Ecken mit „Auswählen“ ziehen.</p>` : ''}
  <p class="kpi"><b>${fmt(plotArea(), 0)} m²</b><span>Grundstück · bebaut ${fmt(c.area, 1)} m² · GRZ ${fmt(c.grz, 2)}</span></p>
  <label class="ck"><input type="checkbox" id="bfOn" ${B.on ? 'checked' : ''}> Baufenster einzeichnen</label>
  ${B.on ? `<div class="g2"><label class="f">Abstand zur Straße m<input type="number" step=".5" id="bfFront" value="${B.front}"></label><label class="f">Abstand zu den übrigen Grenzen m<input type="number" step=".5" id="bfSide" value="${B.side}"></label></div>
  <p class="note" style="margin:0">${c.out > .01 ? `<b style="color:#c0392b">Das Haus ragt bis ${fmt(c.out)} m aus dem Baufenster.</b>` : 'Das Haus liegt im Baufenster.'} Maßgeblich sind Bebauungsplan und Abstandsflächen der Landesbauordnung (oft 0,4 H, mindestens 3 m).</p>` : ''}`;
}
function bindPlotCard() {
  const P = S.plot;
  $('#geoBtn').onclick = geoHelp;
  $('#plotPoly').onchange = e => { push(); if (e.target.checked) P.poly = plotPoly().map(p => [...p]); else { delete P.poly; } plotNorm(); commit(); };
  document.querySelectorAll('[data-pv]').forEach(el => { const i = +el.dataset.pv;
    el.querySelectorAll('[data-c]').forEach(inp => inp.onchange = () => { push(); P.poly[i][+inp.dataset.c] = Math.max(0, +inp.value || 0); plotNorm(); commit(); });
    el.querySelector('[data-del]').onclick = () => { if (P.poly.length < 4) return; push(); P.poly.splice(i, 1); plotNorm(); commit(); }; });
  $('#pvAdd')?.addEventListener('click', () => { push(); let bi = 0, bl = 0; P.poly.forEach((a, i) => { const L = V2.dist(a, P.poly[(i + 1) % P.poly.length]); if (L > bl) { bl = L; bi = i; } }); const a = P.poly[bi], b = P.poly[(bi + 1) % P.poly.length]; P.poly.splice(bi + 1, 0, V2.mul(V2.add(a, b), .5)); plotNorm(); commit(); });
  $('#bfOn').onchange = e => { push(); P.bf = { front: 3, side: 3, ...(P.bf || {}), on: e.target.checked }; commit(); };
  $('#bfFront')?.addEventListener('change', e => { push(); P.bf.front = clamp(+e.target.value || 0, 0, 50); commit(); });
  $('#bfSide')?.addEventListener('change', e => { push(); P.bf.side = clamp(+e.target.value || 0, 0, 50); commit(); });
}
// Mengen und GRZ mit Vieleck-Grundstück und freier Hausgrundfläche
const houseArea = () => housePolysWorld().reduce((s, p) => s + Math.abs(polyArea(p)), 0);
const quants = () => quantities({ ...S, plot: { ...S.plot, w: plotArea(), d: 1 }, house: { ...S.house, w: houseArea(), d: 1 }, wings: [] });
/* ---------- Innengestaltung (2.0): Oberflächen, Stile, Möbel-, Deko- und Leuchtenformen ---------- */
const finTexCache = new Map();
// Muster als Kacheltextur; size: Kantenlänge einer Textur in Metern
function finTex(pat, col, tile = .3) {
  const k = pat + col + tile; if (finTexCache.has(k)) return finTexCache.get(k);
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), C = new THREE.Color(col);
  const sh = (f, a = 1) => `rgba(${Math.round(clamp(C.r * f, 0, 1) * 255)},${Math.round(clamp(C.g * f, 0, 1) * 255)},${Math.round(clamp(C.b * f, 0, 1) * 255)},${a})`;
  let rnd = 7; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  g.fillStyle = sh(1); g.fillRect(0, 0, N, N); let size = 1;
  if (pat === 'dielen') { size = 1.6; const rows = 8; for (let i = 0; i < rows; i++) { const y = i * N / rows, off = R() * N; for (const x0 of [off - N, off]) { g.fillStyle = sh(.88 + R() * .22); g.fillRect(x0, y, N, N / rows); } g.fillStyle = sh(.6, .7); g.fillRect(0, y, N, 1.5); g.fillRect(off % N, y, 1.5, N / rows); for (let j = 0; j < 30; j++) { g.fillStyle = sh(.8, .25); g.fillRect(R() * N, y + R() * N / rows, 20 + R() * 40, 1); } } }
  else if (pat === 'fisch') { size = 1.2; for (let i = -2; i < 10; i++) for (let j = 0; j < 8; j++) { g.save(); g.translate(j * 32, i * 32 + (j % 2) * 16); g.rotate(j % 2 ? -Math.PI / 4 : Math.PI / 4); g.fillStyle = sh(.85 + R() * .25); g.fillRect(-8, -30, 16, 60); g.strokeStyle = sh(.6, .6); g.strokeRect(-8, -30, 16, 60); g.restore(); } }
  else if (pat === 'fliese') { size = tile * 2; g.strokeStyle = sh(.72, .9); g.lineWidth = 3; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * N / 2, 0); g.lineTo(i * N / 2, N); g.moveTo(0, i * N / 2); g.lineTo(N, i * N / 2); g.stroke(); } for (let j = 0; j < 400; j++) { g.fillStyle = sh(.92 + R() * .12, .25); g.fillRect(R() * N, R() * N, 2, 2); } }
  else if (pat === 'ziegel') { size = 1; const rh = N / 14; for (let i = 0; i < 14; i++) for (let j = -1; j < 5; j++) { g.fillStyle = sh(.8 + R() * .3); g.fillRect(j * N / 4 + (i % 2) * N / 8 + 2, i * rh + 2, N / 4 - 4, rh - 4); } }
  else if (pat === 'paneel') { size = 1.2; for (let i = 0; i < 8; i++) { g.fillStyle = sh(.85 + R() * .25); g.fillRect(i * N / 8, 0, N / 8, N); g.fillStyle = sh(.55, .8); g.fillRect(i * N / 8, 0, 2, N); } }
  else if (pat === 'dachziegel') { size = 1.2; const rows = 8, cols = 6; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const x = j * N / cols, y = i * N / rows; g.fillStyle = sh(.85 + R() * .25); g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + N / cols - 2, y); g.lineTo(x + N / cols - 2, y + N / rows - 6); g.quadraticCurveTo(x + N / cols / 2, y + N / rows + 4, x + 2, y + N / rows - 6); g.fill(); g.fillStyle = sh(.55, .6); g.fillRect(x, y + N / rows - 3, N / cols, 3); } }
  else if (pat === 'schiefer') { size = .9; for (let i = 0; i < 10; i++) for (let j = -1; j < 8; j++) { const x = j * 34 + (i % 2) * 17, y = i * 26; g.fillStyle = sh(.8 + R() * .35); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 32, y); g.lineTo(x + 32, y + 18); g.quadraticCurveTo(x + 16, y + 30, x, y + 22); g.fill(); g.strokeStyle = sh(.5, .6); g.stroke(); } }
  else if (pat === 'stehfalz') { size = 2; for (let i = 0; i < 4; i++) { g.fillStyle = sh(.95 + R() * .08); g.fillRect(i * N / 4, 0, N / 4, N); g.fillStyle = sh(1.35); g.fillRect(i * N / 4, 0, 3, N); g.fillStyle = sh(.6); g.fillRect(i * N / 4 + 3, 0, 2, N); } }
  else if (pat === 'gruen') { size = 1.5; for (let j = 0; j < 5000; j++) { g.fillStyle = ['#6f8f45', '#8aa35a', '#a7b56a', '#c98aa8', '#d9c36a'][j % 17 === 0 ? 3 + (j % 2) : j % 3]; g.fillRect(R() * N, R() * N, 2 + R() * 3, 2 + R() * 3); } }
  else if (pat === 'muster') { size = .53; g.fillStyle = sh(.82); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(i * 64 + 32 + (j % 2) * 32, j * 64 + 32, 12, 22, 0, 0, Math.PI * 2); g.fill(); } }
  else if (pat === 'teppich' || pat === 'kork' || pat === 'putz' || pat === 'beton' || pat === 'kalk' || pat === 'vlies' || pat === 'terrazzo') {
    size = pat === 'beton' ? 2 : 1; const n = pat === 'terrazzo' ? 900 : pat === 'teppich' ? 6000 : 3000;
    for (let j = 0; j < n; j++) { const s = pat === 'terrazzo' ? 2 + R() * 6 : pat === 'putz' ? 1 + R() * 3 : 1.5; g.fillStyle = pat === 'terrazzo' ? ['#8d8d88', '#c7a27a', '#6e8aa0', '#ffffff', '#3b3f44'][j % 5] : sh(.8 + R() * .35, pat === 'beton' || pat === 'kalk' ? .12 : .35); g.fillRect(R() * N, R() * N, s, s); }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; finTexCache.set(k, t); return t;
}
const finMatCache = new Map();
function finMat(pat, col, tile, gloss) {
  const k = [pat, col, tile, gloss].join('|'); if (finMatCache.has(k)) return finMatCache.get(k);
  const m = pat === 'glatt' ? new THREE.MeshStandardMaterial({ color: col, roughness: gloss ? .55 : .92, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ map: finTex(pat, col, tile), roughness: pat === 'fliese' || pat === 'terrazzo' ? .35 : .85, side: THREE.DoubleSide });
  finMatCache.set(k, m); return m;
}
const wallFinMat = w => { const W = WALLMAT[w?.m || 'farbe'] || WALLMAT.farbe; return finMat(W.pat, w?.c || '#f3f1ed', W.tile, W.gloss); };
const floorFinMat = fl => { const F = FLOORMAT[fl?.m]; return F ? finMat(F.pat, fl.c || F.col, F.tile) : null; };

// Öffnungen eines Geschosses in Hauskoordinaten: Mitte, Richtung entlang der Wand, Breite, Brüstung, Höhe
function openingsLocal(f) {
  const h = H(), out = [];
  if (isFree()) for (const w of wallsOf(f)) for (const o of wallOps(w)) { const q = pathAt(wallPath(w), o.pos); out.push({ c: q.p, d: q.d, w: o.w, sill: o.sill, h: o.h }); }
  else for (const side of ['front', 'back', 'left', 'right']) for (const o of openings(side, f)) {
    const c = (o.a + o.b) / 2, hor = side === 'front' || side === 'back';
    out.push({ c: side === 'front' ? [c, T / 2] : side === 'back' ? [c, h.d - T / 2] : side === 'left' ? [T / 2, c] : [h.w - T / 2, c], d: hor ? [1, 0] : [0, 1], w: o.b - o.a, sill: o.y0, h: o.y1 - o.y0, garage: !!o.garage });
  }
  for (const it of S.items.filter(i => i.k === 'innentuer' && !i.b && i.f === f)) out.push({ c: [it.x, it.z], d: [Math.cos(it.rot * RAD), Math.sin(it.rot * RAD)], w: it.w, sill: 0, h: 2.01, door: 1 });
  return out;
}
// Wandflächen eines Raums: Streifen entlang der Raumkanten (nach innen auf die Wandoberfläche versetzt), Öffnungen ausgespart
function roomSurfaces(r) {
  const f = r.f, h = H(), poly0 = r.poly || [[r.x, r.z], [r.x + r.w, r.z], [r.x + r.w, r.z + r.d], [r.x, r.z + r.d]], P = polyArea(poly0) < 0 ? [...poly0].reverse() : poly0, n = P.length;
  const ins = P.map((a, i) => { const b = P[(i + 1) % n], m = V2.mul(V2.add(a, b), .5);
    if (isFree()) { let best = null; for (const w of wallsOf(f)) { const d = wallDist(w, ...m); if (d.d < .08 && (!best || d.d < best.d)) best = { d: d.d, t: w.t }; } return best ? best.t / 2 : .01; }
    const d = V2.sub(b, a), L = V2.len(d) || 1, out = [d[1] / L, -d[0] / L], o = V2.add(m, V2.mul(out, .06)); return inHouse(o[0], o[1], f) ? TI / 2 : T; });
  const Q = insetEdges(P, ins), ops = openingsLocal(f), dg = isDG(f), Hw = fH(f) - SL, top = p => dg ? Math.max(.05, Math.min(Hw, clearAt(f, p[0], p[1]))) : Hw;
  const strips = []; let wallNet = 0, perim = 0, doors = 0, tile = 0;
  for (let i = 0; i < n; i++) {
    const a = Q[i], b = Q[(i + 1) % n], L = V2.dist(a, b); if (L < .05) continue; perim += L; const u = V2.mul(V2.sub(b, a), 1 / L), cuts = [];
    for (const o of ops) { if (Math.abs(u[0] * o.d[1] - u[1] * o.d[0]) > .25) continue; const v = V2.sub(o.c, a), s = v[0] * u[0] + v[1] * u[1], dd = Math.abs(v[0] * u[1] - v[1] * u[0]); if (dd > .6 || s < -.3 || s > L + .3) continue; const s0 = clamp(s - o.w / 2, 0, L), s1 = clamp(s + o.w / 2, 0, L); if (s1 - s0 > .05) { cuts.push([s0, s1, o]); if (o.door || o.sill < .05) doors += s1 - s0; } }
    cuts.sort((x, y) => x[0] - y[0]); let s = 0;
    const put = (s0, s1, y0, y1f) => { if (s1 - s0 < .01) return; strips.push({ a: V2.add(a, V2.mul(u, s0)), b: V2.add(a, V2.mul(u, s1)), s0, y0, y1f }); };
    for (const [s0, s1, o] of cuts) { if (s0 > s) put(s, s0, 0, top); if (o.sill > .02) put(s0, s1, 0, () => o.sill); put(s0, s1, o.sill + o.h, p => Math.max(o.sill + o.h, top(p))); s = Math.max(s, s1); }
    put(s, L, 0, top);
  }
  for (const st of strips) { const L = V2.dist(st.a, st.b), hh = (st.y1f(st.a) + st.y1f(st.b)) / 2 - st.y0; if (hh > 0) { wallNet += L * hh; if (r.fin?.tileH && WALLMAT[r.fin.wall?.m]?.pat !== 'fliese') tile += L * Math.max(0, Math.min(r.fin.tileH, (st.y1f(st.a) + st.y1f(st.b)) / 2) - st.y0); } }
  return { strips, poly: Q, wallNet, perim, doors, tile, floor: Math.abs(polyArea(Q)), Hw };
}
// senkrechte Fläche mit UV (u entlang, v Höhe)
function stripGeo(list) {
  const pos = [], uv = [];
  for (const { a, b, s0, y0, y1 } of list) { const L = V2.dist(a, b), n = Math.max(1, Math.ceil(L / .5));
    for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, p0 = V2.add(a, V2.mul(V2.sub(b, a), t0)), p1 = V2.add(a, V2.mul(V2.sub(b, a), t1)), h0 = y1(p0), h1 = y1(p1); if (h0 - y0 < .005 && h1 - y0 < .005) continue;
      const u0 = s0 + L * t0, u1 = s0 + L * t1;
      pos.push(p0[0], y0, p0[1], p1[0], y0, p1[1], p1[0], h1, p1[1], p0[0], y0, p0[1], p1[0], h1, p1[1], p0[0], h0, p0[1]);
      uv.push(u0, y0, u1, y0, u1, h1, u0, y0, u1, h1, u0, h0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
function flatGeo(poly) { const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, z)))); g.rotateX(Math.PI / 2); return g; } // y = 0, uv = (x, z) in Metern
function buildFinishes(cut) {
  if (ui.mode === 'grundriss' || ui.mode === 'aussen' && !cut) return;
  const h = H();
  for (const r of HR().filter(q => q.fin && FL().includes(q.f))) {
    const R = roomSurfaces(r), y = fy(r.f), cap = cut && r.f === ui.f ? ui.cut : Infinity, grp = new THREE.Group(); grp.position.set(h.x, y, h.z);
    if (cut && r.f > ui.f) continue;
    const fm = floorFinMat(r.fin.floor); if (fm) { const g = flatGeo(R.poly), m = new THREE.Mesh(g, fm); m.position.y = .034; m.receiveShadow = true; grp.add(m); }
    const tileH = WALLMAT[r.fin.wall?.m]?.pat === 'fliese' ? 0 : r.fin.tileH || 0, lower = [], upper = [];
    for (const st of R.strips) {
      const y1 = p => Math.min(cap - y, st.y1f(p)); if (tileH > st.y0 + .01) { lower.push({ ...st, y1: p => Math.min(y1(p), tileH) }); if (tileH < Math.max(y1(st.a), y1(st.b))) upper.push({ ...st, y0: Math.max(st.y0, tileH), y1 }); } else upper.push({ ...st, y1 });
    }
    const off = .004; // knapp vor der Wand, damit nichts flimmert
    if (upper.length) { const m = new THREE.Mesh(stripGeo(upper), wallFinMat(r.fin.wall)); m.receiveShadow = true; grp.add(m); }
    if (lower.length) { const m = new THREE.Mesh(stripGeo(lower), finMat('fliese', r.fin.tileC || '#e8e6e1', .3)); m.receiveShadow = true; grp.add(m); }
    if (!(cut && r.f === ui.f) && !isDG(r.f)) { const m = new THREE.Mesh(flatGeo(R.poly), finMat('glatt', r.fin.ceil?.c || '#f6f5f1')); m.position.y = R.Hw - off; grp.add(m); }
    add(grp, { f: r.f, fin: r.id });
  }
}
// Mengen aller Räume mit Oberflächen; liefert Zeilen je Raum und Summen je Material
function finishTable() {
  const per = [], sum = new Map();
  for (const r of HR().filter(q => q.fin && FL().includes(q.f))) { const R = roomSurfaces(r), rows = finishQty(r.fin, { floor: R.floor, ceil: isDG(r.f) ? R.floor : R.floor, perim: R.perim, wallNet: R.wallNet, tile: R.tile, doors: R.doors }); per.push({ r, R, rows });
    for (const q of rows) { const k = q.n + '|' + q.u; const s = sum.get(k) || { ...q, q: 0 }; s.q += q.q; sum.set(k, s); } }
  const tot = [...sum.values()].map(s => ({ ...s, q: s.u === 'Rollen' ? Math.ceil(s.q) : s.u === 'l' ? Math.ceil(s.q) : Math.round(s.q * 10) / 10 }));
  return { per, tot, cost: tot.reduce((a, s) => a + s.q * s.p, 0) };
}
// Formen für Möbel, Deko und Leuchten aus der 2.0-Bibliothek (lokal: Rückseite bei +z an der Wand, vorn −z)
function furnShape(it, g, fh) {
  if (LIB[it.k].shape === 'einbau') return einbauShape(it, g); if (it.k === 'eigen') return eigenShape(it, g);
  const L = LIB[it.k], w = it.w, d = it.d, hgt = L.h, c = it.c || L.col, B = (bw, bh, bd, x, y, z, col = c, m) => gbox(g, bw, bh, bd, col, x, y, z, m);
  const glow = mat(L.g === 'licht' ? '#fff3c4' : c, L.g === 'licht' ? { emissive: '#ffd98a', emissiveIntensity: ui.night ? 2.2 : .6 } : {});
  const cyl = (rt, rb, hh, x, y, z, col = c, seg = 16, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, hh, seg), m || mat(col)); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const ball = (r, x, y, z, col, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(col, { flatShading: true })); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  const ceil = fh - SL, wy = L.y ?? 1.5, wz = -d / 2;
  switch (L.shape) {
    case 'sofa': B(w, .42, d, 0, .21, 0); B(w, .42, .2, 0, .6, d / 2 - .1); B(.18, .22, d, -w / 2 + .09, .53, 0); B(.18, .22, d, w / 2 - .09, .53, 0); break;
    case 'ecksofa': B(w, .42, .95, 0, .21, d / 2 - .475); B(w, .42, .2, 0, .6, d / 2 - .1); B(.95, .42, d - .95, -w / 2 + .475, .21, -.475); B(.2, .42, d, -w / 2 + .1, .6, 0); break;
    case 'sessel': B(w, .42, d, 0, .21, 0); B(w, hgt - .4, .18, 0, .4 + (hgt - .4) / 2, d / 2 - .09); B(.14, .2, d, -w / 2 + .07, .52, 0); B(.14, .2, d, w / 2 - .07, .52, 0); break;
    case 'pouf': cyl(w / 2, w / 2, hgt, 0, hgt / 2, 0, c, 20); break;
    case 'rundtisch': cyl(w / 2, w / 2, .04, 0, hgt - .02, 0, c, 28); cyl(.04, .04, hgt - .04, 0, (hgt - .04) / 2, 0, '#5b5048'); cyl(w / 5, w / 5, .03, 0, .015, 0, '#5b5048'); break;
    case 'tisch': B(w, .04, d, 0, hgt - .02, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.06, hgt - .04, .06, sx * (w / 2 - .06), (hgt - .04) / 2, sz * (d / 2 - .06), '#5b5048'); break;
    case 'stuhl': B(w, .05, d * .9, 0, .45, 0); B(w, .4, .04, 0, .67, d / 2 - .04); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.035, .45, .035, sx * (w / 2 - .03), .225, sz * (d / 2 - .05)); break;
    case 'barhocker': cyl(w / 2, w / 2, .05, 0, hgt, 0, c, 16); cyl(.03, .03, hgt, 0, hgt / 2, 0, '#8d9399'); cyl(.18, .18, .02, 0, .01, 0, '#8d9399'); break;
    case 'buerostuhl': B(.5, .08, .48, 0, .48, 0); B(.46, .55, .06, 0, .85, d / 2 - .1); cyl(.03, .03, .4, 0, .25, 0, '#8d9399'); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; B(.3, .03, .04, Math.cos(a) * .15, .05, Math.sin(a) * .15, '#2f3234').rotation.y = -a; } break;
    case 'bank': B(w, .05, d, 0, hgt - .025, 0); B(.05, hgt - .05, d * .9, -w / 2 + .1, (hgt - .05) / 2, 0); B(.05, hgt - .05, d * .9, w / 2 - .1, (hgt - .05) / 2, 0); break;
    case 'sideboard': B(w, hgt - .12, d, 0, .12 + (hgt - .12) / 2, 0); for (const sx of [-1, 1]) B(.04, .12, .04, sx * (w / 2 - .06), .06, 0, '#3b3f44'); for (let i = 1; i < Math.round(w / .5); i++) B(.006, hgt - .18, .005, -w / 2 + i * w / Math.round(w / .5), .12 + (hgt - .12) / 2, -d / 2 - .002, '#7a746a'); break;
    case 'schrank': B(w, hgt, d, 0, hgt / 2, 0); for (let i = 1; i < Math.max(2, Math.round(w / .5)); i++) B(.006, hgt - .1, .005, -w / 2 + i * w / Math.max(2, Math.round(w / .5)), hgt / 2, -d / 2 - .002, '#7a746a'); break;
    case 'vitrine': B(w, hgt, d, 0, hgt / 2, 0, c, mat('#cfe6f0', { transparent: true, opacity: .35 })); B(w, .06, d, 0, .03, 0); B(w, .06, d, 0, hgt - .03, 0); for (let i = 1; i < 4; i++) B(w - .04, .02, d - .04, 0, i * hgt / 4, 0); break;
    case 'regal': for (const sx of [-1, 1]) B(.03, hgt, d, sx * (w / 2 - .015), hgt / 2, 0); for (let i = 0; i <= Math.round(hgt / .38); i++) B(w, .025, d, 0, Math.min(hgt - .0125, i * .38 + .0125), 0); for (let i = 0; i < Math.round(hgt / .38); i++) for (let j = 0; j < 4; j++) if ((i + j) % 3) B(.03 + (j % 2) * .02, .24, d * .8, -w / 2 + .15 + j * (w - .3) / 3, i * .38 + .145, 0, ['#8a5a4a', '#5b7fb8', '#c7a27a', '#6e8aa0'][(i + j) % 4]); break;
    case 'brett': B(w, .03, d, 0, wy, wz); for (let j = 0; j < 3; j++) B(.12, .18, d * .7, -w / 3 + j * w / 3, wy + .1, wz, ['#c9c6bb', '#8a5a4a', '#6e8aa0'][j]); break;
    case 'tv': B(w, hgt, .04, 0, wy, -.02, '#16181a'); B(w - .04, hgt - .04, .005, 0, wy, -.042, '#24303c'); break;
    case 'tvstand': B(w, hgt - .3, .04, 0, .3 + (hgt - .3) / 2, 0, '#16181a'); B(.06, .3, .06, 0, .15, 0, '#2f3234'); B(.5, .02, .25, 0, .01, 0, '#2f3234'); break;
    case 'konsole': B(w, hgt, d, 0, hgt / 2, 0); B(w * .6, hgt * .45, .02, 0, hgt * .35, -d / 2 - .01, '#1b1b1c'); B(w * .5, .08, .01, 0, hgt * .2, -d / 2 - .02, '#ff7a3d', mat('#ff7a3d', { emissive: '#ff5a1f', emissiveIntensity: 1 })); break;
    case 'klavier': B(w, hgt, d, 0, hgt / 2, 0); B(w - .1, .05, .25, 0, .72, -d / 2 - .1, '#f4f4f4'); break;
    case 'fluegel': { const sh = new THREE.Shape(); sh.moveTo(-w / 2, -d / 2); sh.lineTo(w / 2, -d / 2); sh.lineTo(w / 2, 0); sh.quadraticCurveTo(w / 2, d / 2, 0, d / 2); sh.quadraticCurveTo(-w / 2, d / 2, -w / 2, 0); sh.closePath(); const geo = new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: false }), o = new THREE.Mesh(geo, mat(c)); o.rotation.x = Math.PI / 2; o.position.y = hgt; g.add(o); for (const [x, z] of [[-w / 2 + .1, -d / 2 + .1], [w / 2 - .1, -d / 2 + .1], [0, d / 2 - .2]]) B(.08, hgt - .3, .08, x, (hgt - .3) / 2, z); break; }
    case 'kueche_l': B(w, .86, .65, 0, .43, d / 2 - .325); B(.65, .86, d - .65, -w / 2 + .325, .43, -.325); B(w, .04, .67, 0, .9, d / 2 - .325, '#6d6a66'); B(.67, .04, d - .65, -w / 2 + .325, .9, -.325, '#6d6a66'); B(w, .7, .35, 0, 1.85, d / 2 - .175); break;
    case 'kueche_u': B(w, .86, .65, 0, .43, d / 2 - .325); for (const sx of [-1, 1]) { B(.65, .86, d - .65, sx * (w / 2 - .325), .43, -.325); B(.67, .04, d - .65, sx * (w / 2 - .325), .9, -.325, '#6d6a66'); } B(w, .04, .67, 0, .9, d / 2 - .325, '#6d6a66'); break;
    case 'bett': B(w, .32, d, 0, .16, 0, it.c ? c : '#8a6d4f'); B(w - .06, .2 + (hgt > .55 ? .15 : 0), d - .08, 0, .42 + (hgt > .55 ? .07 : 0), 0, '#f4f1ea'); B(w - .2, .1, .35, 0, hgt + .03, d / 2 - .3, '#ffffff'); B(w, .9, .08, 0, .45, d / 2 - .04, c); break;
    case 'hochbett': for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.06, hgt, .06, sx * (w / 2 - .03), hgt / 2, sz * (d / 2 - .03)); B(w, .15, d, 0, hgt - .45, 0); B(w - .06, .15, d - .08, 0, hgt - .3, 0, '#f4f1ea'); if (L.n.startsWith('Etagen')) { B(w, .15, d, 0, .3, 0); B(w - .06, .15, d - .08, 0, .45, 0, '#f4f1ea'); } for (let i = 1; i < 5; i++) B(.4, .03, .03, -w / 2 + .25, i * hgt / 5, -d / 2 - .02); break;
    case 'gitterbett': B(w, .1, d, 0, .35, 0, '#f4f1ea'); for (let i = 0; i <= 10; i++) { B(.02, hgt - .1, .02, -w / 2 + i * w / 10, (hgt + .1) / 2, -d / 2); B(.02, hgt - .1, .02, -w / 2 + i * w / 10, (hgt + .1) / 2, d / 2); } B(w, .04, .04, 0, hgt, -d / 2); B(w, .04, .04, 0, hgt, d / 2); for (const sx of [-1, 1]) B(.04, hgt, d, sx * w / 2, hgt / 2, 0); break;
    case 'waschtisch': B(w, .16, d, 0, .78, 0); B(w * .9, .5, d * .85, 0, .45, 0, '#d8d2c8'); B(w, .7, .02, 0, 1.45, d / 2 - .01, '#dfe7ea'); break;
    case 'wanne_frei': { const o = cyl(w / 2, w / 2 * .92, hgt, 0, hgt / 2, 0, c, 28); o.scale.z = d / w; const in2 = cyl(w / 2 - .06, w / 2 - .1, .02, 0, hgt - .01, 0, '#bfe2f0', 28); in2.scale.z = (d - .1) / (w - .12); break; }
    case 'walkin': B(w, .04, d, 0, .02, 0, '#e8eef0'); B(.01, 2, d * .7, -w / 2 + .3, 1, -d * .15, c, mat('#cfe6f0', { transparent: true, opacity: .3 })); cyl(.12, .12, .01, w / 4, 2.05, d / 4, '#c8c8c3'); break;
    case 'wc': B(w * .9, .38, d * .7, 0, .19, -d * .1); B(w, .1, .14, 0, .5, d / 2 - .07); break;
    case 'spiegel': B(w, hgt, d, 0, wy, wz, '#e9edf0'); B(w - .03, hgt - .03, .005, 0, wy, -d - .001, '#bcd0db', mat('#cfe0ea', { roughness: .05, metalness: .6 })); break;
    case 'spiegelrund': { const o = cyl(w / 2, w / 2, .02, 0, wy, -.01, '#c7a27a', 32); o.rotation.x = Math.PI / 2; const s2 = cyl(w / 2 - .03, w / 2 - .03, .005, 0, wy, -.022, '#bcd0db', 32, mat('#cfe0ea', { roughness: .05, metalness: .6 })); s2.rotation.x = Math.PI / 2; break; }
    case 'leiter': for (const sx of [-1, 1]) B(.03, hgt, .03, sx * (w / 2 - .015), wy, wz); for (let i = 0; i < 10; i++) B(w, .015, .02, 0, wy - hgt / 2 + .06 + i * (hgt - .12) / 9, wz); break;
    case 'korb': cyl(w / 2, w / 2 * .85, hgt, 0, hgt / 2, 0, c, 14); break;
    case 'gestell': for (const sx of [-1, 1]) B(.03, hgt, d, sx * w / 2, hgt / 2, 0, '#8d9399'); for (let i = 0; i < 12; i++) B(w, .008, .008, 0, hgt, -d / 2 + i * d / 11, '#c8c8c3'); break;
    case 'paneel': B(w, hgt, .03, 0, wy, -.015); for (let i = 0; i < 4; i++) B(.03, .03, .1, -w / 2 + .15 + i * (w - .3) / 3, wy + .3, -.08, '#7a6a55'); break;
    case 'pflanze': { const pot = Math.min(.45, w * .6); cyl(pot / 2, pot / 2.6, pot * .9, 0, pot * .45, 0, '#c9c6bb', 14); if (it.k === 'olivenbaum') { cyl(.03, .04, hgt * .6, 0, pot + hgt * .3, 0, '#6d5a43'); ball(w / 2, 0, hgt - w / 2.5, 0, c, 1, .8, 1); } else { ball(w / 2.2, 0, pot + (hgt - pot) * .45, 0, c, 1, (hgt - pot) / w, 1); ball(w / 3, w / 5, pot + (hgt - pot) * .7, -w / 6, '#4f7f45'); } break; }
    case 'palme': cyl(.2, .16, .4, 0, .2, 0, '#c9c6bb', 14); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, o = new THREE.Mesh(new THREE.ConeGeometry(.12, hgt * .7, 4), mat(c, { flatShading: true })); o.position.set(Math.cos(a) * .2, .4 + hgt * .35, Math.sin(a) * .2); o.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); g.add(o); } break;
    case 'haengepflanze': { const y0 = ceil - .5; B(.005, .5, .005, 0, ceil - .25, 0, '#7a6a55'); cyl(.13, .1, .16, 0, y0, 0, '#d8c8b0', 12); ball(.2, 0, y0 - .12, 0, c, 1, 1.4, 1); break; }
    case 'vase': cyl(w / 2.5, w / 2, hgt, 0, hgt / 2, 0, c, 18); break;
    case 'blumen': cyl(w / 3, w / 2.5, hgt * .5, 0, hgt * .25, 0, '#dfe7ea', 14, mat('#dfe7ea', { transparent: true, opacity: .6 })); for (let i = 0; i < 5; i++) ball(.05, Math.cos(i) * .06, hgt * .8 + (i % 2) * .05, Math.sin(i) * .06, ['#e3a0a6', '#f1ece1', '#ebb557'][i % 3]); break;
    case 'skulptur': cyl(.12, .14, .08, 0, .04, 0, '#3b3f44'); ball(w / 3, 0, hgt * .55, 0, c, .8, 1.6, .8); break;
    case 'kerzen': for (let i = 0; i < 3; i++) { cyl(.035, .035, .12 + i * .05, -.08 + i * .08, (.12 + i * .05) / 2, 0, '#f6f1e4', 10); ball(.012, -.08 + i * .08, .14 + i * .05, 0, '#ffb347'); } break;
    case 'uhr': { const o = cyl(w / 2, w / 2, .04, 0, wy, -.02, '#f6f5f1', 28); o.rotation.x = Math.PI / 2; B(.01, w * .35, .005, 0, wy + w * .12, -.045, '#16181a'); B(w * .25, .01, .005, w * .1, wy, -.045, '#16181a'); break; }
    case 'bild': B(w, hgt, d, 0, wy, wz, '#3b3f44'); B(w - .06, hgt - .06, .005, 0, wy, -d - .001, c); break;
    case 'galerie': for (const [x, y, bw, bh] of [[-.4, .15, .35, .45], [.05, .2, .45, .35], [.45, -.05, .25, .35], [-.15, -.25, .4, .28]]) { B(bw, bh, .025, x * w / 1.2, wy + y, -.0125, '#2f3234'); B(bw - .05, bh - .05, .004, x * w / 1.2, wy + y, -.027, ['#c7a27a', '#6e8aa0', '#b9ceac', '#d8a0a6'][Math.round((x + 1) * 3) % 4]); } break;
    case 'vorhang': B(w + .3, .03, .03, 0, 2.35, -.06, '#8d9399'); for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) B(.1, hgt - .1, .06, sx * (w / 2 + .1 - i * .09), (hgt - .1) / 2 + .03, -.05 - (i % 2) * .03); break;
    case 'teppich': B(w, Math.max(.008, hgt), d, 0, .04 + hgt / 2, 0, c, finMat('teppich', c)); break;
    case 'teppich_rund': cyl(w / 2, w / 2, Math.max(.008, hgt), 0, .04 + hgt / 2, 0, c, 32, finMat('teppich', c)); break;
    case 'kissen': B(.42, .14, .14, 0, .07, 0); B(.5, .03, .4, 0, .015, 0, '#b5a993'); break;
    case 'schale': cyl(w / 2, w / 3, hgt, 0, hgt / 2, 0, c, 18); for (let i = 0; i < 4; i++) ball(.04, Math.cos(i * 1.6) * .06, hgt + .02, Math.sin(i * 1.6) * .06, ['#e05a3a', '#ebb557', '#7fa35a'][i % 3]); break;
    // Leuchten
    case 'pendel': { const yy = Math.min(ceil, Math.max(1.75, ceil - .9)); B(.006, ceil - yy, .006, 0, (ceil + yy) / 2, 0, '#2f3234'); const o = new THREE.Mesh(new THREE.ConeGeometry(w / 2, hgt, 24, 1, true), mat(c)); o.position.set(0, yy - hgt / 2, 0); g.add(o); ball(.06, 0, yy - hgt + .06, 0, '#fff3c4'); g.children.at(-1).material = glow; break; }
    case 'pendelreihe': { const yy = Math.min(ceil, Math.max(1.6, ceil - 1.0)); for (let i = -1; i <= 1; i++) { const x = i * w / 3; B(.006, ceil - yy, .006, x, (ceil + yy) / 2, 0, '#2f3234'); const o = new THREE.Mesh(new THREE.ConeGeometry(.14, hgt, 20, 1, true), mat(c)); o.position.set(x, yy - hgt / 2, 0); g.add(o); ball(.05, x, yy - hgt + .05, 0, '#fff3c4'); g.children.at(-1).material = glow; } break; }
    case 'krone': { const yy = ceil - .3 - hgt; B(.01, .3, .01, 0, ceil - .15, 0, '#d9c27a'); cyl(.03, .03, hgt, 0, yy + hgt / 2, 0, c); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; B(w / 2, .015, .015, Math.cos(a) * w / 4, yy + .15, Math.sin(a) * w / 4, c).rotation.y = -a; ball(.04, Math.cos(a) * w / 2, yy + .22, Math.sin(a) * w / 2, '#fff3c4'); g.children.at(-1).material = glow; } break; }
    case 'deckenl': cyl(w / 2, w / 2, hgt, 0, ceil - hgt / 2, 0, c, 32, glow); break;
    case 'deckenq': B(w, hgt, d, 0, ceil - hgt / 2, 0, c, glow); break;
    case 'spots': for (let i = 0; i < 4; i++) cyl(.04, .04, .015, -w / 2 + .2 + i * (w - .4) / 3, ceil - .008, 0, c, 12, glow); break;
    case 'schiene': B(w, .04, .04, 0, ceil - .02, 0, c); for (let i = 0; i < 4; i++) { const x = -w / 2 + .3 + i * (w - .6) / 3; const o = cyl(.035, .045, .14, x, ceil - .13, 0, c, 12); o.rotation.z = .4 * (i % 2 ? 1 : -1); } break;
    case 'ledband': B(w, .02, .03, 0, ceil - .05, 0, c, glow); break;
    case 'stehl': cyl(.15, .15, .02, 0, .01, 0, '#2f3234', 18); cyl(.012, .012, hgt - .25, 0, (hgt - .25) / 2, 0, c); { const o = new THREE.Mesh(new THREE.CylinderGeometry(.12, w / 2, .25, 20, 1, true), glow); o.position.y = hgt - .12; g.add(o); } break;
    case 'bogenl': { const x0 = -w / 2 + .18, x1 = w / 2 - .12; B(.35, .06, .35, x0, .03, 0, '#e3ddd3'); const cv = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, .06, 0), new THREE.Vector3(x0, hgt + .25, 0), new THREE.Vector3(x1, hgt - .15, 0)); g.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 24, .012, 6), mat(c, { metalness: .6, roughness: .3 }))); const o = new THREE.Mesh(new THREE.SphereGeometry(.18, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), glow); o.position.set(x1, hgt - .32, 0); g.add(o); break; }
    case 'tischl': { const yb = it.k === 'tischleuchte' || it.k === 'nachttischleuchte' ? 0 : 0; cyl(.06, .07, hgt * .5, 0, yb + hgt * .25, 0, c, 14); const o = new THREE.Mesh(new THREE.CylinderGeometry(w / 3, w / 2, hgt * .45, 18, 1, true), glow); o.position.y = yb + hgt * .75; g.add(o); break; }
    case 'wandl': B(w, hgt, d, 0, wy, wz, c, glow); break;
    default: B(w, hgt, d, 0, hgt / 2, 0);
  }
}
// Stil auf alle Räume, Möbel und Deko anwenden
const UPHOL = new Set(['sofa', 'sessel', 'ecksofa', 'sofa3', 'sofa2', 'schlafsofa', 'ohrensessel', 'loungesessel', 'hocker', 'boxspring', 'kissen']);
const WOOD = new Set(['couchtisch', 'tvmoebel', 'essplatz', 'kommode', 'schreibtisch', 'regal', 'garderobe', 'beistelltisch', 'couchtisch_rund', 'sideboard', 'lowboard', 'buecherregal', 'wandregal', 'esstisch4', 'esstisch6', 'esstisch8', 'esstisch_rund', 'stuhl', 'armlehnstuhl', 'sitzbank', 'anrichte', 'nachttisch', 'schminktisch', 'schuhschrank', 'sitzbank_flur', 'garderobenpaneel', 'bank']);
function applyStyle(key, { rooms = true, furn = true } = {}) {
  const St = STYLES[key]; if (!St) return;
  if (rooms) for (const r of HR()) {
    const wet = r.type !== 'kueche' && WET.has(r.type), shade = SHADES.find(s => s[2] === St.wall);
    r.fin = { wall: { m: St.wallMat?.[r.type] || (wet ? 'latex' : r.type === 'kueche' ? 'latex' : 'farbe'), c: St.wall, code: shade?.[0] || '' }, floor: { m: wet ? St.wet : r.type === 'technik' || r.type === 'garage' || r.type === 'abstell' ? 'estrich' : St.floor }, ceil: { c: St.ceil }, ...(r.type === 'bad' ? { tileH: 1.2, tileC: key === 'modern' || key === 'industrial' ? '#8f8e8a' : '#e8e6e1' } : r.type === 'wc' ? { tileH: 1.2, tileC: '#e8e6e1' } : r.type === 'kueche' ? { tileH: .6, tileC: key === 'landhaus' ? '#d9c8a8' : '#e8e6e1' } : {}) };
  }
  if (furn) for (const it of S.items) { if (UPHOL.has(it.k)) it.c = St.cloth; else if (WOOD.has(it.k)) it.c = St.wood; else if (LIB[it.k]?.g === 'licht' && !LIB[it.k].flush) it.c = St.metal; }
  S.style = key;
}
// Deko des Stils in Wohn- und Schlafräume setzen (je Raum höchstens drei Stücke, keine doppelten)
function decorate(key) {
  const St = STYLES[key]; let n = 0;
  for (const r of HR().filter(q => ['wohnen', 'schlafen', 'kind', 'arbeiten', 'essen'].includes(q.type) && FL().includes(q.f))) {
    const [cx, cz] = roomCenter(r), have = new Set(S.items.filter(i => !i.b && i.f === r.f && roomHas(r, i.x, i.z)).map(i => i.k)), pick = St.deco.filter(k => !have.has(k)).slice(0, r.type === 'wohnen' ? 3 : 2);
    for (const k of pick) { const L = LIB[k]; let x = cx, z = cz;
      if (L.shape === 'pflanze' || L.shape === 'palme' || L.shape === 'vase') { const poly = r.poly || [[r.x, r.z], [r.x + r.w, r.z], [r.x + r.w, r.z + r.d], [r.x, r.z + r.d]], c0 = poly.reduce((m, p) => p[0] + p[1] > m[0] + m[1] ? p : m); x = c0[0] * .8 + cx * .2; z = c0[1] * .8 + cz * .2; }
      else if (L.shape.startsWith('teppich')) { x = cx; z = cz; } else if (L.wall) { z = r.z + r.d; x = cx; }
      const it = newItem(k, r.f, null, x, z, { auto: true }); if (L.wall) snapItem(it, [r]); S.items.push(it); n++; }
  }
  return n;
}
// Kategorie der bisherigen Möbel in der Auswahl
const BASE_CAT = { sofa: 'Wohnen', sessel: 'Wohnen', couchtisch: 'Wohnen', tvmoebel: 'Wohnen', essplatz: 'Essen', bett: 'Schlafen', doppelbett: 'Schlafen', kinderbett: 'Kinder', schrank: 'Schlafen', kommode: 'Schlafen', schreibtisch: 'Arbeiten', regal: 'Wohnen', garderobe: 'Flur', kueche: 'Küche', insel: 'Küche', kuehlschrank: 'Küche', wanne: 'Bad', dusche: 'Bad', wc: 'Bad', waschtisch: 'Bad', waschmaschine: 'Hauswirtschaft', trockner: 'Hauswirtschaft' };
// Oberflächen-Karte eines Raums in der Raumliste
const shadeOpts = (cur) => `<option value="">eigener Farbton</option><optgroup label="RAL">${RAL.map(([c, n, h]) => `<option value="${c}" ${cur === c ? 'selected' : ''}>${c} ${n}</option>`).join('')}</optgroup><optgroup label="NCS">${NCS.map(([c, n, h]) => `<option value="${c}" ${cur === c ? 'selected' : ''}>${c} ${n}</option>`).join('')}</optgroup>`;
function finCard(r) {
  const F = r.fin || {}, W = F.wall || { m: 'farbe', c: '#f3f1ed', code: '' }, sum = r.fin ? [WALLMAT[W.m]?.n + (W.code ? ' ' + W.code : ''), F.floor ? FLOORMAT[F.floor.m].n : null, F.tileH ? `Fliesen bis ${fmt(F.tileH)} m` : null].filter(Boolean).join(' · ') : 'noch nicht festgelegt';
  if (r.id !== ui.sel) return `<p class="note" style="margin:2px 0 0">Oberflächen: ${esc(sum)}</p>`;
  let qty = ''; if (r.fin) { const R = roomSurfaces(r), rows = finishQty(r.fin, { floor: R.floor, ceil: R.floor, perim: R.perim, wallNet: R.wallNet, tile: R.tile, doors: R.doors }); qty = `<p class="note" style="margin:0">Wandfläche netto ${fmt(R.wallNet, 1)} m² · Boden ${fmt(R.floor, 1)} m² · Umfang ${fmt(R.perim, 1)} m</p><table class="tbl"><tbody>${rows.map(q => `<tr><td>${esc(q.n)}</td><td style="text-align:right">${fmt(q.q, q.u === 'l' || q.u === 'Rollen' ? 1 : 1)} ${q.u}</td><td style="text-align:right">${eur(q.q * q.p)}</td></tr>`).join('')}</tbody></table>`; }
  return `<details class="fin" ${ui.finOpen ? 'open' : ''}><summary class="h3" style="cursor:pointer;margin:6px 0">Oberflächen <small>${esc(sum)}</small></summary>
  <div class="g2"><label class="f">Wand<select data-fin="wall.m">${Object.entries(WALLMAT).map(([k, q]) => `<option value="${k}" ${W.m === k ? 'selected' : ''}>${q.n}</option>`).join('')}</select></label>
  <label class="f">Farbton<span style="display:flex;gap:4px"><select data-fin="wall.code" style="flex:1">${shadeOpts(W.code)}</select><input type="color" data-fin="wall.c" value="${W.c}" aria-label="Wandfarbe"></span></label>
  <label class="f">Boden<select data-fin="floor.m"><option value="">wie bisher (nur Raumfarbe)</option>${Object.entries(FLOORMAT).map(([k, q]) => `<option value="${k}" ${F.floor?.m === k ? 'selected' : ''}>${q.n}</option>`).join('')}</select></label>
  <label class="f">Decke<span style="display:flex;gap:4px"><select data-fin="ceil.code" style="flex:1">${shadeOpts(F.ceil?.code)}</select><input type="color" data-fin="ceil.c" value="${F.ceil?.c || '#f6f5f1'}" aria-label="Deckenfarbe"></span></label>
  <label class="f">Fliesenspiegel bis m (0 = keiner)<input type="number" step=".05" min="0" max="3" data-fin="tileH" value="${F.tileH || 0}"></label><label class="f">Fliesenfarbe<input type="color" data-fin="tileC" value="${F.tileC || '#e8e6e1'}"></label></div>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" data-finall>Auf alle Räume dieses Typs übertragen</button>${r.fin ? '<button class="sm" data-finreset>Zurücksetzen</button>' : ''}</div>${qty}</details>`;
}
function bindFinCard(el, r) {
  const d = el.querySelector('details.fin'); if (!d) return; d.ontoggle = () => { ui.finOpen = d.open; };
  el.querySelectorAll('[data-fin]').forEach(inp => inp.addEventListener('change', () => {
    push(); r.fin ||= { wall: { m: 'farbe', c: '#f3f1ed', code: '' } }; r.fin.wall ||= { m: 'farbe', c: '#f3f1ed', code: '' }; const [a, b] = inp.dataset.fin.split('.'), v = inp.value;
    if (a === 'tileH') { const x = clamp(+v || 0, 0, 3); if (x > 0) { r.fin.tileH = x; r.fin.tileC ||= '#e8e6e1'; } else { delete r.fin.tileH; delete r.fin.tileC; } }
    else if (a === 'tileC') r.fin.tileC = v;
    else if (a === 'floor') { if (v) r.fin.floor = { m: v }; else delete r.fin.floor; }
    else if (b === 'code') { const s = SHADES.find(q => q[0] === v); r.fin[a] ||= {}; r.fin[a].code = v; if (s) r.fin[a].c = s[2]; }
    else if (b === 'c') { r.fin[a] ||= {}; r.fin[a].c = v; r.fin[a].code = SHADES.find(q => q[2] === v)?.[0] || ''; }
    else r.fin[a][b] = v;
    commit(true);
  }));
  el.querySelector('[data-finall]')?.addEventListener('click', () => { push(); const src = JSON.stringify(r.fin || null); let n = 0; for (const q of S.rooms.filter(q => q.type === r.type && q !== r && !q.b)) { if (src === 'null') delete q.fin; else q.fin = JSON.parse(src); n++; } commit(); toast(`Oberflächen auf ${n} weitere Räume übertragen.`); });
  el.querySelector('[data-finreset]')?.addEventListener('click', () => { push(); delete r.fin; commit(); });
}
/* ---------- Fassade, Sockel, Fenster und Dacheindeckung (2.2) ---------- */
const FAC0 = { mat: 'putz', col: '#efe9df', upper: null, sockel: 'putz_dunkel', sockelH: .5, win: '#f4f4f2', roll: true, sill: true, roofMat: null };
const FAC = () => ({ ...FAC0, ...(S.facade || {}) });
// Außenumriss eines Geschosses (Hauskoordinaten, gegen den Uhrzeigersinn): freier Grundriss oder Rechteck mit Flügeln
function houseOutline(f) {
  if (isFree()) return footprint(f);
  const h = H(), rects = [[0, 0, h.w, h.d], ...S.wings.filter(q => wingOnFloor(q, f)).map(wingRect)];
  if (rects.length === 1) return [[0, 0], [h.w, 0], [h.w, h.d], [0, h.d]];
  const segs = rects.flatMap(([a, b, c, d]) => [[[a, b], [c, b]], [[c, b], [c, d]], [[c, d], [a, d]], [[a, d], [a, b]]]).map(([a, b]) => ({ a, b }));
  const fs = wallFaces(segs).filter(q => q.area < -.5).sort((x, y) => x.area - y.area); return fs[0] ? [...fs[0].p].reverse() : [[0, 0], [h.w, 0], [h.w, h.d], [0, h.d]];
}
// Außenöffnungen eines Geschosses (ohne Innentüren)
const extOpenings = f => openingsLocal(f).filter(o => !o.door || o.extDoor);
function facadeStrips(f, y0, y1, ring) {
  const P = polyArea(ring) < 0 ? [...ring].reverse() : ring, n = P.length, ops = extOpenings(f), out = [], deco = [];
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], L = V2.dist(a, b); if (L < .05) continue; const u = V2.mul(V2.sub(b, a), 1 / L), nn = [u[1], -u[0]], A = V2.add(a, V2.mul(nn, .012)), cuts = [];
    for (const o of ops) { if (Math.abs(u[0] * o.d[1] - u[1] * o.d[0]) > .25) continue; const v = V2.sub(o.c, a), s = v[0] * u[0] + v[1] * u[1], dd = Math.abs(v[0] * u[1] - v[1] * u[0]); if (dd > .7 || s < -.1 || s > L + .1) continue; const s0 = clamp(s - o.w / 2, 0, L), s1 = clamp(s + o.w / 2, 0, L); if (s1 - s0 > .05) { cuts.push([s0, s1, o]); deco.push({ p: V2.add(A, V2.mul(u, (s0 + s1) / 2)), u, nn, w: s1 - s0, o }); } }
    cuts.sort((x, y) => x[0] - y[0]); let s = 0; const put = (p, q, ya, yb) => { if (q - p > .01 && yb - ya > .01) out.push({ a: V2.add(A, V2.mul(u, p)), b: V2.add(A, V2.mul(u, q)), s0: p, y0: ya, y1: () => yb }); };
    for (const [s0, s1, o] of cuts) { if (s0 > s) put(s, s0, y0, y1); const oy0 = fy(f) + o.sill, oy1 = oy0 + o.h; put(s0, s1, y0, Math.min(y1, oy0)); put(s0, s1, Math.max(y0, oy1), y1); s = Math.max(s, s1); }
    put(s, L, y0, y1);
  }
  return { strips: out, deco };
}
function facadeMat(key, col) { const F = FACADE[key] || FACADE.putz; return finMat(F.pat, col || F.col, F.tile || .3); }
function buildFacade() {
  if (ui.mode !== 'aussen' && ui.mode !== 'begehen' || isCut()) return;
  const h = H(), F = FAC(), fl = FL().filter(f => f >= 0 && !isDG(f)); if (!fl.length) return; const grp = new THREE.Group(); grp.position.set(h.x, 0, h.z);
  const S0 = SOCKEL[F.sockel] || SOCKEL.putz_dunkel, sTop = Math.max(fy(fl[0]) + .05, F.sockelH), winM = mat(F.win), alu = mat('#c8c8c3'), box3 = (w, hh, d, p, y, u, m) => { const o = new THREE.Mesh(boxG, m); o.scale.set(w, hh, d); o.position.set(p[0], y, p[1]); o.rotation.y = -Math.atan2(u[1], u[0]); o.castShadow = true; grp.add(o); };
  fl.forEach((f, i) => {
    const ring = houseOutline(f); if (!ring) return; const ya = i === 0 ? sTop : fy(f), yb = fy(f) + fH(f), { strips, deco } = facadeStrips(f, ya, yb, ring);
    const upper = F.upper && i > 0, m = upper ? facadeMat(F.upper.mat, F.upper.col) : facadeMat(F.mat, F.col);
    if (strips.length) grp.add(new THREE.Mesh(stripGeo(strips), m));
    if (i === 0) { const sk = facadeStrips(f, -.25, sTop, ring); if (sk.strips.length) grp.add(new THREE.Mesh(stripGeo(sk.strips), finMat(S0.pat, S0.col))); }
    for (const { p, u, nn, w, o } of deco) { // Rahmen, Fensterbank, Rollladenkasten
      const y0 = fy(f) + o.sill, y1 = y0 + o.h, c = V2.sub(p, V2.mul(nn, .05));
      box3(w, .06, .07, c, y1 - .03, u, winM); box3(.06, o.h, .07, V2.add(c, V2.mul(u, -w / 2 + .03)), (y0 + y1) / 2, u, winM); box3(.06, o.h, .07, V2.add(c, V2.mul(u, w / 2 - .03)), (y0 + y1) / 2, u, winM);
      if (o.sill > .05) { box3(w, .06, .07, c, y0 + .03, u, winM); if (F.sill) box3(w + .1, .03, .2, V2.add(p, V2.mul(nn, .06)), y0 - .015, u, alu); }
      if (F.roll && !o.garage) box3(w + .04, .2, .14, V2.add(p, V2.mul(nn, .05)), y1 + .1, u, winM);
    }
  });
  add(grp, { facade: 1 });
}
// Dacheindeckung: Textur auf die Dachflächen legen (UV aus den Koordinaten der Fläche)
function applyRoofCover(root) {
  const R = ROOFMAT[FAC().roofMat]; if (!R) return; const m = finMat(R.pat, H().roofColor || R.col, .3);
  root.traverse(o => { if (!o.isMesh || !o.geometry?.attributes.position || o.material?.userData?.keep) return; const c = o.material?.color; if (!c || c.getHexString() !== new THREE.Color(H().roofColor).getHexString()) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.geometry = g; o.material = m; });
}
// Mengen für Fassade, Sockel, Fensterbänke, Rollläden und Dacheindeckung
function facadeQty() {
  const F = FAC(), fl = FL().filter(f => f >= 0 && !isDG(f)), rows = []; let area = 0, up = 0, sockel = 0, nWin = 0, nRoll = 0, sillLen = 0;
  fl.forEach((f, i) => { const ring = houseOutline(f); if (!ring) return; const per = ring.reduce((s, q, k) => s + V2.dist(q, ring[(k + 1) % ring.length]), 0), hh = fH(f) - (i === 0 ? Math.max(0, F.sockelH - fy(f)) : 0), ops = extOpenings(f), opA = ops.reduce((s, o) => s + o.w * o.h, 0), net = Math.max(0, per * hh - opA);
    if (F.upper && i > 0) up += net; else area += net; if (i === 0) sockel = per * (F.sockelH + .25); nWin += ops.filter(o => o.sill > .05).length; nRoll += ops.filter(o => !o.garage).length; sillLen += ops.filter(o => o.sill > .05).reduce((s, o) => s + o.w + .1, 0); });
  const Fm = FACADE[F.mat] || FACADE.putz; rows.push({ n: Fm.n + (F.upper ? ' (Erdgeschoss)' : ''), q: area, u: 'm²', p: Fm.price });
  if (F.upper) { const U = FACADE[F.upper.mat] || FACADE.putz; rows.push({ n: U.n + ' (Obergeschosse)', q: up, u: 'm²', p: U.price }); }
  const So = SOCKEL[F.sockel] || SOCKEL.putz_dunkel; rows.push({ n: So.n, q: sockel, u: 'm²', p: So.price });
  if (F.sill) rows.push({ n: 'Fensterbänke außen (Alu)', q: sillLen, u: 'm', p: 45 });
  if (F.roll) rows.push({ n: 'Rollläden mit Kasten', q: nRoll, u: 'Stück', p: 480 });
  const R = ROOFMAT[F.roofMat]; if (R) { const p = houseRoof(), b = polyBox(roofFootprint() || [[0, 0], [1, 1]]), A = (b[2] - b[0] + 2 * OV) * (b[3] - b[1] + 2 * OV) / Math.cos((H().roof === 'flach' ? 0 : H().pitch) * RAD); rows.push({ n: R.n, q: A, u: 'm²', p: R.price }); void p; }
  return { rows, total: rows.reduce((s, r) => s + r.q * r.p, 0), nWin };
}
// Seitenleiste: Fassade und Dacheindeckung
function facadeCard() {
  const F = FAC(), o = (list, v) => list.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join(''), q = facadeQty();
  return `<details class="fac" ${ui.facOpen ? 'open' : ''}><summary class="h3" style="cursor:pointer">Fassade und Dacheindeckung</summary>
  <div class="g2"><label class="f">Fassade<select data-fac="mat">${o(Object.entries(FACADE).map(([k, v]) => [k, v.n]), F.mat)}</select></label><label class="f">Farbe<span style="display:flex;gap:4px"><select data-fac="shade" style="flex:1">${shadeOpts(SHADES.find(s => s[2] === F.col)?.[0] || '')}</select><input type="color" data-fac="col" value="${F.col}" aria-label="Fassadenfarbe"></span></label></div>
  <label class="ck"><input type="checkbox" data-fac="upperOn" ${F.upper ? 'checked' : ''}> Obergeschosse anders (z. B. Holz über Putz)</label>
  ${F.upper ? `<div class="g2"><label class="f">Obergeschosse<select data-fac="upper.mat">${o(Object.entries(FACADE).map(([k, v]) => [k, v.n]), F.upper.mat)}</select></label><label class="f">Farbe<input type="color" data-fac="upper.col" value="${F.upper.col}"></label></div>` : ''}
  <div class="g2"><label class="f">Sockel<select data-fac="sockel">${o(Object.entries(SOCKEL).map(([k, v]) => [k, v.n]), F.sockel)}</select></label><label class="f">Sockelhöhe m<input type="number" step=".05" min="0" max="1.5" data-fac="sockelH" value="${F.sockelH}"></label>
  <label class="f">Fenster und Türen<select data-fac="win">${o(WINCOL, F.win)}</select></label><label class="f">Dacheindeckung<select data-fac="roofMat"><option value="">nur Farbe</option>${o(Object.entries(ROOFMAT).map(([k, v]) => [k, v.n]), F.roofMat)}</select></label></div>
  <label class="ck"><input type="checkbox" data-fac="roll" ${F.roll ? 'checked' : ''}> Rollläden mit Kasten</label> <label class="ck"><input type="checkbox" data-fac="sill" ${F.sill ? 'checked' : ''}> Fensterbänke außen</label>
  <table class="tbl"><tbody>${q.rows.map(r => `<tr><td>${esc(r.n)}</td><td style="text-align:right">${fmt(r.q, r.u === 'Stück' ? 0 : 1)} ${r.u}</td><td style="text-align:right">${eur(r.q * r.p)}</td></tr>`).join('')}</tbody></table>
  <p class="note" style="margin:0">Richtpreise eingebaut. Fassade und Dach stecken in den Baukosten je m² schon mit einem Standard drin; nur Rollläden und Anbauten kommen in der Kostenschätzung dazu. Balkon, Terrassendach, Wintergarten, Vordach und Markise findest du unter Außenanlagen → Anbauten am Haus.</p></details>`;
}
function bindFacadeCard() {
  const d = $('details.fac'); if (!d) return; d.ontoggle = () => { ui.facOpen = d.open; };
  d.querySelectorAll('[data-fac]').forEach(inp => inp.addEventListener('change', () => {
    push(); const F = S.facade = { ...FAC() }, k = inp.dataset.fac, v = inp.type === 'checkbox' ? inp.checked : inp.value;
    if (k === 'mat') { F.mat = v; F.col = FACADE[v].col; } else if (k === 'shade') { const s = SHADES.find(q => q[0] === v); if (s) F.col = s[2]; }
    else if (k === 'upperOn') F.upper = v ? { mat: 'holz_v', col: FACADE.holz_v.col } : null;
    else if (k === 'upper.mat') F.upper = { mat: v, col: FACADE[v].col }; else if (k === 'upper.col') F.upper = { ...F.upper, col: v };
    else if (k === 'sockelH') F.sockelH = clamp(+v || 0, 0, 1.5);
    else if (k === 'roofMat') { F.roofMat = v || null; if (v) H().roofColor = ROOFMAT[v].col; }
    else F[k] = v;
    if (['mat', 'shade', 'col', 'upperOn', 'upper.mat', 'upper.col'].includes(k)) H().color = F.upper ? F.upper.col : F.col; // Giebel und Gauben passend
    commit();
  }));
}
/* ---------- Umbau: Bestand, Neu und Abbruch ---------- */
// Bauteile mit ph: 'b' sind Bestand, ohne ph neu. Abgebrochene Bauteile liegen in S.umbau.ab und fehlen im geplanten Zustand.
const UM_KINDS = ['walls', 'ops', 'objects', 'wings', 'fences'];
const UM_N = { walls: 'Wand', ops: 'Öffnung', objects: 'Objekt', wings: 'Anbau', fences: 'Zaun' };
const UM_COL = { bestand: '#8a8f96', neu: '#d62828', abbruch: '#e6b800' };
const UM_VIEWS = [['nach', 'Geplant'], ['beide', 'Bestand · Neu · Abbruch'], ['vor', 'Vorher']];
const umbauOn = () => !!S.umbau?.on;
const umAb = () => { const a = S.umbau.ab ||= {}; for (const k of AB_KEYS) a[k] ||= []; return a; };
const umView = () => umbauOn() ? (ui.umv || 'beide') : 'nach';
const isBest = q => q?.ph === 'b';
const umState = q => !umbauOn() ? 'neu' : isBest(q) ? 'bestand' : 'neu';
let umSwapping = false;

// Zustand vorübergehend umstellen: 'vor' = Bestand samt Abbruch, ohne Neues; 'bestand' = nur Bestand, der bleibt
function umSwap(kind, fn) {
  const keys = [...AB_KEYS], keep = Object.fromEntries(keys.map(k => [k, S[k]])), A = umAb();
  for (const k of keys) if (Array.isArray(S[k])) S[k] = S[k].filter(isBest).concat(kind === 'vor' ? A[k] : []);
  umSwapping = true;
  try { return fn(); } finally { umSwapping = false; Object.assign(S, keep); }
}

function startUmbau() {
  ask('Umbau planen', `<p>Alles, was jetzt im Projekt steht, wird als <b>Bestand</b> festgehalten. Was du danach zeichnest oder setzt, gilt als <b>neu</b>.</p>
    <p>Bestehende Wände, Fenster, Anbauten und Objekte kannst du einzeln als <b>Abbruch</b> markieren. Pläne zeigen den Bestand grau, Neues rot und Abbruch gelb. Die Kosten zählen nur Neues, Abbrüche und Durchbrüche.</p>`,
  [['Abbrechen', ''], ['Bestand festhalten', 'ok', 1]]).then(r => {
    if (r?.v !== 'ok') return; push(); ensureOps();
    for (const k of AB_KEYS) for (const q of S[k] || []) q.ph = 'b';
    S.umbau = { on: true, date: new Date().toISOString().slice(0, 10), ab: Object.fromEntries(AB_KEYS.map(k => [k, []])) };
    ui.umv = 'beide'; commit(); toast('Bestand festgehalten – alles Neue wird rot markiert.');
  });
}
function endUmbau() {
  const A = umAb(), n = UM_KINDS.reduce((a, k) => a + A[k].length, 0);
  ask('Umbau abschließen', `<p>Der geplante Zustand wird zum neuen Bestand. ${n ? `<b>${n} Abbruch-Bauteile</b> werden endgültig entfernt.` : ''} Die Kennzeichnung verschwindet aus Plänen und Kosten.</p>`,
  [['Abbrechen', ''], ['Abschließen', 'ok', 1]]).then(r => {
    if (r?.v !== 'ok') return; push();
    for (const k of AB_KEYS) for (const q of S[k] || []) delete q.ph;
    delete S.umbau; ui.umv = 'nach'; commit(); toast('Umbau abgeschlossen.');
  });
}

// Bauteil umstufen: 'bestand', 'neu' oder 'abbruch'
function setPhase(kind, id, st) {
  if (!umbauOn() || !UM_KINDS.includes(kind)) return; const A = umAb(), L = S[kind] || [], q = L.find(x => x.id === id);
  if (st === 'zurueck') { const i = A[kind].findIndex(x => x.id === id); if (i < 0) return; push(); const [x] = A[kind].splice(i, 1); (S[kind] ||= []).push(x); umCarry(A, S, kind, id);
    if (kind === 'walls') { if (A.rooms.length) { S.rooms.push(...A.rooms.filter(r => !r.b)); A.rooms = A.rooms.filter(r => r.b); } for (const r of S.rooms) if (r.nm0) { r.name = r.nm0; delete r.nm0; } normalizeFree(); umMergeRooms(A); } commit(); return; }
  if (!q) return; push();
  if (st === 'bestand') q.ph = 'b'; else if (st === 'neu') delete q.ph;
  else if (st === 'abbruch') {
    if (!isBest(q)) { S[kind] = L.filter(x => x !== q); umCarryDrop(kind, id); toast('Neues Bauteil gelöscht – Abbruch gibt es nur für Bestand.'); }
    else { S[kind] = L.filter(x => x !== q); A[kind].push(q); umCarry(S, A, kind, id); }
    ui.selWall = ui.selWall === id ? null : ui.selWall; ui.selOp = ui.selOp === id ? null : ui.selOp; ui.selObj = ui.selObj === id ? null : ui.selObj;
    if (kind === 'walls') { normalizeFree(); umMergeRooms(A); }
  }
  commit();
}
// nach Wandabbruch fallen Räume zusammen: einen behalten (Namen zusammengefasst), die anderen bis zur Wiederherstellung beiseitelegen
function umMergeRooms(A) {
  if (!isFree()) return; const seen = new Map();
  for (const r of HR().filter(q => q.poly)) {
    const k = r.f + '|' + polyArea(r.poly).toFixed(2) + '|' + polyCentroid(r.poly).map(v => v.toFixed(2)).join(); const keep = seen.get(k);
    if (!keep) { seen.set(k, r); continue; }
    keep.nm0 ??= keep.name; keep.name = (keep.name + ' + ' + r.name).slice(0, 60); S.rooms = S.rooms.filter(q => q !== r); A.rooms.push(r);
  }
}
// abhängige Teile mitnehmen: Öffnungen einer Wand, Räume und Einrichtung eines Nebengebäudes
function umCarry(from, to, kind, id) {
  const mv = (k, pred) => { const src = kind === k ? null : from[k]; if (!src) return; const sel = src.filter(pred); if (!sel.length) return; if (from === S) S[k] = S[k].filter(x => !pred(x)); else from[k] = from[k].filter(x => !pred(x)); (to[k] ||= []).push(...sel); };
  if (kind === 'walls') mv('ops', o => o.wall === id);
  if (kind === 'objects') { mv('rooms', r => r.b === id); mv('items', i => i.b === id); }
}
function umCarryDrop(kind, id) {
  if (kind === 'walls' && S.ops) S.ops = S.ops.filter(o => o.wall !== id);
  if (kind === 'objects') { S.rooms = S.rooms.filter(r => r.b !== id); S.items = S.items.filter(i => i.b !== id); }
}

// Knöpfe für die Karten der Bauteile
function phaseBtns(kind, q) {
  if (!umbauOn() || !q) return '';
  const st = umState(q), B = (v, l) => `<button class="sm ph ${st === v ? 'on' : ''}" data-ph="${kind}|${esc(q.id)}|${v}" style="--phc:${UM_COL[v]}">${l}</button>`;
  return `<div class="phrow"><span>Umbau</span>${B('bestand', 'Bestand')}${B('neu', 'Neu')}${B('abbruch', 'Abbruch')}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-ph]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const [k, id, st] = b.dataset.ph.split('|'); setPhase(k, id, st); }, true);

/* --- Geometrie für Pläne und 3D --- */
const umWallOf = id => S.walls.find(w => w.id === id) || S.umbau?.ab?.walls?.find(w => w.id === id);
// Öffnung als Rechteck im Grundriss (Weltkoordinaten) und Mittelpunkt mit Richtung
function umOpGeo(o) {
  const h = H();
  if (o.wall) { const w = umWallOf(o.wall); if (!w) return null; const P = wallPath(w), m = pathAt(P, o.pos), n = [-m.d[1], m.d[0]], t = w.t / 2 + .03;
    const c = [h.x + m.p[0], h.z + m.p[1]], d = m.d, a = V2.sub(c, V2.mul(d, o.w / 2)), b = V2.add(c, V2.mul(d, o.w / 2));
    return { c, d, t: w.t, poly: [V2.add(a, V2.mul(n, t)), V2.add(b, V2.mul(n, t)), V2.sub(b, V2.mul(n, t)), V2.sub(a, V2.mul(n, t))], wall: w }; }
  const s = o.side, X = h.x, Z = h.z, p0 = o.pos - o.w / 2, p1 = o.pos + o.w / 2, e = .03;
  const r = s === 'front' ? [X + p0, Z - e, X + p1, Z + T + e] : s === 'back' ? [X + p0, Z + h.d - T - e, X + p1, Z + h.d + e] : s === 'left' ? [X - e, Z + p0, X + T + e, Z + p1] : [X + h.w - T - e, Z + p0, X + h.w + e, Z + p1];
  return { c: [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], d: s === 'front' || s === 'back' ? [1, 0] : [0, 1], t: T, poly: [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]] };
}
const umWallQuads = w => { const h = H(), P = wallPath(w), t = w.t / 2, out = [];
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = V2.dist(a, b); if (L < .01) continue; const d = V2.mul(V2.sub(b, a), 1 / L), n = [-d[1], d[0]];
    out.push([V2.add(a, V2.mul(n, t)), V2.add(b, V2.mul(n, t)), V2.sub(b, V2.mul(n, t)), V2.sub(a, V2.mul(n, t))].map(p => [h.x + p[0], h.z + p[1]])); }
  return out; };
const umWingPoly = q => { const h = H(), [a, b, c, d] = wingRect(q); return [[h.x + a, h.z + b], [h.x + c, h.z + b], [h.x + c, h.z + d], [h.x + a, h.z + d]]; };
const umObjPoly = o => o.poly ? o.poly : o.shape === 'oval' ? ovalP(o, 28) : corners(o);
// ist eine neue Öffnung ein Durchbruch in eine bestehende Wand?
const umDurch = o => !isBest(o) && (o.wall ? isBest(S.walls.find(w => w.id === o.wall)) : true);

// Planzeichen: f = Geschoss oder 'site' für den Lageplan
function umbauPrims(f) {
  if (!umbauOn()) return []; const out = [], A = umAb(), pl = (L, p) => out.push({ L, t: 'pl', p, c: 1 });
  const showAb = true;
  if (f === 'site') {
    for (const o of S.objects) if (!isBest(o) && !KINDS[o.k].plant && KINDS[o.k].g !== 'pflanze') pl('UMBAU_NEU_K', umObjPoly(o));
    if (!isFree()) for (const q of S.wings) if (!isBest(q)) pl('UMBAU_NEU_K', umWingPoly(q));
    if (showAb) { for (const o of A.objects) pl('UMBAU_ABBRUCH_K', umObjPoly(o)); if (!isFree()) for (const q of A.wings) pl('UMBAU_ABBRUCH_K', umWingPoly(q));
      for (const z of A.fences) if (z.pts.length > 1) out.push({ L: 'UMBAU_ABBRUCH_K', t: 'pl', p: z.closed ? [...z.pts, z.pts[0]] : z.pts }); }
    for (const z of S.fences) if (!isBest(z) && z.pts.length > 1) out.push({ L: 'UMBAU_NEU_K', t: 'pl', p: z.closed ? [...z.pts, z.pts[0]] : z.pts });
  } else {
    for (const w of S.walls) if (w.f === f && !isBest(w)) umWallQuads(w).forEach(p => pl('UMBAU_NEU', p));
    if (!isFree()) for (const q of S.wings) if (!isBest(q) && wingOnFloor(q, f)) pl('UMBAU_NEU_K', umWingPoly(q));
    for (const o of S.ops || []) if (o.f === f && umDurch(o)) { const g = umOpGeo(o); if (g) pl('UMBAU_NEU', g.poly); }
    if (showAb) {
      for (const w of A.walls) if (w.f === f) umWallQuads(w).forEach(p => pl('UMBAU_ABBRUCH', p));
      if (!isFree()) for (const q of A.wings) if (wingOnFloor(q, f)) pl('UMBAU_ABBRUCH_K', umWingPoly(q));
      for (const o of A.ops) if (o.f === f && !A.walls.some(w => w.id === o.wall)) { const g = umOpGeo(o); if (g) pl('UMBAU_ABBRUCH', g.poly); }
    }
  }
  if (out.length || f === 'site') out.push({ L: 'TEXT', t: 'tx', x: H().x, y: H().z - 2.6, s: 'Umbau: Bestand schwarz · Neu rot · Abbruch gelb', h: .3, a: 'l' });
  return out;
}

// 3D: durchscheinende Körper über neuen (rot) und abzubrechenden (gelb) Bauteilen
function buildUmbau() {
  if (!umbauOn() || umView() !== 'beide') return; const A = umAb(), h = H();
  const ghost = (col, op, L, Hh, D, x, y, z, ang, f) => { const m = new THREE.Mesh(boxG, mat(col, { transparent: true, opacity: op, depthWrite: false })); m.scale.set(L, Hh, D); m.position.set(x, y, z); m.rotation.y = ang || 0; m.renderOrder = 3; add(m, { deco: 1, umbau: 1, ...(f !== undefined ? { f } : {}) }); };
  const wallG = (w, col, op, grow) => { const P = wallPath(w), y0 = fy(w.f), Hh = fH(w.f);
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = V2.dist(a, b); if (L < .01) continue; ghost(col, op, L + grow, Hh + grow, w.t + grow, h.x + (a[0] + b[0]) / 2, y0 + Hh / 2, h.z + (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), w.f); } };
  const opG = (o, col, op) => { const g = umOpGeo(o); if (!g) return; ghost(col, op, o.w, o.h, g.t + .08, g.c[0], fy(o.f) + (o.sill || 0) + o.h / 2, g.c[1], -Math.atan2(g.d[1], g.d[0]), o.f); };
  const objG = (o, col, op, grow) => { const K = KINDS[o.k], Hh = K.g === 'flaeche' ? .06 : Math.max(.1, o.h || (K.g === 'bau' ? 2.6 : .4)), y = tY(o.x, o.z);
    if (o.poly) { const b = polyBox(o.poly); ghost(col, op, b[2] - b[0] + grow, Hh + grow, b[3] - b[1] + grow, (b[0] + b[2]) / 2, y + Hh / 2, (b[1] + b[3]) / 2); return; }
    ghost(col, op, o.w + grow, Hh + (K.g === 'bau' ? .8 : 0) + grow, o.d + grow, o.x, y + (Hh + (K.g === 'bau' ? .8 : 0)) / 2, o.z, -o.rot * RAD); };
  const wingG = (q, col, op, grow) => { const [a, b, c, d] = wingRect(q), Hh = q.floors * h.fh; ghost(col, op, c - a + grow, Hh + grow, d - b + grow, h.x + (a + c) / 2, fy(0) + Hh / 2, h.z + (b + d) / 2, 0, 0); };
  const wings = isFree() ? [] : S.wings, abW = isFree() ? [] : A.wings;
  for (const w of S.walls) if (!isBest(w)) wallG(w, UM_COL.neu, .32, .03);
  for (const q of wings) if (!isBest(q)) wingG(q, UM_COL.neu, .22, .05);
  for (const o of S.ops || []) if (umDurch(o)) opG(o, UM_COL.neu, .45);
  for (const o of S.objects) if (!isBest(o) && ['bau', 'anbau', 'wasser', 'flaeche', 'garten'].includes(KINDS[o.k].g)) objG(o, UM_COL.neu, .28, .05);
  for (const w of A.walls) wallG(w, UM_COL.abbruch, .65, 0);
  for (const q of abW) wingG(q, UM_COL.abbruch, .4, 0);
  for (const o of A.ops) if (!A.walls.some(w => w.id === o.wall)) opG(o, UM_COL.abbruch, .6);
  for (const o of A.objects) objG(o, UM_COL.abbruch, .45, 0);
}

/* --- Mengen und Kosten --- */
function umbauMeasures() {
  const A = umAb(), M = {}, add = (k, v) => { if (v > 0) M[k] = (M[k] || 0) + v; };
  add('abbruch_wand', A.walls.reduce((a, w) => a + pathLen(wallPath(w)) * fH(w.f), 0));
  add('zumauern', A.ops.filter(o => !A.walls.some(w => w.id === o.wall)).length);
  add('durchbruch', (S.ops || []).filter(umDurch).length);
  add('abbruch_bau', A.objects.filter(o => ['bau', 'anbau'].includes(KINDS[o.k].g)).reduce((a, o) => a + (o.poly ? objArea(o) : o.w * o.d), 0) + A.wings.reduce((a, q) => a + q.w * q.d * q.floors, 0));
  add('abbruch_teil', A.objects.filter(o => !['bau', 'anbau'].includes(KINDS[o.k].g)).length + A.fences.length);
  return M;
}
// Neues = geplanter Zustand minus Bestand, der bleibt; dazu Abbruch und Durchbrüche
function costMeasuresU() {
  const M1 = costMeasures(); if (!umbauOn()) return M1;
  const keepM = model; let M0;
  try { M0 = umSwap('bestand', () => { model = compute(); return costMeasures(); }); } finally { model = keepM; }
  const M = {}; for (const [k, v] of Object.entries(M1)) { const d = v - (M0[k] || 0); if (d > 1e-6) M[k] = d; }
  return Object.assign(M, umbauMeasures());
}

/* --- Seitenleiste --- */
function renderUmbau() {
  const el = $('#pUmbau'); if (!el) return;
  if (!umbauOn()) {
    el.innerHTML = `<p class="note" style="margin-top:0">Für Anbau, Aufstockung oder Umbau an einem bestehenden Haus: den heutigen Stand als Bestand festhalten und dann planen, was neu kommt und was wegfällt.</p>
      <button class="sm" id="umStart">Umbau planen – heutigen Stand als Bestand festhalten</button>`;
    $('#umStart').onclick = startUmbau; return;
  }
  const A = umAb(), v = umView(), cnt = k => [(S[k] || []).filter(isBest).length, (S[k] || []).filter(q => !isBest(q)).length, A[k].length];
  const rows = UM_KINDS.map(k => [k, ...cnt(k)]).filter(r => r[1] + r[2] + r[3]);
  const nm = (k, q) => k === 'walls' ? `${WALLK[q.k]?.n || 'Wand'} ${fname(q.f)}, ${fmt(pathLen(wallPath(q)))} m` : k === 'ops' ? `${OPKINDS[q.k]?.n || 'Öffnung'} ${fname(q.f)}, ${fmt(q.w)} m` : k === 'objects' ? q.name : k === 'wings' ? q.name : FENCES[q.t]?.n || 'Zaun';
  const abl = UM_KINDS.flatMap(k => A[k].filter(q => k !== 'ops' || !A.walls.some(w => w.id === q.wall)).map(q => `<div class="umab"><span style="flex:1">${esc(nm(k, q))}</span><button class="sm" data-ph="${k}|${esc(q.id)}|zurueck">Wiederherstellen</button></div>`)).join('');
  const um = umbauMeasures(), M = costMeasuresU(), cs = costs(S, M), umRows = cs.rows.filter(r => r.g === 'Umbau');
  el.innerHTML = `<div class="umleg"><span style="--c:${UM_COL.bestand}">Bestand</span><span style="--c:${UM_COL.neu}">Neu</span><span style="--c:${UM_COL.abbruch}">Abbruch</span></div>
    <div class="seg" role="group" aria-label="Ansicht">${UM_VIEWS.map(([k, l]) => `<button class="sm ${v === k ? 'on' : ''}" data-umv="${k}">${l}</button>`).join('')}</div>
    <p class="note">Bestand seit ${S.umbau.date ? new Date(S.umbau.date).toLocaleDateString('de-DE') : '–'}. Bauteil anklicken und in seiner Karte als Bestand, Neu oder Abbruch einstufen. Neu Gezeichnetes ist automatisch neu.${ui.umv === 'vor' ? ' <b>In „Vorher“ nur ansehen, nicht zeichnen.</b>' : ''}</p>
    ${rows.length ? `<table class="qty"><tr><th></th><th style="text-align:right">Bestand</th><th style="text-align:right">Neu</th><th style="text-align:right">Abbruch</th></tr>${rows.map(([k, b, n, a]) => `<tr><td>${UM_N[k]}</td><td style="text-align:right">${b}</td><td style="text-align:right">${n}</td><td style="text-align:right">${a}</td></tr>`).join('')}</table>` : ''}
    ${abl ? `<div class="h3">Abbruch</div>${abl}` : ''}
    ${umRows.length ? `<div class="h3">Umbauarbeiten</div><table class="qty">${umRows.map(r => `<tr><td>${esc(r.n)}</td><td style="text-align:right">${fmt(r.q, r.u === 'Stück' ? 0 : 1)} ${r.u}</td><td style="text-align:right">${eur(r.sum)}</td></tr>`).join('')}</table>` : ''}
    <p class="note">Geschätzte Kosten nur für Neues und Umbauarbeiten: <b>${eur(cs.total)}</b> (Details unter „Kosten“). ${um.durchbruch ? 'Wanddurchbrüche in tragenden Wänden brauchen eine Statik.' : ''}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" id="umEnd">Umbau abschließen</button></div>`;
  el.querySelectorAll('[data-umv]').forEach(b => b.onclick = () => { ui.umv = b.dataset.umv; saveUi(); renderUmbau(); build(); });
  $('#umEnd').onclick = endUmbau;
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
  select: 'Raum, Möbel oder Steckdose ziehen: verschieben · Rand rechts/hinten: Raumgröße · R: drehen · Entf: löschen',
  siteselect: 'Ziehen: Haus, Gebäude, Fläche oder Zaun verschieben · Kante rechts/hinten: Größe · R: drehen · Entf: löschen',
  fence: 'Punkte anklicken · Doppelklick oder Enter: fertig · Klick auf ersten Punkt: geschlossen · Esc: abbrechen',
  gate: 'Auf einen Zaun klicken, um dort ein Tor zu setzen',
  draw: 'Rechteck über den Plan ziehen: neuer Raum',
  sitedraw: 'Rechteck ziehen: Hausumriss festlegen',
  move: 'Unterlage ziehen, bis sie zum Haus passt · Drehung in der Seitenleiste',
  calib: 'Zwei Punkte mit bekanntem Abstand anklicken, z. B. Enden einer Maßkette',
  opening: 'Auf eine Außenwand klicken: Fenster oder Tür setzen · vorhandene ziehen: verschieben · Entf: löschen',
  place: 'In den Grundriss klicken, um das Element zu setzen · Esc: fertig · Steckdosen und Schalter rasten an der Wand ein',
  area: 'Ecken der Gartenfläche anklicken · Klick auf den ersten Punkt oder Doppelklick beendet sie · Belag in der Seitenleiste unter Außenanlagen',
  wall: 'Punkte anklicken: Wandzug · Enden rasten ein, Winkel in 15°-Schritten · L: Länge eingeben · Doppelklick oder Enter: fertig · Klick auf ersten Punkt: geschlossen · Esc: abbrechen',
  arc: 'Drei Klicks: Anfang, Ende, dann einen Punkt auf dem Bogen',
  roomfind: 'In eine von Wänden umschlossene Fläche klicken: Raum anlegen',
  asbuilt: 'Verlauf der verlegten Leitung anklicken · Doppelklick oder Enter: fertig · danach Tiefe und Datum eintragen'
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
  const w = view.clientWidth, h = view.clientHeight; if (!w || !h || !S) return; // vor dem Laden des Projekts noch nichts zu tun
  renderer.setSize(w, h); lab.setSize(w, h); pcam.aspect = w / h; pcam.updateProjectionMatrix(); invalidate();
  const hh = H(), P = S.plot, a = w / h;
  const b = !ui.site && curBld();
  const hb = houseBox(), sz = ui.site ? Math.max(P.w, P.d + 9) / 2 + 2 : b ? Math.max(b.w, b.d) / 2 + 1.5 : Math.max(hb[2] - hb[0], hb[3] - hb[1]) / 2 + 1.5;
  let hw = sz * a, hv = sz; if (a < 1) { hw = sz; hv = sz / a; }
  Object.assign(ocam, { left: -hw, right: hw, top: hv, bottom: -hv }); ocam.updateProjectionMatrix();
  const cx = ui.site ? P.w / 2 : b ? b.x : hh.x + (hb[0] + hb[2]) / 2, cz = ui.site ? (P.d - 9) / 2 : b ? b.z : hh.z + (hb[1] + hb[3]) / 2, y = ui.site ? 0 : fy(ui.f);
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
    const wd = draft.kind === 'wall' || draft.kind === 'arc', dy = wd ? y + .3 : .25;
    let pts = [...draft.pts, ...(hover ? [hover] : [])];
    if (draft.kind === 'arc' && pts.length === 3) pts = wallPath({ a: pts[0], b: pts[1], m: pts[2] });
    if (pts.length > 1) fx.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], dy, p[1]))), new THREE.LineBasicMaterial({ color: '#ff5a1f', depthTest: false })));
    draft.pts.forEach((p, i) => { const m = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: i ? '#ff5a1f' : '#ffffff', depthTest: false })); m.position.set(p[0], dy, p[1]); m.scale.setScalar(.18); fx.add(m); });
    if (draft.kind === 'wall' && hover && draft.pts.length) { const p = draft.pts.at(-1); $('#hint').textContent = `Länge ${fmt(Math.hypot(hover[0] - p[0], hover[1] - p[1]))} m · Richtung ${Math.round(((Math.atan2(hover[1] - p[1], hover[0] - p[0]) * 180 / Math.PI) + 360) % 360)}° · L: Maß eingeben · Doppelklick oder Enter: fertig · Shift: ohne Winkelraster`; }
  }
}
// Bearbeitungsraum im Grundriss: Haupthaus (Geschoss ui.f) oder ein Nebengebäude mit Räumen
function space() {
  const o = curBld();
  if (o) { const bf = Math.min(ui.f || 0, (o.floors || 1) - 1); return { b: o.id, f: Math.max(0, bf), w: o.w, d: o.d, toL: (X, Z) => { const [lx, lz] = w2o(o, X, Z); return [lx + o.w / 2, lz + o.d / 2]; }, rooms: () => S.rooms.filter(r => r.b === o.id && (r.f || 0) === Math.max(0, bf)) }; }
  const h = H(), bb = houseBox(); return { b: null, f: ui.f, w: h.w, d: h.d, x0: bb[0], z0: bb[1], x1: bb[2], z1: bb[3], toL: (X, Z) => [X - h.x, Z - h.z], rooms: () => HR().filter(r => r.f === ui.f) };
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
  const pts = draft.pts.filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .05), kind = draft.kind;
  draft = null; hover = null; drawFx();
  if (kind === 'asbuilt') return finishAsbuilt(pts);
  if (kind === 'area') return finishArea(pts);
  if (pts.length < 2) return;
  push(); const f = newFence(pts, ui.fenceType || 'doppelstab', { closed: closed && pts.length > 2 }); S.fences.push(f); ui.selObj = f.id; ui.tool = 'select';
  commit(); toast(`Zaun mit ${fmt(fenceLength(f), 1)} m angelegt.`);
}
async function finishAsbuilt(pts) {
  if (!pts.length) return;
  const r = await ask('Verlegte Leitung einmessen', `<div class="g2"><label class="f">Leitung<select name="m">${Object.entries(MED).map(([k, m]) => `<option value="${k}">${m.n}</option>`).join('')}</select></label><label class="f">Bezeichnung<input name="n" placeholder="z. B. Hausanschluss Wasser" autofocus></label>
    <label class="f">Tiefe unter Gelände (m)<input name="t" type="number" step="0.05" min="0" max="8" value="0.8"></label><label class="f">Datum<input name="dt" type="date" value="${today()}"></label></div>
    <label class="f">Notiz<textarea name="nt" rows="2" placeholder="Material, Schutzrohr, Warnband, Besonderheiten"></textarea></label><p class="note" style="margin:0">${pts.length} Punkt${pts.length > 1 ? 'e' : ''}, ${fmt(polyLen(pts), 1)} m. Fotos ordnest du danach unter „Pläne und Fotos“ zu.</p>`, [['Abbrechen', ''], ['Übernehmen', 'ok', 1]]);
  if (!r) return;
  push(); const a = { id: uid('b'), m: r.m, name: (r.n || '').trim() || MED[r.m].n, date: r.dt || '', depth: clamp(parseFloat(String(r.t).replace(',', '.')) || 0, 0, 8), note: r.nt || '', pts };
  S.asbuilt.push(a); ui.selAsb = a.id; ui.tool = 'select'; commit(); $('#dAsb').open = true; toast('Bestandsleitung gespeichert.');
}
async function addGateAt(g) {
  let best = null; for (const f of S.fences) { const ht = fenceHit(f, g.x, g.z); if (ht && (!best || ht.d < best.d)) best = { ...ht, f }; }
  if (!best || best.d > .8) return toast('Dort ist kein Zaun – bitte näher an den Zaun klicken.');
  const r = await ask('Tor setzen', `${Object.entries(GATES).map(([k, [n, w]], i) => `<label class="opt"><input type="radio" name="k" value="${k}" ${i ? '' : 'checked'}><span><b>${n}</b> · ${fmt(w)} m</span></label>`).join('')}<label class="f">Breite in m (leer = Standard)<input name="w" type="number" step="0.1" min="0.6" max="8"></label>`, [['Abbrechen', ''], ['Tor setzen', 'ok', 1]]);
  if (!r) return;
  const w = parseFloat(String(r.w).replace(',', '.')) || GATES[r.k][1];
  push(); best.f.gates.push({ s: best.s, pos: clamp(best.pos, w / 2, best.L - w / 2), w: Math.min(w, best.L), k: r.k }); ui.selObj = best.f.id; commit();
}
// Fenster und Türen von „automatisch“ auf eine bearbeitbare Liste umstellen
function ensureOps() {
  if (S.ops) return; S.ops = [];
  for (const f of FL()) for (const side of ['front', 'back', 'left', 'right']) for (const o of autoOpenings(side, f)) S.ops.push({ id: uid('w'), f, side, k: o.door ? 'tuer' : 'fenster', pos: (o.a + o.b) / 2, w: o.b - o.a, h: o.y1 - o.y0, sill: o.y0 });
}
const sideLen = side => side === 'front' || side === 'back' ? H().w : H().d;
// Nächste Außenwand zu einem Punkt im Haus (lokal): Seite, Lage entlang der Wand, Abstand
function nearSide(lx, lz) {
  const h = H(), c = [['front', Math.abs(lz), lx], ['back', Math.abs(lz - h.d), lx], ['left', Math.abs(lx), lz], ['right', Math.abs(lx - h.w), lz]].sort((a, b) => a[1] - b[1])[0];
  return { side: c[0], d: c[1], pos: c[2] };
}
// Elemente an Wände anlegen: Steckdosen und Schalter an die nächste Raumwand, Türen in die nächste Raumkante
function snapItem(it, rooms) {
  const L = LIB[it.k];
  if (isFree() && !it.b && (isWallMount(it) || it.k === 'innentuer')) {
    let best = null; for (const w of wallsOf(it.f)) { const d = wallDist(w, it.x, it.z); if (!best || d.d < best.d.d) best = { w, d }; }
    if (!best || best.d.d > 1.2) return; const { w, d } = best, P = wallPath(w), at = pathAt(P, d.s), nrm0 = [-at.d[1], at.d[0]], side = Math.sign((it.x - at.p[0]) * nrm0[0] + (it.z - at.p[1]) * nrm0[1]) || 1, nrm = V2.mul(nrm0, side);
    if (it.k === 'innentuer') { const Lw = pathLen(P), s = clamp(d.s, it.w / 2 + .05, Lw - it.w / 2 - .05), q = pathAt(P, s); it.x = q.p[0]; it.z = q.p[1]; it.rot = Math.round(Math.atan2(q.d[1], q.d[0]) * 180 / Math.PI); return; }
    const q = V2.add(at.p, V2.mul(nrm, w.t / 2 + .015)); it.x = q[0]; it.z = q[1]; it.rot = Math.round(Math.atan2(nrm[0], -nrm[1]) * 180 / Math.PI); return;
  }
  if (isWallMount(it)) {
    const rm = roomAt(rooms, it.x, it.z, .3) || rooms[0]; if (!rm) return;
    const e = [[Math.abs(it.z - rm.z), 180], [Math.abs(it.x - rm.x - rm.w), -90], [Math.abs(it.z - rm.z - rm.d), 0], [Math.abs(it.x - rm.x), 90]].sort((a, b) => a[0] - b[0])[0];
    it.rot = e[1]; if (e[1] === 180) it.z = rm.z + .07; else if (e[1] === 0) it.z = rm.z + rm.d - .07; else if (e[1] === 90) it.x = rm.x + .07; else it.x = rm.x + rm.w - .07;
    it.x = clamp(it.x, rm.x + .07, rm.x + rm.w - .07); it.z = clamp(it.z, rm.z + .07, rm.z + rm.d - .07);
  } else if (it.k === 'innentuer') {
    let best = null;
    for (const rm of rooms) for (const [hor, line, a, b] of [[1, rm.z, rm.x, rm.x + rm.w], [1, rm.z + rm.d, rm.x, rm.x + rm.w], [0, rm.x, rm.z, rm.z + rm.d], [0, rm.x + rm.w, rm.z, rm.z + rm.d]]) {
      const c = hor ? it.x : it.z, dd = Math.abs((hor ? it.z : it.x) - line); if (c < a - .3 || c > b + .3) continue;
      if (!best || dd < best.dd) best = { hor, line, a, b, dd };
    }
    if (best && best.dd < .8) { it.rot = best.hor ? 0 : 90; if (best.hor) { it.z = best.line; it.x = clamp(it.x, best.a + it.w / 2 + .05, best.b - it.w / 2 - .05); } else { it.x = best.line; it.z = clamp(it.z, best.a + it.w / 2 + .05, best.b - it.w / 2 - .05); } }
  }
  void L;
}
const spaceItems = sp => S.items.filter(i => (i.b || null) === (sp.b || null) && (sp.b || i.f === sp.f));
function itemHit(sp, lx, lz) {
  let best = null;
  for (const it of spaceItems(sp)) {
    const small = LIB[it.k].g === 'elektro', b = itemBox(it), tol = small ? .2 : .05;
    if (lx >= b[0] - tol && lx <= b[2] + tol && lz >= b[1] - tol && lz <= b[3] + tol) { const a = small ? 0 : (b[2] - b[0]) * (b[3] - b[1]); if (!best || a < best.a) best = { it, a }; }
  }
  return best?.it || null;
}
function opHit(lx, lz) {
  if (isFree()) return curBld() ? null : freeOpHit(lx, lz);
  if (!S.ops || curBld()) return null; const ns = nearSide(lx, lz); if (ns.d > .6) return null;
  return S.ops.find(o => o.f === ui.f && o.side === ns.side && ns.pos >= o.pos - o.w / 2 - .1 && ns.pos <= o.pos + o.w / 2 + .1) || null;
}
function selectItem(id) { ui.selItem = id; ui.selOp = null; renderAus(); build(); if (id) { $('#dAus').open = true; document.querySelector('#pAus .selcard')?.scrollIntoView({ block: 'nearest' }); } }
function pickAt(e) {
  toNdc(e); ray.setFromCamera(ndc, cam);
  const hit = ray.intersectObjects([...pickables, ...objPick].filter(p => { let o = p; while (o && o !== world) { if (!o.visible) return false; o = o.parent; } return true; }))[0];
  if (!hit) return null; let o = hit.object;
  if (o.userData.item2) return { item: o.userData.item2 };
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
  else if (!ui.site && tool === 'place' && LIB[ui.placeK]) {
    const sp = space(), [l0, m0] = sp.toL(g.x, g.z), it = newItem(ui.placeK, sp.f, sp.b, clamp(Math.round(l0 * 20) / 20, sp.x0 ?? 0, sp.x1 ?? sp.w), clamp(Math.round(m0 * 20) / 20, sp.z0 ?? 0, sp.z1 ?? sp.d));
    snapItem(it, sp.rooms()); push(); S.items.push(it); ui.selItem = it.id; commit(); return;
  }
  else if (!ui.site && !curBld() && isFree() && (tool === 'wall' || tool === 'arc')) {
    const prev = draft?.pts.at(-1), p = snapWallPt(g.x - h.x, g.z - h.z, tool === 'wall' && prev ? [prev[0] - h.x, prev[1] - h.z] : null, e.shiftKey), pw = [p[0] + h.x, p[1] + h.z];
    if (!draft) draft = { pts: [], kind: tool };
    if (tool === 'arc') { if (e.detail >= 2) return; draft.pts.push(pw); if (draft.pts.length === 3) finishArc(); else drawFx(); return; }
    if (draft.pts.length > 2 && (V2.dist(pw, draft.pts[0]) < .3 || V2.dist([g.x, g.z], draft.pts[0]) < .4)) return finishWalls(true);
    if (e.detail >= 2 && draft.pts.length >= 2) return finishWalls(false);
    draft.pts.push(pw); drawFx(); return;
  }
  else if (!ui.site && !curBld() && isFree() && tool === 'roomfind') { addRoomAt(g.x - h.x, g.z - h.z); return; }
  else if (!ui.site && !curBld() && isFree() && tool === 'opening') {
    const lx = g.x - h.x, lz = g.z - h.z, hit = freeOpHit(lx, lz);
    if (hit) { push(); ui.selOp = hit.id; ui.selItem = null; ui.selWall = null; drag = { op: hit, g }; renderAus(); build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    const wh = wallHit(lx, lz); if (!wh) return toast('Bitte auf eine Wand klicken.');
    const K = ui.opK || 'fenster', D = OPKINDS[K], L = pathLen(wallPath(wh.w)); if (L < D.w + .3) return toast('Die Wand ist zu kurz für dieses Element.');
    push(); S.ops ||= []; const o = { id: uid('w'), f: ui.f, side: null, wall: wh.w.id, k: K, w: D.w, h: D.h, sill: D.sill, pos: clamp(Math.round(wh.s * 20) / 20, D.w / 2 + .1, L - D.w / 2 - .1) };
    S.ops.push(o); ui.selOp = o.id; ui.selItem = null; commit(); return;
  }
  else if (!ui.site && tool === 'opening' && !curBld()) {
    const h = H(), lx = g.x - h.x, lz = g.z - h.z, hit = opHit(lx, lz);
    if (hit) { push(); ui.selOp = hit.id; ui.selItem = null; drag = { op: hit, pos0: hit.pos, g }; renderAus(); build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    const ns = nearSide(lx, lz); if (ns.d > 1) return toast('Bitte auf oder nahe an eine Außenwand klicken.');
    if (ui.f < 0 && (ui.opK || 'fenster') !== 'fenster' && sideGround(ns.side) > .2) return toast('Hier liegt die Kellerwand im Erdreich – Türen nur an freiliegenden Wänden.');
    push(); ensureOps(); const o = newOp(ui.f, ns.side, 0, ui.opK || 'fenster'); o.pos = clamp(Math.round(ns.pos * 20) / 20, o.w / 2 + .2, sideLen(ns.side) - o.w / 2 - .2); if (ui.f < 0) { o.sill = Math.min(o.sill, 1.6); o.h = Math.min(o.h, .8); o.sill = fH(-1) - SL - .3 - o.h; }
    S.ops.push(o); ui.selOp = o.id; ui.selItem = null; commit(); return;
  }
  else if (ui.site && (tool === 'fence' || tool === 'asbuilt' || tool === 'area')) {
    const p = snapPt(g);
    if (!draft) draft = { pts: [], kind: tool };
    if (draft.pts.length > 2 && Math.hypot(p[0] - draft.pts[0][0], p[1] - draft.pts[0][1]) < .5) return finishFence(true);
    if (e.detail >= 2 && draft.pts.length >= 2) return finishFence(false);
    draft.pts.push(p); drawFx(); return;
  }
  else if (ui.site && tool === 'gate') { addGateAt(g); return; }
  else if (tool === 'draw') {
    push();
    if (ui.site) { drag = { house: 1, draw: 1, g }; }
    else { const sp = space(), [l0, m0] = sp.toL(g.x, g.z), lx = clamp(snap(l0), sp.x0 ?? 0, sp.x1 ?? sp.w), lz = clamp(snap(m0), sp.z0 ?? 0, sp.z1 ?? sp.d); const r = { id: uid('r'), f: sp.f, ...(sp.b ? { b: sp.b } : {}), name: 'Raum', type: 'wohnen', x: lx, z: lz, w: .25, d: .25 }; S.rooms.push(r); ui.sel = r.id; drag = { draw: 1, r, x0: lx, z0: lz, sp }; }
  } else if (ui.site) {
    const pvi = S.plot.poly ? S.plot.poly.findIndex(p => Math.hypot(p[0] - g.x, p[1] - g.z) < .6) : -1;
    if (pvi >= 0) { push(); ui.selPv = pvi; drag = { pv: pvi }; build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    if (ui.selPv != null) ui.selPv = null;
    const hit = siteHit(g);
    if (!hit) { if (ui.selObj) selectObj(null, false); return; }
    push();
    if (hit.house) drag = { house: 1, g, o: { x: h.x, z: h.z } };
    else if (hit.f) { drag = hit.vi >= 0 ? { fence: hit.f, vi: hit.vi } : { fence: hit.f, g, o: hit.f.pts.map(p => [...p]) }; if (ui.selObj !== hit.f.id) selectObj(hit.f.id); }
    else { drag = { obj: hit.o, mode: hit.mode, g, o0: { ...hit.o } }; if (ui.selObj !== hit.o.id) selectObj(hit.o.id); }
  } else {
    const sp = space(), [lx, lz] = sp.toL(g.x, g.z), rs = sp.rooms(); let hit = null, mode = 'move';
    const ih = itemHit(sp, lx, lz);
    if (ih) { push(); if (ui.selItem !== ih.id) { ui.selItem = ih.id; ui.selOp = null; renderAus(); } drag = { item: ih, lx, lz, o: { x: ih.x, z: ih.z }, sp }; build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    const oh = !sp.b && opHit(g.x - H().x, g.z - H().z);
    if (oh) { push(); ui.selOp = oh.id; ui.selItem = null; drag = { op: oh, pos0: oh.pos, g }; renderAus(); build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    if (isFree() && !sp.b) {
      const wh = wallHit(lx, lz);
      if (wh) { const w = wh.w, P = [lx, lz], end = V2.dist(w.a, P) < .35 ? 'a' : V2.dist(w.b, P) < .35 ? 'b' : w.m && V2.dist(w.m, P) < .35 ? 'm' : null;
        push(); ui.selWall = w.id; ui.sel = null; ui.selItem = ui.selOp = null; drag = { wall: w, end, lx, lz, o: JSON.parse(JSON.stringify(wallsOf(w.f))) }; renderRooms(); renderAus(); build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
      if (ui.selWall) ui.selWall = null;
      const r = rs.find(q => roomHas(q, lx, lz)); ui.sel = r?.id || null; if (ui.selItem || ui.selOp) { ui.selItem = null; ui.selOp = null; renderAus(); } renderRooms(); renderPhotos(); build(); return;
    }
    if (ui.selItem || ui.selOp) { ui.selItem = null; ui.selOp = null; renderAus(); }
    for (const r of rs) { const nx = Math.abs(lx - (r.x + r.w)) < .3 && lz > r.z && lz < r.z + r.d, nz = Math.abs(lz - (r.z + r.d)) < .3 && lx > r.x && lx < r.x + r.w; if (nx || nz) { hit = r; mode = nx && nz ? 'rxz' : nx ? 'rx' : 'rz'; break; } }
    if (!hit) hit = rs.find(r => lx >= r.x && lx <= r.x + r.w && lz >= r.z && lz <= r.z + r.d);
    if (!hit) { ui.sel = null; renderRooms(); renderPhotos(); build(); return; }
    push(); ui.sel = hit.id; drag = { r: hit, mode, lx, lz, o: { ...hit }, sp }; renderRooms(); renderPhotos();
  }
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', e => {
  if (!drag) {
    if (draft && ui.mode === 'grundriss') { const g = groundAt(e); if (g) { const h = H(), pv = draft.pts.at(-1); if (draft.kind === 'wall' || draft.kind === 'arc') { const p = snapWallPt(g.x - h.x, g.z - h.z, draft.kind === 'wall' && pv ? [pv[0] - h.x, pv[1] - h.z] : null, e.shiftKey); hover = [p[0] + h.x, p[1] + h.z]; } else hover = snapPt(g); drawFx(); } }
    return;
  }
  if (drag.walk) { walk.yaw = drag.yaw - (e.clientX - drag.x) * .005; walk.pitch = clamp(drag.pitch - (e.clientY - drag.y) * .005, -1.2, 1.2); return; }
  const g = groundAt(e); if (!g) return; const h = H(); drag.moved = true;
  if (drag.pv != null) { S.plot.poly[drag.pv] = snapPt(g).map(v => Math.max(0, v)); }
  else if (drag.wall) dragWall(drag, g.x - h.x, g.z - h.z, e.shiftKey);
  else if (drag.under) { drag.under.x = drag.o.x + g.x - drag.g.x; drag.under.z = drag.o.z + g.z - drag.g.z; }
  else if (drag.item) {
    const it = drag.item, [lx, lz] = drag.sp.toL(g.x, g.z), st = LIB[it.k].g === 'moebel' || it.k === 'treppe' ? .05 : .05;
    it.x = Math.round((drag.o.x + lx - drag.lx) / st) * st; it.z = Math.round((drag.o.z + lz - drag.lz) / st) * st; snapItem(it, drag.sp.rooms());
  }
  else if (drag.op && drag.op.wall) { const o = drag.op, w = S.walls.find(q => q.id === o.wall); if (w) { const L = pathLen(wallPath(w)); o.pos = clamp(Math.round(wallDist(w, g.x - h.x, g.z - h.z).s * 20) / 20, o.w / 2 + .1, L - o.w / 2 - .1); } }
  else if (drag.op) { const o = drag.op, along = o.side === 'front' || o.side === 'back' ? g.x - drag.g.x : g.z - drag.g.z; o.pos = clamp(Math.round((drag.pos0 + along) * 20) / 20, o.w / 2 + .15, sideLen(o.side) - o.w / 2 - .15); }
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
  else if (drag.draw) { const [l0, m0] = drag.sp.toL(g.x, g.z), lx = clamp(snap(l0), drag.sp.x0 ?? 0, drag.sp.x1 ?? drag.sp.w), lz = clamp(snap(m0), drag.sp.z0 ?? 0, drag.sp.z1 ?? drag.sp.d), r = drag.r; r.x = Math.min(drag.x0, lx); r.z = Math.min(drag.z0, lz); r.w = Math.max(.25, Math.abs(lx - drag.x0)); r.d = Math.max(.25, Math.abs(lz - drag.z0)); }
  else {
    const sp = drag.sp, [lx, lz] = sp.toL(g.x, g.z), dx = lx - drag.lx, dz = lz - drag.lz, r = drag.r, o = drag.o;
    if (drag.mode === 'move') { r.x = snap(clamp(o.x + dx, sp.x0 ?? 0, (sp.x1 ?? sp.w) - r.w)); r.z = snap(clamp(o.z + dz, sp.z0 ?? 0, (sp.z1 ?? sp.d) - r.d)); }
    if (drag.mode.includes('x')) r.w = Math.max(1, snap(clamp(o.w + dx, 1, (sp.x1 ?? sp.w) - r.x)));
    if (drag.mode === 'rz' || drag.mode === 'rxz') r.d = Math.max(1, snap(clamp(o.d + dz, 1, (sp.z1 ?? sp.d) - r.z)));
  }
  rebuildSoon();
});
renderer.domElement.addEventListener('pointerup', async e => {
  const d = drag; drag = null;
  if (d && d.draw && d.r) {
    if (d.r.w < .75 || d.r.d < .75) { S.rooms = S.rooms.filter(r => r !== d.r); hist.pop(); build(); }
    else {
      const r = d.r, n = S.rooms.filter(q => q.f === r.f && q.b === r.b).length;
      const a = await ask('Neuer Raum', `<div class="g2"><label class="f">Name<input name="n" value="Raum ${n}" autofocus></label><label class="f">Typ<select name="t">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label></div><p class="note" style="margin:0">${fmt(r.w)} × ${fmt(r.d)} m = ${fmt(roomArea(r), 1)} m²</p>`);
      if (a) { r.name = a.n || r.name; r.type = a.t; } else { S.rooms = S.rooms.filter(q => q !== r); }
      commit();
    }
  } else if (d && d.pv != null) { if (d.moved) { plotNorm(); commit(); } else { hist.pop(); build(); } }
  else if (d && d.wall) { if (d.moved) { normalizeFree(); commit(); } else { hist.pop(); renderRooms(); build(); } }
  else if (d && (d.item || d.op)) { if (d.moved) commit(); else { hist.pop(); renderAus(); build(); } }
  else if (d && !d.walk) { if (d.moved) commit(); else { hist.pop(); renderRooms(); renderPhotos(); build(); } }
  if (down && !d && (ui.mode === 'innen' || ui.mode === 'aussen') && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) {
    const hit = pickAt(e);
    if (hit?.item) { const it = S.items.find(q => q.id === hit.item); if (it) { if (it.b) ui.bld = it.b; else { ui.bld = null; ui.f = it.f; } selectItem(it.id); } }
    else if (hit?.room) { ui.sel = hit.room; const r = S.rooms.find(q => q.id === hit.room); if (r?.b) ui.bld = r.b; else if (r) { ui.bld = null; ui.f = r.f; } renderRooms(); renderPhotos(); build(); document.querySelector(`.room[data-id="${ui.sel}"]`)?.scrollIntoView({ block: 'nearest' }); }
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
  const hadD = !!(calib.length || draft);
  if (e.key === 'Escape' && hadD) { calib = []; draft = null; hover = null; drawFx(); }
  if (e.key === 'Escape' && !hadD && ['place', 'opening', 'wall', 'arc', 'roomfind'].includes(ui.tool)) { ui.tool = 'select'; renderTools(); }
  const si = S.items.find(i => i.id === ui.selItem), sop = S.ops?.find(o => o.id === ui.selOp);
  if ((e.key === 'Delete' || e.key === 'Backspace') && (si || sop)) { e.preventDefault(); push(); if (si) S.items = S.items.filter(i => i !== si); else S.ops = S.ops.filter(o => o !== sop); ui.selItem = ui.selOp = null; commit(); return; }
  if (e.code === 'KeyR' && si && ui.mode !== 'begehen' && !mod) { push(); si.rot = ((si.rot + (e.shiftKey ? -90 : 90)) + 540) % 360 - 180; commit(); return; }
  if (e.key === 'Enter' && draft) { e.preventDefault(); setTimeout(() => draft?.kind === 'wall' ? finishWalls(false) : finishFence(false), 0); return; }
  if (e.code === 'KeyL' && draft?.kind === 'wall' && draft.pts.length && !mod) { e.preventDefault(); wallByLength(); return; }
  const sw = S.walls.find(w => w.id === ui.selWall);
  if ((e.key === 'Delete' || e.key === 'Backspace') && sw && !si && !sop) { e.preventDefault(); push(); S.walls = S.walls.filter(q => q !== sw); S.ops = (S.ops || []).filter(o => o.wall !== sw.id); ui.selWall = null; normalizeFree(); commit(); return; }
  const so = S.objects.find(o => o.id === ui.selObj), sf = S.fences.find(f => f.id === ui.selObj);
  if ((e.key === 'Delete' || e.key === 'Backspace') && (so || sf)) { e.preventDefault(); removeSel(); return; }
  if (e.code === 'KeyR' && so && ui.mode !== 'begehen' && !mod) { push(); so.rot = ((so.rot + (e.shiftKey ? -15 : 15)) + 540) % 360 - 180; commit(); return; }
  if (ui.mode === 'begehen' && KEYS[e.code]) { walk.keys[KEYS[e.code]] = 1; e.preventDefault(); }
});
addEventListener('keyup', e => { if (KEYS[e.code]) walk.keys[KEYS[e.code]] = 0; });
document.querySelectorAll('#walk button').forEach(b => { const k = b.dataset.k; b.onpointerdown = () => walk.keys[k] = 1; b.onpointerup = b.onpointerleave = () => walk.keys[k] = 0; });

/* ---------- Overlays ---------- */
function renderFloors() {
  const fl = FL(), b = curBld(); if (b) ui.f = clamp(ui.f || 0, 0, (b.floors || 1) - 1); else if (!fl.includes(ui.f)) ui.f = fl.includes(0) ? 0 : fl[0];
  const show = ['innen', 'grundriss', 'begehen'].includes(ui.mode);
  const blds = S.objects.filter(o => KINDS[o.k].rooms);
  if (!b) ui.bld = null;
  const chips = (ui.mode === 'grundriss' ? [`<button class="chip ${ui.site ? 'sel' : ''}" data-site="1">Lageplan</button>`] : [])
    .concat(fl.map(f => `<button class="chip ${f === ui.f && !ui.site && !b ? 'sel' : ''}" data-f="${f}">${fname(f)}</button>`))
    .concat(ui.mode === 'begehen' ? [] : blds.flatMap(o => Array.from({ length: o.floors || 1 }, (_, i) => `<button class="chip ${b === o && !ui.site && (o.floors > 1 ? ui.f === i : true) ? 'sel' : ''}" data-b="${esc(o.id)}" data-bf="${i}">${esc(o.name)}${o.floors > 1 ? ' ' + (i ? i + '. OG' : 'EG') : ''}</button>`)));
  $('#floors').innerHTML = show ? chips.join('') : '';
  $('#floors').querySelectorAll('button').forEach(b => b.onclick = () => {
    if (b.dataset.site) { ui.site = true; ui.bld = null; } else if (b.dataset.b) { ui.site = false; ui.bld = b.dataset.b; ui.f = +b.dataset.bf || 0; } else { ui.site = false; ui.bld = null; ui.f = +b.dataset.f; }
    calib = []; drawFx(); renderRooms(); renderUnder(); setMode(ui.mode); if (ui.site) ui.site = true;
  });
}
function renderTools() {
  const el = $('#tools');
  if (ui.mode !== 'grundriss') { el.innerHTML = ''; setHint(); return; }
  const T2 = ui.site ? [['select', 'Auswählen / verschieben'], ['fence', 'Zaun zeichnen'], ['area', 'Gartenfläche'], ['gate', 'Tor setzen'], ['asbuilt', 'Leitung einmessen'], ['draw', 'Hausumriss zeichnen'], ['move', 'Unterlage verschieben'], ['calib', 'Maßstab (2 Punkte)']]
    : [['select', 'Auswählen'], ...(isFree() && !curBld() ? [['wall', 'Wand zeichnen'], ['arc', 'Bogenwand'], ['roomfind', 'Raum erkennen']] : [['draw', 'Raum zeichnen']]), ['elsym', ui.elSym === false ? 'Elektro einblenden' : 'Elektro ausblenden'], ...(curBld() ? [] : [['opening', isFree() ? 'Fenster / Tür' : 'Fenster / Außentür']]), ...(ui.tool === 'place' && LIB[ui.placeK] ? [['place', LIB[ui.placeK].n + ' setzen']] : []), ['move', 'Unterlage verschieben'], ['calib', 'Maßstab (2 Punkte)']];
  if (!T2.some(t => t[0] === ui.tool)) ui.tool = 'select';
  el.innerHTML = T2.map(([k, l]) => `<button class="chip tool ${ui.tool === k ? 'sel' : ''}" data-t="${k}">${l}</button>`).join('') + (ui.tool === 'wall' || ui.tool === 'arc' ? `<select id="wallK" class="chip" aria-label="Wandart"><option value="">Wandart automatisch</option>${Object.entries(WALLK).map(([k, q]) => `<option value="${k}" ${ui.wallK === k ? 'selected' : ''}>${q.n} ${fmt(q.t * 100, 1)} cm</option>`).join('')}</select>` : '');
  $('#wallK')?.addEventListener('change', e => { ui.wallK = e.target.value || null; });
  el.querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.t === 'elsym') { ui.elSym = ui.elSym === false; saveUi(); renderTools(); build(); return; } ui.tool = b.dataset.t; calib = []; draft = null; hover = null; drawFx(); renderTools(); });
  setHint();
}
function renderLayers() {
  $('#layers').innerHTML = Object.entries(MED).map(([k, m]) => `<button class="chip" data-l="${k}" aria-pressed="${ui.layers[k]}"><i style="background:${m.c}"></i>${m.n}</button>`).join('');
  $('#layers').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.l; ui.layers[k] = !ui.layers[k]; b.setAttribute('aria-pressed', ui.layers[k]); applyVis(); drawSection(); saveUi(); });
}
$('#tLabels').onclick = e => { ui.labels = !ui.labels; e.currentTarget.setAttribute('aria-pressed', ui.labels); applyVis(); saveUi(); };
$('#tFlow').onclick = e => { ui.flow = !ui.flow; e.currentTarget.setAttribute('aria-pressed', ui.flow); build(); drawSection(); saveUi(); if (ui.flow) toast('Fluss: Strom gelb, Kaltwasser blau, Warmwasser rot – Teilchen laufen in Flussrichtung.'); };
// Sonnenstand-Leiste
function syncSunbar() { const on = !!ui.sun?.on; $('#tSun').setAttribute('aria-pressed', on); if (!on) return; $('#sunDate').value = ui.sun.date; $('#sunHour').value = ui.sun.hour; }
let sunTimer = 0;
$('#tSun').onclick = () => { ui.sun = { date: '2026-06-21', hour: 15, ...(ui.sun || {}), on: !ui.sun?.on }; if (!ui.sun.on) { clearInterval(sunTimer); sunTimer = 0; $('#sunPlay').setAttribute('aria-pressed', false); } syncSunbar(); applySun(); saveUi(); if (ui.sun.on) toast(`Sonne für ${S.loc.place || `${fmt(S.loc.lat, 1)}° N`} · Datum und Uhrzeit unten einstellen.`); };
$('#sunDate').onchange = e => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { ui.sun.date = e.target.value; applySun(); saveUi(); } };
$('#sunHour').oninput = e => { ui.sun.hour = +e.target.value; applySun(); };
$('#sunHour').onchange = saveUi;
$('#sunPlay').onclick = e => { if (sunTimer) { clearInterval(sunTimer); sunTimer = 0; e.currentTarget.setAttribute('aria-pressed', false); return; } e.currentTarget.setAttribute('aria-pressed', true); sunTimer = setInterval(() => { ui.sun.hour = ui.sun.hour >= 21.75 ? 5 : ui.sun.hour + .25; $('#sunHour').value = ui.sun.hour; applySun(); }, 180); };
$('#sunHrs').onclick = showSunHours;
$('#tNight').onclick = e => { ui.night = !ui.night; e.currentTarget.setAttribute('aria-pressed', ui.night); saveUi(); build(); applyNight(); };
$('#tSoil').onclick = e => { ui.soilT = !ui.soilT; e.currentTarget.setAttribute('aria-pressed', ui.soilT); applyVis(); saveUi(); };
document.querySelectorAll('#modes button').forEach(b => b.onclick = () => setMode(b.dataset.mode));

/* ---------- Seitenleiste ---------- */
const num = (k, l, v, st = .05, mn = '', mx = '') => `<label class="f">${l}<input type="number" data-k="${k}" value="${v}" step="${st}" min="${mn}" max="${mx}"></label>`;
const sel = (k, l, v, opts) => `<label class="f">${l}<select data-k="${k}">${opts.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
function renderHaus() {
  const h = H(), P = S.plot;
  $('#pHaus').innerHTML = `<div class="h3">Grundstück</div>${P.poly ? '' : `<div class="g2">${num('plot.w', 'Breite (an der Straße) m', P.w, .5, 8, 120)}${num('plot.d', 'Tiefe m', P.d, .5, 10, 200)}</div>`}${renderPlotCard()}
  <div class="h3">Lage des Hauses</div><div class="g2">${num('house.x', 'Abstand linke Grenze m', h.x, .25, 0)}${num('house.z', 'Abstand zur Straße m', h.z, .25, 0)}</div>
  <div class="h3">Baukörper</div>${S.objects.some(o => o.k === 'nachbarhaus') ? '' : '<div style="margin:0 0 8px"><button class="btn" id="nbAdd" title="Doppelhaus oder Reihenhaus: Nachbarhälfte als Bestand auf dem Nachbargrundstück">+ Nachbarhälfte (Doppelhaus)</button></div>'}${isFree() ? `<p class="kpi"><b>Freier Grundriss</b><span>${S.walls.length} Wände · Außenmaß ${fmt(h.w)} × ${fmt(h.d)} m${footprint(FL().find(f => f >= 0) ?? 0) ? ` · Grundfläche ${fmt(Math.abs(polyArea(footprint(FL().find(f => f >= 0) ?? 0))), 1)} m²` : ''}</span></p><p class="note" style="margin:0">Wände zeichnest du im Grundriss mit „Wand zeichnen“ und „Bogenwand“, Räume legt „Raum erkennen“ an.</p><button class="btn" id="freeOff">Zurück zum Rechteck-Haus</button>` : `<p class="note" style="margin:0">Schräge Wände, Rundungen und Vielecke: </p><button class="btn" id="freeOn">Freien Grundriss beginnen</button>`}<div class="g2">${isFree() ? '' : num('house.w', 'Breite m', h.w, .25, 4, 40) + num('house.d', 'Tiefe m', h.d, .25, 4, 40)}
  ${sel('house.floors', 'Vollgeschosse', String(h.floors), [['1', '1 (EG)'], ['2', '2 (EG + OG)'], ['3', '3']])}${num('house.fh', 'Geschosshöhe m', h.fh, .05, 2.4, 3.5)}</div>
  <label class="ck"><input type="checkbox" data-k="house.cellar" ${h.cellar ? 'checked' : ''}> Keller (KG, 2,60 m)</label>
  ${h.roof !== 'flach' ? `<div class="g2"><label class="ck" style="align-self:end"><input type="checkbox" data-k="house.dg" ${h.dg ? 'checked' : ''}> Dachgeschoss ausgebaut</label>${h.dg ? num('house.knee', 'Kniestock m', h.knee, .05, 0, 2) : '<span></span>'}</div>` : ''}
  <div class="g2">${sel('house.roof', 'Dachform', h.roof, ROOFS)}${num('house.pitch', 'Dachneigung °', h.pitch, 1, 3, 55)}
  ${sel('house.ridge', 'First', h.ridge, [['x', 'parallel zur Straße'], ['z', 'senkrecht zur Straße']])}<span></span>
  <label class="f">Fassade<input type="color" data-k="house.color" value="${h.color}"></label><label class="f">Dach<input type="color" data-k="house.roofColor" value="${h.roofColor}"></label></div>
  ${isFree() ? '<!--' : ''}<div class="h3">Gebäudeflügel (L-, U-, T-Form)</div>
  ${S.wings.map((q, i) => `<div class="obj" data-wg="${i}"><div class="top"><input type="text" data-q="name" value="${esc(q.name)}" aria-label="Name"><button class="x" data-del aria-label="Löschen">×</button></div><div class="g4">
    <label class="f">Seite<select data-q="side">${[['front', 'vorn'], ['back', 'hinten'], ['left', 'links'], ['right', 'rechts']].map(([k, l]) => `<option value="${k}" ${q.side === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${[['off', 'Versatz m'], ['w', 'Breite m'], ['d', 'Tiefe m']].map(([k, l]) => `<label class="f">${l}<input type="number" step=".25" data-q="${k}" value="${q[k]}"></label>`).join('')}
    <label class="f">Geschosse<select data-q="floors">${[1, 2, 3].filter(n => n <= h.floors).map(n => `<option ${q.floors === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="f">Dach<select data-q="roof">${[['flach', 'Flach'], ['pult', 'Pult'], ['sattel', 'Sattel']].map(([k, l]) => `<option value="${k}" ${q.roof === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f">Neigung °<input type="number" step="1" data-q="pitch" value="${q.pitch}"></label><label class="f">First<select data-q="ridge"><option value="x">quer</option><option value="z" ${q.ridge === 'z' ? 'selected' : ''}>längs</option></select></label></div>${phaseBtns('wings', q)}</div>`).join('')}
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="wgL">+ L-Form</button><button class="btn" id="wgU">+ U-Form</button><button class="btn" id="wgT">+ T-Form</button><button class="btn" id="wgAdd">+ Flügel</button></div>
  <p class="note" style="margin:0">Versatz = Lage entlang der Hausseite ab linker bzw. vorderer Ecke. Räume im Flügel zeichnest du im selben Geschoss wie im Haus; eine Innentür auf der Hauswand wird zum Durchgang.</p>${isFree() ? '-->' : ''}
  ${facadeCard()}
  ${!simpleRoof() ? `<p class="note" style="margin:0">Gauben und Dachfenster gibt es für Sattel-, Pult- und Flachdach über einer rechteckigen Grundfläche.${['walm', 'zelt'].includes(h.roof) ? ' PV-Module werden je Dachfläche in Reihen belegt.' : h.roof === 'mansard' ? ' PV-Belegung gibt es für das Mansarddach noch nicht.' : ''}</p>` : ''}${h.roof !== 'flach' && simpleRoof() ? `<div class="h3">Dachfenster und Gauben</div>
  ${S.roofOps.map((q, i) => `<div class="obj" data-ro="${i}"><div class="top"><b>${q.k === 'gaube' ? 'Gaube' : 'Dachfenster'}</b><button class="x" data-del aria-label="Löschen">×</button></div><div class="g4">
    <label class="f">Dachfläche<select data-q="face"><option value="0">${h.ridge === 'x' ? 'vorn (Straße)' : 'links'}</option>${h.roof === 'sattel' ? `<option value="1" ${q.face ? 'selected' : ''}>${h.ridge === 'x' ? 'hinten' : 'rechts'}</option>` : ''}</select></label>
    ${[['u', 'Lage m'], ['v', 'ab Wand m'], ['w', 'Breite'], ['h', 'Höhe']].map(([k, l]) => `<label class="f">${l}<input type="number" step=".05" data-q="${k}" value="${q[k]}"></label>`).join('')}</div></div>`).join('')}
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="roAddW">+ Dachfenster</button><button class="btn" id="roAddG">+ Gaube</button></div>
  <p class="note" style="margin:0">Lage = Mitte entlang des Firsts ab linker bzw. vorderer Hausecke, „ab Wand“ = Abstand der Unterkante von der Außenwand im Grundriss. Gauben vergrößern die Fläche mit voller Höhe im Dachgeschoss.</p>` : ''}
  <div class="h3">Lage und Himmelsrichtung</div>
  <div class="g2">${num('loc.lat', 'Breitengrad °', S.loc.lat, .01, -66, 66)}${num('loc.lon', 'Längengrad °', S.loc.lon, .01, -180, 180)}
  ${num('loc.north', 'Grundstück hinten zeigt nach ° (0 = Nord)', S.loc.north, 5, -360, 360)}<label class="f">Ort (optional)<input type="text" data-k="loc.place" value="${esc(S.loc.place)}"></label></div>
  <p class="note" style="margin:0">Hinten zeigt nach <b>${compass(S.loc.north)}</b>, die Straße liegt im <b>${compass(S.loc.north + 180)}</b>. Standard: Mitte Deutschlands. Im Lageplan zeigt ein roter Pfeil nach Norden.</p>
  <button class="btn" id="sunOpen">Sonnenstand und Schatten zeigen</button>
  <div class="h3">Photovoltaik</div>
  <label class="ck"><input type="checkbox" data-k="pv.on" ${S.pv.on ? 'checked' : ''}> PV-Module auf dem Hausdach</label>
  ${S.pv.on ? (() => { const pv = pvNow(); return `${pv.faces.map((F, i) => `<label class="ck"><input type="checkbox" data-k="pv.faces.${i}" ${F.flat || S.pv.faces[i] ? 'checked' : ''} ${F.flat ? 'disabled' : ''}> ${F.flat ? 'Flachdach, aufgeständert 15° nach Süden' : `Dachfläche nach ${compass(F.az)} (${fmt(F.az, 0)}°), ${fmt(F.tilt, 0)}° Neigung`}: ${F.n} Module, ${fmt(F.kwp, 1)} kWp, ca. ${fmt(F.kwh, 0)} kWh/a</label>`).join('')}
  <p class="kpi"><b>${fmt(pv.kwp, 1)} kWp</b><span>${pv.n} Module · ca. ${fmt(pv.kwh, 0)} kWh im Jahr</span></p>`; })() : ''}
  <p class="note" style="margin:0">Überschlag mit Modulen 1,76 × 1,13 m (430 Wp), 40 cm Randabstand, ohne Dachfenster und Verschattung.</p>
  <div class="h3">Gelände</div>
  <label class="ck"><input type="checkbox" data-k="terrain.on" ${S.terrain.on ? 'checked' : ''}> Grundstück hat Gefälle (Höhen an den Ecken)</label>
  ${num('house.y0', 'Höhenlage Haus über Straße m (Rohfußboden EG = Wert)', h.y0 || 0, .05, -3, 5)}${S.terrain.on ? '<button class="btn" id="yFit">Haus ans Gelände anpassen</button>' : ''}
  ${S.terrain.on ? (() => { const ex = excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6); return `<div class="g2">${num('terrain.hl', 'hinten links m', S.terrain.hl, .1, -20, 20)}${num('terrain.hr', 'hinten rechts m', S.terrain.hr, .1, -20, 20)}${num('terrain.vl', 'vorn links (Straße) m', S.terrain.vl, .1, -20, 20)}${num('terrain.vr', 'vorn rechts (Straße) m', S.terrain.vr, .1, -20, 20)}</div>
  <p class="note" style="margin:0">Höhen über (+) oder unter (−) der Straße. Gelände am Haus ${fmt(ex.min)} bis ${fmt(ex.max)} m, Baugrube ca. ${fmt(ex.depth)} m tief, <b>Aushub ca. ${fmt(ex.vol, 0)} m³</b> (mit Arbeitsraum und Böschung). Das Haus liegt auf ${fmt(h.y0 || 0)} m.</p>`; })() : `<p class="note" style="margin:0">Aushub der Baugrube bei ebenem Gelände: ca. ${fmt(excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6).vol, 0)} m³.</p>`}`;
  bind('#pHaus'); bindPlotCard();
  $('#pHaus').querySelectorAll('[data-ro]').forEach(el => { const q = S.roofOps[+el.dataset.ro];
    el.querySelectorAll('[data-q]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.q; q[k] = k === 'face' ? +inp.value : clamp(+inp.value || 0, k === 'w' || k === 'h' ? .4 : 0, 60); commit(); });
    el.querySelector('[data-del]').onclick = () => { push(); S.roofOps = S.roofOps.filter(x => x !== q); commit(); }; });
  $('#pHaus').querySelectorAll('[data-wg]').forEach(el => { const q = S.wings[+el.dataset.wg];
    el.querySelectorAll('[data-q]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.q; q[k] = ['side', 'roof', 'ridge', 'name'].includes(k) ? inp.value : k === 'floors' ? +inp.value : clamp(+inp.value || 0, k === 'off' ? -30 : 2, 60); commit(); });
    el.querySelector('[data-del]').onclick = () => { push(); S.wings = S.wings.filter(x => x !== q); commit(); }; });
  const wg = (side, off, w, d, name) => ({ id: uid('f'), name, side, off, w, d, floors: h.floors, roof: 'sattel', pitch: h.pitch, ridge: side === 'front' || side === 'back' ? 'z' : 'x' });
  const addW = list => { push(); S.wings.push(...list); commit(); toast('Flügel angelegt – Maße in der Seitenleiste anpassen, Räume im Grundriss zeichnen.'); };
  $('#freeOn')?.addEventListener('click', async () => { if (!await ask('Freien Grundriss beginnen', '<p>Haus, Flügel, Innenwände, Fenster und Türen werden in einzelne Wände umgewandelt. Danach kannst du jede Wand verschieben, schräg stellen oder als Bogen zeichnen.</p><p class="note">Das ausgebaute Dachgeschoss wird dabei vorerst ausgeschaltet; geneigte Dächer über freien Grundrissen folgen in der nächsten Vorabversion. Rückgängig mit Strg+Z.</p>', [['Abbrechen', ''], ['Umwandeln', 'ok', 1]])) return; push(); toFree(); commit(); toast('Grundriss umgewandelt – Wände im Grundriss anklicken und ziehen.'); });
  $('#freeOff')?.addEventListener('click', async () => { if (!await ask('Zurück zum Rechteck-Haus', '<p>Alle Wände werden entfernt, das Haus wird wieder ein Rechteck mit den heutigen Außenmaßen. Räume behalten ihr umschließendes Rechteck. Rückgängig mit Strg+Z.</p>', [['Abbrechen', ''], ['Zurück zum Rechteck', 'ok', 2]])) return; push(); delete h.mode; S.walls = []; S.ops = (S.ops || []).filter(o => !o.wall); if (!S.ops.length) S.ops = null; HR().forEach(r => delete r.poly); commit(); });
  bindFacadeCard();
  if ($('#wgL')) $('#wgL').onclick = () => addW([wg('back', 0, Math.min(5, h.w / 2), 5, 'Flügel L')]);
  if ($('#wgU')) $('#wgU').onclick = () => addW([wg('back', 0, Math.min(4.5, h.w / 3), 5, 'Flügel links'), wg('back', h.w - Math.min(4.5, h.w / 3), Math.min(4.5, h.w / 3), 5, 'Flügel rechts')]);
  if ($('#wgT')) $('#wgT').onclick = () => addW([wg('back', h.w / 2 - 2.5, 5, 5, 'Flügel T')]);
  if ($('#nbAdd')) $('#nbAdd').onclick = addNeighbour;
  if ($('#wgAdd')) $('#wgAdd').onclick = () => addW([{ ...wg('right', 0, Math.min(5, h.d), 4, 'Anbau'), roof: 'flach', floors: 1 }]);
  const roAdd = k => { push(); const L = h.ridge === 'x' ? h.w : h.d; S.roofOps.push({ id: uid('d'), k, face: 0, u: Math.round(L / 2 * 4) / 4, v: k === 'gaube' ? .6 : 1.2, w: k === 'gaube' ? 2.2 : .78, h: k === 'gaube' ? 1.4 : 1.18 }); if (!h.dg && k === 'gaube') toast('Tipp: „Dachgeschoss ausgebaut“ einschalten, damit die Gaube Wohnfläche bringt.'); commit(); };
  $('#roAddW')?.addEventListener('click', () => roAdd('dachfenster')); $('#roAddG')?.addEventListener('click', () => roAdd('gaube'));
  $('#yFit')?.addEventListener('click', () => { push(); const ex = excavation(S.terrain, S.plot, h, 0); h.y0 = Math.round(ex.max * 20) / 20; commit(); toast(`Haus auf +${fmt(h.y0)} m gesetzt (höchster Geländepunkt am Haus).`); });
  $('#sunOpen').onclick = () => { ui.sun = { date: '2026-06-21', hour: 15, ...(ui.sun || {}), on: true }; if (ui.mode === 'grundriss') setMode('aussen'); syncSunbar(); applySun(); saveUi(); };
}
function renderConn() {
  const c = C();
  $('#pConn').innerHTML = `<div class="g2">${num('conn.off', 'Hauseinführung ab linker Hauskante m', c.off, .1, .8)}${num('conn.frost', 'Frosttiefe m', c.frost, .05, .5, 1.5)}</div>
  <div class="h3">Überdeckung der Anschlussleitungen</div><div class="g2">${num('conn.depth.strom', 'Strom m', c.depth.strom, .05, .3, 2)}${num('conn.depth.telekom', 'Telekom m', c.depth.telekom, .05, .3, 2)}${num('conn.depth.wasser', 'Wasser m', c.depth.wasser, .05, .5, 2.5)}${num('conn.depth.gas', 'Gas m', c.depth.gas, .05, .3, 2)}</div>
  <div class="h3">Entwässerung</div><div class="g2">${num('conn.kanal', 'Kanalsohle unter Straße m', c.kanal, .1, 1, 6)}${num('conn.slope', 'Gefälle Grundleitung %', c.slope, .1, .5, 5)}
  ${sel('conn.regen', 'Regenwasser', c.regen, [['zisterne', 'Zisterne + Rigole'], ['versickerung', 'Versickerung'], ['kanal', 'in den Kanal']])}<span></span>
  ${num('conn.zis.x', 'Zisterne/Rigole x m', c.zis.x, .25, 0)}${num('conn.zis.z', 'Zisterne/Rigole Abstand Straße m', c.zis.z, .25, 0)}</div>
  <div class="h3">Haustechnik</div><div class="g2">${sel('conn.heat', 'Wärmeerzeuger', c.heat, Object.entries(GENS).map(([k, g]) => [k, g.n]))}${sel('conn.emit', 'Heizflächen (Standard)', c.emit, [['fbh', 'Fußbodenheizung'], ['hk', 'Heizkörper']])}
  ${num('conn.shaft.x', 'Installationsschacht x m', c.shaft.x, .1, 0)}${num('conn.shaft.z', 'Installationsschacht z m', c.shaft.z, .1, 0)}</div>
  <p class="note" style="margin:0">Maße von Schacht und Einführung ab linker vorderer Hausecke (Straßenseite).</p>
  <div class="h3">Regenwasser bemessen</div>
  <div class="g2">${num('rain.mm', 'Niederschlag mm im Jahr', S.rain.mm, 10, 200, 3000)}${num('rain.persons', 'Personen (WC-Spülung)', S.rain.persons, 1, 0, 30)}${num('rain.garden', 'Gartenfläche zum Gießen m²', S.rain.garden, 5, 0, 5000)}${num('rain.storm', 'Starkregen für Rigole mm', S.rain.storm, 1, 5, 100)}
  ${sel('rain.pore', 'Rigole', String(S.rain.pore), [['0.35', 'Kiesrigole (35 % Poren)'], ['0.95', 'Rigolenkörbe (95 %)']])}${sel('rain.kf', 'Boden', String(S.rain.kf), [['0.0001', 'Kies/Sand, gut durchlässig'], ['0.00001', 'Sand, schluffig'], ['0.000001', 'Lehm, schlecht durchlässig']])}</div>
  ${(() => { const rc = rainNow(); return `<table class="qty kv"><tr><td>Abflusswirksame Fläche</td><td style="text-align:right">${fmt(rc.Au, 0)} m²</td></tr><tr><td>Ertrag Dachflächen</td><td style="text-align:right">${fmt(rc.yield, 0)} m³/Jahr</td></tr><tr><td>Bedarf WC und Garten</td><td style="text-align:right">${fmt(rc.need, 0)} m³/Jahr</td></tr>
  <tr><td><b>Zisterne</b> (6 % nach DIN 1989)</td><td style="text-align:right"><b>${rc.tank} m³</b></td></tr><tr><td><b>Rigole</b> (Überschlag)</td><td style="text-align:right"><b>${fmt(rc.rig, 1)} m³</b></td></tr><tr><td>Deckung des Bedarfs</td><td style="text-align:right">${fmt(rc.cover * 100, 0)} %</td></tr></table>`; })()}
  <p class="note" style="margin:0">Überschlag zur Vorplanung: Abflussbeiwerte Steildach 0,8, Flachdach 0,6, Pflaster 0,6. Versickerung braucht meist eine Genehmigung; Bemessung nach DWA-A 138 durch Fachleute.</p>`;
  bind('#pConn');
}
function renderRooms() {
  const fl = FL(); if (!fl.includes(ui.f)) ui.f = fl.includes(0) ? 0 : fl[0];
  const bo = curBld(); if (!bo) ui.bld = null;
  const rs = bo ? S.rooms.filter(r => r.b === bo.id) : HR().filter(r => r.f === ui.f);
  $('#pRooms').innerHTML = `<div class="ftabs">${fl.map(f => `<button data-f="${f}" aria-pressed="${f === ui.f && !bo}">${fname(f)}</button>`).join('')}${S.objects.filter(o => KINDS[o.k].rooms).map(o => `<button data-b="${esc(o.id)}" aria-pressed="${bo === o}">${esc(o.name)}</button>`).join('')}</div>${bo ? '' : renderWallCard()}
  <p class="note" style="margin:0">${bo ? `x / z ab linker vorderer Ecke von „${esc(bo.name)}“` : 'x / z ab linker vorderer Hausecke'}, Breite / Tiefe in m. Im Grundriss auch per Ziehen oder „Raum zeichnen“.</p>
  ${rs.map(r => { const n = S.photos.filter(p => p.room === r.id).length; return `<div class="room ${r.id === ui.sel ? 'on' : ''}" data-id="${esc(r.id)}"><div class="top"><input type="text" data-r="name" value="${esc(r.name)}" aria-label="Raumname"><select data-r="type" aria-label="Raumtyp">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === r.type ? 'selected' : ''}>${v[0]}</option>`).join('')}</select><button class="x" data-del aria-label="Raum löschen">×</button></div>
  ${HEAT.has(r.type) ? `<label class="f">Heizfläche<select data-r="heat"><option value="">Standard (${EMIT[C().emit][0]})</option>${Object.entries(EMIT).map(([k, [n]]) => `<option value="${k}" ${r.heat === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
  ${r.poly ? '' : `<div class="g4">${['x', 'z', 'w', 'd'].map(k => `<label class="f">${{ x: 'x', z: 'z', w: 'Breite', d: 'Tiefe' }[k]}<input type="number" step=".25" data-r="${k}" value="${r[k]}"></label>`).join('')}</div>`}<small>${fmt(roomArea(r), 1)} m²${r.poly ? ` · ${r.poly.length} Ecken` : ''}${WET.has(r.type) ? ' · Wasser + Abwasser' : ''}${heatedRoom(r) ? ` · ${EMIT[emitOf(r)][0]}${model?.loads?.[r.id] ? `, Heizlast ${fmt(model.loads[r.id].W / 1000, 2)} kW` : ''}` : ''}${n ? ` · <button class="ph" data-ph>${n} Foto${n > 1 ? 's' : ''}</button>` : ''}</small>${bo ? '' : finCard(r)}</div>`; }).join('') || '<p class="note">Noch keine Räume in diesem Geschoss. Im Grundriss mit „Raum zeichnen“ über einen Plan ziehen oder eine Raumliste (CSV) importieren.</p>'}
  <button class="btn" id="addRoom">Raum hinzufügen</button>
  <p class="note" style="margin:0">Raumfläche ${bo ? esc(bo.name) : fname(ui.f)}: <b>${fmt(rs.reduce((a, r) => a + roomArea(r), 0), 1)} m²</b>${!bo && isDG(ui.f) ? ` · Wohnfläche nach WoFlV ${fmt(rs.reduce((a, r) => a + woflv(r).area, 0), 1)} m²` : ''}</p>
  ${(() => { const W = woflvAll(); return `<p class="kpi"><b>${fmt(W.total, 1)} m²</b><span>Wohnfläche Haupthaus nach WoFlV${W.gast.length ? ` · ${W.gast.map(g => `${esc(g.name)} ${fmt(g.a, 1)} m²`).join(', ')}` : ''}</span></p><p class="note" style="margin:0">Dachschrägen: unter 1 m lichter Höhe nicht, 1–2 m zur Hälfte; Keller nicht; Terrassen zu einem Viertel. Grundlage Fertigmaße der Räume.</p>`; })()}`;
  bindWallCard();
  $('#pRooms').querySelectorAll('.ftabs button').forEach(b => b.onclick = () => { if (b.dataset.b) { ui.bld = b.dataset.b; ui.f = 0; } else { ui.bld = null; ui.f = +b.dataset.f; } ui.site = false; renderRooms(); renderUnder(); if (['innen', 'grundriss', 'begehen'].includes(ui.mode)) setMode(ui.mode); else { renderFloors(); build(); } });
  $('#pRooms').querySelectorAll('.room').forEach(el => {
    const r = S.rooms.find(q => q.id === el.dataset.id);
    el.addEventListener('focusin', () => { if (ui.sel !== r.id) { ui.sel = r.id; el.classList.add('on'); build(); } });
    el.querySelectorAll('[data-r]').forEach(inp => inp.addEventListener('change', () => { push(); const k = inp.dataset.r; if (k === 'heat') { if (inp.value) r.heat = inp.value; else delete r.heat; } else r[k] = inp.type === 'number' ? Math.max(k === 'w' || k === 'd' ? .5 : 0, +inp.value || 0) : inp.value; commit(true); }));
    bindFinCard(el, r);
    el.querySelector('[data-del]').onclick = () => { push(); S.rooms = S.rooms.filter(q => q !== r); S.photos.forEach(p => { if (p.room === r.id) p.room = null; }); commit(); };
    el.querySelector('[data-ph]')?.addEventListener('click', () => { ui.phFilter = 'room:' + r.id; renderPhotos(); $('#dPlans').open = true; $('#pPhotos').scrollIntoView({ block: 'start' }); });
  });
  $('#addRoom').onclick = () => { if (isFree() && !bo) { ui.tool = 'roomfind'; if (ui.mode !== 'grundriss') setMode('grundriss'); renderTools(); return toast('In eine von Wänden umschlossene Fläche klicken.'); } push(); const id = uid('r'); S.rooms.push({ id, f: bo ? 0 : ui.f, ...(bo ? { b: bo.id } : {}), name: 'Neuer Raum', type: 'wohnen', x: 0, z: 0, w: Math.min(3, bo ? bo.w : 3), d: Math.min(3, bo ? bo.d : 3) }); ui.sel = id; commit(); };
}
function bind(sel) {
  document.querySelectorAll(sel + ' [data-k]').forEach(inp => inp.addEventListener('change', () => {
    push(); const ks = inp.dataset.k.split('.'); let o = S; ks.slice(0, -1).forEach(k => o = o[k]); const k = ks.at(-1);
    let v = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? +inp.value : inp.value; if (k === 'floors' || ks[0] === 'rain') v = +v; if (inp.type === 'number' && (ks[0] === 'energy' || ks[0] === 'rain')) v = clamp(v, +inp.min || -1e9, inp.max === '' ? 1e9 : +inp.max); if (inp.type === 'number' && isNaN(v)) return;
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
function addObject(k, extra = {}) {
  const K = KINDS[k], P0 = K.plant ? PLANTS[extra.sp] : null, [x, z] = freeSpot(P0 ? P0.b : K.w, P0 ? P0.b : K.d), o = newObject(k, x, z, extra);
  const same = S.objects.filter(q => q.k === k && (!K.plant || q.sp === o.sp)).length; if (same) o.name = `${o.name} ${same + 1}`;
  push(); S.objects.push(o); ui.selObj = o.id;
  if (K.rooms) S.rooms.push({ id: uid('r'), f: 0, b: o.id, name: 'Wohnen', type: 'wohnen', x: 0, z: 0, w: o.w, d: o.d });
  commit(); toast(`${o.name} hinzugefügt – im Grundriss → Lageplan verschieben, drehen (R) oder in der Größe ändern.`);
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
  push(); const c = { ...structuredClone(o), id: uid('o'), name: o.name + ' (Kopie)', x: o.x + 1, z: o.z + 1, ph: undefined };
  S.objects.push(c); S.rooms.filter(r => r.b === o.id).forEach(r => S.rooms.push({ ...r, id: uid('r'), b: c.id, ph: undefined })); ui.selObj = c.id; commit();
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
      body = `<div class="g4">${o2(o, 'x', 'Mitte x')}${o2(o, 'z', 'Mitte z')}${K.plant ? '' : K.g === 'pflanze' ? o2(o, 'w', 'Krone Ø') + o2(o, 'h', 'Höhe', .5) : o.poly ? '' : o2(o, 'w', 'Breite') + o2(o, 'd', 'Tiefe')}</div>`;
      body += gardenCard(o);
      if (K.g !== 'pflanze') body += `<label class="f">Drehung ${fmt(o.rot, 0)}°<input type="range" min="-180" max="180" step="5" data-o="rot" value="${o.rot}"></label>`;
      if (K.floors) body += `<label class="f">Geschosse<select data-o="floors">${[1, 2, 3].map(n => `<option value="${n}" ${(o.floors || 1) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
      if (K.nb) body += `<p class="note" style="margin:0">Steht auf dem Nachbargrundstück: wird gezeichnet und im Schatten berücksichtigt, zählt aber nicht zu Kosten, GRZ und Grenzprüfung.</p>`;
      if (K.g === 'bau') body += `<div class="g2">${o2(o, 'h', 'Wandhöhe m', .1)}<label class="f">Dachform<select data-o="roof">${optsOf([['flach', 'Flachdach'], ['pult', 'Pultdach'], ['sattel', 'Satteldach']], o.roof)}</select></label>
        ${o2(o, 'pitch', 'Dachneigung °', 1)}<label class="f">First<select data-o="ridge">${optsOf([['x', 'entlang der Breite'], ['z', 'entlang der Tiefe']], o.ridge)}</select></label>
        <label class="f">Wände<input type="color" data-o="col" value="${o.col}"></label><label class="f">Dach<input type="color" data-o="roofCol" value="${o.roofCol}"></label></div>`;
      if (K.g === 'wasser') body += `<div class="g2">${o2(o, 'depth', 'Tiefe m', .1)}<label class="f">Form<select data-o="shape">${optsOf([['oval', 'oval / rund'], ['rect', 'rechteckig']], o.shape)}</select></label></div>`;
      if (K.g === 'flaeche' && o.poly) body += `<p class="note" style="margin:0">Freie Fläche mit ${o.poly.length} Ecken, ${fmt(objArea(o), 1)} m².</p>`;
      if (K.g === 'flaeche') body += `<label class="f">Belag<select data-o="mat">${optsOf(Object.entries(SURFACES).map(([k, v]) => [k, v[0]]), o.mat)}</select></label>`;
      if (K.can) body += `<div class="h3">Anschlüsse vom Haupthaus</div><div style="display:flex;flex-wrap:wrap;gap:4px 14px">${K.can.map(m => `<label class="ck"><input type="checkbox" data-c="${m}" ${o.conn?.[m] ? 'checked' : ''}> ${CONN_N[m]}</label>`).join('')}</div>`;
      if (K.rooms) body += `<p class="note" style="margin:0">Räume: im Grundriss oben links „${esc(o.name)}“ wählen und mit „Raum zeichnen“ aufteilen, oder unter „Räume“.</p>`;
      body += phaseBtns('objects', o) + `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" data-a="site">Im Lageplan</button><button class="sm" data-a="dup">Kopieren</button>${K.rooms ? '<button class="sm" data-a="rooms">Räume</button>' : ''}</div>`;
    }
    return `<div class="obj ${on ? 'on' : ''}" data-oid="${esc(o.id)}"><div class="top"><input type="text" data-o="name" value="${esc(o.name)}" aria-label="Name"><small>${K.n}</small><button class="x" data-a="del" aria-label="Löschen">×</button></div>${body}</div>`;
  };
  const fenceCard = (f, i) => {
    const on = ui.selObj === f.id, L = fenceLength(f);
    let body = '';
    if (on) body = `<div class="g2"><label class="f">Art<select data-f="t">${optsOf(Object.entries(FENCES).map(([k, v]) => [k, v.n]), f.t)}</select></label><label class="f">Höhe m<input type="number" step=".1" data-f="h" value="${f.h}"></label></div>
      <label class="ck"><input type="checkbox" data-f="closed" ${f.closed ? 'checked' : ''}> geschlossen (rundherum)</label>
      ${(f.gates || []).map((g, j) => `<div class="top" style="display:flex;gap:6px;align-items:center"><select data-g="${j}" data-gk="k" aria-label="Torart">${optsOf(Object.entries(GATES).map(([k, v]) => [k, v[0]]), g.k)}</select><input type="number" step=".1" data-g="${j}" data-gk="w" value="${g.w}" aria-label="Torbreite" style="width:80px"><small>m</small><button class="x" data-gdel="${j}" aria-label="Tor entfernen">×</button></div>`).join('')}
      ${phaseBtns('fences', f)}<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" data-a="gate">Tor setzen</button><button class="sm" data-a="site">Im Lageplan</button></div>`;
    return `<div class="obj ${on ? 'on' : ''}" data-oid="${esc(f.id)}" data-fence="1"><div class="top"><b style="flex:1;font-size:14px">${FENCES[f.t].n} ${i + 1}</b><small>${fmt(L, 1)} m · ${f.gates?.length || 0} Tor(e)</small><button class="x" data-a="del" aria-label="Löschen">×</button></div>${body}</div>`;
  };
  const q = quants();
  el.innerHTML = `<div class="h3">Hinzufügen</div>
    ${GROUPS.map(([g, n]) => g === 'pflanze' ? plantLib() : `<div class="note" style="margin:0">${n}</div><div class="lib">${Object.entries(KINDS).filter(([, K]) => K.g === g).map(([k, K]) => `<button data-add="${k}">${K.n}</button>`).join('')}</div>`).join('')}
    <div class="note" style="margin:0">Freie Gartenfläche</div>
    <div class="g2"><label class="f">Belag<select id="aMat">${optsOf(Object.entries(SURFACES).map(([k, v]) => [k, v[0]]), ui.areaMat || 'rasen')}</select></label><button class="btn" id="aDraw" style="align-self:end">Fläche zeichnen</button></div>
    ${gardenSummary()}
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
  bindGardenLib(el);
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
      if (k === 'floors') { v = Math.round(clamp(+v || 1, 1, 3)); o.h = Math.round((v * BFH + .1) * 100) / 100; S.rooms.forEach(r => { if (r.b === o.id && r.f > v - 1) r.f = v - 1; }); S.items.forEach(i => { if (i.b === o.id && i.f > v - 1) i.f = v - 1; }); }
      o[k] = v; if (k === 'w' && KINDS[o.k].g === 'pflanze') o.d = v;
      if (inp.type === 'range') { inp.previousSibling.textContent = `Drehung ${fmt(v, 0)}°`; rebuildSoon(); save(); } else commit();
    }));
    c.querySelector('[data-o="rot"]')?.addEventListener('pointerdown', push);
    c.querySelector('[data-o="rot"]')?.addEventListener('change', () => commit());
    c.querySelectorAll('[data-c]').forEach(inp => inp.addEventListener('change', () => { push(); o.conn[inp.dataset.c] = inp.checked; commit(); }));
    if (o) bindGardenCard(c, o);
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

// Doppelhaus: Nachbarhälfte an die Seite mit dem kleineren Grenzabstand, gleiche Kubatur und Dachform
function addNeighbour() {
  const h = H(), P = S.plot, side = h.x <= P.w - (h.x + h.w) ? -1 : 1, roof = ['sattel', 'pult', 'flach'].includes(h.roof) ? h.roof : 'sattel';
  push(); const o = newObject('nachbarhaus', side < 0 ? h.x - h.w / 2 : h.x + h.w * 1.5, h.z + h.d / 2, { name: 'Nachbarhälfte', w: h.w, d: h.d, h: clamp(hTop() - (h.y0 || 0) - .1, 2, 10), roof, pitch: h.pitch, ridge: h.ridge, col: h.color, roofCol: h.roofColor });
  if (umbauOn()) o.ph = 'b'; S.objects.push(o); ui.selObj = o.id; commit(); toast(`Nachbarhälfte ${side < 0 ? 'links' : 'rechts'} angebaut – Lage und Maße unter „Außenanlagen und Nebengebäude“.`);
}
/* ---------- Innenausbau in der Seitenleiste ---------- */
const spName = sp => sp.b ? S.objects.find(o => o.id === sp.b)?.name || 'Nebengebäude' : fname(sp.f);
const spDoors = sp => spaceItems(sp).filter(i => i.k === 'innentuer').map(i => ({ x: i.x, z: i.z, w: i.w, rot: i.rot, name: i.name }))
  .concat(sp.b ? [] : ['front', 'back', 'left', 'right'].flatMap(side => openings(side, sp.f).filter(o => o.door || o.k === 'terrasse').map(o => { const h = H(), c = (o.a + o.b) / 2; return side === 'front' ? { x: c, z: 0, w: o.b - o.a, rot: 0, name: 'die Außentür' } : side === 'back' ? { x: c, z: h.d, w: o.b - o.a, rot: 0, name: 'die Außentür' } : side === 'left' ? { x: 0, z: c, w: o.b - o.a, rot: 90, name: 'die Außentür' } : { x: h.w, z: c, w: o.b - o.a, rot: 90, name: 'die Außentür' }; })));
// Elektro-Vorschlag für Räume (ersetzt nur automatisch gesetzte Elemente)
function suggestElec(spaces) {
  let n = 0;
  for (const sp of spaces) {
    const rooms = sp.rooms(), doors = spDoors(sp);
    for (const r of rooms) {
      S.items = S.items.filter(i => !(i.auto && LIB[i.k].g === 'elektro' && (i.b || null) === (sp.b || null) && (sp.b || i.f === sp.f) && i.x >= r.x - .01 && i.x <= r.x + r.w + .01 && i.z >= r.z - .01 && i.z <= r.z + r.d + .01));
      for (const q of dinSuggest(r, doors)) { const it = newItem(q.k, sp.f, sp.b, q.x, q.z, { rot: q.rot, auto: true, ...(q.name ? { name: q.name } : {}) }); if (r.poly && !sp.b && isFree()) { if (!roomHas(r, it.x, it.z)) { const c = roomCenter(r); it.x = it.x * .7 + c[0] * .3; it.z = it.z * .7 + c[1] * .3; } snapItem(it, [r]); } S.items.push(it); n++; }
    }
  }
  return n;
}
const allSpaces = () => FL().map(f => ({ b: null, f, w: H().w, d: H().d, rooms: () => HR().filter(r => r.f === f) }))
  .concat(S.objects.filter(o => KINDS[o.k].rooms).flatMap(o => Array.from({ length: o.floors || 1 }, (_, f) => ({ b: o.id, f, w: o.w, d: o.d, rooms: () => S.rooms.filter(r => r.b === o.id && (r.f || 0) === f) }))));
// Stromkreise je Gebäude
function allCircuits() {
  const out = [], c = C(), h = H();
  const extra = [['Netzwerk/Router (Technik)', 'B16', 'NYM-J 3×1,5']];
  if (c.heat === 'wp' || c.heat === 'sole') extra.push(['Wärmepumpe', '3× B16', 'NYM-J 5×2,5', 3], ['Wärmepumpe Steuerung/Heizstab', 'B16', 'NYM-J 3×2,5']); else extra.push([GENS[c.heat].n, 'B16', 'NYM-J 3×1,5']);
  if (S.objects.some(o => o.k === 'terrasse')) extra.push(['Außensteckdosen Terrasse/Garten', 'B16', 'NYY-J 3×2,5']);
  for (const o of S.objects) if (o.conn?.strom) {
    if (o.k === 'garage' || o.k === 'doppelgarage') extra.push([`Zuleitung ${o.name} (mit Wallbox)`, '3× B32', 'NYY-J 5×10', 3]);
    else if (KINDS[o.k].rooms) extra.push([`Zuleitung Unterverteilung ${o.name}`, '3× B25', 'NYY-J 5×6', 3]);
    else extra.push([`${o.name} (Pumpe/Beleuchtung)`, 'B16', 'NYY-J 3×2,5']);
  }
  if (S.pv.on) extra.push(['Photovoltaik-Wechselrichter', '3× B16', 'NYM-J 5×2,5', 3]);
  out.push({ name: 'Hauptverteilung ' + (S.name || 'Haus'), rows: circuits(HR().filter(r => FL().includes(r.f)), S.items.filter(i => !i.b && LIB[i.k].g === 'elektro'), extra, fname) });
  for (const o of S.objects.filter(o => KINDS[o.k].rooms && o.conn?.strom)) out.push({ name: 'Unterverteilung ' + o.name, rows: circuits(S.rooms.filter(r => r.b === o.id), S.items.filter(i => i.b === o.id && LIB[i.k].g === 'elektro'), [], () => o.name) });
  for (const o of S.objects.filter(o => (o.k === 'garage' || o.k === 'doppelgarage') && o.conn?.strom)) out.push({ name: 'Unterverteilung ' + o.name, rows: circuits([], [], [['Wallbox 11 kW', '3× B16', 'NYM-J 5×2,5', 3], [`Licht und Steckdosen ${o.name}`, 'B16', 'NYM-J 3×1,5']]) });
  void h; return out;
}
const circTable = rows => `<table class="qty kv"><tr><th>Nr.</th><th>Stromkreis</th><th>Schutz</th><th>Leitung</th><th>FI</th></tr>${rows.map(r => `<tr><td>${r.nr}</td><td>${esc(r.name)}${r.n > 1 ? ` <small>(${r.n})</small>` : ''}</td><td>${r.schutz}</td><td>${r.leitung}</td><td><small>${esc(r.fi)}</small></td></tr>`).join('')}</table>`;
function allItemChecks() {
  const out = [];
  for (const sp of allSpaces()) {
    if (!sp.b && !FL().includes(sp.f)) continue;
    out.push(...itemChecks(spaceItems(sp), sp.rooms(), spDoors(sp), sp, sp.b ? (S.objects.find(o => o.id === sp.b)?.h || 2.5) : fH(sp.f), spName(sp)));
  }
  // Rauchwarnmelder in Schlaf-, Kinderzimmern und Fluren
  for (const sp of allSpaces()) for (const r of sp.rooms().filter(r => ['schlafen', 'kind', 'flur'].includes(r.type))) {
    const has = spaceItems(sp).some(i => i.k === 'rwm' && i.x >= r.x && i.x <= r.x + r.w && i.z >= r.z && i.z <= r.z + r.d);
    if (!has && spaceItems(sp).some(i => LIB[i.k].g === 'elektro')) out.push(['info', `${spName(sp)}: In „${r.name}“ fehlt ein Rauchwarnmelder (Pflicht nach Landesbauordnung).`]);
  }
  return out;
}
function renderAus() {
  const el = $('#pAus'); if (!el) return;
  const sp = space(), its = spaceItems(sp), si = S.items.find(i => i.id === ui.selItem), so = S.ops?.find(o => o.id === ui.selOp);
  const cnt = k => its.filter(i => i.k === k).length, elN = its.filter(i => LIB[i.k].g === 'elektro').length;
  const libBtns = g => Object.entries(LIB).filter(([, L]) => L.g === g).map(([k, L]) => `<button data-place="${k}" data-q="${esc((L.n + ' ' + (L.cat || '')).toLowerCase())}" aria-pressed="${ui.tool === 'place' && ui.placeK === k}">${L.n}</button>`).join('');
  const cats = ['moebel', 'deko', 'licht'], catOf = (k, L) => L.cat || BASE_CAT[k] || 'Wohnen';
  const libCats = () => FURN_CATS.map(c => { const items = Object.entries(LIB).filter(([k, L]) => cats.includes(L.g) && !L.hide && catOf(k, L) === c); return items.length ? `<details class="libcat" ${ui.libOpen === c ? 'open' : ''} data-cat="${esc(c)}"><summary>${esc(c)} <small>${items.length}</small></summary><div class="lib">${items.map(([k, L]) => `<button data-place="${k}" data-q="${esc((L.n + ' ' + c).toLowerCase())}" aria-pressed="${ui.tool === 'place' && ui.placeK === k}">${L.n}${L.price ? ` <small>${eur(L.price)}</small>` : ''}</button>`).join('')}</div></details>` : ''; }).join('');
  let card = '';
  if (si) {
    const L = LIB[si.k], stS = L.stair ? stairSteps(si, sp.b ? 2.5 : fH(si.f)) : null, st = stS ? { ...stS, len: stS.g * (stS.n - 1), fits: stS.gAct >= stS.g - .01 } : null;
    card = `<div class="obj on selcard"><div class="top"><input type="text" data-it="name" value="${esc(si.name)}" aria-label="Name"><small>${L.n}</small></div>
    <div class="g4">${['x', 'z', ...(L.g === 'elektro' ? [] : ['w', 'd'])].map(k => `<label class="f">${{ x: 'x', z: 'z', w: 'Breite', d: 'Tiefe' }[k]}<input type="number" step=".05" data-it="${k}" value="${Math.round(si[k] * 100) / 100}"></label>`).join('')}</div>
    ${['moebel', 'deko', 'licht'].includes(L.g) ? `<div class="g2"><label class="f">Farbe<input type="color" data-itc value="${si.c || L.col}"></label><p class="note" style="margin:0;align-self:end">${itemPrice(si) ? `Richtpreis ${eur(itemPrice(si))}` : ''}${L.lm ? ` · ${L.lm} lm` : ''}${L.wall ? ` · an der Wand in ${fmt(L.y)} m` : ''}${L.hang ? ' · an der Decke' : ''}${si.c ? ' · <a href="#" id="itcReset">Farbe zurücksetzen</a>' : ''}</p></div>` : ''}
    ${L.adj ? adjCard(si, L) : ''}
    ${L.g === 'elektro' ? `<p class="note" style="margin:0">${L.y === 'decke' ? 'An der Decke' : `Montagehöhe ${fmt(L.y)} m`}${si.auto ? ' · aus dem Vorschlag' : ''}</p>` : ''}
    ${st ? `<p class="note" style="margin:0">${st.n} Steigungen à ${fmt(st.h * 100, 1)} cm, Auftritt nötig ${fmt(st.g * 100, 1)} cm, geplant ${fmt(st.gAct * 100, 1)} cm auf der Lauflinie ${st.fits ? '✓' : '<b>– zu knapp</b>'}. Die Decke darüber wird ausgespart.</p>` : ''}
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" data-rot="-90">↺ 90°</button><button class="sm" data-rot="90">↻ 90°</button><button class="sm" id="itDup">Kopieren</button><button class="sm" id="itDel">Löschen</button></div></div>`;
  } else if (so) {
    card = `<div class="obj on selcard"><div class="top"><b>${OPKINDS[so.k].n}</b><small>${so.wall ? 'freie Wand' : { front: 'Straßenseite', back: 'Rückseite', left: 'links', right: 'rechts' }[so.side]} · ${fname(so.f)}</small></div>
    <div class="g4"><label class="f">Art<select data-op="k">${Object.entries(OPKINDS).map(([k, o]) => `<option value="${k}" ${k === so.k ? 'selected' : ''}>${o.n}</option>`).join('')}</select></label>${['pos', 'w', 'h', 'sill'].map(k => `<label class="f">${{ pos: 'Lage', w: 'Breite', h: 'Höhe', sill: 'Brüstung' }[k]}<input type="number" step=".05" data-op="${k}" value="${so[k]}"></label>`).join('')}</div>
    ${phaseBtns('ops', so)}<div style="display:flex;gap:6px"><button class="sm" id="opDel">Löschen</button></div><p class="note" style="margin:0">${so.wall ? 'Lage = Mitte ab Wandanfang.' : 'Lage = Mitte ab linker bzw. vorderer Hausecke.'}</p></div>`;
  }
  const chk = allItemChecks().filter(c => c[1].startsWith(spName(sp) + ':'));
  el.innerHTML = `<p class="note" style="margin:0">Für <b>${esc(spName(sp))}</b> (Geschoss oder Gebäude oben links wählen). Element anklicken, dann im Grundriss auf die Stelle klicken. Ziehen verschiebt, R dreht um 90°, Entf löscht.</p>
  ${sp.b ? '' : `<div class="h3">Einrichtungsstil</div><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:end"><label class="f" style="flex:1">Stil<select id="styK">${Object.entries(STYLES).map(([k, q]) => `<option value="${k}" ${(S.style || 'skandi') === k ? 'selected' : ''}>${q.n}</option>`).join('')}</select></label><button class="btn" id="styRooms">Oberflächen für alle Räume</button><button class="btn" id="styFurn">Möbelfarben angleichen</button><button class="btn" id="styDeco">Deko ergänzen</button></div>
  <p class="note" style="margin:0">Setzt Wandfarbe, Boden, Decke und Fliesenspiegel je Raumtyp, färbt Polster, Holz und Leuchten passend und stellt typische Deko in Wohn- und Schlafräume. Einzelne Räume änderst du danach in der Raumliste unter „Oberflächen“. Rückgängig mit Strg+Z.</p>`}
  <div class="h3">Möbel, Deko und Leuchten</div><input type="search" id="libQ" placeholder="Suchen, z. B. Sofa, Pflanze, Pendel …" value="${esc(ui.libQ || '')}" style="width:100%">
  <div id="libCats">${libCats()}</div>
  ${LIBGROUPS.filter(([g]) => !cats.includes(g)).map(([g, n]) => `<div class="h3">${n}</div><div class="lib">${libBtns(g)}</div>`).join('')}
  ${card}
  <div class="h3">Elektro</div>
  <p class="note" style="margin:0">${elN ? `${cnt('steckdose') + cnt('steckdose2') + cnt('geraet')} Steckdosen, ${cnt('schalter')} Schalter, ${cnt('leuchte')} Leuchten, ${cnt('netz')} Netzwerk, ${cnt('rwm')} Rauchmelder in ${esc(spName(sp))}.` : 'Noch keine Elektro-Elemente.'}</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="elThis">Vorschlag für ${esc(spName(sp))}</button><button class="btn" id="elAll">Vorschlag für alle Gebäude</button></div>
  <p class="note" style="margin:0">${DIN_NOTE} Selbst gesetzte Elemente bleiben beim Vorschlag erhalten.</p>
  <details><summary class="h3" style="cursor:pointer">Stromkreise und Belegung der Verteilung</summary>${allCircuits().map(u => `<p class="note" style="margin:8px 0 4px"><b>${esc(u.name)}</b> · ${u.rows.length} Stromkreise</p>${circTable(u.rows)}`).join('')}<p class="note" style="margin:6px 0 0">Richtwerte für die Abstimmung mit dem Elektriker; Leitungsquerschnitte nach Länge und Verlegeart prüfen lassen.</p></details>
  ${sp.b ? '' : `<div class="h3">Fenster und Außentüren</div>
  <p class="note" style="margin:0">${S.ops ? `${S.ops.filter(o => o.f === sp.f).length} Öffnungen in ${fname(sp.f)}, selbst festgelegt.` : 'Werden automatisch gleichmäßig verteilt.'} Mit dem Werkzeug „Fenster / Außentür“ im Grundriss auf eine Außenwand klicken.</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><label class="f" style="flex:1">Neue Öffnung<select id="opK">${Object.entries(OPKINDS).map(([k, o]) => `<option value="${k}" ${k === (ui.opK || 'fenster') ? 'selected' : ''}>${o.n}</option>`).join('')}</select></label><button class="btn" id="opTool" style="align-self:end">Fenster setzen</button>${S.ops ? '<button class="btn" id="opAuto" style="align-self:end">Wieder automatisch</button>' : ''}</div>`}
  ${chk.length ? `<div class="h3">Prüfung der Einrichtung</div><ul class="chk">${chk.map(([t, m]) => `<li class="${t}">${esc(m.slice(spName(sp).length + 2))}</li>`).join('')}</ul>` : ''}`;
  const libFilter = () => { const q = (ui.libQ || '').trim().toLowerCase(); el.querySelectorAll('#libCats [data-place]').forEach(b => { b.hidden = !!q && !b.dataset.q.includes(q); }); el.querySelectorAll('#libCats details').forEach(d => { const any = [...d.querySelectorAll('[data-place]')].some(b => !b.hidden); d.hidden = !any; if (q) d.open = any; }); };
  const styK = () => $('#styK').value;
  $('#styRooms')?.addEventListener('click', () => { push(); applyStyle(styK(), { rooms: true, furn: false }); commit(); toast(`Stil „${STYLES[styK()].n}“: Oberflächen für ${HR().length} Räume gesetzt.`); });
  $('#styFurn')?.addEventListener('click', () => { push(); applyStyle(styK(), { rooms: false, furn: true }); commit(); toast('Möbelfarben angeglichen.'); });
  $('#styDeco')?.addEventListener('click', () => { push(); const n = decorate(styK()); S.style = styK(); commit(); toast(n ? `${n} Deko-Stücke ergänzt.` : 'Keine weitere Deko nötig.'); });
  $('#libQ').oninput = e => { ui.libQ = e.target.value; libFilter(); }; libFilter();
  el.querySelectorAll('#libCats details').forEach(d => d.ontoggle = () => { if (d.open && !ui.libQ) ui.libOpen = d.dataset.cat; });
  el.querySelectorAll('[data-place]').forEach(b => b.onclick = () => {
    const k = b.dataset.place; if (ui.tool === 'place' && ui.placeK === k) { ui.tool = 'select'; renderTools(); renderAus(); return; }
    ui.placeK = k; ui.tool = 'place'; if (ui.mode !== 'grundriss') { ui.site = false; setMode('grundriss'); } else { ui.site = false; renderFloors(); renderTools(); }
    renderAus(); toast(`${LIB[k].n}: in den Grundriss klicken. Esc beendet.`);
  });
  if (si) {
    el.querySelector('[data-itc]')?.addEventListener('change', e => { push(); si.c = e.target.value; commit(); });
    el.querySelector('#itcReset')?.addEventListener('click', e => { e.preventDefault(); push(); delete si.c; commit(); });
    el.querySelectorAll('[data-it]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.it; if (k === 'name') si.name = inp.value.slice(0, 60) || LIB[si.k].n; else si[k] = clamp(+inp.value || 0, k === 'w' || k === 'd' ? .1 : -5, 80); si.auto = false; commit(); });
    el.querySelectorAll('[data-rot]').forEach(b => b.onclick = () => { push(); si.rot = ((si.rot + +b.dataset.rot) + 540) % 360 - 180; si.auto = false; commit(); });
    bindAdj(el, si);
    $('#itDup').onclick = () => { push(); const c = { ...si, id: uid('i'), x: si.x + .3, z: si.z + .3, auto: false, ph: undefined }; S.items.push(c); ui.selItem = c.id; commit(); };
    $('#itDel').onclick = () => { push(); S.items = S.items.filter(i => i !== si); ui.selItem = null; commit(); };
  }
  if (so) {
    el.querySelectorAll('[data-op]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.op; if (k === 'k') { const K = OPKINDS[inp.value]; Object.assign(so, { k: inp.value, w: K.w, h: K.h, sill: K.sill }); } else so[k] = clamp(+inp.value || 0, k === 'sill' ? 0 : .3, 60); commit(); });
    $('#opDel').onclick = () => { push(); S.ops = S.ops.filter(o => o !== so); ui.selOp = null; commit(); };
  }
  $('#elThis').onclick = () => { push(); const n = suggestElec([sp]); commit(); toast(`${n} Elektro-Elemente vorgeschlagen.`); };
  $('#elAll').onclick = () => { push(); const n = suggestElec(allSpaces()); commit(); toast(`${n} Elektro-Elemente in allen Gebäuden vorgeschlagen.`); };
  $('#opK')?.addEventListener('change', e => { ui.opK = e.target.value; });
  $('#opTool')?.addEventListener('click', () => { ui.opK = $('#opK').value; ui.tool = 'opening'; ui.site = false; if (ui.mode !== 'grundriss') setMode('grundriss'); else { renderFloors(); renderTools(); } toast('Auf eine Außenwand klicken.'); });
  $('#opAuto')?.addEventListener('click', () => { push(); S.ops = null; ui.selOp = null; commit(); });
}

/* ---------- Einbauschränke nach Maß und eigene 3D-Modelle ---------- */
const itemPrice = i => { const L = LIB[i.k]; return L.ppm ? Math.round(L.ppm * i.w * (i.h ?? L.h) / 10) * 10 : L.price || 0; };
const itemH = i => i.h ?? LIB[i.k].h;

// Schrankkörper mit Türen oder Fächern; mit Schräge: vorn hoch, hinten niedrig
function einbauShape(it, g) {
  const L = LIB[it.k], w = it.w, d = it.d, h = itemH(it), h2 = L.slope ? Math.min(h, it.h2 ?? .9) : h, c = it.c || L.col, line = '#8d877c';
  const sh = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(d / 2, h2), new THREE.Vector2(-d / 2, h)]);
  // Profil liegt in (z, y): vorn ist z = -d/2 (Möbel schauen nach -z)
  const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); geo.rotateY(-Math.PI / 2); geo.translate(w / 2, 0, 0);
  const body = new THREE.Mesh(geo, mat(c)); body.castShadow = body.receiveShadow = true; g.add(body);
  const n = it.doors || Math.max(1, Math.round(w / (L.open ? .8 : .5)));
  if (L.open) { for (let y = .38; y < h2 - .05; y += .38) gbox(g, w - .04, .025, d - .03, '#9c8466', 0, y, .01); for (let i = 1; i < n; i++) gbox(g, .02, h - .04, d - .03, '#9c8466', -w / 2 + i * w / n, h / 2, .01); return; }
  for (let i = 1; i < n; i++) gbox(g, .006, h - .06, .006, line, -w / 2 + i * w / n, h / 2, -d / 2 - .003);
  for (let i = 0; i < n; i++) gbox(g, .02, .16, .02, '#b9b4aa', -w / 2 + (i + (i % 2 ? .12 : .88)) * w / n, Math.min(1.05, h * .55), -d / 2 - .015);
}
// Höhe aus Decke oder Dachschräge am Standort
function fitAdj(it) {
  const L = LIB[it.k], f = it.f, cx = it.x, cz = it.z, a = it.rot * RAD, fx = Math.sin(a), fz = -Math.cos(a);
  const clr = (x, z) => { try { const c = clearAt(f, x, z, []); return Number.isFinite(c) ? c : fH(f) - SL; } catch (e) { return fH(f) - SL; } };
  let front = clr(cx + fx * it.d / 2, cz + fz * it.d / 2), back = clr(cx - fx * it.d / 2, cz - fz * it.d / 2); const room = it.b ? 2.45 : fH(f) - SL;
  if (L.slope && back > front + .05) { it.rot = ((it.rot + 180 + 540) % 360) - 180; [front, back] = [back, front]; } // Rücken zur niedrigen Seite
  it.h = Math.round(Math.max(.4, Math.min(front, room) - .02) * 100) / 100;
  if (L.slope) it.h2 = Math.round(Math.max(.3, Math.min(it.h, back - .02)) * 100) / 100;
}
function adjCard(si, L) {
  const n = si.doors || Math.max(1, Math.round(si.w / (L.open ? .8 : .5)));
  return `<div class="g4"><label class="f">Höhe${L.slope ? ' vorn' : ''}<input type="number" step=".05" data-adj="h" value="${itemH(si)}"></label>${L.slope ? `<label class="f">Höhe hinten<input type="number" step=".05" data-adj="h2" value="${si.h2 ?? .9}"></label>` : ''}${L.shape === 'einbau' ? `<label class="f">${L.open ? 'Felder' : 'Türen'}<input type="number" step="1" min="1" max="12" data-adj="doors" value="${n}"></label>` : ''}</div>
  ${L.shape === 'einbau' ? `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" id="adjFit">${L.slope ? 'An Dachschräge anpassen' : 'Bis unter die Decke'}</button></div>` : ''}
  ${si.k === 'eigen' ? `<p class="note" style="margin:0">Modell „${esc(S.models?.[si.mdl]?.name || '')}“ · Breite, Tiefe und Höhe skalieren es.</p>` : ''}`;
}
function bindAdj(el, si) {
  el.querySelectorAll('[data-adj]').forEach(i => i.onchange = () => { push(); const k = i.dataset.adj, v = +i.value; if (k === 'doors') si.doors = Math.round(clamp(v || 1, 1, 12)); else si[k] = clamp(v || .3, .05, 6); if (si.h2 > si.h) si.h2 = si.h; si.auto = false; commit(); });
  const b = el.querySelector('#adjFit'); if (b) b.onclick = () => { push(); fitAdj(si); commit(); toast(`Höhe ${fmt(si.h)} m${si.h2 !== undefined ? `, hinten ${fmt(si.h2)} m` : ''}`); };
}

/* --- eigene Modelle --- */
const mdlCache = new Map();
async function loadModel(id) {
  const m = S.models?.[id]; if (!m) return null;
  if (m.kind === 'obj') { const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js'); return new OBJLoader().parse(m.data); }
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), bin = Uint8Array.from(atob(m.data), c => c.charCodeAt(0));
  return new Promise((res, rej) => new GLTFLoader().parse(bin.buffer, '', gl => res(gl.scene), rej));
}
// auf Einheitsgröße bringen: Boden auf 0, Mitte auf 0, Ausmaße 1 × 1 × 1
function normModel(o) {
  const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), g = new THREE.Group(), inner = new THREE.Group();
  inner.add(o); o.position.sub(new THREE.Vector3(c.x, b.min.y, c.z)); inner.scale.set(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1)); g.add(inner);
  o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return g;
}
function eigenShape(it, g) {
  const ent = mdlCache.get(it.mdl);
  if (ent?.obj) { const c = ent.obj.clone(true); c.scale.set(it.w, itemH(it), it.d); g.add(c); return; }
  gbox(g, it.w, itemH(it), it.d, '#c8c4bc', 0, itemH(it) / 2, 0, mat('#c8c4bc', { transparent: true, opacity: .5 }));
  if (!ent) { mdlCache.set(it.mdl, { p: loadModel(it.mdl).then(o => { if (o) { mdlCache.get(it.mdl).obj = normModel(o); rebuildSoon(); } }).catch(() => toast('3D-Modell konnte nicht geladen werden.')) }); }
}
async function importModel(file) {
  if (file.size > 30e6) return toast(`${file.name}: größer als 30 MB – bitte verkleinern.`);
  const kind = /\.obj$/i.test(file.name) ? 'obj' : 'glb'; let data, obj;
  try {
    if (kind === 'obj') { data = await file.text(); } else if (/\.gltf$/i.test(file.name)) {
      const txt = await file.text(); if (/"uri"\s*:\s*"(?!data:)/.test(txt)) return toast('Diese .gltf-Datei verweist auf weitere Dateien. Bitte als .glb (eine Datei) exportieren.');
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      const sc = await new Promise((res, rej) => new GLTFLoader().parse(txt, '', gl => res(gl.scene), rej)); data = b64Of(await new GLTFExporter().parseAsync(sc, { binary: true }));
    } else data = b64Of(await file.arrayBuffer());
    S.models ||= {}; const id = uid('m'); S.models[id] = { name: file.name.replace(/\.[^.]+$/, '').slice(0, 80), kind, data, w: 1, d: 1, h: 1 };
    obj = await loadModel(id); delete S.models[id];
    const s = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()), mx = Math.max(s.x, s.y, s.z);
    const guess = mx > 200 ? 'mm' : mx > 12 ? 'cm' : 'm', F = { m: 1, cm: .01, mm: .001 }, sz = u => [s.x, s.z, s.y].map(v => fmt(v * F[u])).join(' × ');
    const r = await ask('3D-Modell einfügen', `<label class="f">Name<input name="n" type="text" value="${esc(file.name.replace(/\.[^.]+$/, ''))}"></label>
      <p class="note">Im Modell gespeicherte Einheit:</p>${['m', 'cm', 'mm'].map(u => `<label class="opt"><input type="radio" name="u" value="${u}" ${u === guess ? 'checked' : ''}><span><b>${{ m: 'Meter', cm: 'Zentimeter', mm: 'Millimeter' }[u]}</b> – ergibt ${sz(u)} m (B × T × H)</span></label>`).join('')}
      <p class="note">Das Modell wird im Projekt gespeichert und mitten im aktuellen Geschoss abgestellt. Größe und Drehung kannst du danach ändern.</p>`, [['Abbrechen', ''], ['Einfügen', 'ok', 1]]);
    if (!r) return;
    const k = F[r.u] || 1; push(); S.models[id] = { name: (r.n || 'Modell').slice(0, 80), kind, data, w: s.x * k, d: s.z * k, h: s.y * k };
    const sp = space(), it = newItem('eigen', sp.f, sp.b, (sp.x0 ?? 0) + ((sp.x1 ?? sp.w) - (sp.x0 ?? 0)) / 2, (sp.z0 ?? 0) + ((sp.z1 ?? sp.d) - (sp.z0 ?? 0)) / 2, { name: S.models[id].name.slice(0, 60) });
    Object.assign(it, { mdl: id, w: clamp(s.x * k, .05, 12), d: clamp(s.z * k, .05, 12), h: clamp(s.y * k, .05, 6) });
    mdlCache.set(id, { obj: normModel(obj) }); S.items.push(it); ui.selItem = it.id; if (ui.mode === 'aussen') setMode('innen'); commit(); toast(`„${S.models[id].name}“ eingefügt.`);
  } catch (e) { toast(`${file.name}: kein lesbares 3D-Modell (${e.message || e})`); }
}
/* ---------- Kosten ---------- */
function costMeasures() {
  const h = H(), c = C(), M = {}, add = (k, v) => { if (v > 0) M[k] = (M[k] || 0) + v; };
  const hr = HR().filter(r => FL().includes(r.f)), wfl = hr.filter(r => r.f >= 0).reduce((a, r) => a + roomArea(r), 0);
  const fpA = isFree() ? houseArea() : h.w * h.d; add('gebaeude', wfl || fpA * h.floors * .8); if (h.cellar) add('keller', fpA);
  add('aushub', excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6).vol);
  const m = model || compute();
  let gr = h.z + 2; for (const o of S.objects) if (o.conn && Object.values(o.conn).some(Boolean)) gr += Math.hypot(o.x - (h.x + h.w / 2), o.z - (h.z + h.d / 2)) * .9;
  if (c.regen !== 'kanal') gr += Math.hypot(c.zis.x - (h.x + h.w / 2), c.zis.z - (h.z + h.d)); add('graben', gr);
  ['strom', 'wasser', 'telekom'].forEach(k => add('ha_' + k, 1)); if (c.heat === 'gas') add('ha_gas', 1); add('ha_kanal', 1); add('schacht', 1);
  const rc = rainNow(); if (c.regen === 'zisterne') { add('zisterne', 1); add('rigole', rc.rig); } else if (c.regen === 'versickerung') add('rigole', rc.rig);
  for (const rt of m.rts) { if (rt.scope === 'main' || rt.fbh) continue; let L = 0; for (let i = 1; i < rt.pts.length; i++) L += Math.hypot(rt.pts[i][0] - rt.pts[i - 1][0], rt.pts[i][1] - rt.pts[i - 1][1], rt.pts[i][2] - rt.pts[i - 1][2]); add('l_' + rt.m, L); }
  const allR = HR().filter(r => FL().includes(r.f)).concat(S.rooms.filter(r => r.b));
  add('fbh', allR.filter(r => HEAT.has(r.type)).reduce((a, r) => a + roomArea(r), 0)); add({ wp: 'wp', sole: 'sole', gas: 'therme', oel: 'oel', pellet: 'pellet', fern: 'fern' }[c.heat], 1); if (c.heat === 'sole') add('sonde', energyNow().sonde);
  const hk = HR().filter(r => FL().includes(r.f) && heatedRoom(r) && emitOf(r) === 'hk').length; add('hk', hk); if (hk) M.fbh = Math.max(0, (M.fbh || 0) - HR().filter(r => FL().includes(r.f) && heatedRoom(r) && emitOf(r) === 'hk').reduce((a, r) => a + roomArea(r), 0));
  add('kamin', S.items.filter(i => i.k === 'kamin').length); add('schornstein', (model?.chs || []).reduce((a, ch) => a + (ch.top - ch.y0), 0));
  add('bad', allR.filter(r => r.type === 'bad').length); add('wc', allR.filter(r => r.type === 'wc').length); add('nass', allR.filter(r => r.type === 'kueche' || r.type === 'hwr').length);
  const ci = allCircuits(); add('uv', ci.length); add('kreis', ci.reduce((a, u) => a + u.rows.length, 0));
  const ic = k => S.items.filter(i => i.k === k).length;
  add('sd', ic('steckdose') + ic('steckdose2') + ic('geraet') + ic('herd')); add('schalter', ic('schalter')); add('leuchte', ic('leuchte')); add('netz', ic('netz') + ic('tv')); add('rwm', ic('rwm'));
  add('einrichtung', S.items.filter(i => ['moebel', 'deko', 'licht'].includes(LIB[i.k].g)).reduce((a, i) => a + itemPrice(i), 0)); add('oberflaechen', finishTable().cost);
  add('wallbox', S.objects.filter(o => (o.k === 'garage' || o.k === 'doppelgarage') && o.conn?.strom).length);
  if (S.pv.on) add('pv', pvNow().kwp);
  const area = o => o.shape === 'oval' ? Math.PI * o.w * o.d / 4 : o.w * o.d;
  for (const o of S.objects) { const K = KINDS[o.k]; if (K.g === 'bau') add('b_' + o.k, area(o) * (o.floors || 1)); else if (K.g === 'wasser') add(o.k, area(o)); else if (K.g === 'flaeche') add('f_' + (o.mat === 'beton' ? 'pflaster' : o.mat), objArea(o)); else if (K.plant) add('pflanzen', (PLANTS[o.sp]?.price || 0) * (o.n || 1)); else if (K.g === 'garten' || K.g === 'bewaesserung') add('garten_el', K.price || 0); else if (K.g === 'licht') add('aussenlicht', K.price || 0); else if (K.g === 'anbau') add('anbau', K.price || 0); else add('baum', 1); }
  if (S.facade?.roll) add('rolllaeden', facadeQty().rows.find(r => r.n.startsWith('Rollläden'))?.q || 0);
  for (const f of S.fences) { const L = fenceLength(f) - (f.gates || []).reduce((a, g) => a + g.w, 0); add('z_' + f.t, f.t === 'mauer' || f.t === 'gabione' ? L * f.h : L); for (const g of f.gates || []) add('t_' + g.k, 1); }
  return M;
}
const eur = v => Math.round(v).toLocaleString('de-DE') + ' €';
function tradeCosts() { const cs = costs(S, costMeasuresU()); if (!tradeOn()) return cs; const rows0 = cs.rows.filter(r => r.u !== '%' && tradeCost(r)), net = rows0.reduce((a, r) => a + r.sum, 0), rows = [...rows0, ...cs.rows.filter(r => r.u === '%').map(r => ({ ...r, p: net, sum: net * r.q / 100 }))], byG = {}; for (const q of rows) byG[q.g] = (byG[q.g] || 0) + q.sum; return { rows, net, total: rows.reduce((a, q) => a + q.sum, 0), byG }; }
function costTable(cs, compact) {
  const groups = [...new Set(cs.rows.map(r => r.g))];
  return `<table class="qty kv">${groups.map(g => `<tr class="grp"><th colspan="${compact ? 2 : 4}">${esc(g)}</th><th style="text-align:right">${eur(cs.byG[g])}</th></tr>${compact ? '' : cs.rows.filter(r => r.g === g).map(r => `<tr><td>${esc(r.n)}</td><td style="text-align:right">${r.u === '%' ? '' : fmt(r.q, r.u === 'Stk' ? 0 : 1)}</td><td>${r.u === '%' ? fmt(r.q, 0) + ' %' : r.u}</td><td style="text-align:right">${r.u === '%' ? '' : eur(r.p)}</td><td style="text-align:right">${eur(r.sum)}</td></tr>`).join('')}`).join('')}
  <tr class="grp"><th colspan="${compact ? 2 : 4}">Summe brutto</th><th style="text-align:right">${eur(cs.total)}</th></tr></table>`;
}
function renderCost() {
  const el = $('#pCost'); if (!el) return; const cs = tradeCosts();
  el.innerHTML = `<p class="kpi"><b>${eur(cs.total)}</b><span>geschätzte Kosten brutto${tradeOn() ? ` · Gewerk ${TR().n}` : ''}</span></p>
  <label class="ck"><input type="checkbox" id="costAll" ${ui.costAll ? 'checked' : ''}> Alle Positionen zeigen</label>
  ${costTable(cs, !ui.costAll)}
  ${(() => { const F = finishTable(); return F.tot.length ? `<details><summary class="h3" style="cursor:pointer">Materialmengen Wand, Boden und Decke</summary><table class="tbl"><thead><tr><th>Material</th><th style="text-align:right">Menge</th><th style="text-align:right">Material €</th></tr></thead><tbody>${F.tot.map(q => `<tr><td>${esc(q.n)}<br><small>${esc(q.hint || '')}</small></td><td style="text-align:right">${fmt(q.q, 1)} ${q.u}</td><td style="text-align:right">${eur(q.q * q.p)}</td></tr>`).join('')}</tbody></table><p class="note" style="margin:0">Aus ${F.per.length} Räumen mit festgelegten Oberflächen, Öffnungen abgezogen, mit Verschnitt. Nur Material, ohne Arbeitslohn.</p></details>` : ''; })()}
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="costEdit">Preise anpassen…</button><button class="btn" id="costCsv">Als CSV</button></div>
  <p class="note" style="margin:0">Grobe Schätzung aus den Mengen des Modells mit Richtpreisen (brutto). Preise schwanken regional und mit der Ausstattung stark – für Angebote und Finanzierung immer Fachleute fragen.</p>`;
  $('#costAll').onchange = e => { ui.costAll = e.target.checked; saveUi(); renderCost(); };
  $('#costEdit').onclick = editPrices; $('#costCsv').onclick = () => exportCosts(cs);
}
async function editPrices() {
  const groups = [...new Set(PRICES.map(p => p[1]))];
  const r = await ask('Preise anpassen', `<p class="note" style="margin:0">Einheitspreise brutto in Euro. Leer lassen = Richtwert.</p><div class="scroll" style="max-height:60vh">${groups.map(g => `<div class="h3">${esc(g)}</div><div class="g2">${PRICES.filter(p => p[1] === g).map(([k, , n, u, d]) => `<label class="f">${esc(n)} (${u === '%' ? '%' : '€/' + u})<input name="${k}" type="number" step="any" min="0" placeholder="${d}" value="${Number.isFinite(S.prices[k]) ? S.prices[k] : ''}"></label>`).join('')}</div>`).join('')}</div>`, [['Abbrechen', ''], ['Alle auf Richtwert', 'reset', 2], ['Übernehmen', 'ok', 1]], true);
  if (!r) return; push();
  if (r.v === 'reset') S.prices = {}; else for (const [k] of PRICES) { const v = parseFloat(String(r[k] ?? '').replace(',', '.')); if (Number.isFinite(v) && v >= 0) S.prices[k] = v; else delete S.prices[k]; }
  commit();
}
function exportCosts(cs = tradeCosts()) {
  const rows = [['Gewerk', 'Position', 'Menge', 'Einheit', 'Einheitspreis €', 'Gesamt €']].concat(cs.rows.map(r => [r.g, r.n, r.u === '%' ? fmt(r.q, 0) : fmt(r.q, 2), r.u, r.u === '%' ? '' : fmt(r.p, 2), fmt(r.sum, 2)]), [['', 'Summe brutto', '', '', '', fmt(cs.total, 2)]]);
  return exportFile(`${S.name || 'Haus'} – Kostenschätzung.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}

/* ---------- Regenwasser, Photovoltaik, Sonne, Gelände ---------- */
function rainNow() {
  const h = H(), ov = h.roof === 'flach' ? 0 : OV, roofs = [{ a: (h.w + 2 * ov) * (h.d + 2 * ov), c: RUNOFF[h.roof] }];
  for (const o of S.objects) if (KINDS[o.k].g === 'bau') roofs.push({ a: o.w * o.d, c: RUNOFF[o.roof] || .8 });
  const surfaces = S.objects.filter(o => KINDS[o.k].g === 'flaeche' && o.mat !== 'beet').map(o => ({ a: o.w * o.d, c: RUNOFF[o.mat] ?? .5 }));
  const R0 = S.rain; return rainCalc({ roofs, surfaces, mm: R0.mm, persons: R0.persons, garden: R0.garden, rain: R0.storm, pore: R0.pore, kf: R0.kf });
}
function pvNow() { const faces = simpleRoof() ? pvRoof(houseRoof(), S.loc.north, S.loc.lat) : pvField(), on = faces.filter((F, i) => F.flat || S.pv.faces[i]); return { faces, kwp: on.reduce((a, F) => a + F.kwp, 0), kwh: on.reduce((a, F) => a + F.kwh, 0), n: on.reduce((a, F) => a + F.n, 0) }; }
// Sonnenstunden an einem Punkt für einen Tag (Blick zur Sonne alle 10 Minuten, Verschattung durch Gebäude, Bäume, Zäune)
function sunHours(x, z, y0, dateStr) {
  const [Y, Mo, D] = dateStr.split('-').map(Number); let hrs = 0; const rc = new THREE.Raycaster(), casters = [];
  world.traverse(o => { if (o.isMesh && o.castShadow && o.visible !== false) casters.push(o); });
  for (let t = 4; t <= 22; t += 1 / 6) {
    const sp = sunPos(deTime(Y, Mo - 1, D, t), S.loc.lat, S.loc.lon); if (sp.alt <= 1) continue;
    const v = sunVec(sp.alt, sp.az, S.loc.north); rc.set(Wv(x, y0, z), new THREE.Vector3(v[0], v[1], -v[2])); rc.far = 200;
    if (!rc.intersectObjects(casters, false).length) hrs += 1 / 6;
  }
  return hrs;
}
function applySun() {
  const on = ui.sun?.on; $('#sunbar').style.display = on && ui.mode !== 'grundriss' ? 'flex' : 'none';
  if (!on) { fitSun(); sun.intensity = ui.night ? .05 : dark ? 1.4 : 2.2; invalidate(); return; }
  const [Y, Mo, D] = (ui.sun.date || '2026-06-21').split('-').map(Number), sp = sunPos(deTime(Y, Mo - 1, D, ui.sun.hour), S.loc.lat, S.loc.lon);
  const v = sunVec(Math.max(sp.alt, .5), sp.az, S.loc.north), t = sun.target.position;
  sun.position.set(t.x + v[0] * 70, t.y + v[1] * 70, t.z - v[2] * 70); sun.intensity = ui.night ? .05 : sp.alt > 0 ? (dark ? 1.4 : 2.4) * Math.min(1, .25 + sp.alt / 30) : .05;
  const hh = Math.floor(ui.sun.hour), mm = Math.round((ui.sun.hour - hh) * 60);
  $('#sunVal').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} Uhr · ${sp.alt > 0 ? `Sonnenhöhe ${fmt(sp.alt, 0)}°, aus ${compass(sp.az)} (${fmt(sp.az, 0)}°)` : 'Sonne untergegangen'}`;
  invalidate();
}
async function showSunHours() {
  const d = ui.sun?.date || '2026-06-21', h = H(), spots = S.objects.filter(o => ['terrasse', 'pool', 'teich', 'beet'].includes(o.k)).map(o => [o.name, o.x, o.z]);
  spots.push(['Garten hinter dem Haus', h.x + h.w / 2, Math.min(S.plot.d - 1, h.z + h.d + (S.plot.d - h.z - h.d) / 2)], ['Vorgarten', h.x + h.w / 2, Math.max(1, h.z / 2)]);
  const rows = spots.map(([n, x, z]) => [n, sunHours(x, z, tY(x, z) + .4, d)]);
  ask('Sonnenstunden am ' + d.split('-').reverse().join('.'), `<table class="qty kv">${rows.map(([n, v]) => `<tr><td>${esc(n)}</td><td style="text-align:right"><b>${fmt(v, 1)} h</b></td></tr>`).join('')}</table><p class="note" style="margin:0">Direkte Sonne in 0,4 m Höhe, berechnet alle 10 Minuten mit Verschattung durch Haus, Nebengebäude, Bäume und Zäune. Ort ${fmt(S.loc.lat, 2)}° N, ${fmt(S.loc.lon, 2)}° O, ohne Wolken und ohne Nachbarbebauung.</p>`, [['Schließen', 'ok', 1]]);
}

/* ---------- Heizung und Energie ---------- */
function energyNow() {
  const L = (model || compute()).loads || roomLoads(), vals = Object.values(L), H2 = vals.reduce((a, q) => a + q.HT + q.HV, 0), load = vals.reduce((a, q) => a + q.W, 0);
  const area = HR().filter(r => L[r.id]).reduce((a, r) => a + roomArea(r), 0) + S.rooms.filter(r => r.b && L[r.id]).reduce((a, r) => a + roomArea(r), 0);
  return { ...energyBalance({ H: H2, load, persons: S.energy.persons, gen: C().heat, emit: C().emit, pvKwh: S.pv.on ? pvNow().kwh : 0, bat: S.energy.bat, gt: S.energy.gt, area }), H: H2, load, area };
}
function renderEnergy() {
  const el = $('#pEnergy'); if (!el) return; const E = S.energy, en = energyNow(), L = model?.loads || {}, G = GENS[C().heat], kwh = v => fmt(v, 0) + ' kWh';
  const rows = [['Heizlast Gebäude', `${fmt(en.load / 1000, 1)} kW (${fmt(en.area ? en.load / en.area : 0, 0)} W/m²)`], ['Wärmeerzeuger', `${G.n}, ca. <b>${en.size} kW</b>`],
    ['Heizwärme im Jahr', kwh(en.heat)], ['Warmwasser im Jahr', kwh(en.dhw)], ...(en.jaz ? [['Jahresarbeitszahl (Richtwert)', fmt(en.jaz, 1)], ['Strom für die Wärmepumpe', kwh(en.heatEl)]] : [[{ fern: 'Fernwärme', gas: 'Gas', oel: 'Heizöl', pellet: 'Pellets' }[G.src], kwh(en.fuel) + (en.pellets ? ` (ca. ${fmt(en.pellets, 1)} t)` : '') + (en.oelL ? ` (ca. ${fmt(en.oelL, 0)} l)` : '')]]),
    ['Haushaltsstrom', kwh(en.house)], ...(S.pv.on ? [['PV-Ertrag', kwh(pvNow().kwh)], ['Eigenverbrauch', `${kwh(en.ev)} (${fmt(en.evShare * 100, 0)} % des Ertrags)`], ['Autarkie', fmt(en.aut * 100, 0) + ' %'], ['Einspeisung', kwh(en.feed)]] : []),
    ['Energiekosten im Jahr (Richtwert)', '<b>' + eur(en.cost) + '</b>'], ...(en.sonde ? [['Erdsonden', `${en.sondes} × ca. ${fmt(en.sonde / en.sondes, 0)} m (${fmt(en.sonde, 0)} m gesamt)`]] : []), ...(en.lager ? [['Pelletlager', `ca. ${fmt(en.lager, 1)} m³`]] : []), ...(en.tank ? [['Öltank (1,2 Jahresmengen)', `ca. ${fmt(Math.max(3000, en.tank), 0)} l`]] : [])];
  const rr = HR().filter(r => L[r.id]).concat(S.rooms.filter(r => r.b && L[r.id]));
  el.innerHTML = `<div class="g2">${sel('energy.std', 'Gebäudestandard', E.std, Object.entries(STANDARDS).map(([k, v]) => [k, v.n]))}${num('energy.te', 'Norm-Außentemperatur °C', E.te, 1, -30, 5)}${num('energy.persons', 'Personen im Haushalt', E.persons, 1, 1, 20)}${num('energy.bat', 'Batteriespeicher kWh', E.bat, 1, 0, 100)}</div>
  <p class="kpi"><b>${fmt(en.load / 1000, 1)} kW</b><span>Heizlast · ${en.size} kW Wärmeerzeuger · ${eur(en.cost)} Energiekosten im Jahr</span></p>
  <table class="qty kv">${rows.map(([a, b]) => `<tr><td>${a}</td><td style="text-align:right">${b}</td></tr>`).join('')}</table>
  <details><summary class="h3" style="cursor:pointer">Heizlast je Raum</summary><table class="qty kv"><tr><th>Raum</th><th>°C</th><th>Heizlast</th><th>Heizfläche</th></tr>${rr.map(r => { const q = L[r.id], e = r.b ? 'fbh' : emitOf(r); return `<tr><td>${esc(r.name)} <small>${r.b ? esc(S.objects.find(o => o.id === r.b)?.name || '') : fname(r.f)}</small></td><td>${q.dT + E.te}</td><td style="text-align:right">${fmt(q.W, 0)} W</td><td>${EMIT[e][0]}${e === 'hk' ? ` ${fmt(radiatorLen(q.W).len, 1)} m` : ''}</td></tr>`; }).join('')}</table></details>
  <p class="note" style="margin:0">Überschlag angelehnt an DIN EN 12831 mit typischen U-Werten des Gebäudestandards, Gradtagzahl ${fmt(E.gt, 0)} Kd, Energiepreise ${fmt(PRICE_E.strom * 100, 0)} ct (Strom), ${fmt(PRICE_E.wpstrom * 100, 0)} ct (WP-Tarif), Einspeisung ${fmt(PRICE_E.feed * 100, 0)} ct je kWh. Ersetzt nicht die Heizlastberechnung durch Fachleute.</p>`;
  bind('#pEnergy');
}

/* ---------- Bestandsdokumentation ---------- */
function renderAsb() {
  const el = $('#pAsb'); if (!el) return; const h = H(), P = S.plot;
  el.innerHTML = `<p class="note" style="margin:0">Vor dem Verfüllen einmessen: Verlauf im Lageplan anklicken, Tiefe und Datum eintragen, Foto mit Zollstock zuordnen. So findest du jede Leitung auch Jahre später wieder.</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn pri" id="asbNew">Leitung einmessen</button>${S.asbuilt.length ? '<button class="btn" id="asbCsv">Als CSV</button>' : ''}</div>
  ${S.asbuilt.map(a => { const ph = S.photos.filter(p => p.asb === a.id).length, first = refMeasure(h, P, ...a.pts[0]), last = refMeasure(h, P, ...a.pts.at(-1)); return `<div class="obj ${ui.selAsb === a.id ? 'on' : ''}" data-asb="${esc(a.id)}"><div class="top"><i class="dot" style="background:${MED[a.m].c}"></i><input type="text" data-a="name" value="${esc(a.name)}" aria-label="Bezeichnung"><button class="x" data-del aria-label="Löschen">×</button></div>
    <div class="g4"><label class="f">Leitung<select data-a="m">${Object.entries(MED).map(([k, m]) => `<option value="${k}" ${k === a.m ? 'selected' : ''}>${m.n}</option>`).join('')}</select></label><label class="f">Tiefe m<input type="number" step=".05" data-a="depth" value="${a.depth}"></label><label class="f" style="grid-column:span 2">Datum<input type="date" data-a="date" value="${a.date}"></label></div>
    <small>${a.pts.length > 1 ? `${fmt(polyLen(a.pts), 1)} m · ` : ''}Anfang: ${esc(first.corner)} (${esc(first.border)})${a.pts.length > 1 ? `<br>Ende: ${esc(last.corner)} (${esc(last.border)})` : ''}${ph ? `<br>${ph} Foto${ph > 1 ? 's' : ''}` : ''}</small>
    <label class="f">Notiz<textarea data-a="note" rows="2">${esc(a.note)}</textarea></label></div>`; }).join('')}`;
  $('#asbNew').onclick = () => { ui.site = true; ui.bld = null; ui.tool = 'asbuilt'; if (ui.mode !== 'grundriss') setMode('grundriss'); else { renderFloors(); renderTools(); setMode('grundriss', true); ui.site = true; } renderTools(); toast('Verlauf im Lageplan anklicken, Enter beendet.'); };
  $('#asbCsv')?.addEventListener('click', exportAsbuilt);
  el.querySelectorAll('[data-asb]').forEach(c => {
    const a = S.asbuilt.find(q => q.id === c.dataset.asb);
    c.querySelectorAll('[data-a]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.a; a[k] = k === 'depth' ? clamp(+inp.value || 0, 0, 8) : inp.value; commit(); });
    c.querySelector('[data-del]').onclick = () => { push(); S.asbuilt = S.asbuilt.filter(q => q !== a); S.photos.forEach(p => { if (p.asb === a.id) p.asb = null; }); commit(); };
  });
}
function exportAsbuilt() {
  const h = H(), P = S.plot, rows = [['Bezeichnung', 'Leitung', 'Datum', 'Tiefe m', 'Länge m', 'Punkt', 'x m', 'z m', 'Bezug Hausecke', 'Bezug Grenze', 'Notiz']];
  for (const a of S.asbuilt) a.pts.forEach((p, i) => { const r = refMeasure(h, P, ...p); rows.push([a.name, MED[a.m].n, a.date, fmt(a.depth), fmt(polyLen(a.pts)), i + 1, fmt(p[0]), fmt(p[1]), r.corner, r.border, i ? '' : a.note]); });
  return exportFile(`${S.name || 'Haus'} – Bestandsplan.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}

/* ---------- Nachweise für den Bauantrag (2.2): DIN 277, Abstandsflächen, Stellplätze, Barrierefreiheit ---------- */
const VF_TYPES = new Set(['flur']), TF_TYPES = new Set(['technik']);
const ROOF_VOL = { sattel: .5, pult: .5, walm: .38, zelt: .33, mansard: .7, flach: 0 };
// Flächen nach DIN 277 und umbauter Raum (Brutto-Rauminhalt)
function din277() {
  const rows = []; let bgf = 0, nrf = 0, nuf = 0, vf = 0, tf = 0, bri = 0, gfz = 0;
  for (const f of FL()) {
    const ring = isDG(f) ? houseOutline(FL().filter(q => q >= 0 && !isDG(q)).at(-1)) : houseOutline(f); if (!ring) continue;
    const B = Math.abs(polyArea(ring)), rs = HR().filter(r => r.f === f), net = r => roomSurfaces(r).floor, N = rs.reduce((s, r) => s + net(r), 0), V = rs.filter(r => VF_TYPES.has(r.type)).reduce((s, r) => s + net(r), 0), Tt = rs.filter(r => TF_TYPES.has(r.type)).reduce((s, r) => s + net(r), 0);
    const hh = isDG(f) ? 0 : fH(f); rows.push({ f, B, N, V, T: Tt, NU: N - V - Tt, K: Math.max(0, B - N), bri: B * hh });
    bgf += B; nrf += N; vf += V; tf += Tt; nuf += N - V - Tt; bri += B * hh; if (f >= 0 && !isDG(f)) gfz += B;
  }
  const p = houseRoof(), top = FL().filter(q => q >= 0 && !isDG(q)).at(-1) ?? 0, ringTop = houseOutline(top), A = ringTop ? Math.abs(polyArea(ringTop)) : 0, rise = H().roof === 'flach' ? .3 : (p.field ? p.rise : roofRise(p));
  const roofV = A * rise * (H().roof === 'flach' ? 1 : ROOF_VOL[H().roof] ?? .5); bri += roofV;
  return { rows, bgf, nrf, nuf, vf, tf, kgf: Math.max(0, bgf - nrf), bri, roofV, gfz: gfz / (plotArea() || 1), grz: plotCheck().grz, wfl: HR().filter(r => FL().includes(r.f)).reduce((s, r) => { const w = woflv(r); return s + (w.keller ? 0 : w.area); }, 0) };
}
// Abstandsflächen: Tiefe 0,4 H, mindestens 3 m; H = Wandhöhe, Giebeldreieck zu einem Drittel (vereinfachte Regel vieler Landesbauordnungen)
function abstandsflaechen() {
  const h = H(), S0 = S.permit || {}, fac = S0.abstF ?? .4, min = S0.abstMin ?? 3, f0 = FL().find(f => f >= 0) ?? 0, ring0 = houseOutline(f0); if (!ring0) return { areas: [], bad: 0 };
  const P = polyArea(ring0) < 0 ? [...ring0].reverse() : ring0, eave = hTop(), p = houseRoof(), out = [];
  // erweitertes Grundstück: bis zur Straßenmitte (3 m) darf die Abstandsfläche reichen
  const pp = plotPoly(), ext = insetEdges(pp, pp.map((a, i) => { const b = pp[(i + 1) % pp.length]; return Math.max(a[1], b[1]) < .5 ? -3 : 0; }));
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = V2.dist(a, b); if (L < .3) continue; const u = V2.mul(V2.sub(b, a), 1 / L), n = [u[1], -u[0]];
    let gable = 0; for (let k = 0; k <= 10; k++) { const q = V2.add(V2.add(a, V2.mul(u, L * k / 10)), V2.mul(n, -.3)), y = roofG(p, q[0], q[1]); if (y != null) gable = Math.max(gable, y - eave); }
    const Hw = eave + Math.max(0, gable) / 3 - (h.y0 || 0) * 0, T = Math.max(min, fac * Hw), A = [a, b, V2.add(b, V2.mul(n, T)), V2.add(a, V2.mul(n, T))].map(([x, z]) => [h.x + x, h.z + z]);
    let over = 0; for (let k = 0; k <= 8; k++) for (const s of [0, .5, 1]) { const q = V2.add(V2.add(A[0], V2.mul(V2.sub(A[1], A[0]), k / 8)), V2.mul(V2.sub(A[3], A[0]), s)); if (!inPoly(q[0], q[1], ext)) over = Math.max(over, s * T); }
    const mid = V2.add(V2.mul(V2.add(a, b), .5), [h.x, h.z]), wallTo = S.objects.some(o => KINDS[o.k].nb && inside(o, mid[0] + n[0] * .3, mid[1] + n[1] * .3, .15));
    if (wallTo) continue; // an die Nachbarhälfte angebaut: keine Abstandsfläche
    out.push({ poly: A, T, H: Hw, over, L });
  }
  return { areas: out, bad: out.filter(q => q.over > .05).length };
}
// Stellplätze: vorhandene Garagen und Carports gegen den Bedarf je Wohneinheit
function stellplaetze() {
  const P = S.permit || {}, we = P.we ?? 1, per = P.perWE ?? 2, need = Math.ceil(we * per), have = S.objects.filter(o => ['garage', 'carport'].includes(o.k)).reduce((s, o) => s + (Math.min(o.w, o.d) >= 5.5 ? 2 : 1), 0) + (P.extra ?? 0);
  return { we, per, need, have, ok: have >= need };
}
// Barrierefreiheit nach DIN 18040-2 (Auswahl der wichtigsten Punkte, Richtwerte)
function barrierefrei() {
  const out = [], add = (ok, t) => out.push({ ok, t }), f0 = FL().find(f => f >= 0) ?? 0;
  const doors = S.items.filter(i => i.k === 'innentuer' && !i.b), narrow = doors.filter(i => i.w < .99);
  add(!narrow.length, narrow.length ? `${narrow.length} von ${doors.length} Innentüren schmaler als 1,01 m Rohbaumaß (lichte Breite unter 0,90 m)` : `Alle ${doors.length} Innentüren mit mindestens 0,90 m lichter Breite`);
  const ext = FL().filter(f => f >= 0).flatMap(f => extOpenings(f).filter(o => o.sill < .05 && !o.garage)), extN = ext.filter(o => o.w < .99);
  add(!extN.length, extN.length ? `${extN.length} Außentür(en) schmaler als 0,90 m lichte Breite` : 'Haustür und Außentüren mit mindestens 0,90 m lichter Breite');
  add((H().y0 || 0) < .03 && !(H().cellar && fy(f0) > .2), fy(f0) > .03 ? `Erdgeschoss liegt ${fmt(fy(f0))} m über Gelände: stufenloser Zugang braucht eine Rampe (höchstens 6 % Gefälle, also ca. ${fmt(fy(f0) / .06, 1)} m lang) oder Geländeanpassung` : 'Eingang stufenlos erreichbar');
  for (const r of HR().filter(q => VF_TYPES.has(q.type))) { const w = r.poly ? Math.min(...(() => { const b = polyBox(r.poly); return [b[2] - b[0], b[3] - b[1]]; })()) : Math.min(r.w, r.d); if (w < 1.2) add(false, `${r.name}: Flur nur ${fmt(w)} m breit (mindestens 1,20 m)`); }
  for (const r of HR().filter(q => ['bad', 'wc'].includes(q.type))) {
    const fix = S.items.filter(i => !i.b && i.f === r.f && LIB[i.k]?.wet && roomHas(r, i.x, i.z)).map(itemBox), b = r.poly ? polyBox(r.poly) : [r.x, r.z, r.x + r.w, r.z + r.d]; let fits = false;
    for (let x = b[0] + .1; x + 1.2 <= b[2] - .1 && !fits; x += .1) for (let z = b[1] + .1; z + 1.2 <= b[3] - .1 && !fits; z += .1) if (roomHas(r, x, z) && roomHas(r, x + 1.2, z + 1.2) && !fix.some(q => x < q[2] && x + 1.2 > q[0] && z < q[3] && z + 1.2 > q[1])) fits = true;
    add(fits, `${r.name}: ${fits ? 'Bewegungsfläche 1,20 × 1,20 m frei' : 'keine freie Bewegungsfläche 1,20 × 1,20 m vor den Sanitärobjekten'}`);
    if (r.type === 'bad') { const sh = S.items.some(i => !i.b && i.f === r.f && ['dusche', 'walkin'].includes(i.k) && roomHas(r, i.x, i.z)); add(sh, `${r.name}: ${sh ? 'Dusche vorhanden (bodengleich ausführen, 1,20 × 1,20 m)' : 'keine Dusche – für Barrierefreiheit bodengleiche Dusche vorsehen'}`); }
  }
  const stairs = S.items.filter(i => LIB[i.k]?.stair && !i.b); if (FL().filter(f => f >= 0 && !isDG(f)).length > 1) add(stairs.every(i => i.w >= 1.0), stairs.length ? (stairs.every(i => i.w >= 1.0) ? 'Treppe mindestens 1,00 m breit (Treppenlift nachrüstbar)' : 'Treppe schmaler als 1,00 m – Treppenlift wird eng') : 'Mehrgeschossig: Treppe einzeichnen und Breite prüfen');
  return out;
}
function renderNach() {
  const el = $('#pNach'); if (!el) return; const D = din277(), A = abstandsflaechen(), St = stellplaetze(), B = barrierefrei(), P = S.permit || {};
  el.innerHTML = `<div class="h3">Flächen nach DIN 277</div><table class="tbl"><thead><tr><th>Geschoss</th><th style="text-align:right">BGF</th><th style="text-align:right">NRF</th><th style="text-align:right">KGF</th></tr></thead><tbody>${D.rows.map(r => `<tr><td>${fname(r.f)}</td><td style="text-align:right">${fmt(r.B, 1)}</td><td style="text-align:right">${fmt(r.N, 1)}</td><td style="text-align:right">${fmt(r.K, 1)}</td></tr>`).join('')}
  <tr><td><b>Summe</b></td><td style="text-align:right"><b>${fmt(D.bgf, 1)}</b></td><td style="text-align:right"><b>${fmt(D.nrf, 1)}</b></td><td style="text-align:right"><b>${fmt(D.kgf, 1)}</b></td></tr></tbody></table>
  <p class="note" style="margin:0">m² · NRF zwischen den Wandoberflächen = Nutzfläche ${fmt(D.nuf, 1)} + Technikfläche ${fmt(D.tf, 1)} + Verkehrsfläche ${fmt(D.vf, 1)} · Wohnfläche (WoFlV) ${fmt(D.wfl, 1)} m²</p>
  <p class="kpi"><b>${fmt(D.bri, 0)} m³</b><span>Brutto-Rauminhalt (umbauter Raum), davon Dach ca. ${fmt(D.roofV, 0)} m³ · GRZ ${fmt(D.grz, 2)} · GFZ ${fmt(D.gfz, 2)}</span></p>
  <div class="h3">Abstandsflächen</div><div class="g2"><label class="f">Faktor (H × …)<input type="number" step=".05" min=".2" max="1" data-pm="abstF" value="${P.abstF ?? .4}"></label><label class="f">Mindesttiefe m<input type="number" step=".5" min="0" max="10" data-pm="abstMin" value="${P.abstMin ?? 3}"></label></div>
  <label class="ck"><input type="checkbox" id="abstShow" ${ui.abst ? 'checked' : ''}> im Lageplan und in 3D zeigen</label>
  <ul class="chk">${A.areas.map((q, i) => `<li class="${q.over > .05 ? 'warn' : 'ok'}">Wand ${i + 1} (${fmt(q.L, 1)} m): H = ${fmt(q.H)} m, Tiefe ${fmt(q.T)} m${q.over > .05 ? ` – reicht ${fmt(q.over)} m über die Grenze` : ''}</li>`).join('')}</ul>
  <div class="h3">Stellplätze</div><div class="g3"><label class="f">Wohneinheiten<input type="number" min="1" max="20" step="1" data-pm="we" value="${St.we}"></label><label class="f">Stellplätze je WE<input type="number" min="0" max="4" step=".5" data-pm="perWE" value="${St.per}"></label><label class="f">weitere offene Stellplätze<input type="number" min="0" max="20" step="1" data-pm="extra" value="${P.extra ?? 0}"></label></div>
  <p class="note" style="margin:0" ${St.ok ? '' : 'style="color:#c0392b"'}>${St.ok ? '✓' : '✗'} benötigt ${St.need}, vorhanden ${St.have} (Garagen und Carports im Lageplan zählen mit). Die Zahl je Wohneinheit regelt die Stellplatzsatzung der Gemeinde.</p>
  <div class="h3">Barrierefreiheit (DIN 18040-2)</div><ul class="chk">${B.map(q => `<li class="${q.ok ? 'ok' : 'warn'}">${esc(q.t)}</li>`).join('')}</ul>
  <p class="note" style="margin:0">Alle Werte sind Richtwerte nach den üblichen Regeln. Maßgeblich sind Landesbauordnung, Bebauungsplan und die Prüfung durch Entwurfsverfasser und Bauamt.</p>`;
  el.querySelectorAll('[data-pm]').forEach(inp => inp.onchange = () => { push(); S.permit = { ...(S.permit || {}), [inp.dataset.pm]: +inp.value }; commit(); });
  $('#abstShow').onchange = e => { ui.abst = e.target.checked; saveUi(); build(); };
}
function buildAbst() {
  if (!ui.abst || !(ui.site || ui.mode === 'aussen')) return; const A = abstandsflaechen();
  for (const q of A.areas) { const sh = new THREE.Shape(q.poly.map(([x, z]) => new THREE.Vector2(x, -z))), m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: q.over > .05 ? '#e74c3c' : '#2ecc71', transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = .12; add(m, { deco: 1 }); }
}
/* ---------- Gewerke-Modus ---------- */
const TRADES = {
  alle: { n: 'Alle Gewerke' },
  sanitaer: { n: 'Sanitär', med: ['wasser', 'warmwasser', 'abwasser', 'regen'], it: k => !!LIB[k].wet, cost: (k, g) => g === 'Sanitär' || ['l_wasser', 'l_warmwasser', 'l_abwasser', 'l_regen', 'schacht', 'zisterne', 'rigole', 'ha_wasser', 'ha_kanal'].includes(k) },
  heizung: { n: 'Heizung', med: ['heizung', 'gas', 'oel'], it: k => LIB[k].g === 'heiz', cost: (k, g) => g === 'Heizung' || ['l_heizung', 'l_gas', 'ha_gas'].includes(k) },
  elektro: { n: 'Elektro', med: ['strom', 'telekom'], it: k => LIB[k].g === 'elektro', cost: (k, g) => g === 'Elektro' || g === 'Photovoltaik' || ['l_strom', 'l_telekom', 'ha_strom', 'ha_telekom'].includes(k) },
  rohbau: { n: 'Rohbau / Maurer', med: [], it: k => !!LIB[k].stair || k === 'innentuer' || k === 'schornstein', cost: (k, g) => g === 'Umbau' || ['gebaeude', 'keller', 'schornstein'].includes(k) },
  dach: { n: 'Dachdecker / Zimmerer', med: ['regen'], it: () => false, cost: (k, g) => g === 'Photovoltaik' },
  tiefbau: { n: 'Tiefbau / Erdarbeiten', med: ['strom', 'telekom', 'wasser', 'gas', 'abwasser', 'regen'], scopes: ['main', 'ext', 'site'], it: () => false, cost: (k, g) => ['Erdarbeiten', 'Hausanschlüsse', 'Entwässerung'].includes(g) || k === 'sonde' },
  galabau: { n: 'Garten- und Landschaftsbau', med: [], it: () => false, cost: (k, g) => g === 'Außenanlagen' || g === 'Zäune' },
  innenausbau: { n: 'Innenausbau / Tischler', med: [], it: k => LIB[k].g === 'moebel' || k === 'innentuer' || !!LIB[k].stair, cost: (k, g) => k === 'einrichtung' },
  maler: { n: 'Maler / Bodenleger / Einrichtung', med: [], it: k => ['moebel', 'deko', 'licht'].includes(LIB[k].g), cost: (k, g) => g === 'Einrichtung' }
};
const TR = () => TRADES[ui.trade] || TRADES.alle;
const tradeOn = () => ui.trade && ui.trade !== 'alle';
const tradeItem = k => !tradeOn() || TR().it(k);
const tradeCost = r => !tradeOn() || r.g === 'Zuschläge' || TR().cost(r.k, r.g);
function setTrade(t) {
  ui.trade = TRADES[t] ? t : 'alle';
  for (const k of Object.keys(MED)) ui.layers[k] = !tradeOn() || TR().med.includes(k);
  renderLayers(); commit(); saveUi(); if (tradeOn()) toast(`Gewerk ${TR().n}: Darstellung, Listen, Kosten und Exporte zeigen nur dieses Gewerk.`);
}

/* ---------- Bauablauf, Bautagebuch, Angebote und Budget ---------- */
const PHASES = [['Planung und Genehmigung', 90], ['Erdarbeiten, Keller/Bodenplatte', 21], ['Rohbau', 35], ['Dachstuhl und Dach', 14], ['Fenster und Außentüren', 7], ['Rohinstallation Haustechnik', 21], ['Estrich und Trocknung', 35], ['Innenputz und Trockenbau', 21], ['Fliesen und Bodenbeläge', 21], ['Malerarbeiten', 14], ['Fassade', 21], ['Außenanlagen', 21], ['Abnahme und Einzug', 3]];
const addDays = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const deDate = d => d ? d.split('-').reverse().join('.') : '–';
function phaseDates() { let cur = S.phases[0]?.start || today(); return S.phases.map(q => { const st = q.start || cur, en = addDays(st, q.days); cur = en; return { ...q, st, en }; }); }
function budgetRows() {
  const cs = costs(S, costMeasures()), groups = [...new Set([...Object.keys(cs.byG), ...S.offers.map(o => o.g)])];
  return groups.map(g => { const os = S.offers.filter(o => o.g === g && o.status !== 'abgelehnt'), won = os.filter(o => o.status === 'beauftragt'), best = won.length ? won.reduce((a, o) => a + o.amount, 0) : os.length ? Math.min(...os.map(o => o.amount)) : null;
    return { g, est: cs.byG[g] || 0, off: best, state: won.length ? 'beauftragt' : os.length ? `${os.length} Angebot${os.length > 1 ? 'e' : ''}` : '–' }; });
}
function renderBau() {
  const el = $('#pBau'); if (!el) return; const ph = phaseDates(), t0 = ph.length ? new Date(ph[0].st) : null, tEnd = ph.length ? new Date(ph.at(-1).en) : null, span = t0 ? Math.max(1, (tEnd - t0) / 864e5) : 1;
  const br = budgetRows(), estSum = br.reduce((a, q) => a + q.est, 0), planSum = br.reduce((a, q) => a + (q.off ?? q.est), 0), groups = [...new Set(PRICES.map(p => p[1]))];
  el.innerHTML = `<div class="h3">Bauzeitenplan</div>
  ${ph.length ? `<div class="gantt">${ph.map((q, i) => `<div class="gr" data-ph="${i}"><input type="text" data-p="name" value="${esc(q.name)}" aria-label="Abschnitt"><input type="date" data-p="start" value="${q.start}" title="leer = direkt nach dem vorigen"><input type="number" data-p="days" value="${q.days}" min="1" title="Dauer in Tagen"><input type="checkbox" data-p="done" ${q.done ? 'checked' : ''} title="erledigt"><button class="x" data-del aria-label="Löschen">×</button>
    <div class="bar"><i style="margin-left:${((new Date(q.st) - t0) / 864e5) / span * 100}%;width:${Math.max(1, q.days / span * 100)}%" class="${q.done ? 'done' : ''}"></i><small>${deDate(q.st)} – ${deDate(q.en)}</small></div></div>`).join('')}</div>
  <p class="note" style="margin:0">Fertigstellung voraussichtlich <b>${deDate(ph.at(-1).en)}</b>. Leeres Startdatum = direkt im Anschluss.</p>` : '<p class="note" style="margin:0">Noch kein Zeitplan.</p>'}
  <div style="display:flex;gap:6px;flex-wrap:wrap">${ph.length ? '' : '<label class="f">Baubeginn<input type="date" id="phStart"></label><button class="btn pri" id="phTpl" style="align-self:end">Typischen Bauablauf anlegen</button>'}<button class="btn" id="phAdd" style="align-self:end">+ Abschnitt</button></div>
  <div class="h3">Bautagebuch</div>
  <div class="g2"><label class="f">Datum<input type="date" id="tbDate" value="${today()}"></label><label class="f">Abschnitt<select id="tbPh"><option value="">–</option>${S.phases.map(q => `<option value="${esc(q.id)}">${esc(q.name)}</option>`).join('')}</select></label></div>
  <label class="f">Titel<input type="text" id="tbTitle" placeholder="z. B. Bodenplatte betoniert"></label><label class="f">Notiz<textarea id="tbNote" rows="2" placeholder="Wetter, Firmen vor Ort, Mängel, Absprachen"></textarea></label><button class="btn" id="tbAdd">Eintrag speichern</button>
  ${[...S.diary].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map(q => { const n = S.photos.filter(p => p.dia === q.id).length, pq = S.phases.find(x => x.id === q.phase); return `<div class="obj" data-tb="${esc(q.id)}"><div class="top"><b>${deDate(q.date)}</b><small>${pq ? esc(pq.name) : ''}</small><button class="x" data-del aria-label="Löschen">×</button></div><div>${esc(q.title)}</div>${q.note ? `<small>${esc(q.note)}</small>` : ''}${n ? `<small>${n} Foto${n > 1 ? 's' : ''}</small>` : ''}</div>`; }).join('')}
  <p class="note" style="margin:0">Fotos ordnest du unter „Pläne und Fotos“ einem Eintrag zu.</p>
  <div class="h3">Angebote und Budget</div>
  <div class="g2">${num('budget', 'Budget gesamt €', S.budget || '', 1000, 0)}<span></span></div>
  <div class="g2"><label class="f">Gewerk<select id="anG">${groups.concat(['Sonstiges']).map(g => `<option>${esc(g)}</option>`).join('')}</select></label><label class="f">Firma<input type="text" id="anF"></label><label class="f">Betrag brutto €<input type="number" id="anA" min="0" step="100"></label><label class="f">Status<select id="anS"><option value="offen">offen</option><option value="beauftragt">beauftragt</option></select></label></div><button class="btn" id="anAdd">Angebot eintragen</button>
  ${S.offers.map(o => `<div class="obj" data-an="${esc(o.id)}"><div class="top"><b>${esc(o.firm || 'Firma')}</b><small>${esc(o.g)}</small><button class="x" data-del aria-label="Löschen">×</button></div><div class="g2"><label class="f">Betrag €<input type="number" data-o="amount" value="${o.amount}"></label><label class="f">Status<select data-o="status">${['offen', 'beauftragt', 'abgelehnt'].map(k => `<option ${o.status === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div></div>`).join('')}
  <table class="qty kv"><tr><th>Gewerk</th><th>Schätzung</th><th>Angebot</th><th>Stand</th></tr>${br.map(q => `<tr><td>${esc(q.g)}</td><td style="text-align:right">${eur(q.est)}</td><td style="text-align:right">${q.off == null ? '–' : eur(q.off)}</td><td><small>${q.state}</small></td></tr>`).join('')}
  <tr class="grp"><th>Summe</th><th style="text-align:right">${eur(estSum)}</th><th style="text-align:right">${eur(planSum)}</th><th></th></tr></table>
  ${S.budget ? `<p class="kpi"><b style="color:${planSum > S.budget ? '#b3261e' : '#2e7d32'}">${planSum > S.budget ? '−' : '+'}${eur(Math.abs(S.budget - planSum))}</b><span>${planSum > S.budget ? 'über' : 'unter'} dem Budget (Angebote, sonst Schätzung)</span></p>` : ''}`;
  bind('#pBau');
  el.querySelectorAll('[data-ph]').forEach(row => { const q = S.phases[+row.dataset.ph];
    row.querySelectorAll('[data-p]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.p; q[k] = k === 'done' ? inp.checked : k === 'days' ? Math.max(1, Math.round(+inp.value || 1)) : inp.value; commit(); });
    row.querySelector('[data-del]').onclick = () => { push(); S.phases = S.phases.filter(x => x !== q); commit(); }; });
  $('#phTpl')?.addEventListener('click', () => { push(); const st = $('#phStart').value || today(); S.phases = PHASES.map(([n, d], i) => ({ id: uid('ph'), name: n, start: i ? '' : st, days: d, done: false })); commit(); });
  $('#phAdd').onclick = () => { push(); S.phases.push({ id: uid('ph'), name: 'Bauabschnitt', start: S.phases.length ? '' : today(), days: 7, done: false }); commit(); };
  $('#tbAdd').onclick = () => { const t = $('#tbTitle').value.trim(), n = $('#tbNote').value.trim(); if (!t && !n) return toast('Bitte Titel oder Notiz eintragen.'); push(); S.diary.push({ id: uid('tb'), date: $('#tbDate').value || today(), title: t, note: n, phase: $('#tbPh').value || null }); commit(); toast('Eintrag gespeichert.'); };
  el.querySelectorAll('[data-tb]').forEach(c => c.querySelector('[data-del]').onclick = () => { push(); S.diary = S.diary.filter(q => q.id !== c.dataset.tb); S.photos.forEach(p => { if (p.dia === c.dataset.tb) p.dia = null; }); commit(); });
  $('#anAdd').onclick = () => { const a = +$('#anA').value; if (!a) return toast('Bitte einen Betrag eintragen.'); push(); S.offers.push({ id: uid('an'), g: $('#anG').value, firm: $('#anF').value.trim(), amount: a, date: today(), status: $('#anS').value, note: '' }); commit(); };
  el.querySelectorAll('[data-an]').forEach(c => { const o = S.offers.find(q => q.id === c.dataset.an);
    c.querySelectorAll('[data-o]').forEach(inp => inp.onchange = () => { push(); o[inp.dataset.o] = inp.dataset.o === 'amount' ? Math.max(0, +inp.value || 0) : inp.value; commit(); });
    c.querySelector('[data-del]').onclick = () => { push(); S.offers = S.offers.filter(q => q !== o); commit(); }; });
}

/* ---------- Varianten ---------- */
const variantData = () => { const p = JSON.parse(snapState()); delete p.variants; delete p.assets; return p; };
function metricsOf(p) {
  const keep = S, keepM = model;
  try {
    S = migrate(JSON.parse(JSON.stringify(p))); S.assets = keep.assets; S.variants = [];
    const m = compute(); model = m; const q = quants(), cs = costs(S, costMeasures()), pv = S.pv.on ? pvNow() : null;
    let len = 0; for (const rt of m.rts) if (rt.scope !== 'main' && !rt.fbh) for (let i = 1; i < rt.pts.length; i++) len += Math.hypot(rt.pts[i][0] - rt.pts[i - 1][0], rt.pts[i][1] - rt.pts[i - 1][1], rt.pts[i][2] - rt.pts[i - 1][2]);
    const wfl = HR().filter(r => r.f >= 0 && FL().includes(r.f)).reduce((a, r) => a + roomArea(r), 0) + S.rooms.filter(r => r.b).reduce((a, r) => a + roomArea(r), 0);
    return { wfl, rooms: S.rooms.length, len, grz: q.grz, sealed: q.sealed, total: cs.total, warn: m.checks.filter(c => c[0] === 'warn').length + allItemChecks().filter(c => c[0] === 'warn').length, pv: pv ? pv.kwh : 0, heat: C().heat === 'wp' ? 'Wärmepumpe' : 'Gas' };
  } finally { S = keep; model = keepM; }
}
async function compareVariants() {
  const cols = [['Aktueller Stand', variantData()], ...S.variants.map(v => [v.name, v.p])], ms = cols.map(([, p]) => metricsOf(p));
  const rowsDef = [['Wohnfläche (Räume)', m => fmt(m.wfl, 1) + ' m²'], ['Räume', m => m.rooms], ['Leitungen gesamt', m => fmt(m.len, 0) + ' m'], ['Grundflächenzahl', m => fmt(m.grz, 2)], ['Befestigte Fläche', m => fmt(m.sealed, 0) + ' m²'], ['Heizung', m => m.heat], ['PV-Ertrag', m => m.pv ? fmt(m.pv, 0) + ' kWh/a' : '–'], ['Kosten (Schätzung)', m => eur(m.total)], ['Warnungen', m => m.warn]];
  ask('Varianten vergleichen', `<div class="scroll"><table class="qty kv"><tr><th></th>${cols.map(([n]) => `<th>${esc(n)}</th>`).join('')}</tr>${rowsDef.map(([n, f]) => `<tr><td>${n}</td>${ms.map(m => `<td>${f(m)}</td>`).join('')}</tr>`).join('')}</table></div>`, [['Schließen', 'ok', 1]], true);
}
function renderVariants() {
  const el = $('#pVar'); if (!el) return;
  el.innerHTML = `<p class="note" style="margin:0">Mehrere Planungsstände in einem Projekt, z. B. „Gästehaus hinten“ und „Gästehaus links“. Laden ersetzt den aktuellen Stand (Rückgängig möglich).</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn pri" id="varSave">Aktuellen Stand als Variante sichern</button>${S.variants.length ? '<button class="btn" id="varCmp">Vergleichen</button>' : ''}</div>
  ${S.variants.map(v => `<div class="obj" data-v="${esc(v.id)}"><div class="top"><input type="text" data-vn value="${esc(v.name)}" aria-label="Name der Variante"><small>${esc(v.date)}</small></div><div style="display:flex;gap:6px"><button class="sm" data-load>Laden</button><button class="sm" data-upd>Mit aktuellem Stand überschreiben</button><button class="sm" data-del>Löschen</button></div></div>`).join('')}`;
  $('#varSave').onclick = async () => { const r = await ask('Variante sichern', `<label class="f">Name<input name="n" value="Variante ${S.variants.length + 1}" autofocus></label>`); if (!r) return; push(); S.variants.push({ id: uid('v'), name: (r.n || '').trim().slice(0, 60) || 'Variante', date: new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }), p: variantData() }); commit(); toast('Variante gesichert.'); };
  $('#varCmp')?.addEventListener('click', compareVariants);
  el.querySelectorAll('[data-v]').forEach(c => {
    const v = S.variants.find(q => q.id === c.dataset.v);
    c.querySelector('[data-vn]').onchange = e => { v.name = e.target.value.slice(0, 60) || 'Variante'; save(); };
    c.querySelector('[data-load]').onclick = () => { push(); const keepV = S.variants, a = S.assets; S = migrate(JSON.parse(JSON.stringify(v.p))); S.assets = a; S.variants = keepV; ui.sel = ui.selObj = ui.selItem = ui.selOp = null; commit(); toast(`„${v.name}“ geladen.`); };
    c.querySelector('[data-upd]').onclick = () => { push(); v.p = variantData(); v.date = new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }); commit(); };
    c.querySelector('[data-del]').onclick = () => { push(); S.variants = S.variants.filter(q => q !== v); commit(); };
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
  if (p.dia) { const a = S.diary.find(q => q.id === p.dia); return a ? 'Tagebuch: ' + (a.title || a.date) : 'Eintrag gelöscht'; }
  if (p.asb) { const a = S.asbuilt.find(q => q.id === p.asb); return a ? 'Bestand: ' + a.name : 'Bestand gelöscht'; }
  if (p.m) return 'Anschluss ' + MED[p.m].n; return 'Allgemein'; }
function assignOpts(p) {
  const fl = FL();
  const og = (label, list) => `<optgroup label="${esc(label)}">${list.map(r => `<option value="room:${esc(r.id)}" ${p.room === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`;
  return `<option value="">Allgemein</option>${fl.map(f => og('Räume ' + fname(f), HR().filter(r => r.f === f))).join('')}${S.objects.filter(o => KINDS[o.k].rooms).map(o => og('Räume ' + o.name, S.rooms.filter(r => r.b === o.id))).join('')}<optgroup label="Nebengebäude und Garten">${S.objects.filter(o => KINDS[o.k].g !== 'flaeche').map(o => `<option value="obj:${esc(o.id)}" ${p.obj === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</optgroup>${S.diary.length ? `<optgroup label="Bautagebuch">${S.diary.slice(-30).reverse().map(a => `<option value="dia:${esc(a.id)}" ${p.dia === a.id ? 'selected' : ''}>${esc((a.date ? a.date.split('-').reverse().join('.') + ' ' : '') + (a.title || 'Eintrag'))}</option>`).join('')}</optgroup>` : ''}${S.asbuilt.length ? `<optgroup label="Bestand (wie gebaut)">${S.asbuilt.map(a => `<option value="asb:${esc(a.id)}" ${p.asb === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</optgroup>` : ''}<optgroup label="Anschlüsse">${Object.entries(MED).map(([k, m]) => `<option value="m:${k}" ${p.m === k ? 'selected' : ''}>${m.n}</option>`).join('')}</optgroup>`;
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
  else { p.room = r.as.startsWith('room:') ? r.as.slice(5) : null; p.obj = r.as.startsWith('obj:') ? r.as.slice(4) : null; p.m = r.as.startsWith('m:') ? r.as.slice(2) : null; p.asb = r.as.startsWith('asb:') ? r.as.slice(4) : null; p.dia = r.as.startsWith('dia:') ? r.as.slice(4) : null; p.note = r.nt; p.date = r.dt; }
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
const isCad = f => /\.(dxf|ifc)$/i.test(f.name), isModel = f => /\.(glb|gltf|obj)$/i.test(f.name);

async function handleFiles(files) {
  files = [...files]; if (!files.length) return;
  const proj = files.find(isProj); if (proj) { const t = await proj.text(); if (/\.json$/i.test(proj.name) && /"type"\s*:\s*"Feature(Collection)?"/.test(t.slice(0, 4000))) { const g = geoFromGeoJson(t); return importParcel(g.feats, g.crs, proj.name); } return openProjectText(t, null, proj.name); }
  for (const f of files.filter(isCsv)) await importCsv(await f.text(), f.name);
  if (files.some(isGeo)) await handleGeoFiles(files.filter(isGeo));
  for (const f of files.filter(isModel)) await importModel(f);
  for (const f of files.filter(isCad)) { const t = await f.text(); if (/\.ifc$/i.test(f.name)) await importIfc(t, f.name); else await importDxf(t, f.name); }
  const media = files.filter(f => isImg(f) || isPdf(f));
  const other = files.filter(f => !isImg(f) && !isPdf(f) && !isCsv(f) && !isProj(f) && !isCad(f) && !isModel(f) && !isGeo(f));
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
    <label class="opt"><input type="radio" name="t" value="sample"><span><b>Beispielhaus</b> – zweigeschossig mit Keller und allen Anschlüssen.</span></label>
    ${Object.entries(TEMPLATES).map(([k, t]) => `<label class="opt"><input type="radio" name="t" value="${k}"><span><b>${esc(t.n)}</b> – ${esc(t.d)}</span></label>`).join('')}
    <p class="note" style="margin:0">Vorlagen enthalten Räume, Zuweg und Terrasse; Elektro wird nach DIN 18015 vorgeschlagen. Alles lässt sich danach ändern.</p>`, [['Abbrechen', ''], ['Anlegen', 'ok', 1]], true);
  if (!r) return;
  hist = []; if (TEMPLATES[r.t]) { S = migrate(JSON.parse(JSON.stringify(TEMPLATES[r.t].make()))); suggestElec(allSpaces()); } else S = r.t === 'sample' ? sampleFull() : baseProject(); S.name = r.n && r.n !== 'Mein Haus' ? r.n : TEMPLATES[r.t]?.n || r.n || S.name; filePath = null; ui.s = null; ui.sel = null; commit();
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
  const rows = [['Name', 'Typ', 'Geschoss', 'x', 'z', 'Breite', 'Tiefe', 'Fläche', 'Gebäude']].concat(S.rooms.slice().sort((a, b) => (a.b ? 1 : 0) - (b.b ? 1 : 0) || a.f - b.f).map(r => [r.name, r.type, fname(r.f), dec(r.x), dec(r.z), dec(r.w), dec(r.d), dec(roomArea(r)), r.b ? S.objects.find(o => o.id === r.b)?.name || '' : 'Wohnhaus']));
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
  const PK = S.pk || {}, pki = (k, l, ph = '') => `<label class="f">${l}<input type="text" data-pk="${k}" value="${esc(PK[k] || '')}" placeholder="${ph}"></label>`;
  $('#pData').innerHTML = `<label class="f">Sprache / Language<select id="langSel"><option value="de" ${LANG === 'de' ? 'selected' : ''}>Deutsch</option><option value="en" ${LANG === 'en' ? 'selected' : ''}>English</option></select></label>${LANG === 'en' ? '<p class="note" style="margin:0">Plans, bills of quantities and permit documents stay in German (German standards and authorities).</p>' : ''}
  <label class="f">Projektname<input type="text" id="pnIn" value="${esc(S.name)}"></label>
  <details class="sub"><summary>Plankopf für Pläne und Leistungsverzeichnis</summary><div class="g2">${pki('bauherr', 'Bauherr')}${pki('ort', 'Baustelle (Adresse)')}${pki('gemarkung', 'Gemarkung')}${pki('flur', 'Flur')}${pki('flst', 'Flurstück')}${pki('stand', 'Planstand', 'z. B. Entwurf, Index A')}</div>${pki('verfasser', 'Entwurfsverfasser (Name, Kammer-Nr.)', 'für Bauantrag nach Landesbauordnung')}<p class="note" style="margin:0">Erscheint im Schriftfeld jeder Planseite und im Kopf des Leistungsverzeichnisses.</p></details>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="dNew">Neu…</button><button class="btn" id="dOpen">Öffnen…</button><button class="btn pri" id="dSave">Speichern</button><button class="btn" id="dSaveAs">Speichern unter…</button></div>
  <div class="h3">Exportieren</div>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn pri" id="ePdf">Planmappe (PDF)</button><button class="btn pri" id="eDxf">Zeichnung (DXF für CAD)</button></div>
  <p class="note" style="margin:0">Für Architekt und Planer: PDF in A3 mit Plänen im Maßstab, DXF mit Layern für AutoCAD, ArchiCAD, Allplan, Vectorworks oder LibreCAD (dort auch als DWG speicherbar).</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="eSvg">Schnitt (SVG)</button><button class="btn" id="ePng">3D-Ansicht (PNG)</button><button class="btn" id="eLines">Leitungsliste (CSV)</button><button class="btn" id="eRooms">Raumliste (CSV)</button><button class="btn" id="eSite">Außenanlagen (CSV)</button><button class="btn" id="eIfc">Gebäudemodell (IFC)</button><button class="btn" id="eCost">Kosten (CSV)</button></div>
  <p class="note" style="margin:0">Die Raumliste ist zugleich Vorlage für den CSV-Import: in einer Tabellenkalkulation bearbeiten und wieder hineinziehen. Spalten: Name; Typ; Geschoss; x; z; Breite; Tiefe (oder nur Fläche).</p>
  <button class="btn" id="dLic">Lizenzen Dritter</button>
  <p class="note" style="margin:0">${NATIVE ? 'Änderungen werden laufend automatisch gesichert und beim nächsten Start wiederhergestellt.' : 'Im Browser wird automatisch lokal gesichert; zum Weitergeben „Speichern“ nutzen.'} Bilder sind in der .hausplan-Datei enthalten.</p>`;
  $('#langSel').onchange = e => setLang(e.target.value);
  $('#pnIn').onchange = e => { S.name = e.target.value.trim() || 'Unbenannt'; save(); };
  $('#pData').querySelectorAll('[data-pk]').forEach(i => i.onchange = () => { push(); S.pk ||= {}; const v = i.value.trim().slice(0, 120); if (v) S.pk[i.dataset.pk] = v; else delete S.pk[i.dataset.pk]; save(); });
  $('#dNew').onclick = newProject; $('#dOpen').onclick = openProject; $('#dSave').onclick = () => saveProject(false); $('#dSaveAs').onclick = () => saveProject(true);
  $('#dLic').onclick = showLicenses;
  $('#eSvg').onclick = exportSvg; $('#ePdf').onclick = exportPdf; $('#eDxf').onclick = exportDxf; $('#eSite').onclick = exportSite; $('#ePng').onclick = exportPng; $('#eLines').onclick = exportLines; $('#eRooms').onclick = exportRooms;
  $('#eIfc').onclick = exportIfc; $('#eCost').onclick = () => exportCosts();
}

/* ---------- Pläne des Architekten übernehmen: DXF und IFC zu Wänden und Räumen (2.2) ---------- */
// DXF lesen: LINE, LWPOLYLINE/POLYLINE (mit Bögen), ARC, TEXT/MTEXT; Einheit aus $INSUNITS
function parseDxf(txt) {
  const L = txt.replace(/\r/g, '').split('\n'), pairs = []; for (let i = 0; i + 1 < L.length; i += 2) pairs.push([+L[i].trim(), L[i + 1].trim()]);
  let units = 0, i = 0; const ents = [];
  for (let k = 0; k < pairs.length; k++) if (pairs[k][0] === 9 && pairs[k][1] === '$INSUNITS') { units = +pairs[k + 1]?.[1] || 0; break; }
  while (i < pairs.length && !(pairs[i][0] === 2 && pairs[i][1] === 'ENTITIES')) i++;
  let cur = null, vtxOwner = null;
  const close = () => { if (!cur) return; if (cur.type === 'VERTEX' && vtxOwner) vtxOwner.pts.push([cur.x, cur.y, cur.bulge || 0]); else if (cur.type !== 'SEQEND' && cur.type !== 'VERTEX') { ents.push(cur); if (cur.type === 'POLYLINE') vtxOwner = cur; } if (cur.type === 'SEQEND') vtxOwner = null; cur = null; };
  for (i++; i < pairs.length; i++) {
    const [c, v] = pairs[i]; if (c === 0) { close(); if (v === 'ENDSEC') break; cur = { type: v, layer: '0', pts: [] }; continue; } if (!cur) continue;
    if (c === 8) cur.layer = v; else if (c === 1 || c === 3) cur.text = (cur.text || '') + v.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, x) => String.fromCharCode(parseInt(x, 16)));
    else if (c === 10) { if (cur.type === 'LWPOLYLINE') cur.pts.push([+v, 0, 0]); else cur.x = +v; } else if (c === 20) { if (cur.type === 'LWPOLYLINE') cur.pts.at(-1)[1] = +v; else cur.y = +v; }
    else if (c === 42) { if (cur.type === 'LWPOLYLINE' && cur.pts.length) cur.pts.at(-1)[2] = +v; else cur.bulge = +v; }
    else if (c === 11) cur.x2 = +v; else if (c === 21) cur.y2 = +v; else if (c === 40) cur.r = +v; else if (c === 50) cur.a0 = +v; else if (c === 51) cur.a1 = +v; else if (c === 70) cur.flags = +v;
  }
  close();
  const scale = { 1: .0254, 2: .3048, 4: .001, 5: .01, 6: 1 }[units] || 0;
  return { ents, units, scale };
}
// Segmente aus DXF-Elementen (Bögen in Stücken)
function dxfSegments(ents, layers) {
  const segs = [], arc = (cx, cy, r, a0, a1) => { let s = a0 * RAD, e = a1 * RAD; if (e <= s) e += Math.PI * 2; const n = Math.max(2, Math.ceil((e - s) * r / .3)); const out = []; for (let k = 0; k <= n; k++) { const t = s + (e - s) * k / n; out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return out; };
  const bulgePts = (p, q, b) => { if (!b) return [p, q]; const d = Math.hypot(q[0] - p[0], q[1] - p[1]), th = 4 * Math.atan(b), r = d / (2 * Math.sin(th / 2)), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, h = r * Math.cos(th / 2), nx = -(q[1] - p[1]) / d, ny = (q[0] - p[0]) / d, cx = mx + nx * h * Math.sign(b), cy = my + ny * h * Math.sign(b), a0 = Math.atan2(p[1] - cy, p[0] - cx), a1 = Math.atan2(q[1] - cy, q[0] - cx); return b > 0 ? arc(cx, cy, Math.abs(r), a0 / RAD, a1 / RAD) : arc(cx, cy, Math.abs(r), a1 / RAD, a0 / RAD).reverse(); };
  for (const e of ents) { if (!layers.has(e.layer)) continue;
    if (e.type === 'LINE') segs.push({ a: [e.x, e.y], b: [e.x2, e.y2], layer: e.layer });
    else if ((e.type === 'LWPOLYLINE' || e.type === 'POLYLINE') && e.pts.length > 1) { const P = e.pts, closed = (e.flags & 1) === 1; for (let k = 0; k < P.length - (closed ? 0 : 1); k++) { const p = P[k], q = P[(k + 1) % P.length], pts = bulgePts(p, q, p[2]); for (let j = 1; j < pts.length; j++) segs.push({ a: pts[j - 1], b: pts[j], layer: e.layer }); } }
    else if (e.type === 'ARC') { const pts = arc(e.x, e.y, e.r, e.a0, e.a1); for (let j = 1; j < pts.length; j++) segs.push({ a: pts[j - 1], b: pts[j], layer: e.layer }); }
  }
  return segs.filter(s => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) > 1e-6);
}
// Wandkanten zu Wänden: parallele Linienpaare im Abstand 8–60 cm werden zur Mittelachse mit Dicke; übrige Linien als Wände mit Standarddicke
function segsToWalls(segs, singleT = .175) {
  const used = new Set(), walls = [], dir = s => { const d = V2.sub(s.b, s.a), L = V2.len(d); return { d: V2.mul(d, 1 / L), L }; };
  const idx = segs.map((s, i) => ({ s, i, ...dir(s) })).sort((x, y) => y.L - x.L);
  for (const A of idx) { if (used.has(A.i) || A.L < .2) continue;
    let best = null;
    for (const B of idx) { if (B.i === A.i || used.has(B.i) || B.L < .1) continue; const cr = Math.abs(A.d[0] * B.d[1] - A.d[1] * B.d[0]); if (cr > .02) continue;
      const v = V2.sub(B.s.a, A.s.a), dist = Math.abs(v[0] * A.d[1] - v[1] * A.d[0]); if (dist < .07 || dist > .62) continue;
      const pr = p => (p[0] - A.s.a[0]) * A.d[0] + (p[1] - A.s.a[1]) * A.d[1], b0 = Math.min(pr(B.s.a), pr(B.s.b)), b1 = Math.max(pr(B.s.a), pr(B.s.b)), o0 = Math.max(0, b0), o1 = Math.min(A.L, b1);
      if (o1 - o0 < Math.min(A.L, B.L) * .5) continue; if (!best || dist < best.dist || (Math.abs(dist - best.dist) < .01 && o1 - o0 > best.o1 - best.o0)) best = { B, dist, o0, o1 }; }
    if (best) { used.add(A.i); used.add(best.B.i); const n = [-A.d[1], A.d[0]], side = Math.sign((best.B.s.a[0] - A.s.a[0]) * n[0] + (best.B.s.a[1] - A.s.a[1]) * n[1]) || 1, off = V2.mul(n, side * best.dist / 2);
      walls.push({ a: V2.add(V2.add(A.s.a, V2.mul(A.d, best.o0)), off), b: V2.add(V2.add(A.s.a, V2.mul(A.d, best.o1)), off), t: Math.round(best.dist * 1000) / 1000 }); }
  }
  for (const A of idx) if (!used.has(A.i) && A.L >= .3) walls.push({ a: A.s.a, b: A.s.b, t: singleT, single: 1 });
  return joinWallEnds(walls);
}
// Wandenden zusammenführen: Enden nahe einer anderen Achse auf deren Achse oder deren Ende ziehen, damit Räume geschlossen werden
function joinWallEnds(walls) {
  for (const w of walls) for (const k of ['a', 'b']) {
    let best = null; for (const q of walls) { if (q === w) continue; const d = V2.sub(q.b, q.a), L2 = d[0] ** 2 + d[1] ** 2 || 1, t = clamp(((w[k][0] - q.a[0]) * d[0] + (w[k][1] - q.a[1]) * d[1]) / L2, 0, 1), p = V2.add(q.a, V2.mul(d, t)), dist = V2.dist(p, w[k]), lim = Math.max(w.t, q.t) * .75 + .02; if (dist < lim && (!best || dist < best.dist)) best = { p: t < .02 ? q.a : t > .98 ? q.b : p, dist }; }
    if (best) w[k] = [...best.p];
  }
  return walls.filter(w => V2.dist(w.a, w.b) > .1);
}
// Übernehmen: Wände in ein Geschoss, Räume aus geschlossenen Flächen, Namen aus Texten
function applyImport(walls, texts, f, opts = {}) {
  const xs = walls.flatMap(w => [w.a[0], w.b[0]]), ys = walls.flatMap(w => [w.a[1], w.b[1]]); if (!xs.length) return toast('Keine Wände gefunden.');
  const x0 = opts.origin ? opts.origin[0] : Math.min(...xs), y0 = opts.origin ? opts.origin[1] : Math.min(...ys), tr = p => [Math.round((p[0] - x0) * 1000) / 1000, Math.round((p[1] - y0) * 1000) / 1000];
  push(); const h = H();
  if (!isFree()) toFree(); void h;
  if (opts.replace !== false) { const ids = new Set(S.walls.filter(w => w.f === f).map(w => w.id)); S.walls = S.walls.filter(w => w.f !== f); S.ops = (S.ops || []).filter(o => !ids.has(o.wall)); S.rooms = S.rooms.filter(r => r.b || r.f !== f); }
  const outerT = Math.max(...walls.map(w => w.t)), made = walls.map(w => ({ id: uid('w'), f, a: tr(w.a), b: tr(w.b), k: w.t >= .3 || (w.t >= outerT - .02 && outerT >= .24) ? 'aussen' : w.t <= .13 ? 'trocken' : 'innen', t: clamp(w.t, .05, 1) }));
  S.walls.push(...made);
  // Außenwände: Wände auf dem äußeren Rand als Außenwand markieren
  const fpAll = wallFaces(made).filter(q => q.area < -.5).sort((a, b) => a.area - b.area)[0]?.p;
  if (fpAll) for (const w of made) { const m = V2.mul(V2.add(w.a, w.b), .5); if (fpAll.some((p, i) => { const q = fpAll[(i + 1) % fpAll.length], d = V2.sub(q, p), L2 = d[0] ** 2 + d[1] ** 2 || 1, t = clamp(((m[0] - p[0]) * d[0] + (m[1] - p[1]) * d[1]) / L2, 0, 1); return V2.dist(m, V2.add(p, V2.mul(d, t))) < .05; })) { w.k = 'aussen'; w.t = Math.max(w.t, .24); } }
  // Räume
  const faces = wallFaces(made).filter(q => q.area > 1.5); let n = 0;
  for (const q of faces) { const b = polyBox(q.p), c = polyCentroid(q.p), tx = texts.map(t => ({ ...t, p: tr(t.p) })).filter(t => inPoly(t.p[0], t.p[1], q.p) && /[A-Za-zÄÖÜäöü]{2}/.test(t.s) && !/m²|m2\b|qm\b/i.test(t.s)).sort((a, b2) => V2.dist(a.p, c) - V2.dist(b2.p, c));
    const name = (tx[0]?.s || `Raum ${++n}`).replace(/\\P/g, ' ').replace(/\{\\[^;]*;|\}/g, '').trim().slice(0, 40), type = roomTypeOf(name, Math.abs(q.area));
    S.rooms.push({ id: uid('r'), f, name, type, x: b[0], z: b[1], w: b[2] - b[0], d: b[3] - b[1], poly: q.p.map(p => [...p]) }); }
  for (const o of opts.ops || []) { const w = made[o.wi]; if (w) S.ops.push({ id: uid('o'), f, wall: w.id, side: null, k: o.door ? 'tuer' : 'fenster', w: o.w, h: o.h, sill: o.sill, pos: o.pos }); }
  normalizeFree(); commit(); ui.f = f;
  toast(`${made.length} Wände und ${faces.length} Räume übernommen${opts.ops?.length ? `, ${opts.ops.length} Öffnungen` : ''}. Bitte Wandarten und Raumtypen prüfen.`);
}
function roomTypeOf(name, a) {
  const n = name.toLowerCase(), M = [[/bad|dusche/, 'bad'], [/wc|gäste-?wc|toilette/, 'wc'], [/küche|kochen/, 'kueche'], [/wohn|essen|living/, 'wohnen'], [/schlaf|eltern/, 'schlafen'], [/kind/, 'kind'], [/flur|diele|gang|eingang|treppe|garderobe/, 'flur'], [/hwr|hauswirt|wasch/, 'hwr'], [/technik|heiz|hausanschl/, 'technik'], [/büro|arbeit|gast/, 'arbeiten'], [/abstell|vorrat|keller|ankleide/, 'abstell'], [/garage/, 'garage'], [/hobby/, 'hobby']];
  for (const [re, t] of M) if (re.test(n) && TYPES[t]) return t; return a < 4 ? 'abstell' : 'wohnen';
}
async function importDxf(txt, name) {
  let D; try { D = parseDxf(txt); } catch (e) { return toast('DXF nicht lesbar: ' + (e.message || e)); }
  const layers = {}; for (const e of D.ents) if (['LINE', 'LWPOLYLINE', 'POLYLINE', 'ARC'].includes(e.type)) layers[e.layer] = (layers[e.layer] || 0) + 1;
  const names = Object.keys(layers).sort((a, b) => layers[b] - layers[a]); if (!names.length) return toast('Im DXF wurden keine Linien gefunden.');
  const pre = l => /wand|wall|mauer|a-wall|tragend|waende/i.test(l), anyPre = names.some(pre);
  const sizes = D.ents.flatMap(e => e.type === 'LINE' ? [Math.hypot(e.x2 - e.x, e.y2 - e.y)] : []), med = sizes.sort((a, b) => a - b)[sizes.length >> 1] || 1, auto = D.scale || (med > 100 ? .001 : med > 10 ? .01 : 1);
  const r = await ask('DXF übernehmen', `<p class="note" style="margin:0">${esc(name)} · ${D.ents.length} Elemente. Gewählte Layer werden zu Wänden: parallele Linien im Abstand 8–60 cm ergeben eine Wand mit dieser Dicke, Räume entstehen aus geschlossenen Flächen, Raumnamen aus Texten darin.</p>
    <div class="g2"><label class="f">Einheit der Zeichnung<select name="u">${[[.001, 'Millimeter'], [.01, 'Zentimeter'], [1, 'Meter']].map(([v, n]) => `<option value="${v}" ${v === auto ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="f">Geschoss<select name="f">${FL().filter(f => !isDG(f)).map(f => `<option value="${f}" ${f === ui.f ? 'selected' : ''}>${fname(f)}</option>`).join('')}</select></label></div>
    <div class="note" style="margin:0">Layer:</div><div style="max-height:180px;overflow:auto">${names.map((l, i) => `<label class="ck" style="display:block"><input type="checkbox" name="L${i}" ${(anyPre ? pre(l) : i === 0) ? 'checked' : ''}> ${esc(l)} <small>(${layers[l]})</small></label>`).join('')}</div>
    <label class="ck"><input type="checkbox" name="rep" checked> Wände und Räume dieses Geschosses ersetzen</label>`, [['Abbrechen', ''], ['Übernehmen', 'ok', 1]], true);
  if (!r) return; const sel = new Set(names.filter((l, i) => r['L' + i])); if (!sel.size) return toast('Kein Layer gewählt.');
  const s = +r.u, segs = dxfSegments(D.ents, sel).map(q => ({ a: V2.mul(q.a, s), b: V2.mul(q.b, s) })), texts = D.ents.filter(e => (e.type === 'TEXT' || e.type === 'MTEXT') && e.text).map(e => ({ s: e.text, p: [e.x * s, e.y * s] }));
  if (segs.length > 6000) return toast('Zu viele Linien auf den gewählten Layern – bitte nur den Wand-Layer wählen.');
  applyImport(segsToWalls(segs), texts, +r.f, { replace: !!r.rep });
}
/* ---------- IFC (STEP) ---------- */
function parseStep(txt) {
  const map = new Map(), re = /#(\d+)\s*=\s*([A-Z0-9_]+)\s*\(([\s\S]*?)\);\s*(?=#\d+\s*=|ENDSEC)/g; let m;
  const parseArgs = s => { let i = 0; const val = () => { while (s[i] === ' ' || s[i] === '\n' || s[i] === '\r' || s[i] === '\t') i++; const c = s[i];
      if (c === '(') { i++; const arr = []; while (true) { while (/\s/.test(s[i])) i++; if (s[i] === ')') { i++; break; } arr.push(val()); while (/\s/.test(s[i])) i++; if (s[i] === ',') i++; } return arr; }
      if (c === "'") { let j = i + 1, out = ''; while (j < s.length) { if (s[j] === "'" && s[j + 1] === "'") { out += "'"; j += 2; continue; } if (s[j] === "'") break; out += s[j++]; } i = j + 1; return { str: out.replace(/\\X2\\([0-9A-F]+)\\X0\\/g, (_, h) => h.match(/.{4}/g).map(x => String.fromCharCode(parseInt(x, 16))).join('')).replace(/\\X\\([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) }; }
      if (c === '#') { let j = i + 1; while (/\d/.test(s[j])) j++; const r = +s.slice(i + 1, j); i = j; return { ref: r }; }
      if (c === '.') { const j = s.indexOf('.', i + 1); const e = s.slice(i + 1, j); i = j + 1; return { en: e }; }
      if (c === '$' || c === '*') { i++; return null; }
      if (/[A-Z]/.test(c)) { let j = i; while (/[A-Z0-9_]/.test(s[j])) j++; const t = s.slice(i, j); i = j; const v = val(); return { typed: t, v: Array.isArray(v) ? v[0] : v }; }
      let j = i; while (j < s.length && !/[,)\s]/.test(s[j])) j++; const n = +s.slice(i, j); i = j; return n; };
    const out = []; while (i < s.length) { while (/\s/.test(s[i])) i++; if (i >= s.length) break; out.push(val()); while (/\s/.test(s[i])) i++; if (s[i] === ',') i++; else break; } return out; };
  while ((m = re.exec(txt))) { try { map.set(+m[1], { t: m[2], a: parseArgs(m[3]) }); } catch (e) { /* Zeile überspringen */ } }
  return map;
}
function ifcModel(txt) {
  const M = parseStep(txt), get = r => r && M.get(r.ref), byType = t => [...M.entries()].filter(([, e]) => e.t === t);
  let unit = 1; for (const [, e] of byType('IFCSIUNIT')) if (e.a[1]?.en === 'LENGTHUNIT') unit = e.a[2]?.en === 'MILLI' ? .001 : e.a[2]?.en === 'CENTI' ? .01 : 1;
  const pt = r => { const e = get(r); return e ? e.a[0].map(Number) : [0, 0, 0]; }, dirv = r => { const e = get(r); return e ? e.a[0].map(Number) : null; };
  // 2D-Transformation (x, y, Drehung) und Höhe einer Platzierungskette
  const ax = r => { const e = get(r); if (!e) return { x: 0, y: 0, z: 0, c: 1, s: 0 }; const p = pt(e.a[0]), d = e.t === 'IFCAXIS2PLACEMENT3D' ? dirv(e.a[2]) : dirv(e.a[1]); const L = d ? Math.hypot(d[0], d[1]) || 1 : 1; return { x: p[0], y: p[1], z: p[2] || 0, c: d ? d[0] / L : 1, s: d ? d[1] / L : 0 }; };
  const comp = (A, B) => ({ x: A.x + A.c * B.x - A.s * B.y, y: A.y + A.s * B.x + A.c * B.y, z: A.z + B.z, c: A.c * B.c - A.s * B.s, s: A.s * B.c + A.c * B.s });
  const place = r => { const e = get(r); if (!e) return ax(null); const rel = ax(e.a[1]); return e.a[0] ? comp(place(e.a[0]), rel) : rel; };
  const apply = (T, p) => [T.x + T.c * p[0] - T.s * p[1], T.y + T.s * p[0] + T.c * p[1]];
  // Grundriss eines Körpers: Profil des ersten extrudierten Körpers
  const body = e => { const rep = get(e.a[6]); if (!rep) return null; for (const sr of rep.a[2] || []) { const s = get(sr); for (const ir of s?.a[3] || []) { let it = get(ir); if (it?.t === 'IFCBOOLEANCLIPPINGRESULT' || it?.t === 'IFCBOOLEANRESULT') it = get(it.a[1]); if (it?.t !== 'IFCEXTRUDEDAREASOLID') continue;
        const prof = get(it.a[0]), P = ax(it.a[1]), depth = +it.a[3] * unit; let pts = null;
        if (prof?.t === 'IFCRECTANGLEPROFILEDEF') { const pp = ax(prof.a[2]), X = +prof.a[3] / 2, Y = +prof.a[4] / 2; pts = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]].map(q => apply(pp, q)); }
        else if (prof?.t === 'IFCARBITRARYCLOSEDPROFILEDEF') { const c = get(prof.a[2]); if (c?.t === 'IFCPOLYLINE') pts = c.a[0].map(r => pt(r).slice(0, 2)); else if (c?.t === 'IFCINDEXEDPOLYCURVE') pts = get(c.a[0]).a[0].map(q => q.map(Number)); }
        if (pts) return { pts: pts.map(q => apply(P, q)), depth, z0: P.z }; } } return null; };
  const bldOf = new Map(); for (const [, e] of byType('IFCRELAGGREGATES')) { if (get(e.a[4])?.t === 'IFCBUILDING') for (const r of e.a[5] || []) bldOf.set(r.ref, e.a[4].ref); }
  const storeys = byType('IFCBUILDINGSTOREY').map(([id, e]) => ({ id, bld: bldOf.get(id), bname: get({ ref: bldOf.get(id) })?.a[2]?.str || '', name: e.a[2]?.str || 'Geschoss', elev: (+e.a[9] || place(e.a[5]).z) * unit })).sort((a, b) => a.elev - b.elev);
  const contIn = new Map(); for (const [, e] of byType('IFCRELCONTAINEDINSPATIALSTRUCTURE')) for (const r of e.a[4] || []) contIn.set(r.ref, e.a[5]?.ref);
  for (const [, e] of byType('IFCRELAGGREGATES')) for (const r of e.a[5] || []) if (!contIn.has(r.ref)) contIn.set(r.ref, e.a[4]?.ref);
  const voids = new Map(); for (const [, e] of byType('IFCRELVOIDSELEMENT')) voids.set(e.a[5]?.ref, e.a[4]?.ref);
  const fills = new Map(); for (const [, e] of byType('IFCRELFILLSELEMENT')) fills.set(e.a[4]?.ref, get(e.a[5])?.t);
  const walls = [], spaces = [], ops = [];
  for (const [id, e] of [...byType('IFCWALL'), ...byType('IFCWALLSTANDARDCASE')]) { const b = body(e); if (!b || b.pts.length < 3) continue; const T = place(e.a[5]), P = b.pts.map(q => apply(T, q).map(v => v * unit));
    // längste Kante = Wandrichtung, Dicke = Abstand der Gegenseite
    let best = 0, bi = 0; P.forEach((p, i) => { const L = V2.dist(p, P[(i + 1) % P.length]); if (L > best) { best = L; bi = i; } }); const a = P[bi], c = P[(bi + 1) % P.length], u = V2.mul(V2.sub(c, a), 1 / best), n = [-u[1], u[0]];
    const ds = P.map(p => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]), t = Math.max(...ds) - Math.min(...ds), off = (Math.max(...ds) + Math.min(...ds)) / 2, ss = P.map(p => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]), s0 = Math.min(...ss), s1 = Math.max(...ss);
    walls.push({ id, st: contIn.get(id), a: V2.add(V2.add(a, V2.mul(u, s0)), V2.mul(n, off)), b: V2.add(V2.add(a, V2.mul(u, s1)), V2.mul(n, off)), t: Math.max(.05, t), u, base: T.z * unit }); }
  for (const [id, e] of byType('IFCSPACE')) { const b = body(e); if (!b) continue; const T = place(e.a[5]); spaces.push({ st: contIn.get(id), name: e.a[7]?.str || e.a[2]?.str || 'Raum', long: e.a[2]?.str, pts: b.pts.map(q => apply(T, q).map(v => v * unit)) }); }
  for (const [id, e] of byType('IFCOPENINGELEMENT')) { const wid = voids.get(id), w = walls.find(q => q.id === wid); if (!w) continue; const b = body(e); if (!b) continue; const T = place(e.a[5]), P = b.pts.map(q => apply(T, q).map(v => v * unit)), ss = P.map(p => (p[0] - w.a[0]) * w.u[0] + (p[1] - w.a[1]) * w.u[1]);
    ops.push({ wall: wid, pos: (Math.min(...ss) + Math.max(...ss)) / 2, w: Math.max(...ss) - Math.min(...ss), h: b.depth, sill: Math.max(0, (T.z + b.z0) * unit - w.base), door: /DOOR/.test(fills.get(id) || '') }); }
  return { storeys, walls, spaces, ops, unit };
}
async function importIfc(txt, name) {
  let D; try { D = ifcModel(txt); } catch (e) { return toast('IFC nicht lesbar: ' + (e.message || e)); }
  if (!D.walls.length) return toast('Im IFC wurden keine Wände mit lesbarer Geometrie gefunden.');
  const cnt = new Map(); for (const w of D.walls) { const s = D.storeys.find(q => q.id === w.st); if (s) cnt.set(s.bld, (cnt.get(s.bld) || 0) + 1); }
  const main = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0], others = cnt.size - 1;
  const sts = D.storeys.filter(s => s.bld === main && D.walls.some(w => w.st === s.id)), fl = FL().filter(f => !isDG(f)), below = sts.filter(s => s.elev < -.5).length;
  const defF = i => { const k = i < below ? fl.filter(f => f < 0).at(-(below - i)) : fl.filter(f => f >= 0)[i - below]; return k ?? ''; };
  const r = await ask('IFC übernehmen', `<p class="note" style="margin:0">${esc(name)} · ${D.walls.length} Wände, ${D.spaces.length} Räume, ${D.ops.length} Öffnungen in ${sts.length} Geschossen.</p>
    ${others > 0 ? `<p class="note" style="margin:0">Übernommen wird das Hauptgebäude${sts[0]?.bname ? ` „${esc(sts[0].bname)}“` : ''}; ${others} weitere Gebäude bleiben außen vor.</p>` : ''}
    ${sts.map((s, i) => `<label class="f">${esc(s.name)} (${fmt(s.elev)} m) übernehmen als<select name="s${i}"><option value="">nicht übernehmen</option>${fl.map(f => `<option value="${f}" ${f === defF(i) ? 'selected' : ''}>${fname(f)}</option>`).join('')}</select></label>`).join('')}
    <p class="note" style="margin:0">Bestehende Wände und Räume der gewählten Geschosse werden ersetzt.</p>`, [['Abbrechen', ''], ['Übernehmen', 'ok', 1]], true);
  if (!r) return; let first = true; const all = sts.filter((s, i) => r['s' + i]).flatMap(s => D.walls.filter(w => w.st === s.id)), origin = [Math.min(...all.flatMap(w => [w.a[0], w.b[0]])), Math.min(...all.flatMap(w => [w.a[1], w.b[1]]))];
  sts.forEach((s, i) => { if (r['s' + i] === '' || r['s' + i] == null) return; const f = +r['s' + i], ws = D.walls.filter(w => w.st === s.id), idx = new Map(ws.map((w, k) => [w.id, k]));
    const texts = D.spaces.filter(q => q.st === s.id).map(q => ({ s: q.long && q.long !== q.name ? q.long : q.name, p: polyCentroid(q.pts) }));
    const ops = D.ops.filter(o => idx.has(o.wall)).map(o => ({ ...o, wi: idx.get(o.wall) }));
    applyImport(joinWallEnds(ws.map(w => ({ a: w.a, b: w.b, t: w.t }))), texts, f, { replace: true, ops, origin }); first = false; });
  if (first) toast('Kein Geschoss gewählt.');
}
/* ---------- Flurstück und Gelände aus amtlichen Geodaten ---------- */
// UTM (ETRS89, Zone 32 oder 33) ↔ geografische Koordinaten, Genauigkeit im Millimeterbereich
const UTM_K0 = .9996, UTM_A = 6378137, UTM_F = 1 / 298.257222101, UTM_E2 = UTM_F * (2 - UTM_F), UTM_EP2 = UTM_E2 / (1 - UTM_E2);
function utmToLL(E, N, zone) {
  const x = E - 5e5, y = N, M = y / UTM_K0, mu = M / (UTM_A * (1 - UTM_E2 / 4 - 3 * UTM_E2 ** 2 / 64 - 5 * UTM_E2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - UTM_E2)) / (1 + Math.sqrt(1 - UTM_E2));
  const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu);
  const C1 = UTM_EP2 * Math.cos(p1) ** 2, T1 = Math.tan(p1) ** 2, N1 = UTM_A / Math.sqrt(1 - UTM_E2 * Math.sin(p1) ** 2), R1 = UTM_A * (1 - UTM_E2) / (1 - UTM_E2 * Math.sin(p1) ** 2) ** 1.5, D = x / (N1 * UTM_K0);
  const lat = p1 - N1 * Math.tan(p1) / R1 * (D ** 2 / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * UTM_EP2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * UTM_EP2 - 3 * C1 ** 2) * D ** 6 / 720);
  const lon = (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * UTM_EP2 + 24 * T1 ** 2) * D ** 5 / 120) / Math.cos(p1);
  return [lat / RAD, (zone * 6 - 183) + lon / RAD];
}
function llToUtm(lat, lon, zone) {
  const la = lat * RAD, l0 = (zone * 6 - 183) * RAD, N1 = UTM_A / Math.sqrt(1 - UTM_E2 * Math.sin(la) ** 2), T = Math.tan(la) ** 2, C = UTM_EP2 * Math.cos(la) ** 2, A = Math.cos(la) * (lon * RAD - l0);
  const M = UTM_A * ((1 - UTM_E2 / 4 - 3 * UTM_E2 ** 2 / 64 - 5 * UTM_E2 ** 3 / 256) * la - (3 * UTM_E2 / 8 + 3 * UTM_E2 ** 2 / 32 + 45 * UTM_E2 ** 3 / 1024) * Math.sin(2 * la) + (15 * UTM_E2 ** 2 / 256 + 45 * UTM_E2 ** 3 / 1024) * Math.sin(4 * la) - 35 * UTM_E2 ** 3 / 3072 * Math.sin(6 * la));
  const E = UTM_K0 * N1 * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T ** 2 + 72 * C - 58 * UTM_EP2) * A ** 5 / 120) + 5e5;
  const Nn = UTM_K0 * (M + N1 * Math.tan(la) * (A ** 2 / 2 + (5 - T + 9 * C + 4 * C ** 2) * A ** 4 / 24 + (61 - 58 * T + T ** 2 + 600 * C - 330 * UTM_EP2) * A ** 6 / 720));
  return [E, Nn];
}

/* --- Leser --- */
// GeoJSON: Flächen mit Eigenschaften; Längen/Breiten werden später nach UTM umgerechnet
function geoFromGeoJson(txt) {
  const d = JSON.parse(txt), feats = d.type === 'FeatureCollection' ? d.features : d.type === 'Feature' ? [d] : [{ geometry: d, properties: {} }], out = [];
  for (const f of feats || []) { const g = f?.geometry; if (!g) continue; const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const p of polys) if (p?.[0]?.length >= 4) out.push({ ring: p[0].map(c => [+c[0], +c[1]]), props: f.properties || {} }); }
  return { feats: out, crs: JSON.stringify(d.crs || '') };
}
// Shapefile (.shp mit .dbf): Flächen (Typ 5, 15, 25) und Sachdaten
function geoFromShp(shp, dbf, cpg) {
  const v = new DataView(shp), out = []; let o = 100;
  while (o + 8 <= v.byteLength) {
    const len = v.getInt32(o + 4, false) * 2, c = o + 8, type = v.getInt32(c, true);
    if ([5, 15, 25].includes(type)) { const np = v.getInt32(c + 36, true), n = v.getInt32(c + 40, true), parts = [], pts = [];
      for (let i = 0; i < np; i++) parts.push(v.getInt32(c + 44 + i * 4, true));
      const p0 = c + 44 + np * 4; for (let i = 0; i < n; i++) pts.push([v.getFloat64(p0 + i * 16, true), v.getFloat64(p0 + i * 16 + 8, true)]);
      out.push({ ring: pts.slice(parts[0], np > 1 ? parts[1] : n), props: {} }); } else out.push(null);
    o = c + len;
  }
  if (dbf) { const d = new DataView(dbf), nRec = d.getUint32(4, true), hl = d.getUint16(8, true), rl = d.getUint16(10, true), fields = [];
    const dec = new TextDecoder(/1252|latin/i.test(cpg || '') ? 'windows-1252' : 'utf-8'), u8 = new Uint8Array(dbf);
    for (let p = 32; p < hl - 1 && u8[p] !== 0x0d; p += 32) fields.push({ name: dec.decode(u8.subarray(p, p + 11)).replace(/\0.*$/, '').trim(), len: u8[p + 16] });
    for (let r = 0; r < Math.min(nRec, out.length); r++) { if (!out[r]) continue; let p = hl + r * rl + 1; for (const f of fields) { out[r].props[f.name] = dec.decode(u8.subarray(p, p + f.len)).trim(); p += f.len; } } }
  return { feats: out.filter(Boolean) };
}
// Höhenpunkte: XYZ-Text (Rechtswert Hochwert Höhe) oder ESRI-ASCII-Raster
function geoPoints(txt, keep) {
  const pts = [];
  if (/^\s*ncols/i.test(txt)) {
    const lines = txt.split(/\r?\n/), H = {}; let i = 0; for (; i < 7 && i < lines.length; i++) { const m = lines[i].trim().match(/^([a-z_]+)\s+(-?[\d.eE+-]+)$/i); if (!m) break; H[m[1].toLowerCase()] = +m[2]; }
    const cs = H.cellsize, x0 = (H.xllcorner ?? H.xllcenter - cs / 2) + cs / 2, y0 = (H.yllcorner ?? H.yllcenter - cs / 2) + cs / 2, nd = H.nodata_value ?? -9999;
    for (let r = 0; r < H.nrows; r++) { const row = (lines[i + r] || '').trim().split(/\s+/); for (let c = 0; c < H.ncols; c++) { const z = +row[c]; if (z === nd || !Number.isFinite(z)) continue; const E = x0 + c * cs, N = y0 + (H.nrows - 1 - r) * cs; if (keep(E, N)) pts.push([E, N, z]); } }
    return pts;
  }
  const re = /(-?\d+(?:[.,]\d+)?)[\s,;]+(-?\d+(?:[.,]\d+)?)[\s,;]+(-?\d+(?:[.,]\d+)?)/;
  for (const ln of txt.split(/\r?\n/)) { const m = ln.match(re); if (!m) continue; const E = +m[1].replace(',', '.'), N = +m[2].replace(',', '.'), z = +m[3].replace(',', '.'); if (keep(E, N)) pts.push([E, N, z]); }
  return pts;
}
// Zone aus Rechtswert mit Zonenkennung (z. B. 32 412 345,6) oder aus der Projektionsangabe
const zoneOf = (E, hint) => E > 1e7 ? Math.floor(E / 1e6) : /25833|zone[ _]?33|UTM33/i.test(hint || '') ? 33 : 32;
const stripZone = E => E > 1e7 ? E % 1e6 : E;

/* --- Flurstück übernehmen --- */
const FLST_KEYS = ['flurstueckskennzeichen', 'flstkennz', 'fsk', 'kennzeichen', 'flurstnr', 'flstnr', 'flurstueck', 'zaehler', 'label', 'name', 'id'];
const flstLabel = p => { const k = Object.keys(p).find(k => FLST_KEYS.includes(k.toLowerCase())); const z = p.zaehler ?? p.ZAEHLER, n = p.nenner ?? p.NENNER; return z ? `${z}${n ? '/' + n : ''}` : k ? String(p[k]) : ''; };
async function importParcel(feats, hint, name) {
  if (!feats.length) return toast(`${name}: keine Flächen gefunden.`);
  const ll = feats[0].ring.every(([x, y]) => Math.abs(x) <= 180 && Math.abs(y) <= 90);
  const zone0 = ll ? (feats[0].ring[0][0] >= 12 ? 33 : 32) : zoneOf(feats[0].ring[0][0], hint);
  const toUtm = ring => ring.map(([x, y]) => ll ? llToUtm(y, x, zone0) : [stripZone(x), y]);
  const list = feats.map((f, i) => { const r = toUtm(f.ring); return { i, r, A: Math.abs(polyArea(r)), lab: flstLabel(f.props), props: f.props }; }).filter(q => q.A > 20 && q.A < 2e5);
  if (!list.length) return toast(`${name}: keine passenden Flurstücke (20 m² bis 20 ha).`);
  const show = q => `<label class="opt"><input type="radio" name="p" value="${q.i}"><span><b>${esc(q.lab || 'Fläche ' + (q.i + 1))}</b> – ${fmt(q.A, 0)} m²${Object.entries(q.props).filter(([k]) => /gemarkung|flur$|lage|strasse|adresse/i.test(k)).map(([k, v]) => ` · ${esc(String(v)).slice(0, 40)}`).join('')}</span></label>`;
  const many = list.length > 30;
  let r = await ask('Flurstück wählen', `<p class="note" style="margin-top:0">${list.length} Flächen in „${esc(name)}“${ll ? '' : ` · UTM-Zone ${zone0}`}.${many ? ' Flurstücksnummer eingeben, um die Liste einzugrenzen.' : ''}</p>
    ${many ? '<label class="f">Flurstück (Nummer oder Teil davon)<input type="text" name="q" autofocus></label>' : list.map(show).join('')}`, [['Abbrechen', ''], [many ? 'Suchen' : 'Weiter', 'ok', 1]], true);
  if (!r) return;
  let pick = list.find(q => String(q.i) === r.p);
  if (many) { const q = String(r.q || '').trim().toLowerCase(), hit = list.filter(x => !q || x.lab.toLowerCase().includes(q) || Object.values(x.props).some(v => String(v).toLowerCase() === q)).slice(0, 30);
    if (!hit.length) return toast('Kein Flurstück gefunden.'); if (hit.length === 1) pick = hit[0];
    else { r = await ask('Flurstück wählen', hit.map(show).join(''), [['Abbrechen', ''], ['Weiter', 'ok', 1]], true); if (!r) return; pick = hit.find(x => String(x.i) === r.p); } }
  if (!pick) return toast('Kein Flurstück gewählt.');
  // Ring ohne doppelten Schlusspunkt, gegen den Uhrzeigersinn; Kanten zur Auswahl der Straßenseite
  let R = pick.r.slice(); if (V2.dist(R[0], R.at(-1)) < .01) R.pop(); if (polyArea(R) < 0) R.reverse();
  const edges = R.map((a, i) => { const b = R[(i + 1) % R.length], L = V2.dist(a, b), out = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], az = (Math.atan2(out[0], out[1]) / RAD + 360) % 360; return { i, L, az }; }).filter(e => e.L > 1);
  const longest = edges.reduce((m, e) => e.L > m.L ? e : m, edges[0]);
  r = await ask('Straßenseite', `<p class="note" style="margin-top:0">Welche Grenze liegt an der Straße? Im Programm liegt sie vorn, alles andere richtet sich danach aus.</p>
    ${edges.map(e => `<label class="opt"><input type="radio" name="e" value="${e.i}" ${e === longest ? 'checked' : ''}><span><b>Kante ${e.i + 1}</b> – ${fmt(e.L, 1)} m, zeigt nach ${compass(e.az)}</span></label>`).join('')}`, [['Abbrechen', ''], ['Übernehmen', 'ok', 1]], true);
  if (!r) return;
  const k = +r.e, A = R[k], B = R[(k + 1) % R.length], u = V2.mul(V2.sub(B, A), 1 / V2.dist(A, B)), v = [-u[1], u[0]]; // innen liegt links der Kante (gegen den Uhrzeigersinn)
  let loc = R.map(p => { const q = V2.sub(p, A); return [q[0] * u[0] + q[1] * u[1], q[0] * v[0] + q[1] * v[1]]; });
  const dx = -Math.min(...loc.map(p => p[0])); loc = loc.map(([x, z]) => [Math.round((x + dx) * 100) / 100, Math.max(0, Math.round(z * 100) / 100)]);
  const c = polyCentroid(R), [lat, lon] = utmToLL(c[0], c[1], zone0);
  push(); S.plot.poly = loc.slice(k).concat(loc.slice(0, k)); plotNorm();
  S.geo = { zone: zone0, E0: A[0], N0: A[1], ux: u[0], uy: u[1], vx: v[0], vy: v[1], dx, flst: pick.lab || '' };
  S.loc.lat = Math.round(lat * 1e4) / 1e4; S.loc.lon = Math.round(lon * 1e4) / 1e4; S.loc.north = Math.round(((Math.atan2(v[0], v[1]) / RAD) + 360) % 360 * 10) / 10;
  if (pick.lab) { S.pk ||= {}; S.pk.flst ||= pick.lab; }
  const h = H(); h.x = clamp(h.x, 0, Math.max(0, S.plot.w - h.w)); h.z = clamp(h.z, 0, Math.max(0, S.plot.d - h.d));
  commit(); toast(`Flurstück ${pick.lab || ''} übernommen: ${fmt(plotArea(), 0)} m², Rückseite nach ${compass(S.loc.north)}. Haus bitte auf dem Grundstück ausrichten.`);
}
// Gelände: Ebenen-Ansatz mit vier Eckhöhen (bilinear) nach kleinsten Quadraten; 0 = Gelände in Hausmitte
function importTerrain(txt, name) {
  const G = S.geo; if (!G) return toast('Bitte zuerst das Flurstück importieren – erst dann passt das Geländemodell an die richtige Stelle.');
  const P = S.plot, toL = (E, N) => { const q = [stripZone(E) - G.E0, N - G.N0]; return [q[0] * G.ux + q[1] * G.uy + G.dx, q[0] * G.vx + q[1] * G.vy]; };
  const m = 2, pts = geoPoints(txt, (E, N) => { const [x, z] = toL(E, N); return x > -m && x < P.w + m && z > -m && z < P.d + m; }).map(([E, N, h]) => [...toL(E, N), h]);
  if (pts.length < 8) return toast(`${name}: keine Höhenpunkte auf dem Grundstück – passt die Kachel zum Flurstück?`);
  // Normalgleichungen für h = a·(1-s)(1-t) + b·s(1-t) + c·(1-s)t + d·st
  const M = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]);
  for (const [x, z, h] of pts) { const s = clamp(x / P.w, 0, 1), t = clamp(z / P.d, 0, 1), f = [(1 - s) * (1 - t), s * (1 - t), (1 - s) * t, s * t]; for (let i = 0; i < 4; i++) { for (let j = 0; j < 4; j++) M[i][j] += f[i] * f[j]; M[i][4] += f[i] * h; } }
  for (let i = 0; i < 4; i++) { let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < 4; r++) if (r !== i) { const q = M[r][i] / M[i][i]; for (let c = i; c < 5; c++) M[r][c] -= q * M[i][c]; } }
  const cf = M.map((r, i) => r[4] / r[i]), at = (x, z) => { const s = x / P.w, t = z / P.d; return cf[0] * (1 - s) * (1 - t) + cf[1] * s * (1 - t) + cf[2] * (1 - s) * t + cf[3] * s * t; };
  const rms = Math.sqrt(pts.reduce((a, [x, z, h]) => a + (h - at(x, z)) ** 2, 0) / pts.length), h = H(), h0 = at(h.x + h.w / 2, h.z + h.d / 2), r2 = v => Math.round((v - h0) * 100) / 100;
  push(); S.terrain = { on: true, vl: r2(cf[0]), vr: r2(cf[1]), hl: r2(cf[2]), hr: r2(cf[3]) }; S.geo.h0 = Math.round(h0 * 100) / 100; commit();
  toast(`Gelände aus ${pts.length} Höhenpunkten: 0,00 = ${fmt(h0, 2)} m ü. NHN, Ecken ${[cf[0], cf[1], cf[2], cf[3]].map(r2).map(v => fmt(v, 2)).join(' / ')} m${rms > .3 ? ` · Abweichung ${fmt(rms, 2)} m – das Gelände ist unregelmäßiger als vier Ecken abbilden` : ''}.`);
}
const isGeo = f => /\.(geojson|shp|dbf|prj|cpg|shx|xyz|asc)$/i.test(f.name);
async function handleGeoFiles(files) {
  const by = ext => files.find(f => new RegExp('\\.' + ext + '$', 'i').test(f.name));
  const shp = by('shp'), gj = files.find(f => /\.geojson$/i.test(f.name)), dgm = files.filter(f => /\.(xyz|asc)$/i.test(f.name));
  if (shp) { const prj = by('prj'), cpg = by('cpg'), g = geoFromShp(await shp.arrayBuffer(), by('dbf') ? await by('dbf').arrayBuffer() : null, cpg ? await cpg.text() : ''); await importParcel(g.feats, prj ? await prj.text() : '', shp.name); }
  else if (gj) { const g = geoFromGeoJson(await gj.text()); await importParcel(g.feats, g.crs, gj.name); }
  else if (files.some(f => /\.(dbf|prj|cpg|shx)$/i.test(f.name)) && !dgm.length) toast('Zum Shapefile gehören .shp und .dbf – bitte beide zusammen ins Fenster ziehen.');
  for (const f of dgm) importTerrain(await f.text(), f.name);
}
function geoHelp() {
  ask('Flurstück und Gelände aus amtlichen Daten', `<p>Die Vermessungsverwaltungen der Länder bieten Liegenschaftskataster und Geländemodelle an, in vielen Ländern kostenlos als Open Data.</p>
    <ol><li><b>Flurstücke</b> (ALKIS) als <b>Shapefile</b> (.shp mit .dbf) oder <b>GeoJSON</b> herunterladen und hier ins Fenster ziehen. Dann Flurstück und Straßenseite wählen.</li>
    <li><b>Digitales Geländemodell</b> (DGM1) der passenden Kachel als <b>XYZ</b> oder <b>ASCII-Raster</b> (.asc) ins Fenster ziehen. Die Geländehöhen an den Grundstücksecken werden daraus berechnet.</li></ol>
    <p class="note">Koordinaten in ETRS89/UTM Zone 32 oder 33 (auch mit vorangestellter Zone) oder in Längen- und Breitengraden. Ältere Gauß-Krüger-Daten bitte vorher umrechnen. Die Daten ersetzen keinen amtlichen Lageplan.</p>
    ${S.geo ? `<p class="note">Übernommen: Flurstück ${esc(S.geo.flst || '–')}, UTM-Zone ${S.geo.zone}${S.geo.h0 !== undefined ? `, 0,00 = ${fmt(S.geo.h0, 2)} m ü. NHN` : ''}.</p>` : ''}`, [['Schließen', ''], ['Dateien wählen …', 'ok', 1]]).then(r => { if (r) $('#fileIn').click(); });
}
/* ---------- Pläne für Architekt und CAD: Lageplan, Grundrisse, Schnitte ---------- */
const rectP = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const ovalP = (o, n = 40) => Array.from({ length: n }, (_, i) => o2w(o, Math.cos(i / n * 2 * Math.PI) * o.w / 2, Math.sin(i / n * 2 * Math.PI) * o.d / 2));
const projRoute = pts => pts.map(p => [p[0], p[2]]).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .01);
function sitePrims() {
  const P = S.plot, h = H(), out = [], pl = (L, p, c) => out.push({ L, t: 'pl', p, c }), tx = (L, x, y, t, hh = .35, a = 'l') => out.push({ L, t: 'tx', x, y, s: t, h: hh, a });
  pl('GRENZE', plotPoly(), 1); const bf = baufenster(); if (bf) { pl('BAUGRENZE', bf, 1); tx('BAUGRENZE', bf[0][0] + .3, bf[0][1] + .3, 'Baufenster', .3); }
  pl('STRASSE', [[-3, 0], [P.w + 3, 0]]); pl('STRASSE', [[-3, -2.5], [P.w + 3, -2.5]]); pl('STRASSE', [[-3, -9], [P.w + 3, -9]]);
  tx('STRASSE', P.w / 2, -6, 'Straße', .7, 'c'); tx('STRASSE', P.w / 2, -1.6, 'Gehweg', .4, 'c');
  if (isFree()) housePolysWorld().forEach(p => pl('HAUS', p, 1)); else pl('HAUS', rectP(h.x, h.z, h.w, h.d), 1);
  for (const q of S.wings) { const [a, b, c2, d2] = wingRect(q); pl('HAUS', rectP(h.x + a, h.z + b, c2 - a, d2 - b), 1); }
  if (h.roof !== 'flach' && simpleRoof()) pl('BEMASSUNG', h.ridge === 'x' ? [[h.x, h.z + (h.roof === 'sattel' ? h.d / 2 : h.d)], [h.x + h.w, h.z + (h.roof === 'sattel' ? h.d / 2 : h.d)]] : [[h.x + (h.roof === 'sattel' ? h.w / 2 : h.w), h.z], [h.x + (h.roof === 'sattel' ? h.w / 2 : h.w), h.z + h.d]]);
  tx('TEXT', h.x + h.w / 2, h.z + h.d / 2 + .3, 'Wohnhaus', .6, 'c');
  tx('TEXT', h.x + h.w / 2, h.z + h.d / 2 - .6, `${h.cellar ? 'KG + ' : ''}${FL().filter(f => f >= 0).map(fname).join(' + ')} · First ${sg(hTop() + roofMax())} m`, .35, 'c');
  // Grenzabstände
  const mz = h.z + h.d / 2, mx = h.x + h.w / 2;
  [[[0, mz], [h.x, mz]], [[h.x + h.w, mz], [P.w, mz]], [[mx, 0], [mx, h.z]], [[mx, h.z + h.d], [mx, P.d]]].forEach(([a, b]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .2) return; pl('BEMASSUNG', [a, b]); tx('BEMASSUNG', (a[0] + b[0]) / 2 + .15, (a[1] + b[1]) / 2 + .15, fmt(L), .3, 'c'); });
  tx('BEMASSUNG', P.w / 2, P.d + .5, `Grundstück ${fmt(P.w)} × ${fmt(P.d)} m = ${fmt(P.w * P.d, 0)} m²`, .4, 'c');
  for (const o of S.objects) {
    const K = KINDS[o.k], Lr = { bau: 'NEBENGEBAEUDE', wasser: 'WASSER', flaeche: 'FLAECHEN', pflanze: 'BAEUME', garten: 'FLAECHEN', bewaesserung: 'WASSER', licht: 'ELEKTRO', anbau: 'NEBENGEBAEUDE' }[K.g];
    if (K.plant) { const s = plantSize(PLANTS[o.sp], ui.gy ?? 5); out.push({ L: Lr, t: 'ci', x: o.x, y: o.z, r: Math.max(.1, s.b / 2) }); if (s.b > 1.2) tx('TEXT', o.x, o.z - .3, PLANTS[o.sp].bot, .22, 'c'); continue; }
    if (K.g === 'licht') { out.push({ L: Lr, t: 'ci', x: o.x, y: o.z, r: .15 }); tx('TEXT', o.x + .25, o.z, `${o.circ || 'A'}`, .25); continue; }
    if (o.k === 'regner') { out.push({ L: Lr, t: 'ci', x: o.x, y: o.z, r: K.r }); continue; }
    if (K.g === 'pflanze') out.push({ L: Lr, t: 'ci', x: o.x, y: o.z, r: o.w / 2 }); else pl(Lr, o.poly ? o.poly.map(([a, b]) => o2w(o, a, b)) : o.shape === 'oval' ? ovalP(o) : corners(o), 1);
    if (K.g === 'garten' || K.g === 'bewaesserung') continue;
    if (K.g === 'bau' && o.roof !== 'flach') pl('BEMASSUNG', [o2w(o, ...(o.ridge === 'z' ? [o.roof === 'sattel' ? 0 : o.w / 2, -o.d / 2] : [-o.w / 2, o.roof === 'sattel' ? 0 : o.d / 2])), o2w(o, ...(o.ridge === 'z' ? [o.roof === 'sattel' ? 0 : o.w / 2, o.d / 2] : [o.w / 2, o.roof === 'sattel' ? 0 : o.d / 2]))]);
    tx('TEXT', o.x, o.z + (K.g === 'flaeche' ? -.15 : .1), o.name, K.g === 'flaeche' ? .3 : .4, 'c');
    if (K.g === 'bau' || K.g === 'wasser') tx('TEXT', o.x, o.z - .5, K.g === 'bau' ? `${fmt(o.w)} × ${fmt(o.d)} m` : `${fmt(o.depth, 1)} m tief`, .28, 'c');
  }
  for (const f of S.fences) for (const sg2 of fenceSegs(f)) for (const [a, b, kind] of sg2.pieces) pl(kind === 'tor' ? 'TOR' : 'ZAUN', [[sg2.a[0] + sg2.dir[0] * a, sg2.a[1] + sg2.dir[1] * a], [sg2.a[0] + sg2.dir[0] * b, sg2.a[1] + sg2.dir[1] * b]]);
  for (const rt of model.rts) if (rt.scope !== 'int') { let p = projRoute(rt.pts); if (rt.scope === 'main') p = p.map(q => [clamp(q[0], -3, P.w + 3), q[1]]); if (p.length > 1) pl(medLayer(rt.m), p); }
  for (const it of model.items) if (it.t === 'cyl') { out.push({ L: 'TECHNIK', t: 'ci', x: it.pos[0], y: it.pos[2], r: it.r }); tx('TECHNIK', it.pos[0] + it.r + .2, it.pos[2], it.lab, .25); }
  asbuiltPrims(out, false); northPrims(out);
  if (S.terrain.on) { const T0 = S.terrain; [[0, 0, T0.vl], [P.w, 0, T0.vr], [0, P.d, T0.hl], [P.w, P.d, T0.hr]].forEach(([x, y, v]) => { out.push({ L: 'GELAENDE', t: 'ci', x, y, r: .15 }); tx('GELAENDE', x + .25, y + .25, (v >= 0 ? '+' : '') + fmt(v), .3); }); }
  return out;
}
// Einrichtung, Elektro, Türen und Treppen als Planelemente; W: Gebäudekoordinaten → Plan
function itemPrims(its, W, fh, out) {
  const pl = (L, p, c) => out.push({ L, t: 'pl', p, c }), tx = (L, x, y, t, hh = .18) => out.push({ L, t: 'tx', x, y, s: t, h: hh, a: 'c' });
  const P2 = (it, lx, lz) => W(...o2w(it, lx, lz));
  for (const it of its) {
    const L = LIB[it.k];
    if (L.g === 'moebel') { pl('MOEBEL', corners(it).map(p => W(...p)), 1); if (it.w > .7 && it.d > .5) tx('MOEBEL', ...W(it.x, it.z), it.name, Math.min(.18, it.w / 9)); }
    else if (L.g === 'elektro') { const [x, y] = W(it.x, it.z); out.push({ L: 'ELEKTRO', t: 'ci', x, y, r: .11 }); tx('ELEKTRO', x, y - .05, L.sym, .1); }
    else if (it.k === 'innentuer') {
      const r = it.w - .08, arc = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * Math.PI / 2; arc.push(P2(it, -it.w / 2 + Math.cos(t) * r, -Math.sin(t) * r)); }
      pl('TUER', [P2(it, -it.w / 2, 0), P2(it, -it.w / 2, -r)]); pl('TUER', arc);
    } else if (L.stair) {
      const st = stairSteps(it, fh); for (const sp of st.steps) pl('TREPPE', sp.poly.map(([x, z]) => P2(it, x, z)), 1);
      pl('TREPPE', st.path.map(([x, z]) => P2(it, x, z))); const e = st.path.at(-1), e0 = st.path.at(-2); const dx = e[0] - e0[0], dz = e[1] - e0[1], L2 = Math.hypot(dx, dz) || 1, ux = dx / L2, uz = dz / L2;
      pl('TREPPE', [P2(it, e[0] - ux * .25 - uz * .12, e[1] - uz * .25 + ux * .12), P2(it, e[0], e[1]), P2(it, e[0] - ux * .25 + uz * .12, e[1] - uz * .25 - ux * .12)]);
      tx('TREPPE', ...P2(it, it.w / 2 + .35, 0), `${st.n} Stg. ${fmt(st.h * 100, 1)}/${fmt(st.g * 100, 1)}`, .14);
    }
  }
}
// Bestandsleitungen mit Bezugsmaßen
function asbuiltPrims(out, withRefs) {
  const h = H(), pl = (L, p, c) => out.push({ L, t: 'pl', p, c }), tx = (L, x, y, t, hh = .25, al = 'l') => out.push({ L, t: 'tx', x, y, s: t, h: hh, a: al });
  for (const a2 of S.asbuilt) {
    if (a2.pts.length > 1) pl('BESTAND', a2.pts); else out.push({ L: 'BESTAND', t: 'ci', x: a2.pts[0][0], y: a2.pts[0][1], r: .2 });
    const [x, y] = a2.pts[Math.floor((a2.pts.length - 1) / 2)]; tx('BESTAND', x + .25, y + .2, `${a2.name} · ${MED[a2.m].n} · ${fmt(a2.depth)} m tief${a2.date ? ' · ' + a2.date.split('-').reverse().join('.') : ''}`, .25);
    if (withRefs) for (const p of [a2.pts[0], ...(a2.pts.length > 1 ? [a2.pts.at(-1)] : [])]) {
      const cs = [[h.x, h.z], [h.x + h.w, h.z], [h.x, h.z + h.d], [h.x + h.w, h.z + h.d]].sort((u, v) => Math.hypot(u[0] - p[0], u[1] - p[1]) - Math.hypot(v[0] - p[0], v[1] - p[1]))[0];
      if (Math.abs(p[0] - cs[0]) > .05) { pl('BEMASSUNG', [[cs[0], p[1]], [p[0], p[1]]]); tx('BEMASSUNG', (cs[0] + p[0]) / 2, p[1] + .12, fmt(Math.abs(p[0] - cs[0])), .22, 'c'); }
      if (Math.abs(p[1] - cs[1]) > .05) { pl('BEMASSUNG', [[cs[0], cs[1]], [cs[0], p[1]]]); tx('BEMASSUNG', cs[0] + .15, (cs[1] + p[1]) / 2, fmt(Math.abs(p[1] - cs[1])), .22); }
    }
  }
}
function northPrims(out) {
  const P = S.plot, a = -S.loc.north * RAD, c = [P.w + 3, P.d - 2], R = (lx, ly) => [c[0] + lx * Math.cos(a) + ly * Math.sin(a), c[1] - lx * Math.sin(a) + ly * Math.cos(a)];
  out.push({ L: 'NORDPFEIL', t: 'pl', p: [R(0, 1.4), R(.45, -.9), R(0, -.5), R(-.45, -.9)], c: 1 }); out.push({ L: 'NORDPFEIL', t: 'tx', x: R(0, 1.9)[0], y: R(0, 1.9)[1], s: 'N', h: .5, a: 'c' });
}
function bestandPrims() {
  const P = S.plot, h = H(), out = [], pl = (L, p, c) => out.push({ L, t: 'pl', p, c });
  pl('GRENZE', plotPoly(), 1); pl('STRASSE', [[-3, 0], [P.w + 3, 0]]); housePolysWorld().forEach(p => pl('HAUS', p, 1));
  for (const o of S.objects) if (KINDS[o.k].g === 'bau' || KINDS[o.k].g === 'wasser') pl(KINDS[o.k].g === 'bau' ? 'NEBENGEBAEUDE' : 'WASSER', o.shape === 'oval' ? ovalP(o) : corners(o), 1);
  asbuiltPrims(out, true); northPrims(out);
  out.push({ L: 'TEXT', t: 'tx', x: P.w / 2, y: -1.2, s: 'Bestandsplan – Maße ab nächster Hausecke, Tiefe unter Gelände', h: .4, a: 'c' });
  return out;
}
// Grundriss eines Geschosses des Haupthauses (f) oder eines Nebengebäudes (o)
function floorPrims(f, o) {
  const out = [], pl = (L, p, c) => out.push({ L, t: 'pl', p, c }), tx = (L, x, y, t, hh = .3, a = 'c') => out.push({ L, t: 'tx', x, y, s: t, h: hh, a });
  if (o) {
    const t = o.k === 'gaestehaus' ? .3 : .18, W = (lx, lz) => o2w(o, lx - o.w / 2, lz - o.d / 2), fo = floorY(o);
    pl('WAENDE', [[0, 0], [o.w, 0], [o.w, o.d], [0, o.d]].map(p => W(...p)), 1); pl('WAENDE', [[t, t], [o.w - t, t], [o.w - t, o.d - t], [t, o.d - t]].map(p => W(...p)), 1);
    const rs = S.rooms.filter(q => q.b === o.id && (q.f || 0) === (f || 0)), seen = new Set();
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
    for (const it of model.items) if (it.f === 'site' && inside(o, it.pos[0], it.pos[2], .1)) { pl('TECHNIK', rectP(it.pos[0] - .2, it.pos[2] - .12, .4, .24), 1); tx('TECHNIK', it.pos[0], it.pos[2] + .3, it.lab, .2); }
    itemPrims(S.items.filter(i => i.b === o.id && (i.f || 0) === (f || 0)), W, o.floors > 1 ? BFH : o.h, out);
    tx('BEMASSUNG', ...W(o.w / 2, -.8), `${fmt(o.w)} m`, .3); tx('TEXT', ...W(o.w / 2, o.d + .8), `${o.name} · ${fmt(o.w * o.d, 1)} m² Grundfläche`, Math.min(.45, o.w / 14));
    return out;
  }
  const h = H(), x0 = h.x, z0 = h.z;
  if (isFree()) freePrims(f, x0, z0, pl, tx); else {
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
    tx('RAUMTEXT', cx, cz + .15, q.name, .35); tx('RAUMTEXT', cx, cz - .4, `${fmt(q.w * q.d, 1)} m² · ${TYPES[q.type][0]}`, .26); tx('BEMASSUNG', cx, cz - .8, `${fmt(q.w)} × ${fmt(q.d)}`, .2);
  });
  }
  const ylo = fy(f) - .45, yhi = fy(f) + fH(f) + .05;
  for (const rt of model.rts) if (rt.scope === 'int') {
    for (let i = 1; i < rt.pts.length; i++) { const a = rt.pts[i - 1], b = rt.pts[i]; if (a[1] < ylo || a[1] > yhi || b[1] < ylo || b[1] > yhi) continue; if (Math.hypot(a[0] - b[0], a[2] - b[2]) < .01) continue; pl(medLayer(rt.m), [[a[0], a[2]], [b[0], b[2]]]); }
  }
  for (const it of model.items) if (it.f === f && it.t === 'box' && inside(houseRect(h), it.pos[0], it.pos[2], 2.5)) { const [w, , d] = it.size; pl('TECHNIK', rectP(it.pos[0] - w / 2, it.pos[2] - d / 2, w, Math.max(d, .1)), 1); tx('TECHNIK', it.pos[0], it.pos[2] + .35, it.lab, .2); }
  for (const q of S.wings) if (wingOnFloor(q, f)) { const [a, b, c2, d2] = wingRect(q); pl('WAENDE', rectP(x0 + a, z0 + b, c2 - a, d2 - b), 1); pl('WAENDE', rectP(x0 + a + (q.side === 'right' ? 0 : T), z0 + b + (q.side === 'back' ? 0 : T), c2 - a - (q.side === 'left' || q.side === 'right' ? T : 2 * T), d2 - b - (q.side === 'front' || q.side === 'back' ? T : 2 * T)), 1); tx('TEXT', x0 + (a + c2) / 2, z0 + d2 + .4, q.name, .25); }
  itemPrims(S.items.filter(i => !i.b && i.f === f), (lx, lz) => [x0 + lx, z0 + lz], fH(f), out);
  if (isDG(f)) {
    const p = houseRoof(), Sp = p.ridge === 'x' ? h.d : h.w, L = p.ridge === 'x' ? h.w : h.d, dorm = dormerRects();
    for (const lim of [1, 2]) { let prev = null; const xs = [];
      for (let v = 0; v <= Sp + .001; v += .05) { const c = clearAt(f, ...(p.ridge === 'x' ? [L / 2, v] : [v, L / 2]), []); const ok = c >= lim; if (prev !== null && ok !== prev) xs.push(v); prev = ok; }
      for (const v of xs) { pl('BEMASSUNG', p.ridge === 'x' ? [[x0, z0 + v], [x0 + h.w, z0 + v]] : [[x0 + v, z0], [x0 + v, z0 + h.d]]); tx('BEMASSUNG', p.ridge === 'x' ? x0 + .3 : x0 + v + .1, p.ridge === 'x' ? z0 + v + .08 : z0 + .3, `lichte Höhe ${fmt(lim)} m`, .16, 'l'); } }
    for (const d of dorm) pl('FENSTER', rectP(x0 + d.r[0], z0 + d.r[1], d.r[2] - d.r[0], d.r[3] - d.r[1]), 1);
    void dorm;
  }
  for (const ch of model.chs || []) if (f >= ch.f) { const w2 = ch.thin ? .1 : .225; pl('SCHORNSTEIN', rectP(ch.x - w2, ch.z - w2, 2 * w2, 2 * w2), 1); pl('SCHORNSTEIN', [[ch.x - w2, ch.z - w2], [ch.x + w2, ch.z + w2]]); }
  // Maßketten: Öffnungen je Seite (innen), Gesamtmaß (außen), Raummaße entlang der Außenwände
  const chain = (cuts, fixed, hor, off) => { const v = [...new Set(cuts.map(c => Math.round(c * 1000) / 1000))].sort((a, b) => a - b); if (v.length < 2) return;
    const P = (t, o = 0) => hor ? [x0 + t, fixed + o] : [fixed + o, z0 + t];
    pl('BEMASSUNG', [P(v[0]), P(v.at(-1))]);
    v.forEach(t => pl('BEMASSUNG', [P(t - .08, -.08), P(t + .08, .08)].map((p, i) => hor ? [x0 + t + (i ? .08 : -.08), fixed + (i ? .08 : -.08)] : [fixed + (i ? .08 : -.08), z0 + t + (i ? .08 : -.08)])));
    for (let i = 1; i < v.length; i++) { const L = v[i] - v[i - 1]; if (L < .25) continue; const m = (v[i] + v[i - 1]) / 2; out.push({ L: 'BEMASSUNG', t: 'tx', x: hor ? x0 + m : fixed + off, y: hor ? fixed + off : z0 + m, s: fmt(L), h: L < .7 ? .13 : .18, a: 'c' }); } };
  const opsOf = side => openings(side, f).flatMap(o => [o.a, o.b]), rs = HR().filter(q => q.f === f);
  chain([0, h.w, ...opsOf('front')], z0 - .8, true, .12); chain([0, h.w], z0 - 1.6, true, .12);
  chain([0, h.w, ...opsOf('back')], z0 + h.d + .8, true, .12);
  chain([0, h.d, ...opsOf('left')], x0 - .8, false, -.3); chain([0, h.d], x0 - 1.6, false, -.3);
  chain([0, h.d, ...opsOf('right')], x0 + h.w + .8, false, .3);
  chain([0, h.w, ...rs.filter(q => q.z < .05).flatMap(q => [q.x, q.x + q.w])], z0 - 1.2, true, .12);
  chain([0, h.d, ...rs.filter(q => q.x < .05).flatMap(q => [q.z, q.z + q.d])], x0 - 1.2, false, -.3);
  const area = HR().filter(q => q.f === f).reduce((a, q) => a + roomArea(q), 0);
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
  const keep = p => { if (p.L.startsWith('LEITUNG_')) return ui.layers[p.L.slice(8).toLowerCase()] !== false; if (!tradeOn()) return true; const t = ui.trade; if (p.L === 'MOEBEL') return t === 'innenausbau' || t === 'sanitaer'; if (p.L === 'ELEKTRO') return t === 'elektro'; if (p.L === 'SCHORNSTEIN') return t === 'heizung' || t === 'rohbau' || t === 'dach'; if (p.L === 'TREPPE') return t === 'rohbau' || t === 'innenausbau'; if (p.L === 'BESTAND') return t === 'tiefbau' || t === 'sanitaer' || t === 'elektro' || t === 'heizung'; if (['ZAUN', 'TOR', 'FLAECHEN', 'BAEUME', 'WASSER'].includes(p.L)) return t === 'galabau' || t === 'tiefbau'; return true; };
  const sheets0 = allSheets0(); for (const sh of sheets0) if (!sh.sec) sh.prims = sh.prims.filter(keep); return sheets0;
}
function allSheets0() {
  const fl = FL(), sheets = [{ title: 'Lageplan', prims: [...sitePrims(), ...umbauPrims('site'), ...(S.geo?.h0 !== undefined ? [{ L: 'TEXT', t: 'tx', x: 0, y: -2.2, s: `Höhenbezug: ±0,00 = ${fmt(S.geo.h0, 2)} m ü. NHN · Lage ETRS89/UTM ${S.geo.zone}${S.geo.flst ? ' · Flurstück ' + S.geo.flst : ''}`, h: .35, a: 'l' }] : [])] }];
  fl.forEach(f => sheets.push({ title: 'Grundriss ' + fname(f), prims: [...floorPrims(f), ...umbauPrims(f)] }));
  S.objects.filter(o => (KINDS[o.k].rooms || KINDS[o.k].g === 'bau' && o.k !== 'carport') && !KINDS[o.k].nb).forEach(o => { for (let f = 0; f < (o.floors || 1); f++) sheets.push({ title: 'Grundriss ' + o.name + (o.floors > 1 ? ' ' + (f ? f + '. OG' : 'EG') : ''), prims: floorPrims(f, o) }); });
  const h = H(), sA = sectionFor('x', null, true), sB = sectionFor('z', h.z + h.d / 2, false);
  sheets.push({ title: sA.title, prims: sectionPrims(sA), sec: sA }, { title: sB.title, prims: sectionPrims(sB), sec: sB });
  if (S.asbuilt.length) sheets.push({ title: 'Bestandsplan', prims: bestandPrims() });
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

/* ---------- IFC-Gebäudemodell (BIM) ---------- */
const IFC_EL = {
  moebel: it => LIB[it.k].wet ? ['IFCSANITARYTERMINAL', { wanne: '.BATH.', dusche: '.SHOWER.', wc: '.TOILETPAN.', waschtisch: '.WASHHANDBASIN.' }[it.k] || '.NOTDEFINED.'] : ['IFCFURNITURE', { sofa: '.SOFA.', sessel: '.CHAIR.', bett: '.BED.', doppelbett: '.BED.', kinderbett: '.BED.', schreibtisch: '.DESK.', regal: '.SHELF.', essplatz: '.TABLE.', couchtisch: '.TABLE.' }[it.k] || '.NOTDEFINED.'],
  elektro: it => ({ schalter: ['IFCSWITCHINGDEVICE', '.TOGGLESWITCH.'], leuchte: ['IFCLIGHTFIXTURE', '.POINTSOURCE.'], rwm: ['IFCSENSOR', '.SMOKESENSOR.'], netz: ['IFCOUTLET', '.DATAOUTLET.'], tv: ['IFCOUTLET', '.AUDIOVISUALOUTLET.'] }[it.k] || ['IFCOUTLET', '.POWEROUTLET.'])
};
function buildIfc() {
  const F = new IfcFile(S.name || 'Haus', `Hausplaner 3D ${APP_VERSION}`), h = H(), P = S.plot, mdl = model || compute();
  const dms = v => { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60), s = Math.floor(((a - d) * 60 - m) * 60), u = Math.round(((((a - d) * 60 - m) * 60) - s) * 1e6), g = v < 0 ? -1 : 1; return `(${[d, m, s, u].map(x => x * g).join(',')})`; };
  const sitePl = F.place(null);
  const site = F.el('IFCSITE', 'Grundstück', sitePl, F.shape([F.boxSolid(P.w, P.d, .01, P.w / 2, P.d / 2, -.01)]), `${S.loc.place ? ifcStr(S.loc.place) : '$'},.ELEMENT.,${dms(S.loc.lat)},${dms(S.loc.lon)},0.,$,$`);
  F.agg(F.project, [site]);
  const bldIds = [];
  // Wand mit Öffnungen; Wandachse von (x0,y0) nach (x1,y1) in Geschosskoordinaten
  const wall = (st, stPl, name, x0, y0, x1, y1, t, hgt, ops, outer) => {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < .05) return;
    const pl = F.place(stPl, x0, y0, 0, Math.atan2(y1 - y0, x1 - x0));
    const w = F.el('IFCWALL', name, pl, F.shape([F.boxSolid(L, t, hgt, L / 2, 0, 0)]), `$,${outer ? '.SOLIDWALL.' : '.PARTITIONING.'}`, st);
    F.pset([w], 'Pset_WallCommon', { IsExternal: outer ? 'TRUE' : 'FALSE', Dicke: t });
    for (const o of ops) {
      const opl = F.place(pl, o.u, 0, o.sill), op = F.el('IFCOPENINGELEMENT', 'Öffnung', opl, F.shape([F.boxSolid(o.w, t + .1, o.h)]), '$,.OPENING.');
      F.voids(w, op);
      const fpl = F.place(opl), geo = F.shape([F.boxSolid(o.w, o.door ? .05 : .08, o.h)]);
      const fe = o.door ? F.el('IFCDOOR', o.name, fpl, geo, `$,${real(o.h)},${real(o.w)},.DOOR.,.SINGLE_SWING_LEFT.,$`, st) : F.el('IFCWINDOW', o.name, fpl, geo, `$,${real(o.h)},${real(o.w)},.WINDOW.,.SINGLE_PANEL.,$`, st);
      F.fills(op, fe);
    }
  };
  // Innenwände aus Raumkanten, zusammengefasst je Linie
  const innerWalls = (rooms, W, D) => {
    const segs = []; const addS = (hor, c, a, b) => { if (b - a > .05) segs.push({ hor, c: Math.round(c * 100) / 100, a, b }); };
    for (const r of rooms) { addS(1, r.z, r.x, r.x + r.w); addS(1, r.z + r.d, r.x, r.x + r.w); addS(0, r.x, r.z, r.z + r.d); addS(0, r.x + r.w, r.z, r.z + r.d); }
    const out = [];
    for (const s of segs.sort((p, q) => p.hor - q.hor || p.c - q.c || p.a - q.a)) {
      if (s.hor ? s.c < .05 || s.c > D - .05 : s.c < .05 || s.c > W - .05) continue;
      const last = out[out.length - 1]; if (last && last.hor === s.hor && Math.abs(last.c - s.c) < .02 && s.a <= last.b + .01) last.b = Math.max(last.b, s.b); else out.push({ ...s });
    }
    return out;
  };
  const putItems = (st, stPl, its, fh) => {
    for (const it of its) {
      if (!tradeItem(it.k)) continue;
      const L = LIB[it.k], pl = F.place(stPl, it.x, it.z, 0, it.rot * RAD); let el;
      if (L.g === 'elektro') { const [cls, pt] = IFC_EL.elektro(it), y = L.y === 'decke' ? fh - SL - .05 : L.y; el = F.el(cls, it.name, pl, F.shape([F.boxSolid(L.y === 'decke' ? .2 : .08, L.y === 'decke' ? .2 : .025, L.y === 'decke' ? .04 : .08, 0, 0, y)]), `$,${pt}`, st); }
      else if (it.k === 'innentuer') continue;
      else if (L.stair) { const s2 = stairSteps(it, fh); el = F.el('IFCSTAIR', it.name, pl, F.shape(s2.steps.map(sp => F.polySolid(sp.poly, s2.wendel ? .05 : sp.y, [0, 0, s2.wendel ? sp.y - .05 : 0])) ), `$,${{ treppe: '.STRAIGHT_RUN_STAIR.', treppe_l: '.QUARTER_TURN_STAIR.', treppe_u: '.HALF_TURN_STAIR.', wendel: '.SPIRAL_STAIR.' }[it.k]}`, st); F.pset([el], 'Pset_StairCommon', { NumberOfRiser: s2.n, RiserHeight: s2.h, TreadLength: s2.gAct }); }
      else { const [cls, pt] = IFC_EL.moebel(it); el = F.el(cls, it.name, pl, F.shape([F.boxSolid(it.w, it.d, L.h || .8)]), `$,${pt}`, st); }
    }
  };
  // Haupthaus
  const bPl = F.place(sitePl, h.x, h.z, 0), bld = F.el('IFCBUILDING', S.name || 'Wohnhaus', bPl, null, '$,.ELEMENT.,$,$,$'); bldIds.push(bld);
  const storeys = [];
  for (const f of FL()) {
    const stPl = F.place(bPl, 0, 0, fy(f)), st = F.el('IFCBUILDINGSTOREY', fname(f), stPl, null, `$,.ELEMENT.,${real(fy(f))}`); storeys.push(st);
    const hw = fH(f) - SL, opsOf = side => openings(side, f).map(o => ({ u: (o.a + o.b) / 2, w: o.b - o.a, h: o.y1 - o.y0, sill: o.y0, door: !!o.door || o.k === 'terrasse', name: o.k ? OPKINDS[o.k].n : o.door ? 'Haustür' : 'Fenster' }));
    const rs = HR().filter(r => r.f === f);
    if (isFree()) {
      for (const w of wallsOf(f)) { const P = wallPath(w), ops = wallOps(w), ext = w.k === 'aussen', nm = WALLK[w.k].n; let acc = 0;
        const inner = P.length === 2 ? innerDoors(w) : [];
        for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = V2.dist(a, b);
          const os = [...ops, ...inner].filter(o => o.pos - acc >= o.w / 2 - .01 && o.pos - acc <= L - o.w / 2 + .01).map(o => ({ u: o.pos - acc, w: o.w, h: o.h, sill: o.sill, door: !!OPKINDS[o.k]?.door || o.k === 'terrasse' || o.inner, name: o.inner ? 'Innentür' : OPKINDS[o.k]?.n || 'Fenster' }));
          wall(st, stPl, nm, a[0], a[1], b[0], b[1], w.t, hw, os, ext); acc += L; } }
      const fpA = footprint(f), fpB = footprint(f, .1);
      if (fpA) F.el('IFCSLAB', 'Decke über ' + fname(f), F.place(stPl), F.shape([F.polySolid(fpA, SL, [0, 0, fH(f) - SL])]), '$,.FLOOR.', st);
      if (f === FL()[0] && fpB) F.el('IFCSLAB', 'Bodenplatte', F.place(stPl), F.shape([F.polySolid(fpB, .25, [0, 0, -.25])]), '$,.BASESLAB.', st);
      const spaces = rs.map(r => { const poly = r.poly || [[r.x, r.z], [r.x + r.w, r.z], [r.x + r.w, r.z + r.d], [r.x, r.z + r.d]], sp2 = F.el('IFCSPACE', r.name, F.place(stPl), F.shape([F.polySolid(poly, hw)]), `${ifcStr(TYPES[r.type][0])},.ELEMENT.,.INTERNAL.,$`); F.pset([sp2], 'Pset_SpaceCommon', { Raumtyp: TYPES[r.type][0], NetFloorArea: Math.round(roomArea(r) * 100) / 100 }); return sp2; });
      F.agg(st, spaces); putItems(st, stPl, S.items.filter(i => !i.b && i.f === f), fH(f)); continue;
    }
    wall(st, stPl, 'Außenwand vorn', 0, T / 2, h.w, T / 2, T, hw, opsOf('front'), 1);
    wall(st, stPl, 'Außenwand hinten', 0, h.d - T / 2, h.w, h.d - T / 2, T, hw, opsOf('back'), 1);
    wall(st, stPl, 'Außenwand links', T / 2, 0, T / 2, h.d, T, hw, opsOf('left'), 1);
    wall(st, stPl, 'Außenwand rechts', h.w - T / 2, 0, h.w - T / 2, h.d, T, hw, opsOf('right'), 1);
    const doors = S.items.filter(i => i.k === 'innentuer' && !i.b && i.f === f);
    for (const s2 of innerWalls(rs, h.w, h.d)) {
      const ops = doors.filter(d => (Math.abs(d.rot) % 180 < 1) === !!s2.hor && Math.abs((s2.hor ? d.z : d.x) - s2.c) < .15 && (s2.hor ? d.x : d.z) > s2.a && (s2.hor ? d.x : d.z) < s2.b).map(d => ({ u: (s2.hor ? d.x : d.z) - s2.a, w: d.w, h: 2.01, sill: 0, door: 1, name: d.name }));
      if (s2.hor) wall(st, stPl, 'Innenwand', s2.a, s2.c, s2.b, s2.c, TI, hw, ops, 0); else wall(st, stPl, 'Innenwand', s2.c, s2.a, s2.c, s2.b, TI, hw, ops, 0);
    }
    const slab = F.el('IFCSLAB', 'Decke über ' + fname(f), F.place(stPl), F.shape([F.boxSolid(h.w, h.d, SL, h.w / 2, h.d / 2, fH(f) - SL)]), '$,.FLOOR.', st);
    void slab;
    if (f === FL()[0]) F.el('IFCSLAB', 'Bodenplatte', F.place(stPl), F.shape([F.boxSolid(h.w + .2, h.d + .2, .25, h.w / 2, h.d / 2, -.25)]), '$,.BASESLAB.', st);
    const spaces = rs.map(r => { const sp2 = F.el('IFCSPACE', r.name, F.place(stPl, r.x, r.z, 0), F.shape([F.boxSolid(r.w, r.d, hw, r.w / 2, r.d / 2)]), `${ifcStr(TYPES[r.type][0])},.ELEMENT.,.INTERNAL.,$`); F.pset([sp2], 'Pset_SpaceCommon', { Raumtyp: TYPES[r.type][0], NetFloorArea: Math.round(roomArea(r) * 100) / 100 }); return sp2; });
    F.agg(st, spaces);
    putItems(st, stPl, S.items.filter(i => !i.b && i.f === f), fH(f));
  }
  for (const q of S.wings) { const [a, b, c2, d2] = wingRect(q); FL().filter(f => wingOnFloor(q, f)).forEach(f => { const st = storeys[FL().indexOf(f)], stPl = F.place(bPl, 0, 0, fy(f)), hw = fH(f) - SL;
    if (q.side !== 'back') wall(st, stPl, q.name + ' vorn', a, b + T / 2, c2, b + T / 2, T, hw, [], 1); if (q.side !== 'front') wall(st, stPl, q.name + ' hinten', a, d2 - T / 2, c2, d2 - T / 2, T, hw, [], 1);
    if (q.side !== 'right') wall(st, stPl, q.name + ' links', a + T / 2, b, a + T / 2, d2, T, hw, [], 1); if (q.side !== 'left') wall(st, stPl, q.name + ' rechts', c2 - T / 2, b, c2 - T / 2, d2, T, hw, [], 1);
    F.el('IFCSLAB', 'Decke ' + q.name, F.place(stPl), F.shape([F.boxSolid(c2 - a, d2 - b, SL, (a + c2) / 2, (b + d2) / 2, fH(f) - SL)]), '$,.FLOOR.', st); });
    F.el('IFCROOF', 'Dach ' + q.name, F.place(bPl, 0, 0, fy(q.floors - 1) + fH(q.floors - 1)), F.shape([F.boxSolid(c2 - a, d2 - b, .3, (a + c2) / 2, (b + d2) / 2)]), `$,${q.roof === 'flach' ? '.FLAT_ROOF.' : q.roof === 'pult' ? '.SHED_ROOF.' : '.GABLE_ROOF.'}`, storeys[FL().indexOf(q.floors - 1)]); }
  F.agg(bld, storeys);
  // Dach
  const top = storeys[storeys.length - 1], topPl = F.place(bPl, 0, 0, hTop()), p = houseRoof(), t = Math.tan(p.pitch * RAD);
  if (p.field) { const R = fieldRoof(), g = roofMesh(R.eaves, R.f, 0), a = g.attributes.position.array, pts = [], idx = new Map(), tris = [];
    for (let i = 0; i < a.length; i += 9) { const tri = [0, 1, 2].map(j => { const x = a[i + j * 3], y = a[i + j * 3 + 1], z = a[i + j * 3 + 2], k = `${x.toFixed(4)},${z.toFixed(4)}`; if (!idx.has(k)) { idx.set(k, pts.length); pts.push([x, z, y]); } return idx.get(k); }); if (new Set(tri).size === 3) tris.push(tri); }
    F.el('IFCROOF', ROOFS.find(q => q[0] === p.roof)?.[1] || 'Dach', topPl, F.shape([F.triSet(pts, tris)], 'Tessellation'), `$,${{ walm: '.HIP_ROOF.', zelt: '.PAVILION_ROOF.', mansard: '.MANSARD_ROOF.', sattel: '.GABLE_ROOF.', pult: '.SHED_ROOF.', flach: '.FLAT_ROOF.' }[p.roof] || '.NOTDEFINED.'}`, top); }
  else if (p.roof === 'flach') F.el('IFCROOF', 'Flachdach', topPl, F.shape([F.boxSolid(h.w, h.d, .3, h.w / 2, h.d / 2)]), '$,.FLAT_ROOF.', top);
  else { const Sp = p.ridge === 'x' ? h.d : h.w, L = p.ridge === 'x' ? h.w : h.d, prof = p.roof === 'sattel' ? [[0, 0], [Sp, 0], [Sp / 2, Sp / 2 * t]] : [[0, 0], [Sp, 0], [Sp, Sp * t]];
    const solid = p.ridge === 'x' ? F.polySolid(prof, L, [0, 0, 0], [1, 0, 0], [0, 1, 0]) : F.polySolid(prof, L, [0, h.d, 0], [0, -1, 0], [1, 0, 0]);
    F.el('IFCROOF', p.roof === 'sattel' ? 'Satteldach' : 'Pultdach', topPl, F.shape([solid]), `$,${p.roof === 'sattel' ? '.GABLE_ROOF.' : '.SHED_ROOF.'}`, top); }
  if (S.pv.on) { const pv = pvNow(); const ids = []; pv.faces.forEach((Fc, i) => { if (!Fc.flat && !S.pv.faces[i]) return; for (let k = 0; k < Fc.n; k++) ids.push(1); });
    const pvEl = F.el('IFCSOLARDEVICE', `PV-Anlage ${fmt(pv.kwp, 1)} kWp`, F.place(topPl), F.shape([F.boxSolid(Math.min(h.w, 6), Math.min(h.d, 4), .05, h.w / 2, h.d / 2, .1)]), '$,.SOLARPANEL.', top);
    F.pset([pvEl], 'Pset_Hausplaner_PV', { Module: pv.n, Leistung_kWp: Math.round(pv.kwp * 100) / 100, Ertrag_kWh_a: Math.round(pv.kwh) }); }
  // Nebengebäude
  for (const o of S.objects.filter(q => KINDS[q.k].g === 'bau')) {
    const [cx, cz] = o2w(o, -o.w / 2, -o.d / 2), oPl = F.place(sitePl, cx, cz, tY(o.x, o.z), o.rot * RAD), b2 = F.el('IFCBUILDING', o.name, oPl, null, '$,.ELEMENT.,$,$,$'); bldIds.push(b2);
    const stPl = F.place(oPl, 0, 0, floorY(o)), st = F.el('IFCBUILDINGSTOREY', 'EG', stPl, null, `$,.ELEMENT.,${real(floorY(o))}`); F.agg(b2, [st]);
    const tw = .24;
    if (KINDS[o.k].open) { for (const [x, z] of [[.1, .1], [o.w - .1, .1], [.1, o.d - .1], [o.w - .1, o.d - .1]]) F.el('IFCCOLUMN', 'Stütze', F.place(stPl, x, z, 0), F.shape([F.boxSolid(.12, .12, o.h)]), '$,.COLUMN.', st); }
    else { wall(st, stPl, 'Außenwand vorn', 0, tw / 2, o.w, tw / 2, tw, o.h, [{ u: o.w / 2, w: Math.min(o.w - .5, o.k === 'doppelgarage' ? 5 : o.k === 'garage' ? 2.5 : 1), h: Math.min(o.h - .2, o.k.includes('garage') ? 2.125 : 2.01), sill: 0, door: 1, name: o.k.includes('garage') ? 'Garagentor' : 'Tür' }], 1);
      wall(st, stPl, 'Außenwand hinten', 0, o.d - tw / 2, o.w, o.d - tw / 2, tw, o.h, [], 1); wall(st, stPl, 'Außenwand links', tw / 2, 0, tw / 2, o.d, tw, o.h, [], 1); wall(st, stPl, 'Außenwand rechts', o.w - tw / 2, 0, o.w - tw / 2, o.d, tw, o.h, [], 1); }
    F.el('IFCROOF', 'Dach ' + o.name, F.place(stPl, 0, 0, o.h), F.shape([F.boxSolid(o.w + .3, o.d + .3, .25, o.w / 2, o.d / 2)]), `$,${o.roof === 'sattel' ? '.GABLE_ROOF.' : o.roof === 'pult' ? '.SHED_ROOF.' : '.FLAT_ROOF.'}`, st);
    const rs = S.rooms.filter(r => r.b === o.id); F.agg(st, rs.map(r => F.el('IFCSPACE', r.name, F.place(stPl, r.x, r.z, 0), F.shape([F.boxSolid(r.w, r.d, o.h, r.w / 2, r.d / 2)]), `${ifcStr(TYPES[r.type][0])},.ELEMENT.,.INTERNAL.,$`)));
    putItems(st, stPl, S.items.filter(i => i.b === o.id), o.h);
  }
  F.agg(site, bldIds);
  // Außenanlagen, Zäune
  for (const o of S.objects.filter(q => KINDS[q.k].g !== 'bau')) {
    const G = KINDS[o.k].g, pl = F.place(sitePl, o.x, o.z, tY(o.x, o.z), o.rot * RAD);
    if (G === 'pflanze') F.el('IFCGEOGRAPHICELEMENT', o.name, pl, F.shape([F.boxSolid(.3, .3, o.h * .45), F.boxSolid(o.w, o.w, o.h * .55, 0, 0, o.h * .45)]), '$,.USERDEFINED.', site, null, 'Baum');
    else if (G === 'wasser') F.el('IFCBUILDINGELEMENTPROXY', o.name, pl, F.shape([F.boxSolid(o.w, o.d, o.depth, 0, 0, -o.depth)]), '$,.NOTDEFINED.', site, null, KINDS[o.k].n);
    else F.el('IFCSLAB', o.name, pl, F.shape([F.boxSolid(o.w, o.d, .1, 0, 0, -.1)]), '$,.USERDEFINED.', site, null, SURFACES[o.mat]?.[0] || 'Fläche');
  }
  for (const f2 of S.fences) for (const sg of fenceSegs(f2)) for (const [a0, b0, kind] of sg.pieces) {
    const x = sg.a[0] + sg.dir[0] * a0, z = sg.a[1] + sg.dir[1] * a0, pl = F.place(sitePl, x, z, tY(x, z), Math.atan2(sg.dir[1], sg.dir[0]));
    F.el('IFCBUILDINGELEMENTPROXY', kind === 'zaun' ? FENCES[f2.t].n : 'Tor', pl, F.shape([F.boxSolid(b0 - a0, FENCES[f2.t].t, kind === 'zaun' ? f2.h : Math.min(f2.h, 1.8), (b0 - a0) / 2, 0)]), '$,.NOTDEFINED.', site, null, kind === 'zaun' ? 'Zaun' : 'Tor');
  }
  for (const it of mdl.items.filter(i => i.hk)) { const [w2, hh, d2] = it.size; F.el('IFCSPACEHEATER', it.lab, F.place(sitePl, it.pos[0], it.pos[2], it.pos[1] - hh / 2), F.shape([F.boxSolid(w2, d2, hh)]), '$,.RADIATOR.', site); }
  for (const ch of mdl.chs || []) { const w2 = ch.thin ? .2 : .45; F.el('IFCCHIMNEY', ch.name, F.place(sitePl, ch.x, ch.z, ch.y0), F.shape([F.boxSolid(w2, w2, ch.top - ch.y0)]), '$,.NOTDEFINED.', site); }
  // Leitungen und Bestand
  const xyz = p2 => [p2[0], p2[2], p2[1]], byM = {};
  for (const rt of mdl.rts) {
    if (rt.pts.length < 2 || !ui.layers[rt.m]) continue; const M = MED[rt.m], r = rt.r || (rt.fbh ? .01 : M.r), cable = rt.m === 'strom' || rt.m === 'telekom';
    const el = F.el(cable ? 'IFCCABLESEGMENT' : 'IFCPIPESEGMENT', rt.name || M.n, F.place(sitePl), F.shape([F.diskSolid(rt.pts.map(xyz), r)], 'AdvancedSweptSolid'), `$,${cable ? '.CABLESEGMENT.' : '.RIGIDSEGMENT.'}`, site, null, M.n);
    (byM[rt.m] ||= []).push(el);
  }
  for (const [m, ids] of Object.entries(byM)) F.pset(ids, 'Pset_Hausplaner_Leitung', { Medium: MED[m].n, Material: MED[m].mat });
  for (const a2 of S.asbuilt) { if (a2.pts.length < 2) continue; const cable = a2.m === 'strom' || a2.m === 'telekom';
    const el = F.el(cable ? 'IFCCABLESEGMENT' : 'IFCPIPESEGMENT', 'Bestand: ' + a2.name, F.place(sitePl), F.shape([F.diskSolid(a2.pts.map(([x, z]) => [x, z, tY(x, z) - a2.depth]), .06)], 'AdvancedSweptSolid'), `$,${cable ? '.CABLESEGMENT.' : '.RIGIDSEGMENT.'}`, site, a2.note || null, 'Bestand ' + MED[a2.m].n);
    F.pset([el], 'Pset_Hausplaner_Bestand', { Medium: MED[a2.m].n, Datum: a2.date, Tiefe: a2.depth }); }
  const now = new Date().toISOString().slice(0, 19);
  return F.text(`${S.name || 'Haus'}.ifc`, now);
}
async function exportIfc() {
  try { const txt = buildIfc(); await exportFile(`${S.name || 'Haus'} – Gebäudemodell.ifc`, txt, 'ifc', 'application/x-step'); if (!NATIVE) toast('IFC exportiert: Wände, Decken, Räume, Fenster, Türen, Einrichtung, Leitungen.'); }
  catch (e) { toast('IFC-Export fehlgeschlagen: ' + (e.message || e)); }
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
function tableHtml(head, rows, raw) { return `<table><thead><tr>${head.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${raw ? c : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
async function buildReport() {
  const sheets = allSheets(), h = H(), P = S.plot, q = quants(), d = new Date(), date = d.toLocaleDateString('de-DE');
  const AREA = [400, 236];
  const fills = { UMBAU_NEU: '#e85a5a', UMBAU_ABBRUCH: '#f6d64a', HAUS: '#ece7df', NEBENGEBAEUDE: '#e4ded3', WASSER: '#cfe5f3', FLAECHEN: '#ecebe6', BAEUME: '#e3eedc', RAEUME: '#fbfaf7', WAENDE: '#d9d4cc', FENSTER: '#e7f3fa', TECHNIK: '#fff1e6' };
  const PK = S.pk || {}, pkFl = [PK.gemarkung && 'Gemarkung ' + PK.gemarkung, PK.flur && 'Flur ' + PK.flur, PK.flst && 'Flurstück ' + PK.flst].filter(Boolean).join(' · ');
  const pkRows = [PK.bauherr && ['Bauherr', PK.bauherr], PK.ort && ['Baustelle', PK.ort], pkFl && ['Grundstück', pkFl], PK.verfasser && ['Entwurfsverfasser', PK.verfasser]].filter(Boolean).map(([a, b]) => `<span class="pk"><i>${a}</i>${esc(b)}</span>`).join('');
  const head = (title, scale) => `<div class="sf"><b>${esc(S.name)}${tradeOn() ? ' · Gewerk ' + esc(TR().n) : ''}</b>${pkRows}<span>${esc(title)}</span><span>${scale ? `Maßstab 1:${scale} (A3)` : 'ohne Maßstab'} · ${PK.stand ? 'Planstand ' + esc(PK.stand) + ' · ' : ''}${date}</span><span>Erstellt mit Hausplaner 3D ${APP_VERSION} · Planungsentwurf, keine Ausführungsplanung</span>${PK.verfasser ? '<span class="sig"><i>Unterschrift Entwurfsverfasser</i></span>' : ''}</div>`;
  const pages = [];
  const img = render3D();
  const living = HR().filter(r => r.f >= 0 && !['technik', 'abstell'].includes(r.type)).reduce((a, r) => a + roomArea(r), 0);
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
  const rooms = [...HR().map(r => [fname(r.f), r.name, TYPES[r.type][0], fmt(r.w), fmt(r.d), fmt(roomArea(r), 1)]), ...S.rooms.filter(r => r.b).map(r => [S.objects.find(o => o.id === r.b)?.name || '', r.name, TYPES[r.type][0], fmt(r.w), fmt(r.d), fmt(roomArea(r), 1)])];
  const WF = woflvAll();
  pages.push(`<section class="page flow"><div class="cols"><div><h2>Wohnfläche nach WoFlV: ${fmt(WF.total, 1)} m²</h2>${tableHtml(['Raum', 'Geschoss', 'Wohnfläche m²', 'Hinweis'], WF.rows.map(q => [q.name, q.where, fmt(q.a, 2), q.note]))}${WF.gast.length ? `<p>${WF.gast.map(g => `${esc(g.name)}: ${fmt(g.a, 1)} m² (eigene Wohneinheit)`).join(' · ')}</p>` : ''}</div><div><h2>Heizung und Energie</h2>${(() => { const en = energyNow(); return tableHtml(['Kennwert', 'Wert'], [['Gebäudestandard', STANDARDS[S.energy.std].n], ['Heizlast', fmt(en.load / 1000, 1) + ' kW'], ['Wärmeerzeuger', `${GENS[C().heat].n}, ${en.size} kW`], ['Heizflächen', EMIT[C().emit][0] + ' (Standard)'], ['Wärmebedarf Heizung + Warmwasser', fmt(en.need, 0) + ' kWh/a'], ['Strom gesamt', fmt(en.elec, 0) + ' kWh/a'], ...(S.pv.on ? [['PV-Autarkie', fmt(en.aut * 100, 0) + ' %']] : []), ['Energiekosten (Richtwert)', eur(en.cost) + ' im Jahr']]); })()}</div></div>${head('Wohnfläche und Energie')}</section>`);
  pages.push(`<section class="page flow"><div class="cols"><div><h2>Räume</h2>${tableHtml(['Geschoss / Gebäude', 'Raum', 'Nutzung', 'Breite m', 'Tiefe m', 'Fläche m²'], rooms)}</div><div><h2>Außenanlagen und Mengen</h2>${tableHtml(['Objekt', 'Art', 'Menge'], q.rows)}<p>Überbaute Fläche ${fmt(q.built, 1)} m² (GRZ ≈ ${fmt(q.grz, 2)}), befestigt gesamt ${fmt(q.sealed, 1)} m² (${fmt(q.grz2 * 100, 0)} % des Grundstücks).</p></div></div>
    <p class="hint">Tiefen, Materialien und Abstände sind übliche Richtwerte (u. a. DIN 1998, DIN 18012, DIN 1986-100) und ersetzen keine Fach- oder Ausführungsplanung. Trassen und Hauseinführung mit Versorgern und Kommune abstimmen.</p>${head('Räume und Mengen')}</section>`);
  // Elektro, Kosten, Bestand, Kennwerte
  const ci = allCircuits(), ic = k => S.items.filter(i => i.k === k).length;
  if (S.items.some(i => LIB[i.k].g === 'elektro') && (!tradeOn() || ui.trade === 'elektro')) pages.push(`<section class="page flow"><h2>Elektroplanung</h2><p>${ic('steckdose') + ic('steckdose2') + ic('geraet')} Steckdosen (davon ${ic('steckdose2')} doppelt, ${ic('geraet')} Gerätesteckdosen), ${ic('herd')} Herdanschluss, ${ic('schalter')} Schalter, ${ic('leuchte')} Leuchtenauslässe, ${ic('netz')} Netzwerk-, ${ic('tv')} TV-Dosen, ${ic('rwm')} Rauchwarnmelder.</p>
    <div class="cols">${ci.map(u => `<div><h3>${esc(u.name)}</h3>${tableHtml(['Nr.', 'Stromkreis', 'Schutz', 'Leitung', 'Phase', 'FI'], u.rows.map(r => [r.nr, r.name + (r.n > 1 ? ` (${r.n})` : ''), r.schutz, r.leitung, r.phase, r.fi]))}</div>`).join('')}</div>
    <p class="hint">${esc(DIN_NOTE)} Belegung als Vorschlag für die Abstimmung mit dem Elektrofachbetrieb; Querschnitte nach Leitungslänge, Verlegeart und Häufung bemessen.</p>${head('Elektroplanung')}</section>`);
  const cs = tradeCosts();
  pages.push(`<section class="page flow"><h2>Kostenschätzung${tradeOn() ? ' – ' + esc(TR().n) : ''}</h2><div class="cols"><div>${tableHtml(['Gewerk', 'Position', 'Menge', 'Einheit', 'EP €', 'Gesamt €'], cs.rows.map(r => [r.g, r.n, r.u === '%' ? fmt(r.q, 0) : fmt(r.q, r.u === 'Stk' ? 0 : 1), r.u, r.u === '%' ? '' : eur(r.p), eur(r.sum)]))}</div>
    <div>${tableHtml(['Gewerk', 'Summe'], Object.entries(cs.byG).map(([g, v]) => [esc(g), eur(v)]).concat([['<b>Gesamt brutto</b>', `<b>${eur(cs.total)}</b>`]]), true)}<p class="hint">Grobe Schätzung aus den Mengen des Modells mit Richtpreisen (brutto, Stand ${date}). Ersetzt keine Angebote und keine Kostenberechnung nach DIN 276.</p></div></div>${head('Kostenschätzung')}</section>`);
  const rc = rainNow(), ex = excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6), pv = S.pv.on ? pvNow() : null;
  const kv = [['Lage', `${fmt(S.loc.lat, 2)}° N, ${fmt(S.loc.lon, 2)}° O${S.loc.place ? ' · ' + S.loc.place : ''} · Grundstück hinten nach ${compass(S.loc.north)}`], ['Gelände', S.terrain.on ? `Ecken vorn ${fmt(S.terrain.vl)} / ${fmt(S.terrain.vr)} m, hinten ${fmt(S.terrain.hl)} / ${fmt(S.terrain.hr)} m` : 'eben (±0)'],
    ['Aushub Baugrube', `ca. ${fmt(ex.vol, 0)} m³, Tiefe ${fmt(ex.depth)} m`], ['Regenwasser', `A_u ${fmt(rc.Au, 0)} m², Ertrag ${fmt(rc.yield, 0)} m³/a, Zisterne ${rc.tank} m³, Rigole ${fmt(rc.rig, 1)} m³`],
    ['Photovoltaik', pv ? `${pv.n} Module, ${fmt(pv.kwp, 1)} kWp, ca. ${fmt(pv.kwh, 0)} kWh/a` : 'nicht geplant']];
  const asbRows = S.asbuilt.flatMap(a2 => a2.pts.map((p, i) => { const rf = refMeasure(h, P, ...p); return [i ? '' : a2.name, i ? '' : MED[a2.m].n, i ? '' : a2.date.split('-').reverse().join('.'), i ? '' : fmt(a2.depth), i + 1, rf.corner, rf.border]; }));
  pages.push(`<section class="page flow"><h2>Kennwerte</h2>${tableHtml(['Thema', 'Wert'], kv)}${S.asbuilt.length ? `<h2 style="margin-top:8mm">Bestand (wie gebaut)</h2>${tableHtml(['Leitung', 'Art', 'Datum', 'Tiefe m', 'Punkt', 'Bezug Hausecke', 'Bezug Grenze'], asbRows)}` : ''}<p class="hint">Überschläge zur Vorplanung (DIN 1989-1, DWA-A 138, PV-Ertrag nach Ausrichtung). Bestandsmaße wie eingetragen.</p>${head('Kennwerte und Bestand')}</section>`);
  if (S.phases.length || S.diary.length || S.offers.length || S.budget) { const ph = phaseDates(), br = budgetRows();
    pages.push(`<section class="page flow"><div class="cols"><div><h2>Bauzeitenplan</h2>${tableHtml(['Abschnitt', 'Beginn', 'Ende', 'Tage', 'Stand'], ph.map(q => [q.name, deDate(q.st), deDate(q.en), q.days, q.done ? 'erledigt' : '']))}<h2 style="margin-top:6mm">Angebote und Budget</h2>${tableHtml(['Gewerk', 'Schätzung', 'Angebot', 'Stand'], br.map(q => [q.g, eur(q.est), q.off == null ? '–' : eur(q.off), q.state]))}${S.budget ? `<p>Budget ${eur(S.budget)}</p>` : ''}</div>
    <div><h2>Bautagebuch</h2>${tableHtml(['Datum', 'Eintrag', 'Notiz'], [...S.diary].sort((a, b) => a.date.localeCompare(b.date)).map(q => [deDate(q.date), q.title, q.note]))}</div></div>${head('Bauablauf und Budget')}</section>`); }
  const css = `@page{size:420mm 297mm;margin:0}*{box-sizing:border-box}body{margin:0;font:10pt/1.4 Archivo,Arial,sans-serif;color:#13202c}
@font-face{font-family:Archivo;font-weight:400;src:url(vendor/fonts/archivo-400.woff2)}@font-face{font-family:Archivo;font-weight:600 700;src:url(vendor/fonts/archivo-700.woff2)}
.page{width:420mm;height:297mm;padding:10mm 10mm 32mm;position:relative;page-break-after:always;overflow:hidden}.page.flow{height:auto;min-height:297mm}
h1{font-size:30pt;margin:0}h2{font-size:15pt;margin:0 0 4mm}h3{font-size:11pt;margin:0 0 2mm}
.draw{display:flex;justify-content:center;align-items:center;height:236mm}.draw svg{max-width:400mm}
.sf{position:absolute;right:10mm;bottom:8mm;width:150mm;border:.4mm solid #13202c;display:grid;font-size:8.5pt}.sf>*{padding:1.2mm 3mm;border-top:.2mm solid #13202c}.sf b{border:0;font-size:11pt}.sf .pk{display:grid;grid-template-columns:32mm 1fr}.sf i{font-style:normal;color:#5a6774}.sf .sig{height:14mm}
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
    <label class="opt"><input type="radio" name="k" value="pdf" checked><span><b>Planmappe als PDF (A3 quer)</b><br>Deckblatt mit 3D-Ansicht, Lageplan, alle Grundrisse mit Einrichtung und Elektro, zwei Schnitte im Maßstab, Bestandsplan, Leitungsliste, Prüfung, Elektro-Belegung, Kosten und Kennwerte – zum Weitergeben an Architekt, Bauamt oder Versorger.</span></label>
    <label class="opt"><input type="radio" name="k" value="dxf"><span><b>Zeichnung als DXF (CAD)</b><br>Lageplan, Grundrisse und Schnitte in Metern mit Layern je Bauteil und Leitungsart. Öffnet in AutoCAD, ArchiCAD, Allplan, Vectorworks, BricsCAD und LibreCAD; dort auch als DWG speicherbar.</span></label>
    <label class="opt"><input type="radio" name="k" value="ifc"><span><b>Gebäudemodell als IFC (BIM)</b><br>Wände mit Fenstern und Türen, Decken, Dach, Räume, Treppen, Einrichtung, Elektro, Leitungen und Bestand als Bauteile mit Eigenschaften. Für ArchiCAD, Revit, Allplan, Vectorworks und BIM-Viewer.</span></label>
    <label class="opt"><input type="radio" name="k" value="html"><span><b>3D-Ansicht zum Teilen (HTML)</b><br>Eine einzelne Datei, die das Haus drehbar im Browser zeigt – am Rechner, Tablet und Handy, ohne Installation und ohne Internet. Zum Verschicken an Familie, Bank oder Handwerker.</span></label>
    <label class="opt"><input type="radio" name="k" value="glb"><span><b>3D-Modell als glTF (.glb)</b><br>Mit Farben und Texturen für Blender, SketchUp, Twinmotion, Unreal und Online-Betrachter.</span></label>
    <label class="opt"><input type="radio" name="k" value="obj"><span><b>3D-Modell als OBJ</b><br>OBJ mit Materialdatei (MTL) für ältere Programme; Farben ohne Bildtexturen.</span></label>
    <label class="opt"><input type="radio" name="k" value="lv"><span><b>Leistungsverzeichnis</b><br>Positionen je Gewerk mit Mengen für Angebote: PDF zum Ausdrucken, Excel mit Preisspalten oder GAEB DA XML (X83) für Handwerksbetriebe.</span></label>
    <label class="opt"><input type="radio" name="k" value="svg"><span><b>Aktueller Schnitt als SVG</b></span></label>
    <label class="opt"><input type="radio" name="k" value="png"><span><b>3D-Ansicht als PNG</b></span></label>
    <label class="opt"><input type="radio" name="k" value="csv"><span><b>Listen als CSV</b> – Leitungen, Räume, Außenanlagen, Kosten${S.asbuilt.length ? ', Bestand' : ''}</span></label>`, [['Abbrechen', ''], ['Exportieren', 'ok', 1]]);
  if (!r) return;
  ({ pdf: exportPdf, dxf: exportDxf, svg: exportSvg, png: exportPng, ifc: exportIfc, html: exportViewer, glb: exportGlb, obj: exportObj, lv: lvDialog, csv: async () => { await exportLines(); await exportRooms(); await exportSite(); await exportCosts(); if (S.asbuilt.length) await exportAsbuilt(); } })[r.k]();
}
function exportSite() {
  const q = quants(), rows = [['Objekt', 'Art', 'Menge / Maße']].concat(q.rows, [['Überbaute Fläche', 'GRZ ' + fmt(q.grz, 2), fmt(q.built, 1) + ' m²'], ['Befestigt gesamt', fmt(q.grz2 * 100, 0) + ' %', fmt(q.sealed, 1) + ' m²']]);
  return exportFile(`${S.name || 'Haus'} – Außenanlagen.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}

/* ---------- 3D-Modell weitergeben: glTF, OBJ und eine Ansicht für den Browser ---------- */
const THREE_MIT = `The MIT License

Copyright © 2010-2023 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.`;

// Szene der Außenansicht als flache Gruppe: Instanzen werden zu einzelnen Körpern, Beschriftungen und Hilfskörper fallen weg
function exportGroup() {
  const keepMode = ui.mode; if (isCut() || ui.mode === 'schnitt') { ui.mode = 'aussen'; build(); applyVis(); }
  world.updateMatrixWorld(true);
  const out = new THREE.Group(), nm = new Map(S.objects.map(o => [o.id, o.name])), m4 = new THREE.Matrix4();
  out.name = S.name || 'Haus';
  const name = (o, u) => u.obj ? nm.get(u.obj) || 'Objekt' : u.fence ? 'Zaun' : u.roof ? 'Dach' : u.m ? 'Leitung ' + (MED[u.m]?.n || u.m) : u.item2 || u.item ? 'Einrichtung' : u.room ? 'Raum' : u.deco ? 'Umgebung' : 'Haus';
  const put = (src, mat, ud) => { const m = new THREE.Mesh(src.geometry, src.material); mat.decompose(m.position, m.quaternion, m.scale); m.updateMatrix(); m.name = name(src, ud); m.castShadow = src.castShadow; m.receiveShadow = src.receiveShadow; out.add(m); };
  world.traverseVisible(o => {
    let u = {}, p = o; while (p && p !== world) { u = { ...p.userData, ...u }; p = p.parent; }
    if (u.umbau || u.secf || u.north || u.m) return; // Leitungen liegen im Boden und gehören nicht in die Ansicht
    const mats = Array.isArray(o.material) ? o.material : [o.material]; if (mats.some(m => m && m.visible === false)) return;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); put(o, new THREE.Matrix4().multiplyMatrices(o.matrixWorld, m4), u); } }
    else if (o.isMesh) put(o, o.matrixWorld, u);
  });
  if (keepMode !== ui.mode) { ui.mode = keepMode; build(); applyVis(); }
  return out;
}
const b64Of = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
async function exportBin(name, buf, ext, mime) {
  name = safeName(name);
  if (NATIVE) { try { const p = await NATIVE.exportFile({ name, data: b64Of(buf), base64: true, ext }); if (p) toast('Exportiert: ' + p.split(/[\\/]/).pop()); } catch (e) { toast('Export fehlgeschlagen: ' + (e.message || e)); } }
  else download(name, new Blob([buf], { type: mime }), mime);
}

async function buildGlb() {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  return new GLTFExporter().parseAsync(exportGroup(), { binary: true, onlyVisible: true });
}
async function exportGlb() { toast('3D-Modell wird erstellt …'); await exportBin(`${S.name || 'Haus'} – 3D-Modell.glb`, await buildGlb(), 'glb', 'model/gltf-binary'); }

// OBJ mit MTL: Farben je Material, ohne Bildtexturen (die bleiben im glTF erhalten)
function buildObj() {
  const g = exportGroup(), o = [`# ${S.name} – Hausplaner 3D ${APP_VERSION}`, `mtllib ${safeName(S.name || 'Haus')} – 3D-Modell.mtl`], mtl = [`# ${S.name} – Hausplaner 3D ${APP_VERSION}`], mats = new Map();
  let vOff = 1, nOff = 1; const v = new THREE.Vector3(), nm3 = new THREE.Matrix3();
  const matName = m => { if (!mats.has(m.uuid)) { const id = 'm' + mats.size, c = m.color || new THREE.Color('#cccccc'); mats.set(m.uuid, id); mtl.push(`newmtl ${id}`, `Kd ${c.r.toFixed(4)} ${c.g.toFixed(4)} ${c.b.toFixed(4)}`, `Ka 0 0 0`, `Ks 0.05 0.05 0.05`, `d ${(m.transparent ? m.opacity : 1).toFixed(3)}`, ''); } return mats.get(m.uuid); };
  g.updateMatrixWorld(true);
  for (const m of g.children) {
    const geo = m.geometry, P = geo.attributes.position, N = geo.attributes.normal; if (!P) continue;
    o.push(`o ${m.name.replace(/\s+/g, '_')}_${o.length}`); nm3.getNormalMatrix(m.matrixWorld); const flip = m.matrixWorld.determinant() < 0;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); o.push(`v ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}`); }
    if (N) for (let i = 0; i < N.count; i++) { v.fromBufferAttribute(N, i).applyMatrix3(nm3).normalize(); o.push(`vn ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}`); }
    const idx = geo.index, cnt = idx ? idx.count : P.count, at = i => idx ? idx.getX(i) : i;
    const groups = Array.isArray(m.material) ? (geo.groups.length ? geo.groups : [{ start: 0, count: cnt, materialIndex: 0 }]) : [{ start: 0, count: cnt, materialIndex: -1 }];
    for (const gr of groups) {
      const mat = gr.materialIndex < 0 ? m.material : m.material[gr.materialIndex]; if (!mat) continue; o.push(`usemtl ${matName(mat)}`);
      for (let i = gr.start; i + 2 < Math.min(cnt, gr.start + gr.count) + 0; i += 3) { const f = flip ? [at(i), at(i + 2), at(i + 1)] : [at(i), at(i + 1), at(i + 2)]; o.push('f ' + f.map(k => N ? `${k + vOff}//${k + nOff}` : `${k + vOff}`).join(' ')); }
    }
    vOff += P.count; if (N) nOff += N.count;
  }
  return { obj: o.join('\n') + '\n', mtl: mtl.join('\n') + '\n' };
}
async function exportObj() { const r = buildObj(); await exportFile(`${S.name || 'Haus'} – 3D-Modell.obj`, r.obj, 'obj', 'text/plain'); await exportFile(`${S.name || 'Haus'} – 3D-Modell.mtl`, r.mtl, 'mtl', 'text/plain'); }

// Eine einzelne HTML-Datei: öffnet in jedem aktuellen Browser, ohne Installation und ohne Internet
async function buildViewer() {
  const src = async p => (await fetch(new URL(p, import.meta.url))).text();
  const [three, orbit] = await Promise.all([src('./vendor/three/three.module.js'), src('./vendor/three/OrbitControls.js')]);
  const json = JSON.stringify(exportGroup().toJSON()).replace(/</g, '\\u003c');
  const h = H(), c = [h.x + h.w / 2, fy(0) + 2, -(h.z + h.d / 2)], esc2 = s => esc(s || 'Haus');
  const raw = s => s.replace(/<\/script/gi, '<\\/script');
  return `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc2(S.name)} – 3D-Ansicht</title>
<!-- Erstellt mit Hausplaner 3D ${APP_VERSION} · Programm © Maximilian Baumbach, alle Rechte vorbehalten. Enthält three.js (siehe Lizenztext am Ende). -->
<style>html,body{margin:0;height:100%;background:#cfdbe6;font:14px/1.4 system-ui,sans-serif;color:#13202c}canvas{display:block;width:100%;height:100%;touch-action:none}
.bar{position:fixed;left:12px;top:12px;max-width:min(420px,calc(100% - 24px));background:rgba(255,255,255,.93);padding:10px 14px;border-radius:12px;box-shadow:0 4px 18px rgba(0,0,0,.15)}
.bar b{font-size:17px}.bar small{color:#5a6774;display:block;margin-top:2px}.load{position:fixed;inset:0;display:grid;place-items:center;font-size:16px}
.btns{position:fixed;right:12px;bottom:12px;display:flex;gap:6px}.btns button{font:inherit;border:0;border-radius:9px;padding:8px 12px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.15);cursor:pointer}</style></head>
<body><div class="load" id="load">3D-Ansicht wird geladen …</div>
<div class="bar"><b>${esc2(S.name)}</b><small>Ziehen: drehen · Rechte Maustaste oder zwei Finger: verschieben · Rad oder Spreizen: zoomen</small><small>Erstellt mit Hausplaner 3D ${APP_VERSION} am ${new Date().toLocaleDateString('de-DE')}</small></div>
<div class="btns"><button id="bHome">Ansicht zurücksetzen</button><button id="bTop">Draufsicht</button></div>
<script type="text/plain" id="three">${raw(three)}</script>
<script type="text/plain" id="orbit">${raw(orbit)}</script>
<script type="application/json" id="scene">${json}</script>
<script type="module">
const txt = id => document.getElementById(id).textContent.replace(/<\\\\\\/script/gi, '</' + 'script');
const u1 = URL.createObjectURL(new Blob([txt('three')], { type: 'text/javascript' }));
const u2 = URL.createObjectURL(new Blob([txt('orbit').replace(/from\\s*'three'/g, "from '" + u1 + "'")], { type: 'text/javascript' }));
const THREE = await import(u1), { OrbitControls } = await import(u2);
const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(r.domElement);
const sc = new THREE.Scene(); sc.background = new THREE.Color('#cfdbe6'); sc.fog = new THREE.Fog('#cfdbe6', 120, 260);
sc.add(new THREE.HemisphereLight('#ffffff', '#7a8a6a', 1.1));
const sun = new THREE.DirectionalLight('#fff6e8', 2.2); sun.position.set(${c[0] - 30}, 45, ${c[2] + 25}); sun.target.position.set(${c.join(', ')}); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 140 }); sc.add(sun, sun.target);
const cam = new THREE.PerspectiveCamera(45, 1, .1, 600), ctl = new OrbitControls(cam, r.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * .495;
const home = () => { cam.position.set(${c[0] + 18}, ${c[1] + 16}, ${c[2] + 26}); ctl.target.set(${c.join(', ')}); };
const top = () => { cam.position.set(${c[0]}, ${c[1] + 48}, ${c[2] + .01}); ctl.target.set(${c.join(', ')}); };
home(); document.getElementById('bHome').onclick = home; document.getElementById('bTop').onclick = top;
new THREE.ObjectLoader().parse(JSON.parse(document.getElementById('scene').textContent), g => { sc.add(g); document.getElementById('load').remove(); });
const size = () => { r.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 45 + 30 * (1 - cam.aspect) : 45; cam.updateProjectionMatrix(); };
addEventListener('resize', size); size();
r.setAnimationLoop(() => { ctl.update(); r.render(sc, cam); });
</script>
<!--
three.js – ${THREE_MIT.replace(/--/g, '- -')}
-->
</body></html>`;
}
async function exportViewer() { toast('3D-Ansicht wird erstellt …'); await exportFile(`${S.name || 'Haus'} – 3D-Ansicht.html`, await buildViewer(), 'html', 'text/html'); toast('Die HTML-Datei kannst du per E-Mail oder Messenger teilen – sie öffnet in jedem Browser.'); }
/* ---------- Leistungsverzeichnis je Gewerk ---------- */
// Lose (Gewerke) mit Zuordnung der Kostenzeilen; Innenausbau und Fassade kommen aus Raumflächen und Fassadenmengen
const LV_LOSE = [
  ['erd', 'Erdarbeiten und Entwässerung', r => r.g === 'Erdarbeiten' || r.g === 'Entwässerung'],
  ['roh', 'Rohbau, Maurer- und Abbrucharbeiten', r => (r.g === 'Gebäude' && r.k !== 'rolllaeden') || r.g === 'Umbau' || r.k === 'schornstein'],
  ['fas', 'Fassade, Dach und Sonnenschutz', r => r.k === 'rolllaeden'],
  ['hei', 'Heizung', r => (r.g === 'Heizung' && r.k !== 'schornstein') || ['l_heizung', 'l_gas'].includes(r.k)],
  ['san', 'Sanitär', r => r.g === 'Sanitär' || ['l_wasser', 'l_warmwasser', 'l_abwasser', 'l_regen'].includes(r.k)],
  ['ele', 'Elektro und Photovoltaik', r => r.g === 'Elektro' || r.g === 'Photovoltaik' || ['l_strom', 'l_telekom'].includes(r.k)],
  ['inn', 'Innenausbau: Maler, Fliesen, Bodenbelag', () => false],
  ['aus', 'Außenanlagen, Zäune, Nebengebäude', r => ['Außenanlagen', 'Zäune', 'Nebengebäude'].includes(r.g)],
  ['ans', 'Hausanschlüsse (beim Versorger beauftragen)', r => r.g === 'Hausanschlüsse']
];
const LV_U = { 'm²': 'm2', 'm³': 'm3', m: 'm', Stk: 'St', 'Stück': 'St', kWp: 'kWp', '€': 'psch' };
const LV_LT = {
  aushub: 'Baugrube nach Plan ausheben, Boden seitlich lagern oder abfahren, Böschungen nach DIN 4124. Bodenklasse und Grundwasser nach Baugrundgutachten.',
  graben: 'Leitungsgraben in frostfreier Tiefe herstellen, Leitungen in Sand einbetten, Warnband einlegen, lagenweise verfüllen und verdichten.',
  gebaeude: 'Rohbau und Ausbau des Wohngebäudes je m² Wohnfläche als Richtwert für Generalunternehmer-Angebote. Ausführung nach Plänen, Baubeschreibung und GEG.',
  keller: 'Kellergeschoss mit Bodenplatte, Außenwänden und Abdichtung nach DIN 18533, je m² Grundfläche.',
  schornstein: 'Systemschornstein mit Formteilen, Reinigungsöffnung und Kopfabdeckung; Höhe über Dach nach Landesbauordnung und Feuerungsverordnung, Abnahme durch Schornsteinfeger.',
  fbh: 'Fußbodenheizung im Nasssystem mit Trägerplatte, Randdämmstreifen, Heizrohr und Verteiler; Verlegeabstand nach Heizlastberechnung, hydraulischer Abgleich.',
  hk: 'Heizkörper liefern und montieren, mit Thermostatventil und Anbindung an die Verteilung, hydraulischer Abgleich.',
  bad: 'Bad komplett: Vorwandinstallation, WC, Waschtisch, Dusche oder Wanne mit Armaturen, Anschlüsse an Kalt-, Warm- und Abwasser.',
  wc: 'Gäste-WC komplett: Vorwandinstallation, WC, Handwaschbecken mit Armatur.',
  uv: 'Zählerschrank bzw. Unterverteilung nach TAB des Netzbetreibers mit Überspannungsschutz, Fehlerstrom-Schutzschaltern und Beschriftung.',
  kreis: 'Stromkreis mit Leitungsschutzschalter nach DIN VDE 0100, Leitung NYM in Rohr oder unter Putz.',
  sd: 'Steckdose bzw. Geräteanschluss unter Putz mit Leitung, Dose und Abdeckung.',
  rwm: 'Rauchwarnmelder nach DIN 14676 in Schlafräumen, Kinderzimmern und Fluren.',
  pv: 'Photovoltaikanlage je kWp: Module, Unterkonstruktion, Wechselrichter, Verkabelung, Anmeldung beim Netzbetreiber.',
  abbruch_wand: 'Wände abbrechen, Bauschutt trennen, laden, abfahren und entsorgen inkl. Gebühren. Tragende Wände nur nach Statik mit Abfangung.',
  durchbruch: 'Wanddurchbruch herstellen mit Sturz bzw. Abfangträger nach Statik, Laibungen beiputzen.',
  zumauern: 'Vorhandene Öffnung schließen, Mauerwerk im Verband, beidseitig beiputzen, Fenster bzw. Tür ausbauen und entsorgen.'
};
const lvLong = r => LV_LT[r.k] || `${r.n}: liefern bzw. herstellen nach Plan, einschließlich aller Neben- und Befestigungsarbeiten, nach Herstellerangaben und den anerkannten Regeln der Technik.`;

function lvData(lose) {
  const cs = costs(S, costMeasuresU()), rows = cs.rows.filter(r => r.u !== '%' && r.g !== 'Einrichtung'), used = new Set(), out = [];
  for (const [id, n, fit] of LV_LOSE) {
    let its = rows.filter(r => !used.has(r) && fit(r)).map(r => { used.add(r); return { kt: r.n, lt: lvLong(r), q: r.u === '€' ? 1 : r.q, u: LV_U[r.u] || r.u, ep: r.u === '€' ? r.sum : r.p }; });
    if (id === 'fas' && S.facade) its = facadeQty().rows.map(r => ({ kt: r.n, lt: `${r.n}: liefern und fachgerecht herstellen bzw. verlegen nach Herstellerangaben, einschließlich Anschlüssen, Ecken und Kanten.`, q: r.q, u: LV_U[r.u] || r.u, ep: r.p }));
    if (id === 'inn') its = lvInnen();
    its = its.filter(i => i.q > 0);
    if (its.length && (!lose || lose === id)) out.push({ id, n, its });
  }
  out.forEach((L, i) => { L.oz = String(i + 1).padStart(2, '0'); L.its.forEach((it, j) => { it.oz = `${L.oz}.${String((j + 1) * 10).padStart(4, '0')}`; it.q = it.u === 'St' || it.u === 'psch' ? Math.ceil(it.q) : Math.round(it.q * 100) / 100; }); });
  return out;
}
// Maler, Fliesen und Bodenbelag aus den Raumflächen
function lvInnen() {
  const floors = new Map(); let wand = 0, decke = 0, fliese = 0, sockel = 0, wandFl = 0;
  for (const r of HR().filter(q => FL().includes(q.f))) {
    const R = roomSurfaces(r), wm = WALLMAT[r.fin?.wall?.m], fm = FLOORMAT[r.fin?.floor?.m], wet = ['bad', 'wc', 'dusche'].includes(r.type);
    if (wm?.pat === 'fliese') wandFl += R.wallNet; else wand += R.wallNet;
    fliese += R.tile; decke += R.floor; sockel += Math.max(0, R.perim - R.doors);
    const k = fm ? fm.n : wet ? 'Fliesen (Boden)' : 'Bodenbelag nach Wahl des Bauherrn'; floors.set(k, (floors.get(k) || 0) + R.floor);
  }
  const it = (kt, lt, q, u, ep) => ({ kt, lt, q, u, ep });
  return [
    it('Wandflächen spachteln und streichen', 'Untergrund prüfen, spachteln Q2, Grundierung, zwei Anstriche Dispersionsfarbe, Kanten und Anschlüsse.', wand, 'm2', 14),
    it('Deckenflächen spachteln und streichen', 'Wie vor, jedoch Deckenflächen; Gerüst bzw. Arbeitsbühne einrechnen.', decke, 'm2', 15),
    it('Wandfliesen verlegen', 'Wandfliesen im Dünnbett verlegen, Abdichtung in Nassbereichen nach DIN 18534, verfugen, Silikonfugen.', wandFl + fliese, 'm2', 75),
    ...[...floors].map(([n, a]) => it(`${n} verlegen`, `${n}: Untergrund vorbereiten, liefern und verlegen, Übergänge und Abschlussprofile; Materialpreis nach Bemusterung.`, a, 'm2', /Fliesen/.test(n) ? 75 : 40)),
    it('Sockelleisten', 'Sockelleisten passend zum Bodenbelag liefern und montieren, Ecken auf Gehrung.', sockel, 'm', 12)
  ];
}

/* --- Ausgabe --- */
const lvHead = () => { const P = S.pk || {}; return [['Bauvorhaben', S.name], ['Bauherr', P.bauherr], ['Baustelle', P.ort], ['Flurstück', [P.gemarkung && 'Gemarkung ' + P.gemarkung, P.flur && 'Flur ' + P.flur, P.flst && 'Flurstück ' + P.flst].filter(Boolean).join(', ')], ['Aufgestellt', new Date().toLocaleDateString('de-DE')]].filter(r => r[1]); };
function lvHtml(L, prices) {
  const e2 = v => prices ? v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
  const sum = c => c.its.reduce((a, i) => a + i.q * i.ep, 0);
  const css = `@page{size:A4;margin:16mm 14mm 18mm}body{font:9.5pt/1.4 Archivo,Arial,sans-serif;color:#13202c;margin:0}h1{font-size:18pt;margin:0 0 2mm}h2{font-size:12pt;margin:7mm 0 2mm;page-break-after:avoid}
@font-face{font-family:Archivo;font-weight:400;src:url(vendor/fonts/archivo-400.woff2)}@font-face{font-family:Archivo;font-weight:600 700;src:url(vendor/fonts/archivo-700.woff2)}
table{border-collapse:collapse;width:100%}table.kv{width:auto}th,td{border-bottom:.2mm solid #cfd6dd;padding:1.5mm 1.5mm;text-align:left;vertical-align:top}th{font-size:8pt;color:#5a6774}td.n{text-align:right;white-space:nowrap}
.lt{color:#5a6774;font-size:8.5pt;margin-top:.8mm}.blank{border-bottom:.3mm solid #13202c;display:inline-block;min-width:18mm;height:4mm}tr{page-break-inside:avoid}.s td{font-weight:700;border-top:.4mm solid #13202c}
.kv td{border:0;padding:.6mm 3mm .6mm 0}.note{font-size:8.5pt;color:#5a6774}`;
  const head = lvHead().map(([a, b]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join('');
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(S.name)} – Leistungsverzeichnis</title><style>${css}</style></head><body>
<h1>Leistungsverzeichnis${L.length === 1 ? ' – ' + esc(L[0].n) : ''}</h1><table class="kv">${head}</table>
<p class="note">Mengen aus der Planung mit Hausplaner 3D ${APP_VERSION}, vor Angebotsabgabe am Bau prüfen. ${prices ? 'Eingetragene Preise sind Richtwerte zur Orientierung.' : 'Bitte Einheitspreise (EP) netto eintragen; Gesamtpreis (GP) = Menge × EP.'}</p>
${L.map(c => `<h2>${c.oz} ${esc(c.n)}</h2><table><tr><th style="width:17mm">OZ</th><th>Leistung</th><th style="width:16mm;text-align:right">Menge</th><th style="width:11mm">Einh.</th><th style="width:20mm;text-align:right">EP €</th><th style="width:24mm;text-align:right">GP €</th></tr>
${c.its.map(i => `<tr><td>${i.oz}</td><td><b>${esc(i.kt)}</b><div class="lt">${esc(i.lt)}</div></td><td class="n">${fmt(i.q, i.u === 'St' || i.u === 'psch' ? 0 : 2)}</td><td>${esc(i.u)}</td><td class="n">${prices ? e2(i.ep) : '<span class="blank"></span>'}</td><td class="n">${prices ? e2(i.q * i.ep) : '<span class="blank"></span>'}</td></tr>`).join('')}
<tr class="s"><td></td><td>Summe ${c.oz} ${esc(c.n)}</td><td></td><td></td><td></td><td class="n">${prices ? e2(sum(c)) : '<span class="blank"></span>'}</td></tr></table>`).join('')}
${L.length > 1 ? `<h2>Zusammenstellung</h2><table>${L.map(c => `<tr><td style="width:17mm">${c.oz}</td><td>${esc(c.n)}</td><td class="n">${prices ? e2(sum(c)) : '<span class="blank"></span>'}</td></tr>`).join('')}<tr class="s"><td></td><td>Summe netto</td><td class="n">${prices ? e2(L.reduce((a, c) => a + sum(c), 0)) : '<span class="blank"></span>'}</td></tr></table>` : ''}
<p class="note" style="margin-top:8mm">Ort, Datum, Unterschrift und Firmenstempel des Bieters: ______________________________________________</p></body></html>`;
}

// kleines ZIP ohne Kompression, reicht für .xlsx
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC_T[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  for (const [name, text] of files) {
    const nb = enc.encode(name), d = typeof text === 'string' ? enc.encode(text) : text, c = crc32(d), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, d);
    const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint32(16, c, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, nb.length, true); e.setUint32(42, off, true);
    cd.push(new Uint8Array(e.buffer), nb); off += 30 + nb.length + d.length;
  }
  const cdLen = cd.reduce((a, p) => a + p.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdLen, true); end.setUint32(16, off, true);
  const all = [...parts, ...cd, new Uint8Array(end.buffer)], out = new Uint8Array(all.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of all) { out.set(p, o); o += p.length; } return out;
}
const xe = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function lvXlsx(L, prices) {
  const rows = [], C = (r, c) => String.fromCharCode(65 + c) + r;
  const cell = (r, c, v, st = 0) => v === null || v === undefined || v === '' ? '' : typeof v === 'number' ? `<c r="${C(r, c)}" s="${st}"><v>${v}</v></c>` : typeof v === 'object' ? `<c r="${C(r, c)}" s="${st}"><f>${xe(v.f)}</f></c>` : `<c r="${C(r, c)}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
  const row = (cells) => { const r = rows.length + 1; rows.push(`<row r="${r}">${cells.map((v, c) => Array.isArray(v) ? cell(r, c, v[0], v[1]) : cell(r, c, v)).join('')}</row>`); return r; };
  row([[`Leistungsverzeichnis – ${S.name}`, 1]]); for (const [a, b] of lvHead()) row([[a, 1], b]); row([]);
  row(['OZ', 'Kurztext', 'Langtext', 'Menge', 'Einheit', 'EP €', 'GP €'].map(v => [v, 1]));
  const sums = [];
  for (const c of L) {
    row([[c.oz, 1], [c.n, 1]]); const r0 = rows.length + 1;
    for (const i of c.its) { const r = rows.length + 1; row([i.oz, i.kt, i.lt, [i.q, 2], i.u, prices ? [Math.round(i.ep * 100) / 100, 2] : '', [{ f: `D${r}*F${r}` }, 2]]); }
    const r1 = rows.length; sums.push(row(['', [`Summe ${c.oz} ${c.n}`, 1], '', '', '', '', [{ f: `SUM(G${r0}:G${r1})` }, 3]]));
  }
  row([]); row(['', ['Summe netto', 1], '', '', '', '', [{ f: sums.map(r => 'G' + r).join('+') || '0' }, 3]]);
  const r9 = rows.length; row(['', 'Umsatzsteuer 19 %', '', '', '', '', [{ f: `G${r9}*0.19` }, 2]]); row(['', ['Summe brutto', 1], '', '', '', '', [{ f: `G${r9}*1.19` }, 3]]);
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="11" customWidth="1"/><col min="2" max="2" width="42" customWidth="1"/><col min="3" max="3" width="70" customWidth="1"/><col min="4" max="5" width="9" customWidth="1"/><col min="6" max="7" width="13" customWidth="1"/></cols><sheetData>${rows.join('')}</sheetData><pageSetup orientation="landscape"/></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/><xf numFmtId="164" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return zipStore([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Leistungsverzeichnis" sheetId="1" r:id="rId1"/></sheets><calcPr fullCalcOnLoad="1"/></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml', sheet], ['xl/styles.xml', styles]
  ]);
}
// GAEB DA XML 3.3, Datenart 83 (Angebotsaufforderung)
function lvGaeb(L) {
  const P = (t) => `<p><span>${xe(t)}</span></p>`, d = new Date().toISOString().slice(0, 10);
  const item = i => `<Item RNoPart="${i.oz.split('.')[1]}"><Qty>${i.q.toFixed(3)}</Qty><QU>${xe(i.u)}</QU><Description><CompleteText><DetailTxt><Text>${P(i.lt)}</Text></DetailTxt><OutlineText><OutlTxt><TextOutlTxt>${P(i.kt.slice(0, 70))}</TextOutlTxt></OutlTxt></OutlineText></CompleteText></Description></Item>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<GAEB xmlns="http://www.gaeb.de/GAEB_DA_XML/DA83/3.3">
<GAEBInfo><Version>3.3</Version><VersDate>2021-05</VersDate><Date>${d}</Date><ProgSystem>Hausplaner 3D</ProgSystem><ProgName>Hausplaner 3D ${APP_VERSION}</ProgName></GAEBInfo>
<PrjInfo><NamePrj>${xe(S.name)}</NamePrj><LblPrj>${xe(S.name)}${S.pk?.ort ? ', ' + xe(S.pk.ort) : ''}</LblPrj><Cur>EUR</Cur><CurLbl>Euro</CurLbl></PrjInfo>
<Award><DP>83</DP><Cur>EUR</Cur><CurLbl>Euro</CurLbl><BoQ ID="LV1"><BoQInfo><Name>LV</Name><LblTx>${P('Leistungsverzeichnis ' + S.name)}</LblTx><Date>${d}</Date>
<BoQBkdn><Type>BoQLevel</Type><LblTx>${P('Los')}</LblTx><Length>2</Length><Num>Yes</Num><Alignment>right</Alignment></BoQBkdn><BoQBkdn><Type>Item</Type><LblTx>${P('Position')}</LblTx><Length>4</Length><Num>Yes</Num><Alignment>right</Alignment></BoQBkdn></BoQInfo>
<BoQBody>${L.map(c => `<BoQCtgy RNoPart="${c.oz}"><LblTx>${P(c.n)}</LblTx><BoQBody><Itemlist>${c.its.map(item).join('')}</Itemlist></BoQBody></BoQCtgy>`).join('\n')}</BoQBody></BoQ></Award>
</GAEB>`;
}

async function lvDialog() {
  const all = lvData();
  if (!all.length) return toast('Noch keine Mengen für ein Leistungsverzeichnis.');
  const r = await ask('Leistungsverzeichnis', `<label class="f">Gewerk<select name="lo"><option value="">Alle Gewerke (${all.length})</option>${all.map(c => `<option value="${c.id}">${c.oz} ${esc(c.n)} (${c.its.length} Pos.)</option>`).join('')}</select></label>
    <label class="opt"><input type="radio" name="fm" value="pdf" checked><span><b>PDF</b> – zum Ausdrucken oder Verschicken, mit leeren Preisspalten für den Betrieb</span></label>
    <label class="opt"><input type="radio" name="fm" value="xlsx"><span><b>Excel (.xlsx)</b> – Preise eintragen, Summen rechnen sich selbst</span></label>
    <label class="opt"><input type="radio" name="fm" value="x83"><span><b>GAEB DA XML 3.3 (.x83)</b> – Angebotsaufforderung für die Kalkulationssoftware von Handwerksbetrieben</span></label>
    <label class="ck"><input type="checkbox" name="pr"> Richtpreise eintragen (nur zur eigenen Orientierung, nicht an Bieter geben)</label>
    <p class="note">Mengen stammen aus der Planung und sind vor Angebotsabgabe am Bau zu prüfen. Bauherr und Baustelle kommen aus dem Plankopf (Projekt und Export).</p>`, [['Abbrechen', ''], ['Erstellen', 'ok', 1]]);
  if (!r) return;
  const L = lvData(r.lo || ''), pr = !!r.pr, base = `${S.name || 'Haus'} – Leistungsverzeichnis${L.length === 1 ? ' ' + L[0].n.split(/[,:(]/)[0].trim() : ''}`;
  if (r.fm === 'xlsx') return exportBin(base + '.xlsx', lvXlsx(L, pr).buffer, 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  if (r.fm === 'x83') return exportFile(base + '.x83', lvGaeb(L), 'x83', 'application/xml');
  const html = lvHtml(L, pr), name = safeName(base + '.pdf');
  if (NATIVE?.exportPdf) { try { const p = await NATIVE.exportPdf({ html, name, a4: true }); if (p) toast('Exportiert: ' + p.split(/[\\/]/).pop()); } catch (e) { toast('PDF fehlgeschlagen: ' + (e.message || e)); } return; }
  const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-10px'; document.body.appendChild(fr);
  fr.srcdoc = html; fr.onload = () => { try { fr.contentWindow.print(); } catch (e) { toast('Drucken nicht möglich.'); } setTimeout(() => fr.remove(), 60000); };
  toast('Im Druckdialog „Als PDF speichern“ wählen.');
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
      const y = fy(f), dgF = isDG(f), Hw0 = fH(f) - SL, fill = f < 0 ? 'url(#pC)' : 'url(#pM)', hh0 = H();
      const loc = u => ax === 'x' ? [s - hh0.x, u - hh0.z] : [u - hh0.x, s - hh0.z], roofH = u => (roofG(houseRoof(), ...loc(u)) ?? hTop()) - y;
      if (isFree()) { // freie Wände: Schnittpunkte der Wandachsen mit der Schnittebene
        const cl = ax === 'x' ? s - hh0.x : s - hh0.z, cuts = [], fp = footprint(f);
        if (fp) { const us = []; fp.forEach((p, i) => { const q = fp[(i + 1) % fp.length], a = ax === 'x' ? p[0] : p[1], b = ax === 'x' ? q[0] : q[1]; if ((a - cl) * (b - cl) < 0) { const t = (cl - a) / (b - a); us.push((ax === 'x' ? p[1] + (q[1] - p[1]) * t : p[0] + (q[0] - p[0]) * t)); } }); us.sort((a, b) => a - b); for (let i = 0; i + 1 < us.length; i += 2) rect(hu0 + us[i], hu0 + us[i + 1], y + Hw0, y + fH(f), 'url(#pC)'); }
        for (const w of wallsOf(f)) { const P = wallPath(w); let acc = 0; for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], L = V2.dist(p, q), a = ax === 'x' ? p[0] : p[1], b = ax === 'x' ? q[0] : q[1]; if ((a - cl) * (b - cl) <= 0 && Math.abs(b - a) > 1e-6) { const t = (cl - a) / (b - a), u = ax === 'x' ? p[1] + (q[1] - p[1]) * t : p[0] + (q[0] - p[0]) * t, sn = Math.abs(b - a) / (L || 1), cw = Math.min(w.t * 3, w.t / Math.max(.2, sn)); cuts.push({ w, u: hu0 + u, cw, s: acc + t * L }); } acc += L; } }
        for (const c of cuts) { const a = c.u - c.cw / 2, b = c.u + c.cw / 2, ext = c.w.k === 'aussen', fl2 = ext ? fill : '#e8e2da', op = wallOps(c.w).find(q => Math.abs(q.pos - c.s) <= q.w / 2) || (!ext && innerDoors(c.w).find(q => Math.abs(q.pos - c.s) <= q.w / 2));
          if (op) { if (op.sill > 0) rect(a, b, y, y + op.sill, fl2); rect(a, b, y + Math.min(Hw0, op.sill + op.h), y + Hw0, fl2); if (!OPKINDS[op.k]?.door && !op.inner) line((a + b) / 2, y + op.sill, (a + b) / 2, y + op.sill + op.h, '#4a90c2', 3); }
          else rect(a, b, y, y + Hw0, fl2, ext ? '' : 'stroke="#9a948c" stroke-width=".5"'); }
        HR().filter(r => r.f === f).forEach(r => { const poly = r.poly || [[r.x, r.z], [r.x + r.w, r.z], [r.x + r.w, r.z + r.d], [r.x, r.z + r.d]], us = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = ax === 'x' ? p[0] : p[1], b = ax === 'x' ? q[0] : q[1]; if ((a - cl) * (b - cl) < 0) { const t = (cl - a) / (b - a); us.push(ax === 'x' ? p[1] + (q[1] - p[1]) * t : p[0] + (q[0] - p[0]) * t); } }); if (us.length < 2) return; const ra = hu0 + Math.min(...us), rb = hu0 + Math.max(...us), cx = X((ra + rb) / 2);
          if ((rb - ra) * k > r.name.length * 6.5) txt(cx, Y(y + 1.3), r.name, 13, '#13202c', 'middle', 600); if ((rb - ra) * k > 50) txt(cx, Y(y + 1.3) + 16, fmt(roomArea(r), 1) + ' m²', 13, '#5a6774', 'middle'); });
        const kx = X(hu1) + 14; o.push(`<path d="M${kx - 5} ${Y(y) - 8} l5 8 l5 -8 z" fill="#13202c"/>`); txt(kx + 9, Y(y) - 1, `OKFF ${fname(f)} ${sg(y)}`, 13, '#13202c', 'start', 600);
        return;
      }
      if (!dgF) rect(hu0, hu1, y + Hw0, y + fH(f), 'url(#pC)');
      sides.forEach((sd, i) => {
        const Hw = dgF ? roofH(i ? hu1 - T / 2 : hu0 + T / 2) : Hw0;
        const a = i ? hu1 - T : hu0, b = i ? hu1 : hu0 + T, pos = s - hv0, op = openings(sd, f).find(q => pos >= q.a && pos <= q.b);
        if (op) { if (op.y0 > 0) rect(a, b, y, y + op.y0, fill); rect(a, b, y + op.y1, y + Hw, fill); if (!op.door) line((a + b) / 2, y + op.y0, (a + b) / 2, y + op.y1, '#4a90c2', 3); }
        else rect(a, b, y, y + Hw, fill);
        if (f >= 0) rect(i ? hu1 : hu0, i ? hu1 - .12 : hu0 + .12, y, y + Hw, '#f3e39b');
      });
      const es = new Set(); HR().filter(r => r.f === f).forEach(r => {
        const rv0 = hv0 + (ax === 'x' ? r.x : r.z), rvl = ax === 'x' ? r.w : r.d; if (s < rv0 || s > rv0 + rvl) return;
        const ra = hu0 + (ax === 'x' ? r.z : r.x), rb = ra + (ax === 'x' ? r.d : r.w); [ra, rb].forEach(e => { if (e - hu0 > .1 && hu1 - e > .1) es.add(e.toFixed(2)); });
        const cx = X((ra + rb) / 2); if ((rb - ra) * k > r.name.length * 6.5) txt(cx, Y(y + 1.3), r.name, 13, '#13202c', 'middle', 600);
        if ((rb - ra) * k > 50) txt(cx, Y(y + 1.3) + 16, fmt(roomArea(r), 1) + ' m²', 13, '#5a6774', 'middle');
      });
      es.forEach(e => rect(+e - TI / 2, +e + TI / 2, y, y + (dgF ? Math.max(.1, clearAt(f, ...loc(+e))) : Hw0), '#e8e2da', 'stroke="#9a948c" stroke-width=".5"'));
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
      L.push([X(mid), Y(0), `${o.name} · ${fmt(o.depth, 1)} m tief${o.k === 'teich' && o.zones !== false ? ' · Sumpf 0–20 cm, Flachwasser 20–50 cm, Tiefwasser' : ''}`, '#3f7fa6']);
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
  for (const ch of model.chs || []) { const cu = ax === 'x' ? ch.z : ch.x, cv = ax === 'x' ? ch.x : ch.z, w2 = ch.thin ? .1 : .22; if (Math.abs(cv - s) < .6) rect(cu - w2, cu + w2, ch.y0, ch.top, '#c9beb2', '#6d655d', 'SCHORNSTEIN'); }
  if (S.terrain.on) { const P0 = S.plot, n = 40, a0 = Math.max(u0, 0), a1 = Math.min(u1, ax === 'x' ? P0.d : P0.w); let prev = null;
    for (let i = 0; i <= n; i++) { const u = a0 + (a1 - a0) * i / n, yv = ax === 'x' ? tY(s, u) : tY(u, s); if (prev) line(prev[0], prev[1], u, yv, '#4f8a3a', 2, '6 3', 'GELAENDE'); prev = [u, yv]; }
    txt(X(a1) - 4, Y(prev[1]) - 6, `Gelände ${prev[1] >= 0 ? '+' : ''}${fmt(prev[1])}`, 12, '#4f8a3a', 'end', 600); }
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
  const g = {}; model.rts.forEach(rt => { if (rt.scope === 'main' || !ui.layers[rt.m] || (tradeOn() && TR().scopes && !TR().scopes.includes(rt.scope))) return; const key = rt.m + '|' + rt.scope; (g[key] || (g[key] = { m: rt.m, scope: rt.scope, len: 0 })).len += rt.pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - rt.pts[i - 1][0], p[1] - rt.pts[i - 1][1], p[2] - rt.pts[i - 1][2]) : a, 0); });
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

function commit(keepRooms) { save(); if (!keepRooms) renderRooms(); renderSite(); renderAus(); renderCost(); renderNach(); renderUmbau(); renderAsb(); renderVariants(); renderEnergy(); renderBau(); renderHaus(); renderConn(); renderFloors(); renderTools(); renderUnder(); renderPhotos(); renderData(); build(); resize(); refresh2D(); setTitle(); }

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
    ({ tour: () => tour(0), shortcuts: showShortcuts, new: newProject, open: openProject, save: () => saveProject(false), saveAs: () => saveProject(true), import: () => $('#fileIn').click(),
      undo: () => { const t = document.activeElement; if (t && /INPUT|TEXTAREA/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox') document.execCommand('undo'); else undo(); }, importCsv: () => { $('#fileIn').accept = '.csv,.txt,.tsv'; $('#fileIn').click(); setTimeout(() => $('#fileIn').accept = '.pdf,image/*,.csv,.txt,.json,.hausplan,.dxf,.ifc', 500); }, exportSvg, exportPng, exportLines, exportIfc, exportCosts: () => exportCosts(), exportAsbuilt, updateCheck: () => checkUpdate(true), updateAutoOn: () => NATIVE.updateAuto(true).then(() => toast('Update-Prüfung beim Start ist an.')), updateAutoOff: () => NATIVE.updateAuto(false).then(() => toast('Update-Prüfung beim Start ist aus.')), exportRooms, exportPdf, exportDxf, exportSite, exportMenu, licenses: showLicenses })[a]?.();
  });
  NATIVE.onOpenFile(f => openProjectText(f.content, f.path, f.path));
}

// Neue Version? Nur in der App, nur GitHub-Releases, abschaltbar im Menü Hilfe
async function checkUpdate(manual) {
  if (!NATIVE?.checkUpdate) return;
  try {
    const r = await NATIVE.checkUpdate(manual); if (r.off) return;
    if (r.newer) {
      const head = `<p style="margin:0">Hausplaner 3D <b>${esc(r.latest)}</b> ist erschienen (installiert: ${esc(r.current)}). Deine Projekte bleiben beim Update erhalten.</p>`;
      if (r.kind === 'apt') return void await ask('Neue Version verfügbar', head + '<p class="note">Die Paketquelle ist eingerichtet: Das Update erscheint in der Aktualisierungsverwaltung. Alternativ im Terminal: <code>sudo apt update && sudo apt upgrade</code></p>', [['OK', 'ok', 1]]);
      if (r.kind === 'win') {
        if (!await ask('Neue Version verfügbar', head + '<p class="note">Das Update wird heruntergeladen und beim Beenden installiert.</p>', [['Später', ''], ['Herunterladen', 'ok', 1]])) return;
        NATIVE.onUpdateProgress?.(p => toast(`Update wird geladen … ${p} %`));
        const d = await NATIVE.downloadUpdate(); if (!d?.ok) return toast('Kein Update gefunden.');
        if (await ask('Update bereit', `<p style="margin:0">Hausplaner 3D ${esc(d.version)} ist heruntergeladen. Jetzt neu starten und installieren? Sonst wird es beim Beenden installiert.</p>`, [['Später', ''], ['Jetzt neu starten', 'ok', 1]])) NATIVE.restartUpdate();
        return;
      }
      const a = await ask('Neue Version verfügbar', head + (r.kind === 'flatpak' ? '<p class="note">Das Flatpak bitte über die Download-Seite neu herunterladen und installieren.</p>' : ''), [['Später', ''], ['Zur Download-Seite', 'ok', 1]]); if (a) NATIVE.openDownload();
    }
    else if (manual) toast(`Hausplaner 3D ${r.current} ist aktuell.`);
  } catch (e) { if (manual) toast('Update-Prüfung nicht möglich: ' + (e.message || e)); }
}
// Beispielhaus mit Elektro-Vorschlag in allen Räumen
function sampleFull() { S = sample(); suggestElec(allSpaces()); return S; }
// Testzugang für automatische Prüfungen (nur mit ?selftest in der Adresse)
if (new URLSearchParams(location.search).has('selftest')) window.__hp = { world, get ui() { return ui; }, get draft() { return draft; }, buildReport, sitePrims, floorPrims, allSheets, toDxf, buildIfc, costs: () => costs(S, costMeasures()), costsU: () => costs(S, costMeasuresU()), setPhase, umbauMeasures, umbauPrims, migrate, geoFromGeoJson, importParcel, importTerrain, llToUtm, utmToLL, build, get renderer() { return renderer; }, get scene() { return scene; }, get cam() { return cam; }, importModel, fitAdj, itemPrice, pvNow, pack: () => JSON.parse(JSON.stringify(S)), buildGlb, buildObj, buildViewer, lvDialog, lvData, lvXlsx, lvGaeb, lvHtml, exportGroup, set S(v) { S = v; }, get S() { return S; }, scr(x, z) { const r = renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(x, fy(ui.f), z).applyMatrix4(world.matrixWorld).project(ocam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, wallFaces, footprint, houseRoof, plotCheck, wallPath, LIB, finishTable, roomSurfaces, KINDS, PLANTS, importDxf, importIfc, ifcModel, parseDxf, floorPrimsF: f => floorPrims(f), din277, abstandsflaechen, barrierefrei, facadeQty, TEMPLATES };

/* ---------- Start ---------- */
async function boot() {
  let restored = null, wasDirty = false;
  try {
    const txt = NATIVE ? await NATIVE.autosaveRead() : localStorage.getItem(LS);
    if (txt) { const d = JSON.parse(txt); restored = unpack(d); filePath = typeof d.filePath === 'string' ? d.filePath : null; wasDirty = !!d.dirty; }
  } catch (e) { restored = null; }
  S = restored || sampleFull();
  renderLayers(); syncSunbar();
  $('#trade').innerHTML = Object.entries(TRADES).map(([k, t]) => `<option value="${k}" ${k === (ui.trade || 'alle') ? 'selected' : ''}>${t.n}</option>`).join(''); $('#trade').onchange = e => setTrade(e.target.value);
  $('#tLabels').setAttribute('aria-pressed', ui.labels); $('#tSoil').setAttribute('aria-pressed', ui.soilT); $('#tNight').setAttribute('aria-pressed', !!ui.night); if (ui.night) setTimeout(applyNight, 0); $('#tFlow').setAttribute('aria-pressed', !!ui.flow);
  commit(); dirty = false; setTitle();
  setMode(ONE(ui.mode, ['aussen', 'innen', 'grundriss', 'schnitt', 'begehen'], 'aussen'));
  dirty = wasDirty; setTitle();
  loop();
  setTimeout(() => checkUpdate(false), 5000);
  let toured = false; try { toured = !!localStorage.getItem('hp_tour'); } catch (e) { toured = true; }
  if (!restored && !toured && !new URLSearchParams(location.search).has('selftest')) setTimeout(() => tour(0), 1200);
  else if (!restored) setTimeout(() => toast('Tipp: Grundriss (PDF/Bild), Fotos oder eine Raumliste einfach ins Fenster ziehen.'), 900);
}
boot();

/* ---------- Einführung und Tastenkürzel (2.2) ---------- */
const SHORTCUTS = [
  ['Strg + N / O / S', 'Neues Projekt, öffnen, speichern (Strg + Umschalt + S: speichern unter)'], ['Strg + Z / Strg + Y', 'Rückgängig / wiederholen'], ['Strg + I', 'Pläne, Bilder und Fotos importieren'],
  ['Strg + E / Strg + P', 'Planmappe als PDF / 3D-Ansicht als PNG'], ['Strg + 1 … 5', 'Außen, Innen, Grundriss, Schnitt, Rundgang'],
  ['Entf', 'Ausgewähltes löschen (Element, Fenster, Wand, Objekt)'], ['R', 'Ausgewähltes drehen'], ['Esc', 'Zeichnen abbrechen, Werkzeug verlassen'], ['Enter / Doppelklick', 'Wandzug, Zaun oder Fläche beenden'],
  ['L', 'beim Wandzeichnen: Länge und Richtung eingeben'], ['Umschalt', 'beim Zeichnen: ohne Winkelraster'], ['W A S D / Pfeiltasten', 'im Rundgang gehen'],
  ['Maus ziehen', 'Ansicht drehen; rechte Maustaste: verschieben; Rad: zoomen'], ['?', 'diese Übersicht']
];
function showShortcuts() { ask('Tastenkürzel', `<table class="tbl"><tbody>${SHORTCUTS.map(([k, t]) => `<tr><td style="white-space:nowrap"><b>${esc(k)}</b></td><td>${esc(t)}</td></tr>`).join('')}</tbody></table>`, [['Schließen', 'ok', 1]], true); }
const TOUR = [
  ['#modes', 'Ansichten', 'Hier wechselst du zwischen Außenansicht, Innenansicht mit Schnitthöhe, Grundriss und Lageplan, Schnitt und Rundgang (Strg + 1 bis 5).'],
  ['#view', '3D-Ansicht', 'Mit der Maus drehen, mit der rechten Maustaste verschieben, mit dem Rad zoomen. Klick auf Räume, Möbel oder Objekte wählt sie aus.'],
  ['#tools', 'Werkzeuge', 'Im Grundriss: Räume oder freie Wände zeichnen, Fenster und Türen setzen, Möbel und Elektro platzieren. Im Lageplan: Zäune, Gartenflächen und Objekte.'],
  ['#dHaus', 'Grundstück und Haus', 'Grundstück, Baukörper, Geschosse, Dachform, Fassade und den freien Grundriss stellst du hier ein.'],
  ['#dRooms', 'Räume', 'Raumliste mit Flächen, Oberflächen und Einrichtungsstil. Ein PDF-Grundriss lässt sich ins Fenster ziehen und nachzeichnen.'],
  ['#dSite', 'Außenanlagen', 'Garage, Garten, Pflanzen, Teich, Außenbeleuchtung und Anbauten wie Balkon oder Wintergarten.'],
  ['#layers', 'Leitungen', 'Strom, Wasser, Gas, Telekom, Abwasser, Heizung: hier ein- und ausblenden. Die Leitungen plant das Programm automatisch vom Hausanschluss bis in die Räume.'],
  ['#side', 'Kosten, Energie und Pläne', 'Weiter unten in der Seitenleiste: Kostenschätzung, Heizlast, Bauablauf, Nachweise für den Bauantrag und Exporte (PDF-Planmappe, DXF, IFC).']
];
let tourI = -1;
function tour(i = 0) {
  document.querySelector('#tourBox')?.remove(); document.querySelectorAll('.tourHi').forEach(e => e.classList.remove('tourHi'));
  if (i < 0 || i >= TOUR.length) { tourI = -1; try { localStorage.setItem('hp_tour', '1'); } catch (e) { /* ohne Speicher */ } return; }
  tourI = i; const [sel, t, txt] = TOUR[i], el = document.querySelector(sel); if (el?.tagName === 'DETAILS') el.open = true; el?.scrollIntoView({ block: 'nearest' }); el?.classList.add('tourHi');
  const r = el?.getBoundingClientRect(), box = document.createElement('div'); box.id = 'tourBox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Einführung');
  box.innerHTML = `<small>${i + 1} von ${TOUR.length}</small><h3>${esc(t)}</h3><p>${esc(txt)}</p><div><button class="btn" data-t="end">Beenden</button>${i ? '<button class="btn" data-t="prev">Zurück</button>' : ''}<button class="btn primary" data-t="next">${i === TOUR.length - 1 ? 'Fertig' : 'Weiter'}</button></div>`;
  document.body.appendChild(box);
  const bw = box.offsetWidth, bh = box.offsetHeight; let x = r ? r.left + Math.min(r.width, 340) / 2 - bw / 2 : innerWidth / 2 - bw / 2, y = r ? (r.bottom + bh + 12 < innerHeight ? r.bottom + 10 : Math.max(10, r.top - bh - 10)) : innerHeight / 2;
  if (r && r.height > innerHeight * .6) { y = Math.min(innerHeight - bh - 20, r.top + 60); x = r.left > innerWidth / 2 ? r.left - bw - 14 : r.left + 40; }
  box.style.left = clamp(x, 10, innerWidth - bw - 10) + 'px'; box.style.top = clamp(y, 10, innerHeight - bh - 10) + 'px';
  box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => tour(b.dataset.t === 'end' ? -1 : b.dataset.t === 'prev' ? i - 1 : i + 1)); box.querySelector('[data-t=next]').focus();
}
addEventListener('keydown', e => {
  if (tourI >= 0 && e.key === 'Escape') { e.preventDefault(); tour(-1); return; }
  if (e.key === '?' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') && !$('#dlg')?.open) { e.preventDefault(); showShortcuts(); }
});
