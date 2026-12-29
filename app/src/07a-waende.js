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
