// Hausplaner 3D – Innenausbau, Elektro, Kosten, Regenwasser, Sonne, Photovoltaik, Gelände.
// Reine Funktionen ohne DOM und ohne three.js. Alle Werte sind Richtwerte für die Vorplanung.
import { corners, aabb, o2w } from './aussen.js';
import { FURN, BASE_PRICES } from './einrichtung.js';

const RAD = Math.PI / 180;
let n = 0;
const id = p => p + Date.now().toString(36) + (n++).toString(36);
const fmtN = (v, d = 2) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

/* ---------- Bibliothek für den Innenausbau ---------- */
// g: moebel, elektro oder bau. w/d/h in m. y: Montagehöhe über Fußboden (Elektro). front: empfohlene freie Fläche davor in m.
export const LIB = {
  sofa: { n: 'Sofa', g: 'moebel', w: 2.2, d: .95, h: .85, col: '#7d8a99', front: .6 },
  sessel: { n: 'Sessel', g: 'moebel', w: .9, d: .9, h: .85, col: '#8d97a3' },
  couchtisch: { n: 'Couchtisch', g: 'moebel', w: 1.1, d: .6, h: .42, col: '#a07a52', free: 1 },
  tvmoebel: { n: 'TV-Möbel', g: 'moebel', w: 1.8, d: .45, h: .5, col: '#6c6358' },
  essplatz: { n: 'Esstisch mit Stühlen', g: 'moebel', w: 2.4, d: 1.9, h: .75, col: '#b08a5e' },
  bett: { n: 'Bett 1,00 m', g: 'moebel', w: 1.0, d: 2.05, h: .5, col: '#d9d2c5', front: .7 },
  doppelbett: { n: 'Doppelbett', g: 'moebel', w: 1.85, d: 2.1, h: .5, col: '#d9d2c5', front: .7 },
  kinderbett: { n: 'Kinderbett', g: 'moebel', w: .9, d: 2.0, h: .5, col: '#e3cfd8', front: .7 },
  schrank: { n: 'Kleiderschrank', g: 'moebel', w: 2.0, d: .62, h: 2.2, col: '#e6e1d8', front: .9 },
  kommode: { n: 'Kommode', g: 'moebel', w: 1.2, d: .5, h: .9, col: '#b39878', front: .7 },
  schreibtisch: { n: 'Schreibtisch', g: 'moebel', w: 1.6, d: .8, h: .75, col: '#c3a47c', front: 1.0 },
  regal: { n: 'Regal', g: 'moebel', w: 1.0, d: .35, h: 2.0, col: '#c3a47c', front: .7 },
  garderobe: { n: 'Garderobe', g: 'moebel', w: 1.2, d: .4, h: 1.9, col: '#b8aa96', front: .9 },
  kueche: { n: 'Küchenzeile', g: 'moebel', w: 3.0, d: .65, h: .92, col: '#efece6', front: 1.2, upper: 1 },
  insel: { n: 'Kochinsel', g: 'moebel', w: 1.8, d: .9, h: .92, col: '#efece6', front: 1.2 },
  kuehlschrank: { n: 'Kühlschrank', g: 'moebel', w: .6, d: .65, h: 1.85, col: '#f4f4f4', front: 1.2 },
  wanne: { n: 'Badewanne', g: 'moebel', w: 1.8, d: .8, h: .6, col: '#fbfbfb', front: .9, wet: 1 },
  dusche: { n: 'Dusche', g: 'moebel', w: .9, d: .9, h: 2.0, col: '#cfe6f0', front: .8, wet: 1 },
  wc: { n: 'WC', g: 'moebel', w: .4, d: .65, h: .8, col: '#fbfbfb', front: .8, wet: 1 },
  waschtisch: { n: 'Waschtisch', g: 'moebel', w: .8, d: .5, h: .85, col: '#fbfbfb', front: .8, wet: 1 },
  waschmaschine: { n: 'Waschmaschine', g: 'moebel', w: .6, d: .6, h: .85, col: '#f2f2f2', front: .9, wet: 1 },
  trockner: { n: 'Wäschetrockner', g: 'moebel', w: .6, d: .6, h: .85, col: '#f2f2f2', front: .9 },
  steckdose: { n: 'Steckdose', g: 'elektro', y: .3, sym: 'SD', col: '#f5f2e9' },
  steckdose2: { n: 'Doppelsteckdose', g: 'elektro', y: .3, sym: '2SD', col: '#f5f2e9', count: 2 },
  schalter: { n: 'Lichtschalter', g: 'elektro', y: 1.05, sym: 'S', col: '#f5f2e9' },
  leuchte: { n: 'Deckenleuchte', g: 'elektro', y: 'decke', sym: 'L', col: '#ffd84d' },
  netz: { n: 'Netzwerkdose', g: 'elektro', y: .3, sym: 'LAN', col: '#2e9e4f' },
  tv: { n: 'TV/Antenne', g: 'elektro', y: .3, sym: 'TV', col: '#5b7fb8' },
  herd: { n: 'Herdanschluss 400 V', g: 'elektro', y: .5, sym: 'H', col: '#d9534f' },
  geraet: { n: 'Gerätesteckdose', g: 'elektro', y: .3, sym: 'G', col: '#f0b44c' },
  rwm: { n: 'Rauchwarnmelder', g: 'elektro', y: 'decke', sym: 'RWM', col: '#ff6a4d' },
  kamin: { n: 'Kaminofen', g: 'heiz', w: .6, d: .5, h: 1.15, col: '#3b3f44', front: .8, flue: 1 },
  schornstein: { n: 'Schornstein', g: 'heiz', w: .45, d: .45, h: .2, col: '#9b8f84', flue: 1 },
  innentuer: { n: 'Innentür', g: 'bau', w: .885, d: .12, h: 2.01, col: '#efe9df' },
  treppe: { n: 'Treppe (gerade)', g: 'bau', w: 1.0, d: 3.6, col: '#b9925f', stair: 1 },
  treppe_l: { n: 'Treppe (L, Podest)', g: 'bau', w: 2.0, d: 2.9, col: '#b9925f', stair: 1 },
  treppe_u: { n: 'Treppe (U, Podest)', g: 'bau', w: 2.1, d: 2.9, col: '#b9925f', stair: 1 },
  wendel: { n: 'Wendeltreppe', g: 'bau', w: 1.9, d: 1.9, col: '#8d9399', stair: 1 }
};
for (const [k, p] of Object.entries(BASE_PRICES)) LIB[k].price = p;
Object.assign(LIB, FURN);
export const LIBGROUPS = [['moebel', 'Möbel und Sanitär'], ['deko', 'Dekoration'], ['licht', 'Leuchten innen'], ['elektro', 'Elektro'], ['heiz', 'Kamin und Schornstein'], ['bau', 'Türen und Treppen']];
// an der Wand befestigt (Elektro und Möbel/Deko/Leuchten mit wall)
export const isWallMount = it => isWallEl(it) || !!LIB[it.k]?.wall;
export const isWallEl = it => LIB[it.k]?.g === 'elektro' && LIB[it.k].y !== 'decke';

