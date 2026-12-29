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
