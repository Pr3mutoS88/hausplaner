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