export function newItem(k, f, b, x, z, extra = {}) {
  const L = LIB[k], small = L.g === 'elektro';
  return { id: id('i'), k, f, ...(b ? { b } : {}), name: L.n, x, z, w: small ? .16 : L.w, d: small ? .16 : L.d, rot: 0, ...extra };
}
// Rechteck eines Elements; bei Drehungen in 90°-Schritten exakt, sonst umschließend
export const itemBox = it => aabb(it);
export const frontDir = it => [Math.sin(it.rot * RAD), -Math.cos(it.rot * RAD)];
const overlap = (a, b, e = 0) => a[0] < b[2] - e && a[2] > b[0] + e && a[1] < b[3] - e && a[3] > b[1] + e;
const roomBox = r => [r.x, r.z, r.x + r.w, r.z + r.d];
export const roomAt = (rooms, x, z, tol = .05) => rooms.find(r => x >= r.x - tol && x <= r.x + r.w + tol && z >= r.z - tol && z <= r.z + r.d + tol);

/* ---------- Fenster und Außentüren ---------- */
export const OPKINDS = { fenster: { n: 'Fenster', w: 1.26, h: 1.385, sill: .9 }, bodentief: { n: 'Fenster bodentief', w: 1.26, h: 2.135, sill: 0 }, terrasse: { n: 'Terrassentür', w: 2.01, h: 2.135, sill: 0 }, tuer: { n: 'Haustür', w: 1.1, h: 2.135, sill: 0, door: 1 } };
export function newOp(f, side, pos, k = 'fenster') { const K = OPKINDS[k]; return { id: id('w'), f, side, pos, k, w: K.w, h: K.h, sill: K.sill }; }

