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
      if (!tradeItem(it.k)) continue;
      const L = LIB[it.k], pl = F.place(stPl, it.x, it.z, 0, it.rot * RAD); let el;
      if (L.g === 'elektro') { const [cls, pt] = IFC_EL.elektro(it), y = L.y === 'decke' ? fh - SL - .05 : L.y; el = F.el(cls, it.name, pl, F.shape([F.boxSolid(L.y === 'decke' ? .2 : .08, L.y === 'decke' ? .2 : .025, L.y === 'decke' ? .04 : .08, 0, 0, y)]), `$,${pt}`, st); }
      else if (it.k === 'innentuer') continue;
      else if (L.stair) { const s2 = stairSteps(it, fh); el = F.el('IFCSTAIR', it.name, pl, F.shape(s2.steps.map(sp => F.polySolid(sp.poly, s2.wendel ? .05 : sp.y, [0, 0, s2.wendel ? sp.y - .05 : 0])) ), `$,${{ treppe: '.STRAIGHT_RUN_STAIR.', treppe_l: '.QUARTER_TURN_STAIR.', treppe_u: '.HALF_TURN_STAIR.', wendel: '.SPIRAL_STAIR.' }[it.k]}`, st); F.pset([el], 'Pset_StairCommon', { NumberOfRiser: s2.n, RiserHeight: s2.h, TreadLength: s2.gAct }); }
      else { const [cls, pt] = IFC_EL.moebel(it); el = F.el(cls, it.name, pl, F.shape([F.boxSolid(it.w, it.d, L.h || .8)]), `$,${pt}`, st); }
    }
  };
  // Haupthaus
  const bPl = F.place(sitePl, h.x, h.z, 0), bld = F.el('IFCBUILDING', S.name || 'Wohnhaus', bPl, null, '$,.ELEMENT.,$,$,$'); bldIds.push(bld);
  const storeys = [];
  for (const f of FL()) {
    const stPl = F.place(bPl, 0, 0, fy(f)), st = F.el('IFCBUILDINGSTOREY', fname(f), stPl, null, `$,.ELEMENT.,${real(fy(f))}`); storeys.push(st);
    const hw = fH(f) - SL, opsOf = side => openings(side, f).map(o => ({ u: (o.a + o.b) / 2, w: o.b - o.a, h: o.y1 - o.y0, sill: o.y0, door: !!o.door || o.k === 'terrasse', name: o.k ? OPKINDS[o.k].n : o.door ? 'Haustür' : 'Fenster' }));
    const rs = HR().filter(r => r.f === f);
    if (isFree()) {
      for (const w of wallsOf(f)) { const P = wallPath(w), ops = wallOps(w), ext = w.k === 'aussen', nm = WALLK[w.k].n; let acc = 0;
        const inner = P.length === 2 ? innerDoors(w) : [];
        for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = V2.dist(a, b);
          const os = [...ops, ...inner].filter(o => o.pos - acc >= o.w / 2 - .01 && o.pos - acc <= L - o.w / 2 + .01).map(o => ({ u: o.pos - acc, w: o.w, h: o.h, sill: o.sill, door: !!OPKINDS[o.k]?.door || o.k === 'terrasse' || o.inner, name: o.inner ? 'Innentür' : OPKINDS[o.k]?.n || 'Fenster' }));
          wall(st, stPl, nm, a[0], a[1], b[0], b[1], w.t, hw, os, ext); acc += L; } }
      const fpA = footprint(f), fpB = footprint(f, .1);
      if (fpA) F.el('IFCSLAB', 'Decke über ' + fname(f), F.place(stPl), F.shape([F.polySolid(fpA, SL, [0, 0, fH(f) - SL])]), '$,.FLOOR.', st);
      if (f === FL()[0] && fpB) F.el('IFCSLAB', 'Bodenplatte', F.place(stPl), F.shape([F.polySolid(fpB, .25, [0, 0, -.25])]), '$,.BASESLAB.', st);
      const spaces = rs.map(r => { const poly = r.poly || [[r.x, r.z], [r.x + r.w, r.z], [r.x + r.w, r.z + r.d], [r.x, r.z + r.d]], sp2 = F.el('IFCSPACE', r.name, F.place(stPl), F.shape([F.polySolid(poly, hw)]), `${ifcStr(TYPES[r.type][0])},.ELEMENT.,.INTERNAL.,$`); F.pset([sp2], 'Pset_SpaceCommon', { Raumtyp: TYPES[r.type][0], NetFloorArea: Math.round(roomArea(r) * 100) / 100 }); return sp2; });
      F.agg(st, spaces); putItems(st, stPl, S.items.filter(i => !i.b && i.f === f), fH(f)); continue;
    }
    wall(st, stPl, 'Außenwand vorn', 0, T / 2, h.w, T / 2, T, hw, opsOf('front'), 1);
    wall(st, stPl, 'Außenwand hinten', 0, h.d - T / 2, h.w, h.d - T / 2, T, hw, opsOf('back'), 1);
    wall(st, stPl, 'Außenwand links', T / 2, 0, T / 2, h.d, T, hw, opsOf('left'), 1);
    wall(st, stPl, 'Außenwand rechts', h.w - T / 2, 0, h.w - T / 2, h.d, T, hw, opsOf('right'), 1);
    const doors = S.items.filter(i => i.k === 'innentuer' && !i.b && i.f === f);
    for (const s2 of innerWalls(rs, h.w, h.d)) {
      const ops = doors.filter(d => (Math.abs(d.rot) % 180 < 1) === !!s2.hor && Math.abs((s2.hor ? d.z : d.x) - s2.c) < .15 && (s2.hor ? d.x : d.z) > s2.a && (s2.hor ? d.x : d.z) < s2.b).map(d => ({ u: (s2.hor ? d.x : d.z) - s2.a, w: d.w, h: 2.01, sill: 0, door: 1, name: d.name }));
      if (s2.hor) wall(st, stPl, 'Innenwand', s2.a, s2.c, s2.b, s2.c, TI, hw, ops, 0); else wall(st, stPl, 'Innenwand', s2.c, s2.a, s2.c, s2.b, TI, hw, ops, 0);
    }
    const slab = F.el('IFCSLAB', 'Decke über ' + fname(f), F.place(stPl), F.shape([F.boxSolid(h.w, h.d, SL, h.w / 2, h.d / 2, fH(f) - SL)]), '$,.FLOOR.', st);
    void slab;
    if (f === FL()[0]) F.el('IFCSLAB', 'Bodenplatte', F.place(stPl), F.shape([F.boxSolid(h.w + .2, h.d + .2, .25, h.w / 2, h.d / 2, -.25)]), '$,.BASESLAB.', st);
    const spaces = rs.map(r => { const sp2 = F.el('IFCSPACE', r.name, F.place(stPl, r.x, r.z, 0), F.shape([F.boxSolid(r.w, r.d, hw, r.w / 2, r.d / 2)]), `${ifcStr(TYPES[r.type][0])},.ELEMENT.,.INTERNAL.,$`); F.pset([sp2], 'Pset_SpaceCommon', { Raumtyp: TYPES[r.type][0], NetFloorArea: Math.round(roomArea(r) * 100) / 100 }); return sp2; });
    F.agg(st, spaces);
    putItems(st, stPl, S.items.filter(i => !i.b && i.f === f), fH(f));
  }
  for (const q of S.wings) { const [a, b, c2, d2] = wingRect(q); FL().filter(f => wingOnFloor(q, f)).forEach(f => { const st = storeys[FL().indexOf(f)], stPl = F.place(bPl, 0, 0, fy(f)), hw = fH(f) - SL;
    if (q.side !== 'back') wall(st, stPl, q.name + ' vorn', a, b + T / 2, c2, b + T / 2, T, hw, [], 1); if (q.side !== 'front') wall(st, stPl, q.name + ' hinten', a, d2 - T / 2, c2, d2 - T / 2, T, hw, [], 1);
    if (q.side !== 'right') wall(st, stPl, q.name + ' links', a + T / 2, b, a + T / 2, d2, T, hw, [], 1); if (q.side !== 'left') wall(st, stPl, q.name + ' rechts', c2 - T / 2, b, c2 - T / 2, d2, T, hw, [], 1);
    F.el('IFCSLAB', 'Decke ' + q.name, F.place(stPl), F.shape([F.boxSolid(c2 - a, d2 - b, SL, (a + c2) / 2, (b + d2) / 2, fH(f) - SL)]), '$,.FLOOR.', st); });
    F.el('IFCROOF', 'Dach ' + q.name, F.place(bPl, 0, 0, fy(q.floors - 1) + fH(q.floors - 1)), F.shape([F.boxSolid(c2 - a, d2 - b, .3, (a + c2) / 2, (b + d2) / 2)]), `$,${q.roof === 'flach' ? '.FLAT_ROOF.' : q.roof === 'pult' ? '.SHED_ROOF.' : '.GABLE_ROOF.'}`, storeys[FL().indexOf(q.floors - 1)]); }
  F.agg(bld, storeys);
  // Dach
  const top = storeys[storeys.length - 1], topPl = F.place(bPl, 0, 0, hTop()), p = houseRoof(), t = Math.tan(p.pitch * RAD);
  if (p.field) { const R = fieldRoof(), g = roofMesh(R.eaves, R.f, 0), a = g.attributes.position.array, pts = [], idx = new Map(), tris = [];
    for (let i = 0; i < a.length; i += 9) { const tri = [0, 1, 2].map(j => { const x = a[i + j * 3], y = a[i + j * 3 + 1], z = a[i + j * 3 + 2], k = `${x.toFixed(4)},${z.toFixed(4)}`; if (!idx.has(k)) { idx.set(k, pts.length); pts.push([x, z, y]); } return idx.get(k); }); if (new Set(tri).size === 3) tris.push(tri); }
    F.el('IFCROOF', ROOFS.find(q => q[0] === p.roof)?.[1] || 'Dach', topPl, F.shape([F.triSet(pts, tris)], 'Tessellation'), `$,${{ walm: '.HIP_ROOF.', zelt: '.PAVILION_ROOF.', mansard: '.MANSARD_ROOF.', sattel: '.GABLE_ROOF.', pult: '.SHED_ROOF.', flach: '.FLAT_ROOF.' }[p.roof] || '.NOTDEFINED.'}`, top); }
  else if (p.roof === 'flach') F.el('IFCROOF', 'Flachdach', topPl, F.shape([F.boxSolid(h.w, h.d, .3, h.w / 2, h.d / 2)]), '$,.FLAT_ROOF.', top);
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
  for (const it of mdl.items.filter(i => i.hk)) { const [w2, hh, d2] = it.size; F.el('IFCSPACEHEATER', it.lab, F.place(sitePl, it.pos[0], it.pos[2], it.pos[1] - hh / 2), F.shape([F.boxSolid(w2, d2, hh)]), '$,.RADIATOR.', site); }
  for (const ch of mdl.chs || []) { const w2 = ch.thin ? .2 : .45; F.el('IFCCHIMNEY', ch.name, F.place(sitePl, ch.x, ch.z, ch.y0), F.shape([F.boxSolid(w2, w2, ch.top - ch.y0)]), '$,.NOTDEFINED.', site); }
  // Leitungen und Bestand
  const xyz = p2 => [p2[0], p2[2], p2[1]], byM = {};
  for (const rt of mdl.rts) {
    if (rt.pts.length < 2 || !ui.layers[rt.m]) continue; const M = MED[rt.m], r = rt.r || (rt.fbh ? .01 : M.r), cable = rt.m === 'strom' || rt.m === 'telekom';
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

