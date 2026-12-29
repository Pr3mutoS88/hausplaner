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