/* ---------- Elektro-Vorschlag ---------- */
// Anzahl nach Raumtyp und Fläche, angelehnt an DIN 18015-2 / RAL-RG 678 (Ausstattungswert 1).
// sd: Steckdosen (bis 12 m², bis 20 m², darüber), l: Leuchten, net: Netzwerk, tv, rwm: Rauchwarnmelder, ger: Gerätesteckdosen
const DIN = {
  wohnen: { sd: [3, 4, 5], l: [1, 1, 2], net: 2, tv: 1 }, schlafen: { sd: [3, 4, 5], l: [1, 1, 2], net: 1, rwm: 1 }, kind: { sd: [3, 4, 5], l: [1, 1, 2], net: 1, rwm: 1 },
  arbeiten: { sd: [3, 4, 5], l: [1, 1, 2], net: 2 }, hobby: { sd: [3, 4, 5], l: [1, 1, 2], net: 1 },
  kueche: { sd: [5, 5, 5], l: [2, 2, 2], herd: 1, ger: ['Kühlschrank', 'Geschirrspüler', 'Dunstabzug'] },
  bad: { sd: [2, 2, 2], l: [2, 2, 2] }, wc: { sd: [1, 1, 1], l: [1, 1, 1] }, flur: { sd: [1, 2, 2], l: [1, 2, 2], rwm: 1 },
  hwr: { sd: [3, 3, 3], l: [1, 1, 1], ger: ['Waschmaschine', 'Wäschetrockner'] }, technik: { sd: [3, 3, 3], l: [1, 1, 1], net: 1 }, abstell: { sd: [1, 1, 1], l: [1, 1, 1] }
};
export const DIN_NOTE = 'Vorschlag angelehnt an DIN 18015-2 und RAL-RG 678 (Ausstattungswert 1). Rauchwarnmelder in Schlaf- und Kinderzimmern und in Fluren, die zu Aufenthaltsräumen führen, sind nach Landesbauordnung Pflicht.';
// Punkt auf dem Raumumfang bei Weg t (ab vorderer linker Ecke im Uhrzeigersinn: vorn, rechts, hinten, links)
function onPerimeter(r, t, inset = .07) {
  const P = 2 * (r.w + r.d); t = ((t % P) + P) % P;
  if (t < r.w) return { x: r.x + t, z: r.z + inset, rot: 180, wall: 0 };
  t -= r.w; if (t < r.d) return { x: r.x + r.w - inset, z: r.z + t, rot: -90, wall: 1 };
  t -= r.d; if (t < r.w) return { x: r.x + r.w - t, z: r.z + r.d - inset, rot: 0, wall: 2 };
  t -= r.w; return { x: r.x + inset, z: r.z + r.d - t, rot: 90, wall: 3 };
}
const perimT = (r, x, z) => { // Lage eines Punkts auf dem Umfang
  const d = [Math.abs(z - r.z), Math.abs(x - r.x - r.w), Math.abs(z - r.z - r.d), Math.abs(x - r.x)], i = d.indexOf(Math.min(...d));
  return i === 0 ? x - r.x : i === 1 ? r.w + (z - r.z) : i === 2 ? r.w + r.d + (r.x + r.w - x) : 2 * r.w + r.d + (r.z + r.d - z);
};
// doors: Türen (Innentüren und Außentüren) als { x, z, w } in Raumkoordinaten
export function dinSuggest(r, doors = []) {
  const D = DIN[r.type] || DIN.abstell, A = r.w * r.d, bin = A <= 12 ? 0 : A <= 20 ? 1 : 2, P = 2 * (r.w + r.d), out = [];
  const near = doors.filter(d => d.x >= r.x - .2 && d.x <= r.x + r.w + .2 && d.z >= r.z - .2 && d.z <= r.z + r.d + .2);
  const blocked = near.map(d => [perimT(r, d.x, d.z), d.w / 2 + .25]);
  const free = t => !blocked.some(([c, h]) => Math.abs(((t - c + P / 2) % P + P) % P - P / 2) < h) && Math.min(...[0, r.w, r.w + r.d, 2 * r.w + r.d].map(c => Math.abs(t - c))) > .25;
  const wall = [];
  for (let i = 0; i < D.sd[bin]; i++) wall.push(['steckdose2', null]);
  for (let i = 0; i < (D.net || 0); i++) wall.push(['netz', null]);
  if (D.tv) wall.push(['tv', null]);
  if (D.herd) wall.push(['herd', null]);
  for (const g of D.ger || []) wall.push(['geraet', g]);
  const step = P / wall.length;
  wall.forEach(([k, name], i) => {
    let t = (i + .5) * step, tries = 0; while (!free(t) && tries++ < 40) t += .15;
    const p = onPerimeter(r, t); out.push({ k, x: p.x, z: p.z, rot: p.rot, ...(name ? { name } : {}) });
  });
  // Schalter neben der Tür, sonst an der vorderen linken Ecke
  const dt = blocked.length ? blocked[0][0] + blocked[0][1] - .1 : .3, ps = onPerimeter(r, dt);
  out.push({ k: 'schalter', x: ps.x, z: ps.z, rot: ps.rot });
  const nl = D.l[bin], long = r.w >= r.d;
  for (let i = 0; i < nl; i++) { const f = (i + .5) / nl; out.push({ k: 'leuchte', x: long ? r.x + r.w * f : r.x + r.w / 2, z: long ? r.z + r.d / 2 : r.z + r.d * f, rot: 0 }); }
  if (D.rwm) out.push({ k: 'rwm', x: r.x + r.w / 2 + (nl === 1 ? .6 : 0), z: r.z + r.d / 2 + (nl === 1 ? 0 : .5), rot: 0 });
  return out;
}

/* ---------- Stromkreise und Belegung der Unterverteilung ---------- */
// rooms: Räume eines Gebäudes, items: Elektro-Elemente dort, extra: zusätzliche feste Verbraucher [Name, Schutz, Leitung, 3-polig]
export function circuits(rooms, items, extra = [], fname = f => String(f)) {
  const rows = [], inRoom = r => items.filter(it => it.f === r.f && it.x >= r.x - .1 && it.x <= r.x + r.w + .1 && it.z >= r.z - .1 && it.z <= r.z + r.d + .1);
  const floors = [...new Set(rooms.map(r => r.f))].sort((a, b) => a - b);
  for (const f of floors) {
    const rs = rooms.filter(r => r.f === f);
    const lights = rs.reduce((s, r) => s + inRoom(r).filter(i => i.k === 'leuchte').length, 0);
    if (lights) rows.push({ name: `Beleuchtung ${fname(f)}`, schutz: 'B10', leitung: 'NYM-J 3×1,5', n: lights, p: 1 });
    for (const r of rs) {
      const its = inRoom(r), sd = its.filter(i => i.k === 'steckdose' || i.k === 'steckdose2' || i.k === 'tv').reduce((s, i) => s + (LIB[i.k].count || 1), 0);
      for (let k = 0; k < sd; k += 8) rows.push({ name: `Steckdosen ${r.name}${sd > 8 ? ' ' + (k / 8 + 1) : ''}`, schutz: 'B16', leitung: r.type === 'kueche' ? 'NYM-J 3×2,5' : 'NYM-J 3×1,5', n: Math.min(8, sd - k), p: 1 });
      for (const i of its.filter(i => i.k === 'herd')) rows.push({ name: `Herd/Kochfeld ${r.name}`, schutz: '3× B16', leitung: 'NYM-J 5×2,5', n: 1, p: 3 });
      for (const i of its.filter(i => i.k === 'geraet')) rows.push({ name: `${i.name || 'Gerät'} (${r.name})`, schutz: 'B16', leitung: 'NYM-J 3×2,5', n: 1, p: 1 });
    }
  }
  for (const [name, schutz, leitung, p] of extra) rows.push({ name, schutz, leitung, n: 1, p: p || 1 });
  // Fehlerstromschutz: höchstens 6 Stromkreise je FI, Außenkreise eigener FI; Phasen reihum
  let fi = 0, cnt = 0, ph = 0;
  rows.forEach((r, i) => {
    if (cnt >= 6 || i === 0) { fi++; cnt = 0; }
    cnt++; r.nr = 'F' + (i + 1); r.fi = /Wallbox/.test(r.name) ? 'FI Typ A-EV / B' : `FI ${fi} 40 A/30 mA`;
    r.phase = r.p === 3 ? 'L1/L2/L3' : 'L' + (ph++ % 3 + 1);
  });
  return rows;
}

