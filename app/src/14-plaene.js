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

