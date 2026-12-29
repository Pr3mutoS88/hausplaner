// Hausplaner 3D – Außenanlagen und Nebengebäude: Bibliothek, Geometrie, Prüfung, Mengen.
// Reine Funktionen ohne DOM und ohne three.js, damit sie leicht zu prüfen sind.

/* ---------- Bibliothek ---------- */
// g: Gruppe (bau, wasser, flaeche, pflanze). w/d: Breite/Tiefe in m. h: Traufhöhe bzw. Baumhöhe.
// conn: Anschlüsse, die beim Anlegen eingeschaltet sind; can: Anschlüsse, die möglich sind.
import { GKINDS, SURF2, PLANTS } from './garten.js';
export const KINDS = {
  garage: { n: 'Garage', g: 'bau', w: 3.2, d: 6, h: 2.7, roof: 'flach', pitch: 3, col: '#dcd7cf', roofCol: '#6f7378', door: 'tor', conn: ['strom'], can: ['strom', 'wasser', 'telekom'] },
  doppelgarage: { n: 'Doppelgarage', g: 'bau', w: 6, d: 6, h: 2.7, roof: 'flach', pitch: 3, col: '#dcd7cf', roofCol: '#6f7378', door: 'tor2', conn: ['strom'], can: ['strom', 'wasser', 'telekom'] },
  carport: { n: 'Carport', g: 'bau', w: 3.5, d: 5.5, h: 2.4, roof: 'flach', pitch: 3, col: '#8a6b4a', roofCol: '#7a7f86', open: 1, conn: [], can: ['strom'] },
  schuppen: { n: 'Gerätehaus', g: 'bau', w: 2.5, d: 2, h: 2.0, roof: 'pult', pitch: 10, col: '#9b7652', roofCol: '#4d5157', door: 'tuer', conn: [], can: ['strom'] },
  gartenhaus: { n: 'Gartenhaus', g: 'bau', w: 4, d: 3, h: 2.2, roof: 'sattel', pitch: 30, col: '#a7825b', roofCol: '#5a3a2a', door: 'tuer', win: 1, conn: ['strom'], can: ['strom', 'wasser', 'abwasser', 'telekom'] },
  wohnhaus: { n: 'Zweites Wohnhaus', g: 'bau', w: 9, d: 8, h: 5.5, floors: 2, roof: 'sattel', pitch: 35, col: '#ece7df', roofCol: '#8a3b2b', door: 'tuer', win: 1, rooms: 1, conn: ['strom', 'wasser', 'abwasser', 'telekom'], can: ['strom', 'wasser', 'abwasser', 'telekom', 'gas'] },
  nachbarhaus: { n: 'Nachbarhaus / Nachbarhälfte', g: 'bau', w: 7, d: 10, h: 5.8, roof: 'sattel', pitch: 38, col: '#e3ddd2', roofCol: '#7a3a2c', door: 'tuer', win: 1, nb: 1, conn: [], can: [] },
  gaestehaus: { n: 'Gästehaus', g: 'bau', w: 8, d: 6, h: 2.6, roof: 'sattel', pitch: 35, col: '#ece7df', roofCol: '#8a3b2b', door: 'tuer', win: 1, rooms: 1, conn: ['strom', 'wasser', 'abwasser', 'telekom'], can: ['strom', 'wasser', 'abwasser', 'telekom'] },
  teich: { n: 'Teich', g: 'wasser', w: 4, d: 3, depth: 1.0, shape: 'oval', conn: ['strom'], can: ['strom'] },
  pool: { n: 'Pool', g: 'wasser', w: 7, d: 3.5, depth: 1.5, shape: 'rect', conn: ['strom', 'wasser'], can: ['strom', 'wasser', 'abwasser'] },
  terrasse: { n: 'Terrasse', g: 'flaeche', w: 5, d: 4, mat: 'holz' },
  weg: { n: 'Weg / Zufahrt', g: 'flaeche', w: 1.2, d: 6, mat: 'pflaster' },
  stellplatz: { n: 'Stellplatz', g: 'flaeche', w: 2.6, d: 5, mat: 'rasengitter' },
  beet: { n: 'Beet', g: 'flaeche', w: 3, d: 1.2, mat: 'beet' },
  baum: { n: 'Baum', g: 'pflanze', w: 4, d: 4, h: 6 }
};
Object.assign(KINDS, GKINDS);
export const GROUPS = [['bau', 'Gebäude'], ['wasser', 'Wasser'], ['flaeche', 'Flächen'], ['pflanze', 'Pflanzen'], ['garten', 'Gartenelemente und Möbel'], ['bewaesserung', 'Bewässerung'], ['licht', 'Außenbeleuchtung'], ['anbau', 'Anbauten am Haus']];
export const SURFACES = {
  pflaster: ['Pflaster', '#bdb8ae', 1], beton: ['Beton', '#c9c7c2', 1], holz: ['Holzdeck', '#a67c52', 1], kies: ['Kies', '#d8d0bf', 0],
  rasengitter: ['Rasengitter', '#8fae6b', 0], beet: ['Beet', '#6b4f36', 0]
}; // [Name, Farbe, versiegelt]
Object.assign(SURFACES, SURF2);
export const FENCES = {
  doppelstab: { n: 'Doppelstabmatte', col: '#2f4f3a', t: .05, op: .55 },
  holz: { n: 'Holzzaun', col: '#8a6845', t: .05, op: 1 },
  maschendraht: { n: 'Maschendraht', col: '#6f7d73', t: .03, op: .35 },
  hecke: { n: 'Hecke', col: '#4d7a3c', t: .6, op: 1 },
  mauer: { n: 'Mauer', col: '#b9b4ab', t: .24, op: 1 },
  gabione: { n: 'Gabionen', col: '#a19d94', t: .3, op: 1 }
};
export const GATES = { tuer: ['Gartentor', 1.0], tor: ['Einfahrtstor', 3.5], doppel: ['Doppelflügeltor', 3.0] };
export const CONN_N = { strom: 'Strom', wasser: 'Wasser', abwasser: 'Abwasser', telekom: 'Telekom' };
export const floorY = o => o.k === 'gaestehaus' ? .25 : .12;
export const isBuilding = o => KINDS[o.k]?.g === 'bau';