/* ---------- Prüfung der Einrichtung ---------- */
// items: Elemente eines Geschosses bzw. Gebäudes, rooms: Räume dort, doors: Türen {x,z,w,rot}, space: {w,d}, fh: Geschosshöhe
export function itemChecks(items, rooms, doors, sp, fh, label = '') {
  const out = [], furn = items.filter(i => LIB[i.k]?.g === 'moebel'), pre = label ? label + ': ' : '';
  const bx = new Map(items.map(i => [i, itemBox(i)]));
  for (const i of furn) {
    const b = bx.get(i);
    if (b[0] < -.01 || b[1] < -.01 || b[2] > sp.w + .01 || b[3] > sp.d + .01) { out.push(['warn', `${pre}${i.name} steht außerhalb des Gebäudes.`]); continue; }
    if (rooms.length && !rooms.some(r => b[0] >= r.x - .06 && b[2] <= r.x + r.w + .06 && b[1] >= r.z - .06 && b[3] <= r.z + r.d + .06)) out.push(['warn', `${pre}${i.name} steht über einer Wand.`]);
  }
  for (let a = 0; a < furn.length; a++) for (let c = a + 1; c < furn.length; c++) if (overlap(bx.get(furn[a]), bx.get(furn[c]), .02)) out.push(['warn', `${pre}${furn[a].name} und ${furn[c].name} überschneiden sich.`]);
  // Freie Fläche vor Möbeln (Bewegungsfläche)
  for (const i of furn) {
    const need = LIB[i.k].front; if (!need) continue;
    const [fx, fz] = frontDir(i), b = bx.get(i), r = rooms.find(q => b[0] >= q.x - .06 && b[2] <= q.x + q.w + .06 && b[1] >= q.z - .06 && b[3] <= q.z + q.d + .06); if (!r) continue;
    const ax = Math.abs(fx) > Math.abs(fz), sg = ax ? Math.sign(fx) : Math.sign(fz);
    let free = ax ? (sg > 0 ? r.x + r.w - b[2] : b[0] - r.x) : (sg > 0 ? r.z + r.d - b[3] : b[1] - r.z);
    for (const o of furn) {
      if (o === i || LIB[o.k].free) continue; const q = bx.get(o);
      const lat = ax ? q[1] < b[3] - .05 && q[3] > b[1] + .05 : q[0] < b[2] - .05 && q[2] > b[0] + .05; if (!lat) continue;
      const g = ax ? (sg > 0 ? q[0] - b[2] : b[0] - q[2]) : (sg > 0 ? q[1] - b[3] : b[1] - q[3]);
      if (g > -.02) free = Math.min(free, g);
    }
    if (free < need - .05) out.push(['info', `${pre}Vor ${i.name} (${r.name}) sind nur ${fmtN(Math.max(0, free))} m frei, empfohlen ${fmtN(need)} m.`]);
  }
  // Türen frei?
  for (const d of doors) {
    const zone = d.rot % 180 ? [d.x - .8, d.z - d.w / 2 - .05, d.x + .8, d.z + d.w / 2 + .05] : [d.x - d.w / 2 - .05, d.z - .8, d.x + d.w / 2 + .05, d.z + .8];
    const hit = furn.find(i => overlap(bx.get(i), zone, .03)); if (hit) out.push(['warn', `${pre}${hit.name} versperrt ${d.name || 'eine Tür'}.`]);
  }
  // Treppen
  for (const t of items.filter(i => LIB[i.k]?.stair)) {
    const st = stairSteps(t, fh);
    if (st.gAct < st.g - .01) out.push(['warn', `${pre}${t.name}: Auftritt auf der Lauflinie nur ${fmtN(st.gAct * 100, 1)} cm statt ${fmtN(st.g * 100, 1)} cm (${st.n} Steigungen à ${fmtN(st.h * 100, 1)} cm) – Treppe vergrößern.`]);
    if (st.b < .8) out.push(['warn', `${pre}${t.name}: Laufbreite ${fmtN(st.b)} m unter 0,80 m.`]);
  }
  return out;
}
// Treppe nach Schrittmaßregel 2h + g = 63 cm, Steigung höchstens 19 cm
export function stairCalc(fh, len) {
  const nSt = Math.max(2, Math.ceil(fh / .19)), h = fh / nSt, g = .63 - 2 * h;
  return { n: nSt, h, g, len: (nSt - 1) * g, fits: len == null ? true : len >= (nSt - 1) * g - .05 };
}

