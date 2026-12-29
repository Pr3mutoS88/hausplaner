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