let n = 0;
const id = p => p + Date.now().toString(36) + (n++).toString(36);
export function newObject(k, x, z, extra = {}) {
  const K = KINDS[k];
  const o = { id: id('o'), k, name: K.n, x, z, w: K.w, d: K.d, rot: 0 };
  if (K.g === 'bau') Object.assign(o, { h: K.h, roof: K.roof, pitch: K.pitch, ridge: 'x', col: K.col, roofCol: K.roofCol, ...(K.floors ? { floors: K.floors } : {}) });
  if (K.g === 'wasser') Object.assign(o, { depth: K.depth, shape: K.shape });
  if (K.g === 'flaeche') o.mat = K.mat;
  if (K.g === 'pflanze') o.h = K.h;
  if (K.plant) { const p = PLANTS[extra.sp] || PLANTS.feldahorn; Object.assign(o, { sp: extra.sp in PLANTS ? extra.sp : 'feldahorn', name: p.de, w: p.b, d: p.b, h: p.h, y0: 0 }); }
  if (['garten', 'licht', 'bewaesserung', 'anbau'].includes(K.g)) o.h = K.h;
  if (K.g === 'licht') Object.assign(o, { circ: 'A', sw: 'daemmerung' });
  if (K.can) o.conn = Object.fromEntries(K.can.map(m => [m, K.conn.includes(m)]));
  return Object.assign(o, extra);
}
export function newFence(pts, t = 'doppelstab', extra = {}) { return { id: id('z'), t, h: t === 'hecke' ? 1.8 : 1.4, pts, closed: false, gates: [], ...extra }; }