// Stufen einer Treppe in Elementkoordinaten (x quer, z in Laufrichtung ab −d/2): [{ poly, y }], Lauflinie, Auftritt auf der Lauflinie
export function stairSteps(it, fh) {
  const st = stairCalc(fh), n = st.n, nT = n - 1, w = it.w, d = it.d, steps = [], rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  if (it.k === 'wendel') {
    const R = Math.min(w, d) / 2, r0 = .1, tot = Math.PI * 2 * .85, rl = R * .55, a = tot / nT;
    for (let i = 0; i < nT; i++) { const p = []; for (let k = 0; k <= 4; k++) { const t = -Math.PI / 2 + (i + k / 4) * a; p.push([Math.cos(t) * R, Math.sin(t) * R]); } for (let k = 4; k >= 0; k--) { const t = -Math.PI / 2 + (i + k / 4) * a; p.push([Math.cos(t) * r0, Math.sin(t) * r0]); } steps.push({ poly: p, y: (i + 1) * st.h }); }
    const path = []; for (let i = 0; i <= 24; i++) { const t = -Math.PI / 2 + i / 24 * tot; path.push([Math.cos(t) * rl, Math.sin(t) * rl]); }
    return { ...st, steps, path, gAct: tot * rl / nT, b: R - r0, wendel: 1 };
  }
  if (it.k === 'treppe_l' || it.k === 'treppe_u') {
    const b = Math.min(1.0, w / 2 - (it.k === 'treppe_u' ? .05 : 0)), L1 = d - b, L2 = it.k === 'treppe_l' ? w - b : d - b, k1 = Math.max(1, Math.round((nT - 1) * L1 / (L1 + L2))), k2 = Math.max(1, nT - 1 - k1);
    const g1 = L1 / k1, g2 = L2 / k2, x0 = -w / 2, z0 = -d / 2;
    for (let i = 0; i < k1; i++) steps.push({ poly: rect(x0, z0 + i * g1, x0 + b, z0 + (i + 1) * g1), y: (i + 1) * st.h });
    const land = it.k === 'treppe_l' ? rect(x0, d / 2 - b, x0 + b, d / 2) : rect(x0, d / 2 - b, w / 2, d / 2); steps.push({ poly: land, y: (k1 + 1) * st.h, landing: 1 });
    for (let j = 0; j < k2; j++) steps.push({ poly: it.k === 'treppe_l' ? rect(x0 + b + j * g2, d / 2 - b, x0 + b + (j + 1) * g2, d / 2) : rect(w / 2 - b, d / 2 - b - (j + 1) * g2, w / 2, d / 2 - b - j * g2), y: (k1 + 2 + j) * st.h });
    const path = it.k === 'treppe_l' ? [[x0 + b / 2, z0], [x0 + b / 2, d / 2 - b / 2], [w / 2, d / 2 - b / 2]] : [[x0 + b / 2, z0], [x0 + b / 2, d / 2 - b / 2], [w / 2 - b / 2, d / 2 - b / 2], [w / 2 - b / 2, z0]];
    return { ...st, steps, path, gAct: Math.min(g1, g2), b };
  }
  const g = d / nT; for (let i = 0; i < nT; i++) steps.push({ poly: rect(-w / 2, -d / 2 + i * g, w / 2, -d / 2 + (i + 1) * g), y: (i + 1) * st.h });
  return { ...st, steps, path: [[0, -d / 2 + .15], [0, d / 2 - .1]], gAct: g, b: w };
}

