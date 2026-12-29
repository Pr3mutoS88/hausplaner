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