/* ---------- Geometrie ---------- */
const RAD = Math.PI / 180;
// Ort im Objekt (relativ zur Mitte, lx nach rechts, lz nach hinten) → Lageplan
export function o2w(o, lx, lz) { const c = Math.cos(o.rot * RAD), s = Math.sin(o.rot * RAD); return [o.x + lx * c - lz * s, o.z + lx * s + lz * c]; }
export function w2o(o, X, Z) { const c = Math.cos(o.rot * RAD), s = Math.sin(o.rot * RAD), dx = X - o.x, dz = Z - o.z; return [dx * c + dz * s, -dx * s + dz * c]; }
export const corners = o => [[-o.w / 2, -o.d / 2], [o.w / 2, -o.d / 2], [o.w / 2, o.d / 2], [-o.w / 2, o.d / 2]].map(p => o2w(o, ...p));
export function aabb(o) { const c = corners(o), xs = c.map(p => p[0]), zs = c.map(p => p[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; }
export function inside(o, X, Z, pad = 0) {
  const [lx, lz] = w2o(o, X, Z);
  if (KINDS[o.k]?.g === 'pflanze' || (o.shape === 'oval')) return (lx / (o.w / 2 + pad)) ** 2 + (lz / (o.d / 2 + pad)) ** 2 <= 1;
  return Math.abs(lx) <= o.w / 2 + pad && Math.abs(lz) <= o.d / 2 + pad;
}
// Nächster Punkt auf dem Rand eines (gedrehten) Rechtecks und die Normale nach außen
export function edgePoint(o, X, Z) {
  let [lx, lz] = w2o(o, X, Z); const hw = o.w / 2, hd = o.d / 2;
  const cx = Math.max(-hw, Math.min(hw, lx)), cz = Math.max(-hd, Math.min(hd, lz));
  let px = cx, pz = cz, nx = 0, nz = 0;
  if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) { // Punkt liegt innen: zur nächsten Kante
    const dd = [hw - lx, lx + hw, hd - lz, lz + hd], i = dd.indexOf(Math.min(...dd));
    if (i === 0) { px = hw; nx = 1; } else if (i === 1) { px = -hw; nx = -1; } else if (i === 2) { pz = hd; nz = 1; } else { pz = -hd; nz = -1; }
  } else if (Math.abs(lx - cx) >= Math.abs(lz - cz)) nx = Math.sign(lx - cx); else nz = Math.sign(lz - cz);
  const [wx, wz] = o2w(o, px, pz), c = Math.cos(o.rot * RAD), s = Math.sin(o.rot * RAD);
  return { p: [wx, wz], n: [nx * c - nz * s, nx * s + nz * c], local: [px, pz], ln: [nx, nz] };
}
// Haus als Rechteck ohne Drehung
export const houseRect = h => ({ x: h.x + h.w / 2, z: h.z + h.d / 2, w: h.w, d: h.d, rot: 0 });

// Dachhöhe über einem Punkt (lx/lz ab linker vorderer Ecke). p: { w, d, roof, pitch, ridge, base, ov }
export function roofG(p, lx, lz) {
  if (p.field) { // beliebige Grundfläche: Traufvieleck und Höhenfeld
    const e = p.eaves; let c = false; for (let i = 0, j = e.length - 1; i < e.length; j = i++) if ((e[i][1] > lz) !== (e[j][1] > lz) && lx < (e[j][0] - e[i][0]) * (lz - e[i][1]) / (e[j][1] - e[i][1]) + e[i][0]) c = !c;
    return c ? p.base + p.field(lx, lz) : null;
  }
  const t = Math.tan(p.pitch * RAD), o = p.roof === 'flach' ? 0 : (p.ov ?? .5);
  if (lx < -o || lz < -o || lx > p.w + o || lz > p.d + o) return null;
  const v = p.ridge === 'x' ? lz : lx, Sp = p.ridge === 'x' ? p.d : p.w;
  if (p.roof === 'flach') return p.base + .3;
  if (p.roof === 'pult') return p.base + v * t;
  return p.base + (Sp / 2 - Math.abs(v - Sp / 2)) * t;
}
export function roofRise(p) { if (p.field) return p.rise; const t = Math.tan(p.pitch * RAD), Sp = p.ridge === 'x' ? p.d : p.w; return p.roof === 'sattel' ? Sp / 2 * t : p.roof === 'pult' ? Sp * t : .3; }
export const objRoof = o => ({ w: o.w, d: o.d, roof: o.roof, pitch: o.pitch, ridge: o.ridge || 'x', base: floorY(o) + o.h, ov: o.k === 'carport' ? .15 : .3 });

// Zaun: Segmente mit Länge und Toren; liefert Stücke [a, b, art] entlang jedes Segments
export function fenceSegs(f) {
  const P = f.pts, segs = [];
  for (let i = 0; i < P.length - (f.closed ? 0 : 1); i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue;
    const gates = (f.gates || []).filter(g => g.s === i).map(g => ({ ...g, a: Math.max(0, g.pos - g.w / 2), b: Math.min(L, g.pos + g.w / 2) })).sort((x, y) => x.a - y.a);
    const pieces = []; let x = 0;
    for (const g of gates) { if (g.a > x) pieces.push([x, g.a, 'zaun']); pieces.push([g.a, g.b, 'tor', g]); x = Math.max(x, g.b); }
    if (x < L) pieces.push([x, L, 'zaun']);
    segs.push({ i, a, b, L, dir: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], pieces });
  }
  return segs;
}
export const fenceLength = f => fenceSegs(f).reduce((s, g) => s + g.L, 0);
// Nächster Punkt auf einem Zaun
export function fenceHit(f, X, Z) {
  let best = null;
  for (const g of fenceSegs(f)) {
    const t = Math.max(0, Math.min(g.L, (X - g.a[0]) * g.dir[0] + (Z - g.a[1]) * g.dir[1]));
    const px = g.a[0] + g.dir[0] * t, pz = g.a[1] + g.dir[1] * t, dd = Math.hypot(X - px, Z - pz);
    if (!best || dd < best.d) best = { d: dd, s: g.i, pos: t, L: g.L };
  }
  return best;
}