/* ---------- Kosten ---------- */
// Einheitspreise brutto in Euro, grobe Richtwerte; im Projekt änderbar
export const PRICES = [
  ['gebaeude', 'Gebäude', 'Wohnfläche Rohbau und Ausbau (ohne Haustechnik)', 'm²', 1900],
  ['keller', 'Gebäude', 'Kellergeschoss', 'm²', 950],
  ['aushub', 'Erdarbeiten', 'Baugrube ausheben und abfahren', 'm³', 28],
  ['graben', 'Erdarbeiten', 'Leitungsgraben herstellen und verfüllen', 'm', 55],
  ['ha_strom', 'Hausanschlüsse', 'Hausanschluss Strom (Netzbetreiber)', 'Stk', 2500],
  ['ha_wasser', 'Hausanschlüsse', 'Hausanschluss Wasser (Versorger)', 'Stk', 2500],
  ['ha_gas', 'Hausanschlüsse', 'Hausanschluss Gas (Versorger)', 'Stk', 2200],
  ['ha_telekom', 'Hausanschlüsse', 'Hausanschluss Telekom/Glasfaser', 'Stk', 800],
  ['ha_kanal', 'Hausanschlüsse', 'Kanalanschluss mit Anschlussgebühr', 'Stk', 3500],
  ['schacht', 'Entwässerung', 'Revisionsschacht DN 1000', 'Stk', 1600],
  ['zisterne', 'Entwässerung', 'Regenwasserzisterne mit Einbau', 'Stk', 4500],
  ['rigole', 'Entwässerung', 'Rigole / Versickerung', 'm³', 140],
  ['l_strom', 'Leitungen', 'Stromleitungen', 'm', 12], ['l_telekom', 'Leitungen', 'Telekom-/Netzwerkleitungen', 'm', 10],
  ['l_wasser', 'Leitungen', 'Kaltwasserleitungen', 'm', 35], ['l_warmwasser', 'Leitungen', 'Warmwasserleitungen gedämmt', 'm', 40],
  ['l_gas', 'Leitungen', 'Gasleitungen', 'm', 60], ['l_abwasser', 'Leitungen', 'Abwasserleitungen', 'm', 45],
  ['l_regen', 'Leitungen', 'Regenwasserleitungen', 'm', 35], ['l_heizung', 'Leitungen', 'Heizungsverteilung', 'm', 30],
  ['fbh', 'Heizung', 'Fußbodenheizung', 'm²', 55], ['hk', 'Heizung', 'Heizkörper mit Anbindung', 'Stk', 650], ['wp', 'Heizung', 'Luft-Wasser-Wärmepumpe mit Speicher', 'Stk', 18000],
  ['sole', 'Heizung', 'Sole-Wasser-Wärmepumpe mit Speicher', 'Stk', 20000], ['sonde', 'Heizung', 'Erdsondenbohrung', 'm', 75], ['therme', 'Heizung', 'Gas-Brennwertkessel mit Speicher', 'Stk', 9000], ['oel', 'Heizung', 'Öl-Brennwertkessel mit Tankanlage', 'Stk', 14000],
  ['pellet', 'Heizung', 'Pelletkessel mit Puffer und Lager', 'Stk', 24000], ['fern', 'Heizung', 'Fernwärme-Übergabestation und Anschluss', 'Stk', 9000],
  ['kamin', 'Heizung', 'Kaminofen mit Anschluss', 'Stk', 3500], ['schornstein', 'Heizung', 'Schornstein (Systemschornstein)', 'm', 450],
  ['bad', 'Sanitär', 'Bad komplett (Objekte und Installation)', 'Stk', 9000], ['wc', 'Sanitär', 'Gäste-WC komplett', 'Stk', 2800], ['nass', 'Sanitär', 'Küchen- und HWR-Anschlüsse', 'Stk', 900],
  ['uv', 'Elektro', 'Zählerschrank / Unterverteilung', 'Stk', 1800], ['kreis', 'Elektro', 'Stromkreis mit Schutzschalter', 'Stk', 140],
  ['sd', 'Elektro', 'Steckdose / Geräteanschluss', 'Stk', 65], ['schalter', 'Elektro', 'Schalter', 'Stk', 60], ['leuchte', 'Elektro', 'Leuchtenauslass', 'Stk', 70],
  ['netz', 'Elektro', 'Netzwerk-/TV-Dose', 'Stk', 110], ['rwm', 'Elektro', 'Rauchwarnmelder', 'Stk', 35], ['wallbox', 'Elektro', 'Wallbox 11 kW', 'Stk', 1800],
  ['pv', 'Photovoltaik', 'PV-Anlage', 'kWp', 1500],
  ['f_pflaster', 'Außenanlagen', 'Pflaster/Beton', 'm²', 85], ['f_holz', 'Außenanlagen', 'Holzdeck', 'm²', 160], ['f_kies', 'Außenanlagen', 'Kiesfläche', 'm²', 35],
  ['f_rasengitter', 'Außenanlagen', 'Rasengitter', 'm²', 55], ['f_beet', 'Außenanlagen', 'Beet', 'm²', 45], ['baum', 'Außenanlagen', 'Baum pflanzen', 'Stk', 350],
  ['f_rasen', 'Außenanlagen', 'Rasen (Fertigrasen)', 'm²', 12], ['f_wiese', 'Außenanlagen', 'Blumenwiese', 'm²', 8], ['f_mulch', 'Außenanlagen', 'Rindenmulch-Fläche', 'm²', 15], ['f_splitt', 'Außenanlagen', 'Splittfläche', 'm²', 30],
  ['f_naturstein', 'Außenanlagen', 'Natursteinplatten', 'm²', 140], ['f_wpc', 'Außenanlagen', 'WPC-Deck', 'm²', 130], ['f_sand', 'Außenanlagen', 'Sand-Spielfläche', 'm²', 25],
  ['pflanzen', 'Außenanlagen', 'Pflanzen (Richtpreise Containerware)', '€', 1], ['garten_el', 'Außenanlagen', 'Gartenelemente, Möbel und Bewässerung (Richtpreise)', '€', 1], ['anbau', 'Gebäude', 'Anbauten: Balkon, Überdachung, Wintergarten, Vordach (Richtpreise)', '€', 1], ['rolllaeden', 'Gebäude', 'Rollläden mit Kasten', 'Stück', 480],
  ['abbruch_wand', 'Umbau', 'Abbruch Wände inkl. Entsorgung', 'm²', 95], ['durchbruch', 'Umbau', 'Wanddurchbruch mit Sturz', 'Stück', 1600], ['zumauern', 'Umbau', 'Öffnung schließen', 'Stück', 700],
  ['abbruch_bau', 'Umbau', 'Rückbau Anbauten und Nebengebäude', 'm²', 120], ['abbruch_teil', 'Umbau', 'Rückbau sonstiger Bauteile (Pauschale)', 'Stück', 600],
  ['aussenlicht', 'Elektro', 'Außenleuchten (Richtpreise, ohne Leitung)', '€', 1],
  ['teich', 'Außenanlagen', 'Teich mit Folie und Technik', 'm²', 180], ['pool', 'Außenanlagen', 'Pool mit Technik', 'm²', 1100],
  ['z_doppelstab', 'Zäune', 'Doppelstabmattenzaun', 'm', 90], ['z_holz', 'Zäune', 'Holzzaun', 'm', 110], ['z_maschendraht', 'Zäune', 'Maschendrahtzaun', 'm', 40],
  ['z_hecke', 'Zäune', 'Hecke pflanzen', 'm', 35], ['z_mauer', 'Zäune', 'Mauer', 'm²', 300], ['z_gabione', 'Zäune', 'Gabionen', 'm²', 250],
  ['t_tuer', 'Zäune', 'Gartentor', 'Stk', 600], ['t_tor', 'Zäune', 'Einfahrtstor', 'Stk', 2500], ['t_doppel', 'Zäune', 'Doppelflügeltor', 'Stk', 1800],
  ['b_garage', 'Nebengebäude', 'Garage (Fertiggarage)', 'm²', 550], ['b_doppelgarage', 'Nebengebäude', 'Doppelgarage', 'm²', 500], ['b_carport', 'Nebengebäude', 'Carport', 'm²', 280],
  ['b_schuppen', 'Nebengebäude', 'Gerätehaus', 'm²', 350], ['b_gartenhaus', 'Nebengebäude', 'Gartenhaus', 'm²', 900], ['b_gaestehaus', 'Nebengebäude', 'Gästehaus', 'm²', 2600], ['b_wohnhaus', 'Nebengebäude', 'Zweites Wohnhaus je m² Geschossfläche', 'm²', 2500],
  ['einrichtung', 'Einrichtung', 'Möbel, Leuchten und Deko aus dem Plan (Richtpreise)', '€', 1], ['oberflaechen', 'Einrichtung', 'Material Wand, Boden und Decke (ohne Verlegen)', '€', 1],
  ['p_neben', 'Zuschläge', 'Baunebenkosten (Planung, Genehmigung, Gutachten)', '%', 15], ['p_reserve', 'Zuschläge', 'Unvorhergesehenes', '%', 10]
];
export const priceOf = (S, k) => { const v = S.prices?.[k]; return Number.isFinite(v) ? v : PRICES.find(p => p[0] === k)?.[4] ?? 0; };
// M: gemessene Mengen { key: Menge }; liefert Zeilen und Summen
export function costs(S, M) {
  const rows = [];
  for (const [k, g, n, u] of PRICES) {
    if (u === '%') continue; const q = M[k]; if (!q) continue;
    const p = priceOf(S, k); rows.push({ k, g, n, u, q, p, sum: q * p });
  }
  const net = rows.filter(r => r.g !== 'Einrichtung').reduce((s, r) => s + r.sum, 0);
  for (const [k, g, n] of PRICES.filter(p => p[3] === '%')) { const p = priceOf(S, k); if (p) rows.push({ k, g, n, u: '%', q: p, p: net, sum: net * p / 100 }); }
  const total = rows.reduce((s, r) => s + r.sum, 0), byG = {};
  for (const r of rows) byG[r.g] = (byG[r.g] || 0) + r.sum;
  return { rows, net, total, byG };
}

