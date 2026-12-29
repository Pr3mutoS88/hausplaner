/* ---------- Außenanlagen in 3D ---------- */
const RAD = Math.PI / 180;
function gbox(g, w, h, d, c, x, y, z, m) { const o = new THREE.Mesh(boxG, m || mat(c)); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
const placed = (o, ud) => { const g = new THREE.Group(); g.position.set(o.x, tY(o.x, o.z), o.z); g.rotation.y = -o.rot * RAD; return add(g, ud); };
let objPick = [];
function buildBuilding(o, cut) {
  const K = KINDS[o.k], fo = floorY(o), H0 = o.h, t = K.rooms ? .3 : .18, w = o.w, d = o.d, ud = { obj: o.id, f: 0 };
  const nf = o.floors || 1, selB = curBld() === o, bf = selB ? clamp(ui.f || 0, 0, nf - 1) : 0;
  const g = placed(o, ud), gr = placed(o, { roof: 1, obj: o.id });
  gbox(g, w + .1, fo, d + .1, '#a3a29d', 0, fo / 2, 0);
  if (K.open) {
    const xs = [-w / 2 + .1, w / 2 - .1], zs = d > 4 ? [-d / 2 + .1, 0, d / 2 - .1] : [-d / 2 + .1, d / 2 - .1];
    xs.forEach(x => zs.forEach(z => gbox(g, .12, H0, .12, o.col, x, fo + H0 / 2, z)));
    gbox(gr, w + .3, .16, d + .3, o.roofCol, 0, fo + H0 + .08, 0);
  } else {
    const Hw = cut ? (nf > 1 && selB ? Math.min(H0, bf * BFH + Math.min(BFH, ui.cut)) : ui.f === 0 ? Math.min(H0, ui.cut) : H0) : H0, wc = mat(o.col);
    for (let k = 1; k < nf; k++) if (!cut || k <= bf) gbox(g, w - 2 * t, .2, d - 2 * t, '#d9d4cc', 0, fo + k * BFH - .1, 0);
    gbox(g, w, Hw, t, o.col, 0, fo + Hw / 2, -d / 2 + t / 2, wc); gbox(g, w, Hw, t, o.col, 0, fo + Hw / 2, d / 2 - t / 2, wc);
    gbox(g, t, Hw, d - 2 * t, o.col, -w / 2 + t / 2, fo + Hw / 2, 0, wc); gbox(g, t, Hw, d - 2 * t, o.col, w / 2 - t / 2, fo + Hw / 2, 0, wc);
    const front = -d / 2 - .02, glass = mat('#9cc3dc', { transparent: true, opacity: .55, roughness: .1 });
    if (K.door === 'tor') gbox(g, Math.min(w - .5, 2.5), Math.min(2.1, H0 - .2), .05, '#c9ced3', 0, fo + Math.min(2.1, H0 - .2) / 2, front);
    if (K.door === 'tor2') [-1, 1].forEach(sx => gbox(g, Math.min(w / 2 - .4, 2.5), Math.min(2.1, H0 - .2), .05, '#c9ced3', sx * w / 4, fo + 1.05, front));
    if (K.door === 'tuer') gbox(g, Math.min(1, w - .4), Math.min(2, H0 - .1), .05, '#5b4636', w > 3 ? -w / 4 : 0, fo + Math.min(2, H0 - .1) / 2, front);
    if (K.win) {
      const nw = Math.max(1, Math.floor(w / 2.6)), rows = nf > 1 ? nf : Math.max(1, Math.floor((H0 + .3) / 2.7));
      for (let k = 0; k < rows; k++) { const y = fo + k * (nf > 1 ? BFH : 2.7) + 1.45; if (y + .55 > fo + Hw + .01) continue;
        for (let i = 0; i < nw; i++) gbox(g, 1, 1.1, .05, '', -w / 2 + (i + .5) * w / nw, y, d / 2 + .02, glass);
        if (w > 3 && (k > 0 || K.door !== 'tuer' || w > 5)) gbox(g, .9, 1.1, .05, '', w / 4, y, front, glass);
        if (d > 3) [-1, 1].forEach(sx => gbox(g, .05, 1.1, .9, '', sx * (w / 2 + .02), y, 0, glass)); }
    }
    const rg = roofGroup(objRoof(o), o.col, o.roofCol, t); rg.position.set(-w / 2, 0, -d / 2); gr.add(rg);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
  // Räume im Nebengebäude
  const FO = fo;
  S.rooms.filter(q => q.b === o.id && (nf < 2 || (q.f || 0) === bf || !cut)).forEach(q => {
    const on = ui.sel === q.id, ty = TYPES[q.type] || TYPES.wohnen, lx = q.x - w / 2 + q.w / 2, lz = q.z - d / 2 + q.d / 2, fo = FO + (q.f || 0) * BFH;
    const tile = gbox(g, Math.max(.05, q.w - .02), .03, Math.max(.05, q.d - .02), on ? '#ffb28f' : ty[1], lx, fo + .015, lz); tile.userData = { room: q.id }; pickables.push(tile);
    const Hi = nf > 1 ? (cut ? Math.min(BFH, ui.cut) : BFH - .2) : cut && ui.f === 0 ? Math.min(H0, ui.cut) : H0, wcol = on ? '#ff5a1f' : '#f3f1ed', e = .05;
    [[q.x, q.z, q.x + q.w, q.z], [q.x, q.z + q.d, q.x + q.w, q.z + q.d], [q.x, q.z, q.x, q.z + q.d], [q.x + q.w, q.z, q.x + q.w, q.z + q.d]].forEach(([a, b, c2, d2]) => {
      const hor = b === d2; if (hor && (b < e || b > d - e)) return; if (!hor && (a < e || a > w - e)) return;
      for (const [p0, q0, door] of splitSeg(hor ? a : b, hor ? c2 : d2, doorCuts(q.f || 0, o.id, hor, hor ? b : a, hor ? a : b, hor ? c2 : d2))) { const y0 = door ? 2.01 : 0, hh = Hi - y0; if (hh <= .01 || q0 - p0 < .01) continue; if (hor) gbox(g, q0 - p0, hh, TI, wcol, (p0 + q0) / 2 - w / 2, fo + y0 + hh / 2, b - d / 2); else gbox(g, TI, hh, q0 - p0, wcol, a - w / 2, fo + y0 + hh / 2, (p0 + q0) / 2 - d / 2); }
    });
    const [X, Z] = o2w(o, lx, lz);
    label([q.name, fmt(q.w * q.d, 1) + ' m²'], [X, fo + .1, Z], 'room', { kind: 'room', f: q.f || 0 });
  });
}
function buildWater(o) {
  const g = placed(o, { obj: o.id, water: 1 }), w = o.w, d = o.d, D = o.depth, pool = o.k === 'pool';
  const water = new THREE.MeshStandardMaterial({ color: pool ? '#3fa9d6' : '#3f7fa6', transparent: true, opacity: .82, roughness: .12 });
  if (o.shape === 'oval') {
    const top = new THREE.Mesh(new THREE.CircleGeometry(1, 48), water); top.rotation.x = -Math.PI / 2; top.scale.set(w / 2, d / 2, 1); top.position.y = .03; top.userData = { ownMat: 1 }; g.add(top);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#2b3a33')); bowl.scale.set(w / 2, D, d / 2); g.add(bowl);
    const rim = new THREE.Mesh(new THREE.RingGeometry(.94, 1.1, 48), mat('#9c978d')); rim.rotation.x = -Math.PI / 2; rim.scale.set(w / 2, d / 2, 1); rim.position.y = .045; g.add(rim);
  } else {
    const wt = mat(pool ? '#a9dcec' : '#2b3a33');
    gbox(g, w, .1, d, '', 0, -D - .05, 0, wt); [[w, d / 2], [w, -d / 2]].forEach(([L, z]) => gbox(g, L, D, .1, '', 0, -D / 2, z, wt)); [[-w / 2], [w / 2]].forEach(([x]) => gbox(g, .1, D, d, '', x, -D / 2, 0, wt));
    const top = gbox(g, w - .1, .02, d - .1, '', 0, pool ? -.12 : .02, 0, water); top.userData = { ownMat: 1 };
    const cp = pool ? '#eeeae2' : '#9c978d'; gbox(g, w + .6, .06, .3, cp, 0, .03, -d / 2 - .15); gbox(g, w + .6, .06, .3, cp, 0, .03, d / 2 + .15); gbox(g, .3, .06, d, cp, -w / 2 - .15, .03, 0); gbox(g, .3, .06, d, cp, w / 2 + .15, .03, 0);
  }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function buildSurface(o) {
  const g = placed(o, { obj: o.id, flat: 1 }), sf = SURFACES[o.mat] || SURFACES.pflaster;
  gbox(g, o.w, .06, o.d, sf[1], 0, .03, 0);
  if (o.mat === 'holz') for (let x = -o.w / 2 + .3; x < o.w / 2; x += .6) gbox(g, .02, .065, o.d, '#8e6743', x, .031, 0);
  if (o.mat === 'beet') { let sd = [...o.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0) >>> 0, 7); const rnd = () => (sd = (sd * 1103515245 + 12345) >>> 0) / 4294967296;
    const nB = Math.max(2, Math.round(o.w * o.d / 1.2)); for (let i = 0; i < nB; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.28 + rnd() * .15, 0), mat(rnd() > .5 ? '#5f8f45' : '#7aa457', { flatShading: true })); b.position.set((rnd() - .5) * (o.w - .4), .3, (rnd() - .5) * (o.d - .4)); g.add(b); } }
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function buildTree(o) {
  const g = placed(o, { obj: o.id, tree: 1 }), trunk = o.h * .45;
  gbox(g, .28, trunk, .28, '#6b4a2f', 0, trunk / 2, 0);
  const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat('#5d8a45', { flatShading: true })); cr.scale.set(o.w / 2, Math.max(1, (o.h - trunk) / 2 + .3), o.d / 2); cr.position.y = trunk + Math.max(1, (o.h - trunk) / 2); cr.castShadow = true; g.add(cr);
  g.traverse(m => { if (m.isMesh) objPick.push(m); });
}
function buildFence(f) {
  const F = FENCES[f.t], m = mat(F.col, F.op < 1 ? { transparent: true, opacity: F.op } : {}), post = mat('#3a3f44');
  for (const sg of fenceSegs(f)) {
    const g = new THREE.Group(); g.position.set(sg.a[0], tY(sg.a[0], sg.a[1]), sg.a[1]); g.rotation.y = -Math.atan2(sg.dir[1], sg.dir[0]); add(g, { fence: f.id });
    for (const [a, b, kind, gate] of sg.pieces) {
      const L = b - a, mid = (a + b) / 2;
      if (kind === 'zaun') {
        gbox(g, L, f.h, F.t, '', mid, f.h / 2, 0, m);
        if (['doppelstab', 'holz', 'maschendraht'].includes(f.t)) for (let x = a; x <= b + .01; x += Math.max(.5, L / Math.ceil(L / 2.5))) gbox(g, .06, f.h + .06, .06, '', x, (f.h + .06) / 2, 0, post);
      } else {
        const gh = Math.min(f.h, 1.8); gbox(g, L - .08, gh, .05, '#3b4650', mid, gh / 2 + .03, 0);
        [a, b].forEach(x => gbox(g, .12, Math.max(gh, 1.2) + .1, .12, '', x, (Math.max(gh, 1.2) + .1) / 2, 0, post));
      }
    }
    g.traverse(o => { if (o.isMesh) { o.userData.fence = f.id; objPick.push(o); } });
  }
}
function buildSite() {
  objPick = []; nightLights = []; const cut = isCut();
  for (const o of S.objects) {
    const K = KINDS[o.k], G = K.g;
    if (G === 'bau') buildBuilding(o, cut); else if (G === 'wasser') { buildWater(o); buildPondExtra(o); } else if (G === 'flaeche') { if (o.poly) buildPolySurface(o); else buildSurface(o); }
    else if (K.plant) buildPlant(o); else if (G === 'anbau') buildAnbau(o); else if (G === 'garten') buildGardenEl(o); else if (G === 'bewaesserung') buildIrrigation(o); else if (G === 'licht') buildLight(o); else buildTree(o);
    if (K.plant || G === 'licht' || G === 'bewaesserung' || G === 'anbau' || (G === 'garten' && !['pergola', 'spielturm', 'hochbeet'].includes(o.k))) continue; // kleine Dinge ohne Schild
    const top = G === 'bau' ? floorY(o) + o.h + .6 : G === 'pflanze' ? o.h + .3 : G === 'garten' ? o.h + .4 : .5;
    label(o.name, [o.x, top, o.z], '', { kind: 'obj' }, '#ff6a2b');
  }
  for (const f of S.fences) buildFence(f);
  // Auswahl hervorheben
  const so = S.objects.find(o => o.id === ui.selObj), sf = S.fences.find(f => f.id === ui.selObj);
  const lineAt = (pts, y) => add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], y, p[1]))), new THREE.LineBasicMaterial({ color: '#ff5a1f', depthTest: false })), { selx: 1 });
  if (so) { const c = corners(so); lineAt([...c, c[0]], .15).renderOrder = 5; }
  if (sf) { lineAt(sf.closed ? [...sf.pts, sf.pts[0]] : sf.pts, .15).renderOrder = 5; sf.pts.forEach(p => { const mk = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: '#ff5a1f' })); mk.position.set(p[0], .2, p[1]); mk.scale.setScalar(.22); add(mk, { selx: 1 }); }); }
}