/* ---------- Leitungen zu Nebengebäuden ---------- */
// Weg im Erdreich um das Haus herum (rechtwinklig). r: Haus als Rechteck mit Rand.
function crosses(r, a, b) {
  const [x0, z0, x1, z1] = r, minx = Math.min(a[0], b[0]), maxx = Math.max(a[0], b[0]), minz = Math.min(a[1], b[1]), maxz = Math.max(a[1], b[1]);
  return maxx > x0 && minx < x1 && maxz > z0 && minz < z1;
}
export function routeAround(h, S, T, pad = .8) {
  const r = [h.x - .2, h.z - .2, h.x + h.w + .2, h.z + h.d + .2];
  const tryPath = p => p.every((q, i) => !i || !crosses(r, p[i - 1], q)) ? p : null;
  const direct = tryPath([S, [T[0], S[1]], T]) || tryPath([S, [S[0], T[1]], T]);
  if (direct) return direct;
  const lanes = [h.x - pad, h.x + h.w + pad].sort((a, b) => Math.abs(a - S[0]) - Math.abs(b - S[0]));
  for (const lx of lanes) { const p = tryPath([S, [lx, S[1]], [lx, T[1]], T]); if (p) return p; }
  const fz = [h.z - pad, h.z + h.d + pad].sort((a, b) => Math.abs(a - S[1]) - Math.abs(b - S[1]));
  for (const lz of fz) for (const lx of lanes) { const p = tryPath([S, [S[0], lz], [lx, lz], [lx, T[1]], T]); if (p) return p; }
  return [S, T];
}
export const pathLen = p => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : s, 0);