/* ---------- Regenwasser ---------- */
// Ertrag und Zisternengröße angelehnt an DIN 1989-1, Versickerung als Überschlag nach DWA-A 138
export const RUNOFF = { sattel: .8, pult: .8, flach: .6, gruen: .3, pflaster: .6, beton: .9, holz: .5, kies: .3, rasengitter: .2, pool: 0 };
export function rainCalc({ roofs, surfaces, mm = 750, persons = 4, garden = 0, rain = 30, pore = .35, kf = 1e-5 }) {
  const Au = roofs.reduce((s, r) => s + r.a * r.c, 0) + surfaces.reduce((s, r) => s + r.a * r.c, 0);
  const AuRoof = roofs.reduce((s, r) => s + r.a * r.c, 0);
  const yieldL = AuRoof * mm * .9; // Filterwirkungsgrad 90 %
  const needL = persons * 24 * 365 + garden * 60; // WC-Spülung 24 l je Person und Tag, Garten 60 l/m² im Jahr
  const tank = Math.max(1, Math.ceil(Math.min(yieldL, needL) * .06 / 1000)); // 6 % des kleineren Werts
  // Rigole: Starkregen rain (mm) auf A_u speichern, abzüglich Versickerung in 1 h über die Sohle
  const store = Au * rain / 1000, base = Math.max(2, Math.sqrt(Au) * .6), out1h = base * kf * 3600;
  const rig = Math.max(0, (store - out1h) / pore);
  return { Au, AuRoof, yield: yieldL / 1000, need: needL / 1000, tank, rig, cover: needL ? Math.min(1, yieldL / needL) : 0 };
}

/* ---------- Sonnenstand ---------- */
// Vereinfachte Formeln (Genauigkeit etwa 1°). t: Zeit in ms UTC, Ergebnis in Grad: Höhe und Azimut ab Nord im Uhrzeigersinn
export function sunPos(t, lat, lon) {
  const d = (t - Date.UTC(2000, 0, 1, 12)) / 864e5;
  const g = (357.529 + .98560028 * d) * RAD, q = 280.459 + .98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = (23.439 - .00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, ha = ((gmst * 15 + lon) * RAD - ra), la = lat * RAD;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha));
  return { alt: alt / RAD, az: ((az / RAD) + 360) % 360 };
}
// Ortszeit in Deutschland (MEZ, im Sommer MESZ) → UTC in ms
export function deTime(y, mo, d, h) {
  const lastSun = m => { const x = new Date(Date.UTC(y, m + 1, 0)); return x.getUTCDate() - x.getUTCDay(); };
  const t = Date.UTC(y, mo, d, 0) + h * 36e5, s0 = Date.UTC(y, 2, lastSun(2), 1), s1 = Date.UTC(y, 9, lastSun(9), 1);
  const off = t - 1 * 36e5 >= s0 && t - 2 * 36e5 < s1 ? 2 : 1;
  return t - off * 36e5;
}
// Richtung zur Sonne im Modell (x rechts, y oben, z von der Straße weg); north: Himmelsrichtung von „hinten“ in Grad
export function sunVec(alt, az, north) {
  const a = (az - north) * RAD, c = Math.cos(alt * RAD);
  return [Math.sin(a) * c, Math.sin(alt * RAD), Math.cos(a) * c];
}
export const compass = deg => ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(((deg % 360) + 360) % 360 / 45) % 8];

