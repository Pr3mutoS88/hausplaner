// Hausplaner 3D – Oberfläche, 3D-Modell, Schnitt und Importe
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { toDxf, toSvg, bounds, chooseScale, offset, medLayer, LAYERS } from './export.js';
import { KINDS, GROUPS, SURFACES, FENCES, GATES, CONN_N, floorY, isBuilding, newObject, newFence, o2w, w2o, corners, aabb, inside, edgePoint, houseRect, roofG, roofRise, objRoof, fenceSegs, fenceLength, fenceHit, routeAround, pathLen, siteChecks, quantities, cutInterval, pondDepth } from './aussen.js';
import { IfcFile, str as ifcStr, real } from './ifc.js';
import { LIB, LIBGROUPS, isWallEl, newItem, itemBox, frontDir, roomAt, OPKINDS, newOp, dinSuggest, DIN_NOTE, circuits, itemChecks, stairCalc, PRICES, priceOf, costs, RUNOFF, rainCalc, sunPos, deTime, sunVec, compass, pvRoof, MODULE, terrainY, excavation, refMeasure, polyLen } from './ausbau.js';

const NATIVE = window.native || null;
const APP_VERSION = '1.2.0';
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
  rooms: [], objects: [], fences: [], assets: {}, underlays: [], photos: [],
  items: [], ops: null, prices: {}, variants: [], asbuilt: [],
  loc: { lat: 51.2, lon: 10.4, north: 0, place: '' }, pv: { on: false, faces: [true, true] }, terrain: { on: false, vl: 0, vr: 0, hl: 0, hr: 0 },
  rain: { mm: 750, persons: 4, garden: 80, storm: 30, pore: .35, kf: 1e-5 }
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
    I('schreibtisch', 0, 9, 9.5), I('regal', 0, 10.75, 6.6, { rot: -90 }), I('wc', 0, 7.7, .4, { rot: 180 }), I('waschtisch', 0, 8.37, 1.8, { rot: -90, w: .6, d: .45 }), I('waschmaschine', 0, 9, .4, { rot: 180 }), I('trockner', 0, 9.7, .4, { rot: 180 }), I('garderobe', 0, 10.8, 3.3, { rot: -90, w: 1.6 }),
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
  const IT = q => { const L = LIB[q.k], v = { id: ID(q.id) || uid('i'), k: q.k, f: Math.round(N(q.f, 0, -1, 2)), name: STR(q.name, L.n, 60) || L.n, x: N(q.x, 0, -5, 80), z: N(q.z, 0, -5, 80), w: N(q.w, L.w || .16, .05, 12), d: N(q.d, L.d || .16, .05, 12), rot: N(q.rot, 0, -360, 360) };
    if (bIds.has(q.b)) { v.b = q.b; v.f = 0; } if (q.auto) v.auto = true; return v; };
  o.items = (Array.isArray(s.items) ? s.items : []).slice(0, 3000).filter(q => q && LIB[q.k] && (!q.b || bIds.has(q.b))).map(IT);
  o.ops = Array.isArray(s.ops) ? s.ops.slice(0, 400).filter(q => q && OPKINDS[q.k] && ['front', 'back', 'left', 'right'].includes(q.side)).map(q => ({ id: ID(q.id) || uid('w'), f: Math.round(N(q.f, 0, -1, 2)), side: q.side, k: q.k, pos: N(q.pos, 1, 0, 60), w: N(q.w, 1.2, .4, 8), h: N(q.h, 1.4, .3, 3), sill: N(q.sill, .9, 0, 2) })) : null;
  o.prices = {}; for (const [k] of PRICES) if (Number.isFinite(s.prices?.[k])) o.prices[k] = N(s.prices[k], 0, 0, 1e7);
  const L0 = s.loc || {}; o.loc = { lat: N(L0.lat, 51.2, -66, 66), lon: N(L0.lon, 10.4, -180, 180), north: N(L0.north, 0, -360, 360), place: STR(L0.place, '', 80) };
  o.pv = { on: !!s.pv?.on, faces: [s.pv?.faces?.[0] !== false, s.pv?.faces?.[1] !== false] };
  const T0 = s.terrain || {}; o.terrain = { on: !!T0.on, vl: N(T0.vl, 0, -20, 20), vr: N(T0.vr, 0, -20, 20), hl: N(T0.hl, 0, -20, 20), hr: N(T0.hr, 0, -20, 20) };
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
  o.photos = (Array.isArray(s.photos) ? s.photos : []).filter(p => p && o.assets[p.asset]).map(p => ({ id: ID(p.id) || uid('p'), asset: p.asset, room: ID(p.room), obj: ID(p.obj), asb: ID(p.asb), m: MED[p.m] ? p.m : null,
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
  const h = H();
  if (S.ops) return S.ops.filter(o => o.f === f && o.side === side).map(o => ({ a: o.pos - o.w / 2, b: o.pos + o.w / 2, y0: o.sill, y1: Math.min(fH(f) - SL - .05, o.sill + o.h), door: OPKINDS[o.k].door || o.k === 'terrasse' && 0, id: o.id, k: o.k })).sort((a, b) => a.a - b.a);
  return autoOpenings(side, f);
}
// Automatische Fenster: gleichmäßig verteilt, Haustür an der Diele
function autoOpenings(side, f) {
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
  checks.push(...site.checks, ...siteChecks(S, fmt), ...allItemChecks());
  if (S.terrain.on) { const T = S.terrain, ys = [T.vl, T.vr, T.hl, T.hr], dh = Math.max(...ys) - Math.min(...ys), ex = excavation(T, S.plot, h, h.cellar ? fy(-1) - .35 : -.6);
    if (dh > .01) checks.push(['info', `Gelände: ${fmt(dh)} m Höhenunterschied auf dem Grundstück, am Haus ${fmt(ex.min)} bis ${fmt(ex.max)} m.`]);
    if (ex.max > .25) checks.push(['warn', `Gelände liegt am Haus bis ${fmt(ex.max)} m über ±0 – Abgrabung, Abdichtung und Drainage der erdberührten Wände planen.`]);
    if (ex.min < -.5) checks.push(['info', `Gelände fällt am Haus bis ${fmt(ex.min)} m ab – Sockel sichtbar, Zugang mit Stufen oder Rampe.`]); }
  if (c.regen === 'zisterne') { const rc = rainNow(); checks.push(['info', `Regenwasser: Zisterne mit etwa ${rc.tank} m³ empfohlen (Ertrag ${fmt(rc.yield, 0)} m³/Jahr), Rigole für den Überlauf ca. ${fmt(rc.rig, 1)} m³.`]); }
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
const placed = (o, ud) => { const g = new THREE.Group(); g.position.set(o.x, tY(o.x, o.z), o.z); g.rotation.y = -o.rot * RAD; return add(g, ud); };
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
/* ---------- Innenausbau in 3D: Möbel, Elektro, Türen, Treppen ---------- */
const tY = (x, z) => terrainY(S.terrain, S.plot, x, z);
// Lage eines Elements im Modell: Haupthaus (Geschoss f) oder Nebengebäude b
function itemXf(it) {
  if (it.b) { const o = S.objects.find(q => q.id === it.b); if (!o) return null; const [x, z] = o2w(o, it.x - o.w / 2, it.z - o.d / 2); return { x, z, y: tY(o.x, o.z) + floorY(o), rot: o.rot + it.rot, fh: o.h, ud: { bitem: o.id } }; }
  const h = H(); return { x: h.x + it.x, z: h.z + it.z, y: fy(it.f), rot: it.rot, fh: fH(it.f), ud: { f: it.f } };
}
function furnGroup(it, g) {
  const L = LIB[it.k], w = it.w, d = it.d, c = L.col, B = (bw, bh, bd, x, y, z, col = c, m) => gbox(g, bw, bh, bd, col, x, y, z, m);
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
    const ud = { ...X.ud, item2: it.id, ...(L.g === 'elektro' ? { m: 'strom' } : {}) };
    if (L.g === 'moebel') furnGroup(it, g);
    else if (L.g === 'elektro') {
      if (L.y === 'decke') { const top = X.fh - SL - .02, yy = cut && !it.b && it.f === ui.f ? Math.min(top, ui.cut - .06) : top; const m = new THREE.Mesh(new THREE.CylinderGeometry(it.k === 'rwm' ? .06 : .16, it.k === 'rwm' ? .06 : .16, .04, 20), new THREE.MeshStandardMaterial({ color: L.col, emissive: it.k === 'leuchte' ? '#ffcc33' : '#000', emissiveIntensity: it.k === 'leuchte' ? .8 : 0 })); m.position.y = yy; m.userData.ownMat = 1; g.add(m); }
      else { gbox(g, .085, .085, .025, L.col, 0, L.y, 0); if (it.k !== 'steckdose' && it.k !== 'schalter') gbox(g, .03, .03, .01, it.k === 'netz' ? '#2e9e4f' : it.k === 'herd' ? '#d9534f' : it.k === 'tv' ? '#5b7fb8' : '#f0b44c', 0, L.y, -.015); }
      if (ui.mode === 'grundriss') { const m = new THREE.Mesh(new THREE.CircleGeometry(.11, 16), new THREE.MeshBasicMaterial({ color: L.col === '#f5f2e9' ? '#c9a400' : L.col })); m.rotation.x = -Math.PI / 2; m.position.set(0, .05, it.k === 'leuchte' || it.k === 'rwm' ? 0 : -.08); m.userData.ownMat = 1; g.add(m); }
    } else if (it.k === 'innentuer') {
      gbox(g, it.w - .08, 2.0, .04, L.col, 0, 1.0, 0);
      const arc = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; arc.push(new THREE.Vector3(-it.w / 2 + Math.cos(a) * (it.w - .08), .06, -Math.sin(a) * (it.w - .08))); }
      arc.push(new THREE.Vector3(-it.w / 2, .06, 0)); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(arc), new THREE.LineBasicMaterial({ color: '#7a6a55' })));
    } else if (it.k === 'treppe') {
      const st = stairCalc(X.fh), nT = st.n - 1, gq = it.d / nT, wood = mat('#b9925f'), side = mat('#d9d4cc');
      for (let i = 0; i < nT; i++) { const hh = (i + 1) * st.h; gbox(g, it.w, .05, gq + .02, '', 0, hh - .025, -it.d / 2 + (i + .5) * gq, wood); gbox(g, it.w, hh - .05, gq, '', 0, (hh - .05) / 2, -it.d / 2 + (i + .5) * gq, side); }
    }
    g.traverse(o => { if (o.isMesh) { o.userData.item2 = it.id; pickables.push(o); } });
    add(g, ud);
    if (it.id === selId) { const c = corners(it).map(([a, b]) => { const h = H(); return it.b ? null : [h.x + a, h.z + b]; }); if (c[0]) add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([...c, c[0]].map(p => new THREE.Vector3(p[0], X.y + .08, p[1]))), new THREE.LineBasicMaterial({ color: '#ff5a1f', depthTest: false })), { selx: 1, f: it.f }).renderOrder = 6; }
    if (ui.mode === 'grundriss' && L.g === 'elektro' && !it.b && it.f === ui.f && !ui.site && ui.labels) label(L.sym, [X.x, X.y + .1, X.z], 'el', { kind: 'el', f: it.f });
  }
}
// Decke mit Treppenöffnung
function slabWithHoles(f, col, ud) {
  const h = H(), y = fy(f) + fH(f) - SL / 2;
  const holes = S.items.filter(i => i.k === 'treppe' && !i.b && i.f === f).map(i => { const b = itemBox(i); return [Math.max(0, b[0]), Math.max(0, b[1]), Math.min(h.w, b[2]), Math.min(h.d, b[3])]; });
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
  if (!S.pv.on) return; const h = H(), p = houseRoof(), faces = pvRoof(p, S.loc.north, S.loc.lat), pm = mat('#1d2a44', { roughness: .3, metalness: .2 });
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
  skirt([...ring(h.x, h.z, h.x + h.w, h.z, 10), ...ring(h.x + h.w, h.z, h.x + h.w, h.z + h.d, 10).slice(1), ...ring(h.x + h.w, h.z + h.d, h.x, h.z + h.d, 10).slice(1), ...ring(h.x, h.z + h.d, h.x, h.z, 10).slice(1)]);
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
    slabWithHoles(f, f < 0 ? '#a3a29d' : h.color, { ceil: f });
    HR().filter(r => r.f === f).forEach(r => {
      const on = ui.sel === r.id, ty = TYPES[r.type] || TYPES.wohnen;
      const t = box(Math.max(.05, r.w - .02), .03, Math.max(.05, r.d - .02), on ? '#ffb28f' : ty[1], h.x + r.x + r.w / 2, fy(f) + .015, h.z + r.z + r.d / 2, { f, room: r.id }); pickables.push(t);
      const eps = .05, wc = on ? '#ff5a1f' : '#f3f1ed';
      const E = [[r.x, r.z, r.x + r.w, r.z], [r.x, r.z + r.d, r.x + r.w, r.z + r.d], [r.x, r.z, r.x, r.z + r.d], [r.x + r.w, r.z, r.x + r.w, r.z + r.d]];
      E.forEach(([a, b, c2, d2]) => {
        const hor = b === d2; if (hor && (b < eps || b > h.d - eps)) return; if (!hor && (a < eps || a > h.w - eps)) return;
        const lo = hor ? a : b, hi = hor ? c2 : d2;
        for (const [p, q, door] of splitSeg(lo, hi, doorCuts(f, null, hor, hor ? b : a, lo, hi))) {
          const y0 = door ? 2.01 : 0, hh = Hw - y0; if (hh <= .01 || q - p < .01) continue;
          if (hor) box(q - p, hh, TI, wc, h.x + (p + q) / 2, fy(f) + y0 + hh / 2, h.z + b, { f }); else box(TI, hh, q - p, wc, h.x + a, fy(f) + y0 + hh / 2, h.z + (p + q) / 2, { f });
        }
      });
      const n = nPh(r.id);
      label([r.name, fmt(r.w * r.d, 1) + ' m²' + (n ? ` · ${n} Foto${n > 1 ? 's' : ''}` : '')], [h.x + r.x + r.w / 2, fy(f) + .1, h.z + r.z + r.d / 2], 'room', { kind: 'room', f });
    });
  });
  buildRoof(); buildPv(); buildItems(cut);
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
      if (u.kind === 'asb') v = v && ((md === 'grundriss' && ui.site) || md === 'schnitt' || (md === 'aussen' && ui.soilT));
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
  const pts = draft.pts.filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .05), kind = draft.kind;
  draft = null; hover = null; drawFx();
  if (kind === 'asbuilt') return finishAsbuilt(pts);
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
  if (isWallEl(it)) {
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
    const sp = space(), [l0, m0] = sp.toL(g.x, g.z), it = newItem(ui.placeK, sp.f, sp.b, clamp(Math.round(l0 * 20) / 20, 0, sp.w), clamp(Math.round(m0 * 20) / 20, 0, sp.d));
    snapItem(it, sp.rooms()); push(); S.items.push(it); ui.selItem = it.id; commit(); return;
  }
  else if (!ui.site && tool === 'opening' && !curBld()) {
    const h = H(), lx = g.x - h.x, lz = g.z - h.z, hit = opHit(lx, lz);
    if (hit) { push(); ui.selOp = hit.id; ui.selItem = null; drag = { op: hit, pos0: hit.pos, g }; renderAus(); build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    const ns = nearSide(lx, lz); if (ns.d > 1) return toast('Bitte auf oder nahe an eine Außenwand klicken.');
    if (ui.f < 0 && (ui.opK || 'fenster') !== 'fenster') return toast('Im Keller sind nur Fenster möglich.');
    push(); ensureOps(); const o = newOp(ui.f, ns.side, 0, ui.opK || 'fenster'); o.pos = clamp(Math.round(ns.pos * 20) / 20, o.w / 2 + .2, sideLen(ns.side) - o.w / 2 - .2); if (ui.f < 0) { o.sill = Math.min(o.sill, 1.6); o.h = Math.min(o.h, .8); o.sill = fH(-1) - SL - .3 - o.h; }
    S.ops.push(o); ui.selOp = o.id; ui.selItem = null; commit(); return;
  }
  else if (ui.site && (tool === 'fence' || tool === 'asbuilt')) {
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
    const ih = itemHit(sp, lx, lz);
    if (ih) { push(); if (ui.selItem !== ih.id) { ui.selItem = ih.id; ui.selOp = null; renderAus(); } drag = { item: ih, lx, lz, o: { x: ih.x, z: ih.z }, sp }; build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
    const oh = !sp.b && opHit(g.x - H().x, g.z - H().z);
    if (oh) { push(); ui.selOp = oh.id; ui.selItem = null; drag = { op: oh, pos0: oh.pos, g }; renderAus(); build(); renderer.domElement.setPointerCapture(e.pointerId); return; }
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
    if (draft && ui.mode === 'grundriss') { const g = groundAt(e); if (g) { hover = snapPt(g); drawFx(); } }
    return;
  }
  if (drag.walk) { walk.yaw = drag.yaw - (e.clientX - drag.x) * .005; walk.pitch = clamp(drag.pitch - (e.clientY - drag.y) * .005, -1.2, 1.2); return; }
  const g = groundAt(e); if (!g) return; const h = H(); drag.moved = true;
  if (drag.under) { drag.under.x = drag.o.x + g.x - drag.g.x; drag.under.z = drag.o.z + g.z - drag.g.z; }
  else if (drag.item) {
    const it = drag.item, [lx, lz] = drag.sp.toL(g.x, g.z), st = LIB[it.k].g === 'moebel' || it.k === 'treppe' ? .05 : .05;
    it.x = Math.round((drag.o.x + lx - drag.lx) / st) * st; it.z = Math.round((drag.o.z + lz - drag.lz) / st) * st; snapItem(it, drag.sp.rooms());
  }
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
  } else if (d && (d.item || d.op)) { if (d.moved) commit(); else { hist.pop(); renderAus(); build(); } }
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
  if (e.key === 'Escape' && (calib.length || draft)) { calib = []; draft = null; hover = null; drawFx(); }
  if (e.key === 'Escape' && (ui.tool === 'place' || ui.tool === 'opening')) { ui.tool = 'select'; renderTools(); }
  const si = S.items.find(i => i.id === ui.selItem), sop = S.ops?.find(o => o.id === ui.selOp);
  if ((e.key === 'Delete' || e.key === 'Backspace') && (si || sop)) { e.preventDefault(); push(); if (si) S.items = S.items.filter(i => i !== si); else S.ops = S.ops.filter(o => o !== sop); ui.selItem = ui.selOp = null; commit(); return; }
  if (e.code === 'KeyR' && si && ui.mode !== 'begehen' && !mod) { push(); si.rot = ((si.rot + (e.shiftKey ? -90 : 90)) + 540) % 360 - 180; commit(); return; }
  if (e.key === 'Enter' && draft) { e.preventDefault(); setTimeout(() => finishFence(false), 0); return; }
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
  const T2 = ui.site ? [['select', 'Auswählen / verschieben'], ['fence', 'Zaun zeichnen'], ['gate', 'Tor setzen'], ['asbuilt', 'Leitung einmessen'], ['draw', 'Hausumriss zeichnen'], ['move', 'Unterlage verschieben'], ['calib', 'Maßstab (2 Punkte)']]
    : [['select', 'Auswählen'], ['draw', 'Raum zeichnen'], ...(curBld() ? [] : [['opening', 'Fenster / Außentür']]), ...(ui.tool === 'place' && LIB[ui.placeK] ? [['place', LIB[ui.placeK].n + ' setzen']] : []), ['move', 'Unterlage verschieben'], ['calib', 'Maßstab (2 Punkte)']];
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
// Sonnenstand-Leiste
function syncSunbar() { const on = !!ui.sun?.on; $('#tSun').setAttribute('aria-pressed', on); if (!on) return; $('#sunDate').value = ui.sun.date; $('#sunHour').value = ui.sun.hour; }
let sunTimer = 0;
$('#tSun').onclick = () => { ui.sun = { date: '2026-06-21', hour: 15, ...(ui.sun || {}), on: !ui.sun?.on }; if (!ui.sun.on) { clearInterval(sunTimer); sunTimer = 0; $('#sunPlay').setAttribute('aria-pressed', false); } syncSunbar(); applySun(); saveUi(); if (ui.sun.on) toast(`Sonne für ${S.loc.place || `${fmt(S.loc.lat, 1)}° N`} · Datum und Uhrzeit unten einstellen.`); };
$('#sunDate').onchange = e => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { ui.sun.date = e.target.value; applySun(); saveUi(); } };
$('#sunHour').oninput = e => { ui.sun.hour = +e.target.value; applySun(); };
$('#sunHour').onchange = saveUi;
$('#sunPlay').onclick = e => { if (sunTimer) { clearInterval(sunTimer); sunTimer = 0; e.currentTarget.setAttribute('aria-pressed', false); return; } e.currentTarget.setAttribute('aria-pressed', true); sunTimer = setInterval(() => { ui.sun.hour = ui.sun.hour >= 21.75 ? 5 : ui.sun.hour + .25; $('#sunHour').value = ui.sun.hour; applySun(); }, 180); };
$('#sunHrs').onclick = showSunHours;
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
  <label class="f">Fassade<input type="color" data-k="house.color" value="${h.color}"></label><label class="f">Dach<input type="color" data-k="house.roofColor" value="${h.roofColor}"></label></div>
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
  ${S.terrain.on ? (() => { const ex = excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6); return `<div class="g2">${num('terrain.hl', 'hinten links m', S.terrain.hl, .1, -20, 20)}${num('terrain.hr', 'hinten rechts m', S.terrain.hr, .1, -20, 20)}${num('terrain.vl', 'vorn links (Straße) m', S.terrain.vl, .1, -20, 20)}${num('terrain.vr', 'vorn rechts (Straße) m', S.terrain.vr, .1, -20, 20)}</div>
  <p class="note" style="margin:0">Höhen über (+) oder unter (−) der Straße. Gelände am Haus ${fmt(ex.min)} bis ${fmt(ex.max)} m, Baugrube ca. ${fmt(ex.depth)} m tief, <b>Aushub ca. ${fmt(ex.vol, 0)} m³</b> (mit Arbeitsraum und Böschung). Das Haus bleibt auf ±0.</p>`; })() : `<p class="note" style="margin:0">Aushub der Baugrube bei ebenem Gelände: ca. ${fmt(excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6).vol, 0)} m³.</p>`}`;
  bind('#pHaus');
  $('#sunOpen').onclick = () => { ui.sun = { date: '2026-06-21', hour: 15, ...(ui.sun || {}), on: true }; if (ui.mode === 'grundriss') setMode('aussen'); syncSunbar(); applySun(); saveUi(); };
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
    let v = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? +inp.value : inp.value; if (k === 'floors' || ks[0] === 'rain') v = +v; if (inp.type === 'number' && isNaN(v)) return;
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
      for (const q of dinSuggest(r, doors)) { S.items.push(newItem(q.k, sp.f, sp.b, q.x, q.z, { rot: q.rot, auto: true, ...(q.name ? { name: q.name } : {}) })); n++; }
    }
  }
  return n;
}
const allSpaces = () => FL().map(f => ({ b: null, f, w: H().w, d: H().d, rooms: () => HR().filter(r => r.f === f) }))
  .concat(S.objects.filter(o => KINDS[o.k].rooms).map(o => ({ b: o.id, f: 0, w: o.w, d: o.d, rooms: () => S.rooms.filter(r => r.b === o.id) })));
// Stromkreise je Gebäude
function allCircuits() {
  const out = [], c = C(), h = H();
  const extra = [['Netzwerk/Router (Technik)', 'B16', 'NYM-J 3×1,5']];
  if (c.heat === 'wp') extra.push(['Wärmepumpe', '3× B16', 'NYM-J 5×2,5', 3], ['Wärmepumpe Steuerung/Heizstab', 'B16', 'NYM-J 3×2,5']); else extra.push(['Gastherme', 'B16', 'NYM-J 3×1,5']);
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
  const libBtns = g => Object.entries(LIB).filter(([, L]) => L.g === g).map(([k, L]) => `<button data-place="${k}" aria-pressed="${ui.tool === 'place' && ui.placeK === k}">${L.n}</button>`).join('');
  let card = '';
  if (si) {
    const L = LIB[si.k], st = si.k === 'treppe' ? stairCalc(sp.b ? 2.5 : fH(si.f), si.d) : null;
    card = `<div class="obj on selcard"><div class="top"><input type="text" data-it="name" value="${esc(si.name)}" aria-label="Name"><small>${L.n}</small></div>
    <div class="g4">${['x', 'z', ...(L.g === 'elektro' ? [] : ['w', 'd'])].map(k => `<label class="f">${{ x: 'x', z: 'z', w: 'Breite', d: 'Tiefe' }[k]}<input type="number" step=".05" data-it="${k}" value="${Math.round(si[k] * 100) / 100}"></label>`).join('')}</div>
    ${L.g === 'elektro' ? `<p class="note" style="margin:0">${L.y === 'decke' ? 'An der Decke' : `Montagehöhe ${fmt(L.y)} m`}${si.auto ? ' · aus dem Vorschlag' : ''}</p>` : ''}
    ${st ? `<p class="note" style="margin:0">${st.n} Steigungen à ${fmt(st.h * 100, 1)} cm, Auftritt ${fmt(st.g * 100, 1)} cm → Lauflänge ca. ${fmt(st.len)} m ${st.fits ? '✓' : '<b>– zu kurz</b>'}. Die Decke darüber wird ausgespart.</p>` : ''}
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" data-rot="-90">↺ 90°</button><button class="sm" data-rot="90">↻ 90°</button><button class="sm" id="itDup">Kopieren</button><button class="sm" id="itDel">Löschen</button></div></div>`;
  } else if (so) {
    card = `<div class="obj on selcard"><div class="top"><b>${OPKINDS[so.k].n}</b><small>${{ front: 'Straßenseite', back: 'Rückseite', left: 'links', right: 'rechts' }[so.side]} · ${fname(so.f)}</small></div>
    <div class="g4"><label class="f">Art<select data-op="k">${Object.entries(OPKINDS).map(([k, o]) => `<option value="${k}" ${k === so.k ? 'selected' : ''}>${o.n}</option>`).join('')}</select></label>${['pos', 'w', 'h', 'sill'].map(k => `<label class="f">${{ pos: 'Lage', w: 'Breite', h: 'Höhe', sill: 'Brüstung' }[k]}<input type="number" step=".05" data-op="${k}" value="${so[k]}"></label>`).join('')}</div>
    <div style="display:flex;gap:6px"><button class="sm" id="opDel">Löschen</button></div><p class="note" style="margin:0">Lage = Mitte ab linker bzw. vorderer Hausecke.</p></div>`;
  }
  const chk = allItemChecks().filter(c => c[1].startsWith(spName(sp) + ':'));
  el.innerHTML = `<p class="note" style="margin:0">Für <b>${esc(spName(sp))}</b> (Geschoss oder Gebäude oben links wählen). Element anklicken, dann im Grundriss auf die Stelle klicken. Ziehen verschiebt, R dreht um 90°, Entf löscht.</p>
  ${LIBGROUPS.map(([g, n]) => `<div class="h3">${n}</div><div class="lib">${libBtns(g)}</div>`).join('')}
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
  el.querySelectorAll('[data-place]').forEach(b => b.onclick = () => {
    const k = b.dataset.place; if (ui.tool === 'place' && ui.placeK === k) { ui.tool = 'select'; renderTools(); renderAus(); return; }
    ui.placeK = k; ui.tool = 'place'; if (ui.mode !== 'grundriss') { ui.site = false; setMode('grundriss'); } else { ui.site = false; renderFloors(); renderTools(); }
    renderAus(); toast(`${LIB[k].n}: in den Grundriss klicken. Esc beendet.`);
  });
  if (si) {
    el.querySelectorAll('[data-it]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.it; if (k === 'name') si.name = inp.value.slice(0, 60) || LIB[si.k].n; else si[k] = clamp(+inp.value || 0, k === 'w' || k === 'd' ? .1 : -5, 80); si.auto = false; commit(); });
    el.querySelectorAll('[data-rot]').forEach(b => b.onclick = () => { push(); si.rot = ((si.rot + +b.dataset.rot) + 540) % 360 - 180; si.auto = false; commit(); });
    $('#itDup').onclick = () => { push(); const c = { ...si, id: uid('i'), x: si.x + .3, z: si.z + .3, auto: false }; S.items.push(c); ui.selItem = c.id; commit(); };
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

/* ---------- Kosten ---------- */
function costMeasures() {
  const h = H(), c = C(), M = {}, add = (k, v) => { if (v > 0) M[k] = (M[k] || 0) + v; };
  const hr = HR().filter(r => FL().includes(r.f)), wfl = hr.filter(r => r.f >= 0).reduce((a, r) => a + r.w * r.d, 0);
  add('gebaeude', wfl || h.w * h.d * h.floors * .8); if (h.cellar) add('keller', h.w * h.d);
  add('aushub', excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6).vol);
  const m = model || compute();
  let gr = h.z + 2; for (const o of S.objects) if (o.conn && Object.values(o.conn).some(Boolean)) gr += Math.hypot(o.x - (h.x + h.w / 2), o.z - (h.z + h.d / 2)) * .9;
  if (c.regen !== 'kanal') gr += Math.hypot(c.zis.x - (h.x + h.w / 2), c.zis.z - (h.z + h.d)); add('graben', gr);
  ['strom', 'wasser', 'telekom'].forEach(k => add('ha_' + k, 1)); if (c.heat === 'gas') add('ha_gas', 1); add('ha_kanal', 1); add('schacht', 1);
  const rc = rainNow(); if (c.regen === 'zisterne') { add('zisterne', 1); add('rigole', rc.rig); } else if (c.regen === 'versickerung') add('rigole', rc.rig);
  for (const rt of m.rts) { if (rt.scope === 'main' || rt.fbh) continue; let L = 0; for (let i = 1; i < rt.pts.length; i++) L += Math.hypot(rt.pts[i][0] - rt.pts[i - 1][0], rt.pts[i][1] - rt.pts[i - 1][1], rt.pts[i][2] - rt.pts[i - 1][2]); add('l_' + rt.m, L); }
  const allR = HR().filter(r => FL().includes(r.f)).concat(S.rooms.filter(r => r.b));
  add('fbh', allR.filter(r => HEAT.has(r.type)).reduce((a, r) => a + r.w * r.d, 0)); add(c.heat === 'wp' ? 'wp' : 'therme', 1);
  add('bad', allR.filter(r => r.type === 'bad').length); add('wc', allR.filter(r => r.type === 'wc').length); add('nass', allR.filter(r => r.type === 'kueche' || r.type === 'hwr').length);
  const ci = allCircuits(); add('uv', ci.length); add('kreis', ci.reduce((a, u) => a + u.rows.length, 0));
  const ic = k => S.items.filter(i => i.k === k).length;
  add('sd', ic('steckdose') + ic('steckdose2') + ic('geraet') + ic('herd')); add('schalter', ic('schalter')); add('leuchte', ic('leuchte')); add('netz', ic('netz') + ic('tv')); add('rwm', ic('rwm'));
  add('wallbox', S.objects.filter(o => (o.k === 'garage' || o.k === 'doppelgarage') && o.conn?.strom).length);
  if (S.pv.on) add('pv', pvNow().kwp);
  const area = o => o.shape === 'oval' ? Math.PI * o.w * o.d / 4 : o.w * o.d;
  for (const o of S.objects) { const K = KINDS[o.k]; if (K.g === 'bau') add('b_' + o.k, area(o)); else if (K.g === 'wasser') add(o.k, area(o)); else if (K.g === 'flaeche') add('f_' + (o.mat === 'beton' ? 'pflaster' : o.mat), area(o)); else add('baum', 1); }
  for (const f of S.fences) { const L = fenceLength(f) - (f.gates || []).reduce((a, g) => a + g.w, 0); add('z_' + f.t, f.t === 'mauer' || f.t === 'gabione' ? L * f.h : L); for (const g of f.gates || []) add('t_' + g.k, 1); }
  return M;
}
const eur = v => Math.round(v).toLocaleString('de-DE') + ' €';
function costTable(cs, compact) {
  const groups = [...new Set(cs.rows.map(r => r.g))];
  return `<table class="qty kv">${groups.map(g => `<tr class="grp"><th colspan="${compact ? 2 : 4}">${esc(g)}</th><th style="text-align:right">${eur(cs.byG[g])}</th></tr>${compact ? '' : cs.rows.filter(r => r.g === g).map(r => `<tr><td>${esc(r.n)}</td><td style="text-align:right">${r.u === '%' ? '' : fmt(r.q, r.u === 'Stk' ? 0 : 1)}</td><td>${r.u === '%' ? fmt(r.q, 0) + ' %' : r.u}</td><td style="text-align:right">${r.u === '%' ? '' : eur(r.p)}</td><td style="text-align:right">${eur(r.sum)}</td></tr>`).join('')}`).join('')}
  <tr class="grp"><th colspan="${compact ? 2 : 4}">Summe brutto</th><th style="text-align:right">${eur(cs.total)}</th></tr></table>`;
}
function renderCost() {
  const el = $('#pCost'); if (!el) return; const cs = costs(S, costMeasures());
  el.innerHTML = `<p class="kpi"><b>${eur(cs.total)}</b><span>geschätzte Gesamtkosten brutto</span></p>
  <label class="ck"><input type="checkbox" id="costAll" ${ui.costAll ? 'checked' : ''}> Alle Positionen zeigen</label>
  ${costTable(cs, !ui.costAll)}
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
function exportCosts(cs = costs(S, costMeasures())) {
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
function pvNow() { const faces = pvRoof(houseRoof(), S.loc.north, S.loc.lat), on = faces.filter((F, i) => F.flat || S.pv.faces[i]); return { faces, kwp: on.reduce((a, F) => a + F.kwp, 0), kwh: on.reduce((a, F) => a + F.kwh, 0), n: on.reduce((a, F) => a + F.n, 0) }; }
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
  if (!on) { fitSun(); sun.intensity = dark ? 1.4 : 2.2; invalidate(); return; }
  const [Y, Mo, D] = (ui.sun.date || '2026-06-21').split('-').map(Number), sp = sunPos(deTime(Y, Mo - 1, D, ui.sun.hour), S.loc.lat, S.loc.lon);
  const v = sunVec(Math.max(sp.alt, .5), sp.az, S.loc.north), t = sun.target.position;
  sun.position.set(t.x + v[0] * 70, t.y + v[1] * 70, t.z - v[2] * 70); sun.intensity = sp.alt > 0 ? (dark ? 1.4 : 2.4) * Math.min(1, .25 + sp.alt / 30) : .05;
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

/* ---------- Varianten ---------- */
const variantData = () => { const p = JSON.parse(snapState()); delete p.variants; delete p.assets; return p; };
function metricsOf(p) {
  const keep = S, keepM = model;
  try {
    S = migrate(JSON.parse(JSON.stringify(p))); S.assets = keep.assets; S.variants = [];
    const m = compute(); model = m; const q = quantities(S), cs = costs(S, costMeasures()), pv = S.pv.on ? pvNow() : null;
    let len = 0; for (const rt of m.rts) if (rt.scope !== 'main' && !rt.fbh) for (let i = 1; i < rt.pts.length; i++) len += Math.hypot(rt.pts[i][0] - rt.pts[i - 1][0], rt.pts[i][1] - rt.pts[i - 1][1], rt.pts[i][2] - rt.pts[i - 1][2]);
    const wfl = HR().filter(r => r.f >= 0 && FL().includes(r.f)).reduce((a, r) => a + r.w * r.d, 0) + S.rooms.filter(r => r.b).reduce((a, r) => a + r.w * r.d, 0);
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
  if (p.asb) { const a = S.asbuilt.find(q => q.id === p.asb); return a ? 'Bestand: ' + a.name : 'Bestand gelöscht'; }
  if (p.m) return 'Anschluss ' + MED[p.m].n; return 'Allgemein'; }
function assignOpts(p) {
  const fl = FL();
  const og = (label, list) => `<optgroup label="${esc(label)}">${list.map(r => `<option value="room:${esc(r.id)}" ${p.room === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`;
  return `<option value="">Allgemein</option>${fl.map(f => og('Räume ' + fname(f), HR().filter(r => r.f === f))).join('')}${S.objects.filter(o => KINDS[o.k].rooms).map(o => og('Räume ' + o.name, S.rooms.filter(r => r.b === o.id))).join('')}<optgroup label="Nebengebäude und Garten">${S.objects.filter(o => KINDS[o.k].g !== 'flaeche').map(o => `<option value="obj:${esc(o.id)}" ${p.obj === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</optgroup>${S.asbuilt.length ? `<optgroup label="Bestand (wie gebaut)">${S.asbuilt.map(a => `<option value="asb:${esc(a.id)}" ${p.asb === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</optgroup>` : ''}<optgroup label="Anschlüsse">${Object.entries(MED).map(([k, m]) => `<option value="m:${k}" ${p.m === k ? 'selected' : ''}>${m.n}</option>`).join('')}</optgroup>`;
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
  else { p.room = r.as.startsWith('room:') ? r.as.slice(5) : null; p.obj = r.as.startsWith('obj:') ? r.as.slice(4) : null; p.m = r.as.startsWith('m:') ? r.as.slice(2) : null; p.asb = r.as.startsWith('asb:') ? r.as.slice(4) : null; p.note = r.nt; p.date = r.dt; }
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
  hist = []; S = r.t === 'sample' ? sampleFull() : baseProject(); S.name = r.n || S.name; filePath = null; ui.s = null; ui.sel = null; commit();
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
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="eSvg">Schnitt (SVG)</button><button class="btn" id="ePng">3D-Ansicht (PNG)</button><button class="btn" id="eLines">Leitungsliste (CSV)</button><button class="btn" id="eRooms">Raumliste (CSV)</button><button class="btn" id="eSite">Außenanlagen (CSV)</button><button class="btn" id="eIfc">Gebäudemodell (IFC)</button><button class="btn" id="eCost">Kosten (CSV)</button></div>
  <p class="note" style="margin:0">Die Raumliste ist zugleich Vorlage für den CSV-Import: in einer Tabellenkalkulation bearbeiten und wieder hineinziehen. Spalten: Name; Typ; Geschoss; x; z; Breite; Tiefe (oder nur Fläche).</p>
  <button class="btn" id="dLic">Lizenzen Dritter</button>
  <p class="note" style="margin:0">${NATIVE ? 'Änderungen werden laufend automatisch gesichert und beim nächsten Start wiederhergestellt.' : 'Im Browser wird automatisch lokal gesichert; zum Weitergeben „Speichern“ nutzen.'} Bilder sind in der .hausplan-Datei enthalten.</p>`;
  $('#pnIn').onchange = e => { S.name = e.target.value.trim() || 'Unbenannt'; save(); };
  $('#dNew').onclick = newProject; $('#dOpen').onclick = openProject; $('#dSave').onclick = () => saveProject(false); $('#dSaveAs').onclick = () => saveProject(true);
  $('#dLic').onclick = showLicenses;
  $('#eSvg').onclick = exportSvg; $('#ePdf').onclick = exportPdf; $('#eDxf').onclick = exportDxf; $('#eSite').onclick = exportSite; $('#ePng').onclick = exportPng; $('#eLines').onclick = exportLines; $('#eRooms').onclick = exportRooms;
  $('#eIfc').onclick = exportIfc; $('#eCost').onclick = () => exportCosts();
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
    } else if (it.k === 'treppe') {
      pl('TREPPE', corners(it).map(p => W(...p)), 1); const st = stairCalc(fh), nT = st.n - 1;
      for (let i = 1; i < nT; i++) { const lz = -it.d / 2 + i * it.d / nT; pl('TREPPE', [P2(it, -it.w / 2, lz), P2(it, it.w / 2, lz)]); }
      pl('TREPPE', [P2(it, 0, -it.d / 2 + .15), P2(it, 0, it.d / 2 - .25)]); pl('TREPPE', [P2(it, -.15, it.d / 2 - .45), P2(it, 0, it.d / 2 - .25), P2(it, .15, it.d / 2 - .45)]);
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
  pl('GRENZE', rectP(0, 0, P.w, P.d), 1); pl('STRASSE', [[-3, 0], [P.w + 3, 0]]); pl('HAUS', rectP(h.x, h.z, h.w, h.d), 1);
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
    itemPrims(S.items.filter(i => i.b === o.id), W, o.h, out);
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
  itemPrims(S.items.filter(i => !i.b && i.f === f), (lx, lz) => [x0 + lx, z0 + lz], fH(f), out);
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
      const L = LIB[it.k], pl = F.place(stPl, it.x, it.z, 0, it.rot * RAD); let el;
      if (L.g === 'elektro') { const [cls, pt] = IFC_EL.elektro(it), y = L.y === 'decke' ? fh - SL - .05 : L.y; el = F.el(cls, it.name, pl, F.shape([F.boxSolid(L.y === 'decke' ? .2 : .08, L.y === 'decke' ? .2 : .025, L.y === 'decke' ? .04 : .08, 0, 0, y)]), `$,${pt}`, st); }
      else if (it.k === 'innentuer') continue;
      else if (it.k === 'treppe') { const s2 = stairCalc(fh), nT = s2.n - 1, g = it.d / nT, pts = [[0, 0]]; for (let i = 0; i < nT; i++) pts.push([i * g, (i + 1) * s2.h], [(i + 1) * g, (i + 1) * s2.h]); pts.push([it.d, 0]); el = F.el('IFCSTAIR', it.name, pl, F.shape([F.polySolid(pts, it.w, [-it.w / 2, -it.d / 2, 0], [1, 0, 0], [0, 1, 0])]), '$,.STRAIGHT_RUN_STAIR.', st); F.pset([el], 'Pset_StairCommon', { NumberOfRiser: s2.n, RiserHeight: s2.h, TreadLength: s2.g }); }
      else { const [cls, pt] = IFC_EL.moebel(it); el = F.el(cls, it.name, pl, F.shape([F.boxSolid(it.w, it.d, L.h || .8)]), `$,${pt}`, st); }
    }
  };
  // Haupthaus
  const bPl = F.place(sitePl, h.x, h.z, 0), bld = F.el('IFCBUILDING', S.name || 'Wohnhaus', bPl, null, '$,.ELEMENT.,$,$,$'); bldIds.push(bld);
  const storeys = [];
  for (const f of FL()) {
    const stPl = F.place(bPl, 0, 0, fy(f)), st = F.el('IFCBUILDINGSTOREY', fname(f), stPl, null, `$,.ELEMENT.,${real(fy(f))}`); storeys.push(st);
    const hw = fH(f) - SL, opsOf = side => openings(side, f).map(o => ({ u: (o.a + o.b) / 2, w: o.b - o.a, h: o.y1 - o.y0, sill: o.y0, door: !!o.door || o.k === 'terrasse', name: o.k ? OPKINDS[o.k].n : o.door ? 'Haustür' : 'Fenster' }));
    wall(st, stPl, 'Außenwand vorn', 0, T / 2, h.w, T / 2, T, hw, opsOf('front'), 1);
    wall(st, stPl, 'Außenwand hinten', 0, h.d - T / 2, h.w, h.d - T / 2, T, hw, opsOf('back'), 1);
    wall(st, stPl, 'Außenwand links', T / 2, 0, T / 2, h.d, T, hw, opsOf('left'), 1);
    wall(st, stPl, 'Außenwand rechts', h.w - T / 2, 0, h.w - T / 2, h.d, T, hw, opsOf('right'), 1);
    const rs = HR().filter(r => r.f === f), doors = S.items.filter(i => i.k === 'innentuer' && !i.b && i.f === f);
    for (const s2 of innerWalls(rs, h.w, h.d)) {
      const ops = doors.filter(d => (Math.abs(d.rot) % 180 < 1) === !!s2.hor && Math.abs((s2.hor ? d.z : d.x) - s2.c) < .15 && (s2.hor ? d.x : d.z) > s2.a && (s2.hor ? d.x : d.z) < s2.b).map(d => ({ u: (s2.hor ? d.x : d.z) - s2.a, w: d.w, h: 2.01, sill: 0, door: 1, name: d.name }));
      if (s2.hor) wall(st, stPl, 'Innenwand', s2.a, s2.c, s2.b, s2.c, TI, hw, ops, 0); else wall(st, stPl, 'Innenwand', s2.c, s2.a, s2.c, s2.b, TI, hw, ops, 0);
    }
    const slab = F.el('IFCSLAB', 'Decke über ' + fname(f), F.place(stPl), F.shape([F.boxSolid(h.w, h.d, SL, h.w / 2, h.d / 2, fH(f) - SL)]), '$,.FLOOR.', st);
    void slab;
    if (f === FL()[0]) F.el('IFCSLAB', 'Bodenplatte', F.place(stPl), F.shape([F.boxSolid(h.w + .2, h.d + .2, .25, h.w / 2, h.d / 2, -.25)]), '$,.BASESLAB.', st);
    const spaces = rs.map(r => { const sp2 = F.el('IFCSPACE', r.name, F.place(stPl, r.x, r.z, 0), F.shape([F.boxSolid(r.w, r.d, hw, r.w / 2, r.d / 2)]), `${ifcStr(TYPES[r.type][0])},.ELEMENT.,.INTERNAL.,$`); F.pset([sp2], 'Pset_SpaceCommon', { Raumtyp: TYPES[r.type][0], NetFloorArea: Math.round(r.w * r.d * 100) / 100 }); return sp2; });
    F.agg(st, spaces);
    putItems(st, stPl, S.items.filter(i => !i.b && i.f === f), fH(f));
  }
  F.agg(bld, storeys);
  // Dach
  const top = storeys[storeys.length - 1], topPl = F.place(bPl, 0, 0, hTop()), p = houseRoof(), t = Math.tan(p.pitch * RAD);
  if (p.roof === 'flach') F.el('IFCROOF', 'Flachdach', topPl, F.shape([F.boxSolid(h.w, h.d, .3, h.w / 2, h.d / 2)]), '$,.FLAT_ROOF.', top);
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
  // Leitungen und Bestand
  const xyz = p2 => [p2[0], p2[2], p2[1]], byM = {};
  for (const rt of mdl.rts) {
    if (rt.pts.length < 2) continue; const M = MED[rt.m], r = rt.r || (rt.fbh ? .01 : M.r), cable = rt.m === 'strom' || rt.m === 'telekom';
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
  // Elektro, Kosten, Bestand, Kennwerte
  const ci = allCircuits(), ic = k => S.items.filter(i => i.k === k).length;
  if (S.items.some(i => LIB[i.k].g === 'elektro')) pages.push(`<section class="page flow"><h2>Elektroplanung</h2><p>${ic('steckdose') + ic('steckdose2') + ic('geraet')} Steckdosen (davon ${ic('steckdose2')} doppelt, ${ic('geraet')} Gerätesteckdosen), ${ic('herd')} Herdanschluss, ${ic('schalter')} Schalter, ${ic('leuchte')} Leuchtenauslässe, ${ic('netz')} Netzwerk-, ${ic('tv')} TV-Dosen, ${ic('rwm')} Rauchwarnmelder.</p>
    <div class="cols">${ci.map(u => `<div><h3>${esc(u.name)}</h3>${tableHtml(['Nr.', 'Stromkreis', 'Schutz', 'Leitung', 'Phase', 'FI'], u.rows.map(r => [r.nr, r.name + (r.n > 1 ? ` (${r.n})` : ''), r.schutz, r.leitung, r.phase, r.fi]))}</div>`).join('')}</div>
    <p class="hint">${esc(DIN_NOTE)} Belegung als Vorschlag für die Abstimmung mit dem Elektrofachbetrieb; Querschnitte nach Leitungslänge, Verlegeart und Häufung bemessen.</p>${head('Elektroplanung')}</section>`);
  const cs = costs(S, costMeasures());
  pages.push(`<section class="page flow"><h2>Kostenschätzung</h2><div class="cols"><div>${tableHtml(['Gewerk', 'Position', 'Menge', 'Einheit', 'EP €', 'Gesamt €'], cs.rows.map(r => [r.g, r.n, r.u === '%' ? fmt(r.q, 0) : fmt(r.q, r.u === 'Stk' ? 0 : 1), r.u, r.u === '%' ? '' : eur(r.p), eur(r.sum)]))}</div>
    <div>${tableHtml(['Gewerk', 'Summe'], Object.entries(cs.byG).map(([g, v]) => [esc(g), eur(v)]).concat([['<b>Gesamt brutto</b>', `<b>${eur(cs.total)}</b>`]]), true)}<p class="hint">Grobe Schätzung aus den Mengen des Modells mit Richtpreisen (brutto, Stand ${date}). Ersetzt keine Angebote und keine Kostenberechnung nach DIN 276.</p></div></div>${head('Kostenschätzung')}</section>`);
  const rc = rainNow(), ex = excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6), pv = S.pv.on ? pvNow() : null;
  const kv = [['Lage', `${fmt(S.loc.lat, 2)}° N, ${fmt(S.loc.lon, 2)}° O${S.loc.place ? ' · ' + S.loc.place : ''} · Grundstück hinten nach ${compass(S.loc.north)}`], ['Gelände', S.terrain.on ? `Ecken vorn ${fmt(S.terrain.vl)} / ${fmt(S.terrain.vr)} m, hinten ${fmt(S.terrain.hl)} / ${fmt(S.terrain.hr)} m` : 'eben (±0)'],
    ['Aushub Baugrube', `ca. ${fmt(ex.vol, 0)} m³, Tiefe ${fmt(ex.depth)} m`], ['Regenwasser', `A_u ${fmt(rc.Au, 0)} m², Ertrag ${fmt(rc.yield, 0)} m³/a, Zisterne ${rc.tank} m³, Rigole ${fmt(rc.rig, 1)} m³`],
    ['Photovoltaik', pv ? `${pv.n} Module, ${fmt(pv.kwp, 1)} kWp, ca. ${fmt(pv.kwh, 0)} kWh/a` : 'nicht geplant']];
  const asbRows = S.asbuilt.flatMap(a2 => a2.pts.map((p, i) => { const rf = refMeasure(h, P, ...p); return [i ? '' : a2.name, i ? '' : MED[a2.m].n, i ? '' : a2.date.split('-').reverse().join('.'), i ? '' : fmt(a2.depth), i + 1, rf.corner, rf.border]; }));
  pages.push(`<section class="page flow"><h2>Kennwerte</h2>${tableHtml(['Thema', 'Wert'], kv)}${S.asbuilt.length ? `<h2 style="margin-top:8mm">Bestand (wie gebaut)</h2>${tableHtml(['Leitung', 'Art', 'Datum', 'Tiefe m', 'Punkt', 'Bezug Hausecke', 'Bezug Grenze'], asbRows)}` : ''}<p class="hint">Überschläge zur Vorplanung (DIN 1989-1, DWA-A 138, PV-Ertrag nach Ausrichtung). Bestandsmaße wie eingetragen.</p>${head('Kennwerte und Bestand')}</section>`);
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
    <label class="opt"><input type="radio" name="k" value="pdf" checked><span><b>Planmappe als PDF (A3 quer)</b><br>Deckblatt mit 3D-Ansicht, Lageplan, alle Grundrisse mit Einrichtung und Elektro, zwei Schnitte im Maßstab, Bestandsplan, Leitungsliste, Prüfung, Elektro-Belegung, Kosten und Kennwerte – zum Weitergeben an Architekt, Bauamt oder Versorger.</span></label>
    <label class="opt"><input type="radio" name="k" value="dxf"><span><b>Zeichnung als DXF (CAD)</b><br>Lageplan, Grundrisse und Schnitte in Metern mit Layern je Bauteil und Leitungsart. Öffnet in AutoCAD, ArchiCAD, Allplan, Vectorworks, BricsCAD und LibreCAD; dort auch als DWG speicherbar.</span></label>
    <label class="opt"><input type="radio" name="k" value="ifc"><span><b>Gebäudemodell als IFC (BIM)</b><br>Wände mit Fenstern und Türen, Decken, Dach, Räume, Treppen, Einrichtung, Elektro, Leitungen und Bestand als Bauteile mit Eigenschaften. Für ArchiCAD, Revit, Allplan, Vectorworks und BIM-Viewer.</span></label>
    <label class="opt"><input type="radio" name="k" value="svg"><span><b>Aktueller Schnitt als SVG</b></span></label>
    <label class="opt"><input type="radio" name="k" value="png"><span><b>3D-Ansicht als PNG</b></span></label>
    <label class="opt"><input type="radio" name="k" value="csv"><span><b>Listen als CSV</b> – Leitungen, Räume, Außenanlagen, Kosten${S.asbuilt.length ? ', Bestand' : ''}</span></label>`, [['Abbrechen', ''], ['Exportieren', 'ok', 1]]);
  if (!r) return;
  ({ pdf: exportPdf, dxf: exportDxf, svg: exportSvg, png: exportPng, ifc: exportIfc, csv: async () => { await exportLines(); await exportRooms(); await exportSite(); await exportCosts(); if (S.asbuilt.length) await exportAsbuilt(); } })[r.k]();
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

function commit(keepRooms) { save(); if (!keepRooms) renderRooms(); renderSite(); renderAus(); renderCost(); renderAsb(); renderVariants(); renderHaus(); renderConn(); renderFloors(); renderTools(); renderUnder(); renderPhotos(); renderData(); build(); resize(); refresh2D(); setTitle(); }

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
      undo: () => { const t = document.activeElement; if (t && /INPUT|TEXTAREA/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox') document.execCommand('undo'); else undo(); }, importCsv: () => { $('#fileIn').accept = '.csv,.txt,.tsv'; $('#fileIn').click(); setTimeout(() => $('#fileIn').accept = '.pdf,image/*,.csv,.txt,.json,.hausplan', 500); }, exportSvg, exportPng, exportLines, exportIfc, exportCosts: () => exportCosts(), exportAsbuilt, exportRooms, exportPdf, exportDxf, exportSite, exportMenu, licenses: showLicenses })[a]?.();
  });
  NATIVE.onOpenFile(f => openProjectText(f.content, f.path, f.path));
}

// Beispielhaus mit Elektro-Vorschlag in allen Räumen
function sampleFull() { S = sample(); suggestElec(allSpaces()); return S; }
// Testzugang für automatische Prüfungen (nur mit ?selftest in der Adresse)
if (new URLSearchParams(location.search).has('selftest')) window.__hp = { world, get ui() { return ui; }, get draft() { return draft; }, buildReport, sitePrims, floorPrims, allSheets, toDxf, buildIfc, costs: () => costs(S, costMeasures()), get S() { return S; } };

/* ---------- Start ---------- */
async function boot() {
  let restored = null, wasDirty = false;
  try {
    const txt = NATIVE ? await NATIVE.autosaveRead() : localStorage.getItem(LS);
    if (txt) { const d = JSON.parse(txt); restored = unpack(d); filePath = typeof d.filePath === 'string' ? d.filePath : null; wasDirty = !!d.dirty; }
  } catch (e) { restored = null; }
  S = restored || sampleFull();
  renderLayers(); syncSunbar();
  $('#tLabels').setAttribute('aria-pressed', ui.labels); $('#tSoil').setAttribute('aria-pressed', ui.soilT); $('#tFlow').setAttribute('aria-pressed', !!ui.flow);
  commit(); dirty = false; setTitle();
  setMode(ONE(ui.mode, ['aussen', 'innen', 'grundriss', 'schnitt', 'begehen'], 'aussen'));
  dirty = wasDirty; setTitle();
  loop();
  if (!restored) setTimeout(() => toast('Tipp: Grundriss (PDF/Bild), Fotos oder eine Raumliste einfach ins Fenster ziehen.'), 900);
}
boot();