/* ---------- Prüfungen ---------- */
// Abstand eines Punkts zur Grundstücksgrenze (positiv = innen)
const toBorder = (P, x, z) => Math.min(x, P.w - x, z, P.d - z);
export function siteChecks(S, fmt) {
  const out = [], P = S.plot, h = S.house, objs = S.objects || [];
  const blds = objs.filter(isBuilding), solid = objs.filter(o => (isBuilding(o) && !KINDS[o.k].nb) || KINDS[o.k]?.g === 'wasser');
  for (const o of objs) {
    if (KINDS[o.k]?.nb) continue;
    const c = corners(o), minB = Math.min(...c.map(p => toBorder(P, ...p)));
    if (minB < -.01) out.push(['warn', `„${o.name}“ ragt über die Grundstücksgrenze.`]);
    else if (isBuilding(o)) {
      const L = Math.max(o.w, o.d), K = KINDS[o.k];
      if (o.k === 'gaestehaus' || o.k === 'wohnhaus') { if (minB < 3) out.push(['warn', `„${o.name}“: nur ${fmt(minB)} m zur Grenze – Abstandsfläche nach Landesbauordnung meist mind. 3 m.`]); }
      else if (minB < 3) {
        if (L > 9 || o.h > 3) out.push(['warn', `„${o.name}“ steht ${fmt(minB)} m vor der Grenze, ist aber ${fmt(L)} m lang bzw. ${fmt(o.h)} m hoch. An der Grenze sind Garagen und Nebengebäude meist nur bis ca. 9 m Länge und 3 m Wandhöhe zulässig.`]);
        else out.push(['info', `„${o.name}“ (${K.n}) steht ${fmt(Math.max(0, minB))} m vor der Grenze – als Grenzbebauung meist zulässig (Landesbauordnung und Bebauungsplan prüfen).`]);
      }
    }
    if (o.k === 'teich' && o.depth > .6) out.push(['info', `„${o.name}“ ist ${fmt(o.depth)} m tief – bei Kindern auf dem Grundstück an Absicherung denken (Zaun, Gitter, flache Uferzone).`]);
  }
  const hr = houseRect(h);
  const ov = (a, b) => { const A = aabb(a), B = aabb(b); return A[0] < B[2] - .05 && B[0] < A[2] - .05 && A[1] < B[3] - .05 && B[1] < A[3] - .05; };
  for (let i = 0; i < solid.length; i++) {
    if (ov(solid[i], hr)) out.push(['warn', `„${solid[i].name}“ überschneidet sich mit dem Haus.`]);
    for (let j = i + 1; j < solid.length; j++) if (ov(solid[i], solid[j])) out.push(['warn', `„${solid[i].name}“ und „${solid[j].name}“ überschneiden sich.`]);
  }
  for (const f of S.fences || []) {
    if (f.h > 2 && f.t !== 'hecke') out.push(['info', `${FENCES[f.t].n} mit ${fmt(f.h)} m Höhe: Einfriedungen über ca. 2 m sind oft genehmigungspflichtig – Bebauungsplan und Landesrecht prüfen.`]);
    if (f.pts.some(p => toBorder(P, ...p) < -.05)) out.push(['warn', `Ein Zaun (${FENCES[f.t].n}) liegt außerhalb des Grundstücks.`]);
  }
  for (const r of S.rooms.filter(r => r.b)) {
    const o = objs.find(q => q.id === r.b); if (!o) continue;
    if (r.x < -.01 || r.z < -.01 || r.x + r.w > o.w + .01 || r.z + r.d > o.d + .01) out.push(['warn', `Raum „${r.name}“ liegt außerhalb von „${o.name}“.`]);
  }
  return out;
}