/* ---------- Photovoltaik ---------- */
const MOD = { w: 1.13, h: 1.76, kwp: .43 };
// Ertragsfaktor nach Ausrichtung und Neigung (Süd 35° = 1), Überschlag für Mitteleuropa
export function pvFactor(azDeg, tilt) {
  const dev = Math.abs(((azDeg - 180 + 540) % 360) - 180) * RAD, t = tilt * RAD;
  return Math.max(.45, .87 + .16 * Math.sin(2 * t * .75 + .1) * Math.cos(dev) - .32 * (1 - Math.cos(dev)) * Math.sin(t) * 1.1);
}
// Dachflächen eines Gebäudes mit Modulbelegung. p: { w, d, roof, pitch, ridge, ov }, north: Richtung von „hinten“
export function pvRoof(p, north, lat = 51) {
  const faces = [], t = Math.tan(p.pitch * RAD), ov = p.ov ?? .5, m = .4;
  const sp = p.ridge === 'x' ? p.d : p.w, L = (p.ridge === 'x' ? p.w : p.d) + 2 * ov;
  const yieldBase = 1080 - (lat - 48) * 25; // kWh je kWp und Jahr bei Südausrichtung
  const mk = (dirDeg, slopeLen, tilt, side) => {
    const az = (north + dirDeg + 360) % 360, cols = Math.max(0, Math.floor((L - 2 * m) / MOD.w)), rows = Math.max(0, Math.floor((slopeLen - 2 * m) / MOD.h));
    const nMod = cols * rows, kwp = nMod * MOD.kwp, f = pvFactor(az, tilt);
    faces.push({ side, az, tilt, cols, rows, n: nMod, kwp, f, kwh: kwp * yieldBase * f, slopeLen, L, area: L * slopeLen });
  };
  // Richtungen im Modell: vorn = 180° (zur Straße), rechts = 90°, hinten = 0°, links = 270°
  const fr = p.ridge === 'x' ? [180, 0] : [270, 90];
  if (p.roof === 'sattel') { const s = (sp / 2 + ov) / Math.cos(p.pitch * RAD); mk(fr[0], s, p.pitch, 0); mk(fr[1], s, p.pitch, 1); }
  else if (p.roof === 'pult') { mk(fr[0], (sp + 2 * ov) / Math.cos(p.pitch * RAD), p.pitch, 0); }
  else { // Flachdach: Reihen mit 15° nach Süden aufgeständert, Abstand gegen Verschattung
    const rowsN = Math.max(0, Math.floor((sp - 2 * m) / (MOD.h * Math.cos(15 * RAD) + .9))), cols = Math.max(0, Math.floor(((p.ridge === 'x' ? p.w : p.d) - 2 * m) / MOD.w));
    const nMod = rowsN * cols, kwp = nMod * MOD.kwp;
    faces.push({ side: 'flach', az: 180, tilt: 15, cols, rows: rowsN, n: nMod, kwp, f: pvFactor(180, 15), kwh: kwp * yieldBase * pvFactor(180, 15), flat: 1 });
  }
  void t;
  return faces;
}
export const MODULE = MOD;

/* ---------- Gelände ---------- */
// Höhen an den vier Grundstücksecken (vorn links, vorn rechts, hinten links, hinten rechts), bilinear dazwischen
export function terrainY(T, P, x, z) {
  if (!T || !T.on) return 0;
  const u = Math.min(1, Math.max(0, x / P.w)), v = Math.min(1, Math.max(0, z / P.d));
  return (T.vl * (1 - u) + T.vr * u) * (1 - v) + (T.hl * (1 - u) + T.hr * u) * v;
}
// Aushub der Baugrube: Arbeitsraum 0,6 m, Böschung 60°
export function excavation(T, P, h, bottom) {
  const ws = .6, cot = 1 / Math.tan(60 * RAD);
  const pts = [[h.x, h.z], [h.x + h.w, h.z], [h.x, h.z + h.d], [h.x + h.w, h.z + h.d], [h.x + h.w / 2, h.z + h.d / 2]];
  const top = pts.reduce((s, p) => s + terrainY(T, P, ...p), 0) / pts.length;
  const H = Math.max(0, top - bottom), a = h.w + 2 * ws, b = h.d + 2 * ws, A1 = a * b, A2 = (a + 2 * H * cot) * (b + 2 * H * cot);
  const ys = pts.slice(0, 4).map(p => terrainY(T, P, ...p));
  return { depth: H, vol: H / 3 * (A1 + A2 + Math.sqrt(A1 * A2)), top, min: Math.min(...ys), max: Math.max(...ys) };
}

/* ---------- Bestandsdokumentation ---------- */
// Bezugsmaße eines Punkts zur nächsten Hausecke und zur Grundstücksgrenze
export function refMeasure(h, P, x, z) {
  const cs = [['vorne links', h.x, h.z], ['vorne rechts', h.x + h.w, h.z], ['hinten links', h.x, h.z + h.d], ['hinten rechts', h.x + h.w, h.z + h.d]];
  let best = null; for (const [n, cx, cz] of cs) { const d = Math.hypot(x - cx, z - cz); if (!best || d < best.d) best = { n, cx, cz, d }; }
  const dx = x - best.cx, dz = z - best.cz;
  const lr = Math.abs(dx) < .005 ? '' : `${fmtN(Math.abs(dx))} m ${dx > 0 ? 'rechts' : 'links'}`, fb = Math.abs(dz) < .005 ? '' : `${fmtN(Math.abs(dz))} m ${dz > 0 ? 'hinter' : 'vor'}`;
  const corner = `${[lr, fb].filter(Boolean).join(' und ') || 'genau an'} Hausecke ${best.n}`.replace(' und', ',');
  const bd = [['linker Grenze', x], ['rechter Grenze', P.w - x], ['Straßengrenze', z], ['hinterer Grenze', P.d - z]].sort((a, b) => a[1] - b[1])[0];
  return { corner, border: `${fmtN(bd[1])} m von ${bd[0]}`, d: best.d };
}
export const polyLen = pts => pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
export { corners, o2w };