/* ---------- Mengen ---------- */
// Fläche eines Objekts: Oval, Vieleck (freie Gartenfläche) oder Rechteck
export const objArea = o => o.poly?.length > 2 ? Math.abs(o.poly.reduce((s, q, i) => { const r = o.poly[(i + 1) % o.poly.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2) : o.shape === 'oval' ? Math.PI * o.w * o.d / 4 : o.w * o.d;
export function quantities(S) {
  const P = S.plot, h = S.house, plot = P.w * P.d, rows = [];
  const objs = S.objects || [];
  const area = objArea;
  let built = h.w * h.d + (S.wings || []).reduce((s, q) => s + q.w * q.d, 0), sealed = 0;
  for (const o of objs) {
    const K = KINDS[o.k], A = area(o);
    if (K.nb) continue;
    if (K.g === 'bau') { built += o.k === 'carport' ? 0 : A; sealed += o.k === 'carport' ? A : 0; rows.push([o.name, K.n, `${fmtN(A)} m² Grundfläche`]); }
    else if (K.g === 'wasser') {
      const vol = o.k === 'teich' ? A * o.depth * .55 : A * o.depth;
      rows.push([o.name, K.n, `${fmtN(A)} m² · ca. ${fmtN(vol)} m³ Wasser`]);
      if (o.k === 'pool') sealed += A;
    } else if (K.g === 'flaeche') { const sf = SURFACES[o.mat]; rows.push([o.name, sf[0], `${fmtN(A)} m²`]); if (sf[2]) sealed += A; }
    else if (K.plant) { const p = PLANTS[o.sp]; rows.push([o.name, p.bot, `Endgröße ${fmtN(p.h)} × ${fmtN(p.b)} m · ${p.licht}${o.n > 1 ? ` · ${o.n} Stück` : ''}`]); }
    else if (K.g === 'licht') rows.push([o.name, K.n, `${K.lm} lm · Kreis ${o.circ || 'A'}`]);
    else if (K.g === 'garten' || K.g === 'bewaesserung' || K.g === 'anbau') rows.push([o.name, K.n, `${fmtN(o.w)} × ${fmtN(o.d)} m`]);
    else rows.push([o.name, K.n, `Krone ${fmtN(o.w)} m, Höhe ${fmtN(o.h)} m`]);
  }
  for (const f of S.fences || []) {
    const L = fenceLength(f), gl = (f.gates || []).reduce((s, g) => s + g.w, 0), F = FENCES[f.t];
    const posts = f.t === 'hecke' ? `ca. ${Math.ceil((L - gl) * 3)} Pflanzen` : f.t === 'mauer' || f.t === 'gabione' ? `${fmtN((L - gl) * f.h)} m² Ansichtsfläche` : `ca. ${Math.ceil((L - gl) / 2.5) + fenceSegs(f).length + 1} Pfosten`;
    rows.push([F.n, `${fmtN(f.h)} m hoch`, `${fmtN(L - gl)} m Zaun, ${f.gates?.length || 0} Tor(e), ${posts}`]);
  }
  return { rows, built, sealed: built + sealed, plot, grz: built / plot, grz2: (built + sealed) / plot };
}
const fmtN = v => Number(v).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: v < 10 ? 1 : 0 });

/* ---------- Schnitt ---------- */
// Schnittintervall eines gedrehten Rechtecks mit der Ebene (x = s oder z = s); liefert [u0, u1] oder null
export function cutInterval(o, axis, s) {
  if (o.shape === 'oval' || KINDS[o.k]?.g === 'pflanze') {
    // Ellipse: numerisch über Abtastung
    const us = []; const [x0, z0, x1, z1] = aabb(o);
    const [a, b] = axis === 'x' ? [z0, z1] : [x0, x1];
    for (let i = 0; i <= 80; i++) { const u = a + (b - a) * i / 80, [X, Z] = axis === 'x' ? [s, u] : [u, s]; if (inside(o, X, Z)) us.push(u); }
    return us.length ? [Math.min(...us), Math.max(...us)] : null;
  }
  const c = corners(o), us = [];
  for (let i = 0; i < 4; i++) {
    const p = c[i], q = c[(i + 1) % 4], vp = axis === 'x' ? p[0] : p[1], vq = axis === 'x' ? q[0] : q[1];
    if ((vp - s) * (vq - s) <= 0 && vp !== vq) { const t = (s - vp) / (vq - vp); us.push(axis === 'x' ? p[1] + (q[1] - p[1]) * t : p[0] + (q[0] - p[0]) * t); }
  }
  return us.length >= 2 ? [Math.min(...us), Math.max(...us)] : null;
}
// Teichtiefe an einem Punkt (gestuft: Sumpfzone, Flachwasser, Tiefzone)
export function pondDepth(o, X, Z) {
  const [lx, lz] = w2o(o, X, Z), r = o.shape === 'oval' ? Math.hypot(lx / (o.w / 2), lz / (o.d / 2)) : Math.max(Math.abs(lx) / (o.w / 2), Math.abs(lz) / (o.d / 2));
  if (r > 1) return null;
  if (o.k === 'pool') return o.depth;
  if (o.zones === false) return Math.max(.05, o.depth * Math.sqrt(Math.max(0, 1 - r * r)));
  return r > .78 ? Math.min(.2, o.depth) : r > .5 ? Math.min(.5, o.depth) : o.depth;
}
