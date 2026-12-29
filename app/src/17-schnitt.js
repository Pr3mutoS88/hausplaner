/* ---------- Schnitt (SVG) ---------- */
function secRange() { const P = S.plot; return ui.axis === 'x' ? [-2, P.w + 2] : [STREET0, P.d + 2]; }
function syncSecCtl() { const [a, b] = secRange(), s = secS(), r = $('#secS'); r.min = a; r.max = b; r.value = s; $('#secVal').textContent = (ui.axis === 'x' ? 'x = ' : 'z = ') + fmt(s) + ' m'; $('#axis').value = ui.axis; $('#secDetail').checked = ui.detail; }
$('#axis').onchange = e => { ui.axis = e.target.value; ui.s = null; refresh2D(); secFrame(); applyVis(); if (ui.mode === 'schnitt') setMode('schnitt'); saveUi(); };
$('#secS').oninput = e => { ui.s = +e.target.value; $('#secVal').textContent = (ui.axis === 'x' ? 'x = ' : 'z = ') + fmt(ui.s) + ' m'; drawSection(); secFrame(); applyVis(); saveUi(); };
$('#secHA').onclick = () => { ui.s = null; refresh2D(); secFrame(); applyVis(); saveUi(); };
$('#secDetail').onchange = e => { ui.detail = e.target.checked; drawSection(); saveUi(); };
$('#secSvg').onclick = exportSvg;

let secMeta = null;
function drawSection() {
  if (!model) return;
  const svg = $('#sec'), Wd = Math.max(320, svg.parentElement.clientWidth), h = H(), c = C(), ax = ui.axis, s = secS(), fl = FL(), P = S.plot;
  const U = p => ax === 'x' ? p[2] : p[0], V = p => ax === 'x' ? p[0] : p[2];
  let u0, u1; if (ax === 'x') { u0 = -9.5; u1 = ui.detail ? h.z + h.d + 5 : P.d + 3; } else { u0 = ui.detail ? h.x - 4 : -2; u1 = ui.detail ? h.x + h.w + 5 : P.w + 4; }
  const yT = hTop() + roofMax() + 1.2, yB = -4.3, k = Wd / (u1 - u0), Ht = (yT - yB) * k;
  const X = u => (u - u0) * k, Y = y => (yT - y) * k, o = [], L = [];
  svg.setAttribute('viewBox', `0 0 ${Wd} ${Ht}`); svg.setAttribute('width', Wd); svg.setAttribute('height', Ht);
  // Alles, was gezeichnet wird, wird zusätzlich in Metern für DXF und PDF aufgezeichnet
  const rec = []; secMeta = { rec, u0, u1, yT, yB, k, ax, s, title: (ax === 'x' ? 'Schnitt A–A' : 'Schnitt B–B') + ` (${ax} = ${fmt(s)} m)` };
  const medOf = col => Object.keys(MED).find(m => MED[m].c === col);
  const layerOf = (col, def) => medOf(col) ? (def === 'TECHNIK' ? 'TECHNIK' : medLayer(medOf(col))) : def;
  const rect = (a, b, y0, y1, fill, st = '', Lr) => {
    o.push(`<rect x="${X(Math.min(a, b))}" y="${Y(Math.max(y0, y1))}" width="${Math.abs(b - a) * k}" height="${Math.abs(y1 - y0) * k}" fill="${fill}" ${st}/>`);
    if (Lr === null || /^(#ffffff|#f7fafc|url\(#pS\))$/.test(fill)) return;
    rec.push({ L: Lr || layerOf(fill, /^(#3d4248|#a9a49a|#8a857c)$/.test(fill) ? 'STRASSE' : 'SCHNITT'), t: 'pl', c: 1, p: [[a, y0], [b, y0], [b, y1], [a, y1]] });
  };
  const line = (a, y0, b, y1, col, w = 1, da = '', Lr) => { o.push(`<line x1="${X(a)}" y1="${Y(y0)}" x2="${X(b)}" y2="${Y(y1)}" stroke="${col}" stroke-width="${w}" ${da ? `stroke-dasharray="${da}"` : ''} stroke-linecap="round"/>`); rec.push({ L: Lr || layerOf(col, 'SCHNITT'), t: 'pl', p: [[a, y0], [b, y1]] }); };
  const o_push = (svgStr, prim) => { o.push(svgStr); if (prim) rec.push(prim); };
  const o_poly = (pts, col) => { o.push(`<polyline points="${pts.map(p => X(p[0]) + ',' + Y(p[1] + .1)).join(' ')}" fill="none" stroke="${esc(col)}" stroke-width="${Math.max(3, .2 * k)}"/>`); rec.push({ L: 'SCHNITT', t: 'pl', p: pts.map(p => [p[0], p[1] + .1]) }); };
  const txt = (x, y, t, sz = 13, col = '#13202c', anc = 'start', wt = 400) => { o.push(`<text x="${x}" y="${y}" font-size="${sz}" fill="${col}" text-anchor="${anc}" font-weight="${wt}" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(t)}</text>`); rec.push({ L: 'TEXT', t: 'tx', x: x / k + u0, y: yT - y / k, s: t, h: Math.min(.35, sz * .8 / k), a: anc === 'middle' ? 'c' : 'l' }); };
  o.push(`<defs><pattern id="pS" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#d9c3a5"/><line x1="0" y1="0" x2="0" y2="10" stroke="#b89a76" stroke-width="1.4"/></pattern>
  <pattern id="pC" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#c8c8c3"/><line x1="0" y1="0" x2="0" y2="7" stroke="#8d8d88" stroke-width="1"/></pattern>
  <pattern id="pM" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="8" height="8" fill="#f0d2b2"/><line x1="0" y1="0" x2="0" y2="8" stroke="#d29e72" stroke-width="1"/></pattern></defs>`);
  o.push(`<style>.fl{stroke-dasharray:5 11;stroke-linecap:round;animation:fl 1s linear infinite}@keyframes fl{to{stroke-dashoffset:-16}}@media (prefers-reduced-motion:reduce){.fl{animation:none}}</style>`);
  o.push(`<rect width="${Wd}" height="${Ht}" fill="#f7fafc"/>`);
  rect(u0, u1, 0, yB, 'url(#pS)');
  if (ax === 'x') {
    rect(u0, -2.5, 0, -.35, '#3d4248'); rect(-2.5, 0, 0, -.25, '#a9a49a'); rect(-2.6, -2.45, .12, -.3, '#8a857c'); txt(X((u0 - 2.5) / 2), Y(.2) - 4, 'Straße', 13, '#13202c', 'middle', 600); txt(X(-1.25), Y(.2) - 22, 'Gehweg', 13, '#13202c', 'middle', 600);
    line(0, .6, 0, -.2, '#13202c', 1.2, '5 4'); txt(X(0) + 4, Y(.6), 'Grundstücksgrenze', 13);
  } else if (s < 0) rect(u0, u1, 0, -.35, s < -2.5 ? '#3d4248' : '#a9a49a');
  const hv0 = ax === 'x' ? h.x : h.z, hvl = ax === 'x' ? h.w : h.d, hu0 = ax === 'x' ? h.z : h.x, hu1 = hu0 + (ax === 'x' ? h.d : h.w), inside = s >= hv0 && s <= hv0 + hvl;
  if (inside) {
    const yb = fy(fl[0]) - .25; rect(hu0, hu1, yb, hTop(), '#ffffff');
    const lx = u => ax === 'x' ? s - h.x : u - h.x, lz = u => ax === 'x' ? u - h.z : s - h.z, pts = [];
    for (let i = 0; i <= 80; i++) { const u = hu0 - OV + (hu1 - hu0 + 2 * OV) * i / 80, y = roofY(lx(u), lz(u)); if (y != null && (h.roof !== 'flach' || (u >= hu0 && u <= hu1))) pts.push([u, y]); }
    if (h.roof !== 'flach') {
      o.push(`<polygon points="${[[hu0, hTop()], ...pts.filter(p => p[0] >= hu0 && p[0] <= hu1), [hu1, hTop()]].map(p => X(p[0]) + ',' + Y(p[1])).join(' ')}" fill="#eef1f4"/>`);
      o.push(`<polyline points="${pts.map(p => X(p[0]) + ',' + Y(p[1] + .12)).join(' ')}" fill="none" stroke="${esc(h.roofColor)}" stroke-width="${Math.max(3, .24 * k)}"/>`);
      rec.push({ L: 'SCHNITT', t: 'pl', p: pts.map(p => [p[0], p[1] + .12]) });
    } else { rect(hu0, hu1, hTop(), hTop() + .3, 'url(#pC)'); rect(hu0, hu0 + .25, hTop() + .3, hTop() + .8, 'url(#pM)'); rect(hu1 - .25, hu1, hTop() + .3, hTop() + .8, 'url(#pM)'); }
    rect(hu0 - .1, hu1 + .1, yb, fy(fl[0]), 'url(#pC)', 'stroke="#555" stroke-width=".6"');
    if (h.cellar) { rect(hu0 - .12, hu0, yb, .05, '#2b2b2b'); rect(hu1, hu1 + .12, yb, .05, '#2b2b2b'); }
    const sides = ax === 'x' ? ['front', 'back'] : ['left', 'right'];
    fl.forEach(f => {
      const y = fy(f), dgF = isDG(f), Hw0 = fH(f) - SL, fill = f < 0 ? 'url(#pC)' : 'url(#pM)', hh0 = H();
      const loc = u => ax === 'x' ? [s - hh0.x, u - hh0.z] : [u - hh0.x, s - hh0.z], roofH = u => (roofG(houseRoof(), ...loc(u)) ?? hTop()) - y;
      if (isFree()) { // freie Wände: Schnittpunkte der Wandachsen mit der Schnittebene
        const cl = ax === 'x' ? s - hh0.x : s - hh0.z, cuts = [], fp = footprint(f);
        if (fp) { const us = []; fp.forEach((p, i) => { const q = fp[(i + 1) % fp.length], a = ax === 'x' ? p[0] : p[1], b = ax === 'x' ? q[0] : q[1]; if ((a - cl) * (b - cl) < 0) { const t = (cl - a) / (b - a); us.push((ax === 'x' ? p[1] + (q[1] - p[1]) * t : p[0] + (q[0] - p[0]) * t)); } }); us.sort((a, b) => a - b); for (let i = 0; i + 1 < us.length; i += 2) rect(hu0 + us[i], hu0 + us[i + 1], y + Hw0, y + fH(f), 'url(#pC)'); }
        for (const w of wallsOf(f)) { const P = wallPath(w); let acc = 0; for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], L = V2.dist(p, q), a = ax === 'x' ? p[0] : p[1], b = ax === 'x' ? q[0] : q[1]; if ((a - cl) * (b - cl) <= 0 && Math.abs(b - a) > 1e-6) { const t = (cl - a) / (b - a), u = ax === 'x' ? p[1] + (q[1] - p[1]) * t : p[0] + (q[0] - p[0]) * t, sn = Math.abs(b - a) / (L || 1), cw = Math.min(w.t * 3, w.t / Math.max(.2, sn)); cuts.push({ w, u: hu0 + u, cw, s: acc + t * L }); } acc += L; } }
        for (const c of cuts) { const a = c.u - c.cw / 2, b = c.u + c.cw / 2, ext = c.w.k === 'aussen', fl2 = ext ? fill : '#e8e2da', op = wallOps(c.w).find(q => Math.abs(q.pos - c.s) <= q.w / 2) || (!ext && innerDoors(c.w).find(q => Math.abs(q.pos - c.s) <= q.w / 2));
          if (op) { if (op.sill > 0) rect(a, b, y, y + op.sill, fl2); rect(a, b, y + Math.min(Hw0, op.sill + op.h), y + Hw0, fl2); if (!OPKINDS[op.k]?.door && !op.inner) line((a + b) / 2, y + op.sill, (a + b) / 2, y + op.sill + op.h, '#4a90c2', 3); }
          else rect(a, b, y, y + Hw0, fl2, ext ? '' : 'stroke="#9a948c" stroke-width=".5"'); }
        HR().filter(r => r.f === f).forEach(r => { const poly = r.poly || [[r.x, r.z], [r.x + r.w, r.z], [r.x + r.w, r.z + r.d], [r.x, r.z + r.d]], us = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = ax === 'x' ? p[0] : p[1], b = ax === 'x' ? q[0] : q[1]; if ((a - cl) * (b - cl) < 0) { const t = (cl - a) / (b - a); us.push(ax === 'x' ? p[1] + (q[1] - p[1]) * t : p[0] + (q[0] - p[0]) * t); } }); if (us.length < 2) return; const ra = hu0 + Math.min(...us), rb = hu0 + Math.max(...us), cx = X((ra + rb) / 2);
          if ((rb - ra) * k > r.name.length * 6.5) txt(cx, Y(y + 1.3), r.name, 13, '#13202c', 'middle', 600); if ((rb - ra) * k > 50) txt(cx, Y(y + 1.3) + 16, fmt(roomArea(r), 1) + ' m²', 13, '#5a6774', 'middle'); });
        const kx = X(hu1) + 14; o.push(`<path d="M${kx - 5} ${Y(y) - 8} l5 8 l5 -8 z" fill="#13202c"/>`); txt(kx + 9, Y(y) - 1, `OKFF ${fname(f)} ${sg(y)}`, 13, '#13202c', 'start', 600);
        return;
      }
      if (!dgF) rect(hu0, hu1, y + Hw0, y + fH(f), 'url(#pC)');
      sides.forEach((sd, i) => {
        const Hw = dgF ? roofH(i ? hu1 - T / 2 : hu0 + T / 2) : Hw0;
        const a = i ? hu1 - T : hu0, b = i ? hu1 : hu0 + T, pos = s - hv0, op = openings(sd, f).find(q => pos >= q.a && pos <= q.b);
        if (op) { if (op.y0 > 0) rect(a, b, y, y + op.y0, fill); rect(a, b, y + op.y1, y + Hw, fill); if (!op.door) line((a + b) / 2, y + op.y0, (a + b) / 2, y + op.y1, '#4a90c2', 3); }
        else rect(a, b, y, y + Hw, fill);
        if (f >= 0) rect(i ? hu1 : hu0, i ? hu1 - .12 : hu0 + .12, y, y + Hw, '#f3e39b');
      });
      const es = new Set(); HR().filter(r => r.f === f).forEach(r => {
        const rv0 = hv0 + (ax === 'x' ? r.x : r.z), rvl = ax === 'x' ? r.w : r.d; if (s < rv0 || s > rv0 + rvl) return;
        const ra = hu0 + (ax === 'x' ? r.z : r.x), rb = ra + (ax === 'x' ? r.d : r.w); [ra, rb].forEach(e => { if (e - hu0 > .1 && hu1 - e > .1) es.add(e.toFixed(2)); });
        const cx = X((ra + rb) / 2); if ((rb - ra) * k > r.name.length * 6.5) txt(cx, Y(y + 1.3), r.name, 13, '#13202c', 'middle', 600);
        if ((rb - ra) * k > 50) txt(cx, Y(y + 1.3) + 16, fmt(roomArea(r), 1) + ' m²', 13, '#5a6774', 'middle');
      });
      es.forEach(e => rect(+e - TI / 2, +e + TI / 2, y, y + (dgF ? Math.max(.1, clearAt(f, ...loc(+e))) : Hw0), '#e8e2da', 'stroke="#9a948c" stroke-width=".5"'));
      const kx = X(hu1) + 14; o.push(`<path d="M${kx - 5} ${Y(y) - 8} l5 8 l5 -8 z" fill="#13202c"/>`); txt(kx + 9, Y(y) - 1, `OKFF ${fname(f)} ${sg(y)}`, 13, '#13202c', 'start', 600);
    });
    const kx = X(hu1) + 14, ytop = hTop() + roofMax(); txt(kx + 9, Y(ytop) + 4, `${h.roof === 'flach' ? 'OK Attika' : 'First'} ${sg(h.roof === 'flach' ? hTop() + .8 : ytop)}`, 13, '#13202c', 'start', 600);
  } else txt(X((u0 + u1) / 2), Y(hTop() / 2), 'Schnittebene liegt außerhalb des Hauses', 14, '#5a6774', 'middle', 600);
  // Außenanlagen im Schnitt
  const VofXZ = (u) => ax === 'x' ? [s, u] : [u, s];
  for (const o of S.objects) {
    const iv = cutInterval(o, ax, s); if (!iv) continue; const [ua, ub] = iv, K = KINDS[o.k], mid = (ua + ub) / 2;
    if (K.g === 'bau') {
      const fo = floorY(o), q = objRoof(o), loc = u => { const [X, Z] = VofXZ(u), [lx, lz] = w2o(o, X, Z); return [lx + o.w / 2, lz + o.d / 2]; };
      rect(ua - .05, ub + .05, -.3, fo, 'url(#pC)');
      if (K.open) { rect(ua, ua + .12, fo, fo + o.h, o.col); rect(ub - .12, ub, fo, fo + o.h, o.col); rect(ua - .15, ub + .15, fo + o.h, fo + o.h + .16, o.roofCol); }
      else {
        rect(ua, ub, fo, fo + o.h, '#ffffff'); const tw = o.k === 'gaestehaus' ? .3 : .18;
        rect(ua, ua + tw, fo, fo + o.h, 'url(#pM)'); rect(ub - tw, ub, fo, fo + o.h, 'url(#pM)');
        const pts = []; for (let i = 0; i <= 50; i++) { const u = ua - .3 + (ub - ua + .6) * i / 50, y = roofG(q, ...loc(u)); if (y != null) pts.push([u, y]); }
        if (o.roof === 'flach') rect(ua, ub, fo + o.h, fo + o.h + .3, o.roofCol);
        else if (pts.length > 1) o_poly(pts, o.roofCol);
      }
      L.push([X(mid), Y(fo + o.h * .6), o.name, '#ff6a2b']);
    } else if (K.g === 'wasser') {
      const bot = []; for (let i = 0; i <= 60; i++) { const u = ua + (ub - ua) * i / 60, [Xw, Zw] = VofXZ(u), dpt = pondDepth(o, Xw, Zw); if (dpt != null) bot.push([u, -dpt]); }
      if (bot.length > 1) {
        if (o.k === 'pool') { rect(ua - .2, ua, -o.depth - .2, 0, 'url(#pC)'); rect(ub, ub + .2, -o.depth - .2, 0, 'url(#pC)'); rect(ua - .2, ub + .2, -o.depth - .2, -o.depth, 'url(#pC)'); }
        const poly = [[bot[0][0], -.03], ...bot, [bot.at(-1)[0], -.03]];
        o_push(`<polygon points="${poly.map(p => X(p[0]) + ',' + Y(p[1])).join(' ')}" fill="#8cc4e4" stroke="#2b3a33" stroke-width="2"/>`, { L: 'WASSER', t: 'pl', c: 1, p: poly });
      }
      L.push([X(mid), Y(0), `${o.name} · ${fmt(o.depth, 1)} m tief${o.k === 'teich' && o.zones !== false ? ' · Sumpf 0–20 cm, Flachwasser 20–50 cm, Tiefwasser' : ''}`, '#3f7fa6']);
    } else if (K.g === 'flaeche') {
      const sf = SURFACES[o.mat] || SURFACES.pflaster;
      rect(ua, ub, -.08, -.3, '#d9cfb8'); rect(ua, ub, .02, -.08, sf[1]);
      L.push([X(mid), Y(.02), `${o.name} (${sf[0]})`, '#5a6774']);
    } else {
      const [Xc, Zc] = [o.x, o.z], dv = (ax === 'x' ? Xc : Zc) - s, rr = o.w / 2; if (Math.abs(dv) < rr) {
        const u = ax === 'x' ? Zc : Xc, trunk = o.h * .45, rx = rr * Math.sqrt(1 - (dv / rr) ** 2), ry = Math.max(1, (o.h - trunk) / 2 + .3);
        rect(u - .14, u + .14, 0, trunk, '#6b4a2f');
        o_push(`<ellipse cx="${X(u)}" cy="${Y(trunk + ry - .3)}" rx="${rx * k}" ry="${ry * k}" fill="#7fa860" fill-opacity=".75" stroke="#4d7a3c"/>`, { L: 'BAEUME', t: 'pl', c: 1, p: Array.from({ length: 24 }, (_, i) => [u + rx * Math.cos(i / 24 * 2 * Math.PI), trunk + ry - .3 + ry * Math.sin(i / 24 * 2 * Math.PI)]) });
        L.push([X(u), Y(o.h), o.name, '#4d7a3c']);
      }
    }
  }
  for (const f of S.fences) {
    const F = FENCES[f.t];
    for (const sg of fenceSegs(f)) {
      const va = ax === 'x' ? sg.a[0] : sg.a[1], vb = ax === 'x' ? sg.b[0] : sg.b[1]; if ((va - s) * (vb - s) > 0 || va === vb) continue;
      const t = (s - va) / (vb - va), along = t * sg.L, u = ax === 'x' ? sg.a[1] + (sg.b[1] - sg.a[1]) * t : sg.a[0] + (sg.b[0] - sg.a[0]) * t;
      const gate = sg.pieces.find(p => p[2] === 'tor' && along >= p[0] && along <= p[1]);
      const hh = gate ? Math.min(f.h, 1.8) : f.h, tw = Math.max(F.t, 3 / k);
      rect(u - tw / 2, u + tw / 2, -.4, hh, gate ? '#3b4650' : F.col);
      L.push([X(u), Y(hh), gate ? GATES[gate[3].k][0] : `${F.n} ${fmt(f.h, 1)} m`, F.col]);
    }
  }
  line(u0, 0, u1, 0, '#13202c', 1.6, '', 'ERDREICH'); txt(8, Y(0) - 40, 'Gelände ±0,00', 13, '#13202c', 'start', 600);
  for (const ch of model.chs || []) { const cu = ax === 'x' ? ch.z : ch.x, cv = ax === 'x' ? ch.x : ch.z, w2 = ch.thin ? .1 : .22; if (Math.abs(cv - s) < .6) rect(cu - w2, cu + w2, ch.y0, ch.top, '#c9beb2', '#6d655d', 'SCHORNSTEIN'); }
  if (S.terrain.on) { const P0 = S.plot, n = 40, a0 = Math.max(u0, 0), a1 = Math.min(u1, ax === 'x' ? P0.d : P0.w); let prev = null;
    for (let i = 0; i <= n; i++) { const u = a0 + (a1 - a0) * i / n, yv = ax === 'x' ? tY(s, u) : tY(u, s); if (prev) line(prev[0], prev[1], u, yv, '#4f8a3a', 2, '6 3', 'GELAENDE'); prev = [u, yv]; }
    txt(X(a1) - 4, Y(prev[1]) - 6, `Gelände ${prev[1] >= 0 ? '+' : ''}${fmt(prev[1])}`, 12, '#4f8a3a', 'end', 600); }
  line(u0, -c.frost, u1, -c.frost, '#1f6fd1', 1, '2 5', 'BEMASSUNG'); txt(8, Y(-c.frost) - 4, `Frosttiefe −${fmt(c.frost)} m`, 13, '#1f6fd1', 'start', 600);
  line(u0, .02, u1, .02, '#7a3fb0', 1, '9 4', 'BEMASSUNG'); txt(8, Y(0) - 58, 'Rückstauebene = Straßenoberkante (lila)', 13, '#7a3fb0', 'start', 600);
  let tape = false; const done = {};
  model.rts.forEach(rt => {
    if (!ui.layers[rt.m]) return; const M = MED[rt.m], r = rt.r || (rt.fbh ? .014 : M.r), tol = rt.fbh ? .3 : rt.scope === 'int' ? .6 : 1.3, w = Math.max(1.8, Math.min(10, 2 * r * k));
    for (let i = 1; i < rt.pts.length; i++) {
      const p = rt.pts[i - 1], q = rt.pts[i], vp = V(p) - s, vq = V(q) - s;
      if (Math.abs(vp) <= tol && Math.abs(vq) <= tol) {
        if (Math.abs(U(p) - U(q)) < 1e-3 && Math.abs(p[1] - q[1]) < 1e-3) continue;
        line(U(p), p[1], U(q), q[1], M.c, w);
        if (ui.flow && FLOW[rt.m]) { const F = FLOW[rt.m], rev = /Fallleitung/.test(rt.name); o.push(`<line class="fl" x1="${X(rev ? U(q) : U(p))}" y1="${Y(rev ? q[1] : p[1])}" x2="${X(rev ? U(p) : U(q))}" y2="${Y(rev ? p[1] : q[1])}" stroke="${F.c}" stroke-width="${Math.max(1.5, w * .55)}" style="animation-duration:${(1.6 / F.v).toFixed(2)}s"/>`); }
        if (rt.scope === 'ext' && Math.abs(p[1] - q[1]) < .05 && p[1] < -.3 && Math.abs(U(p) - U(q)) > .5) { line(U(p), p[1] + .3, U(q), q[1] + .3, M.c, 1, '6 4'); if (!tape) { tape = true; L.push([X((U(p) + U(q)) / 2), Y(p[1] + .3), 'Trassenwarnband', '#5a6774']); } }
        if (rt.scope === 'ext' && rt.depth && Math.abs(p[1] + rt.depth) < .01 && Math.abs(q[1] + rt.depth) < .01 && !done[rt.m]) { done[rt.m] = 1; L.push([X((U(p) + U(q)) / 2), Y(p[1]), `${M.n} · Überdeckung ${fmt(rt.depth)} m`, M.c]); }
        if (rt.m === 'abwasser' && rt.scope === 'ext' && Math.abs(U(p) - U(q)) > 1) { const sl = (p[1] - q[1]) / Math.abs(U(p) - U(q)); L.push([X((U(p) + U(q)) / 2), Y((p[1] + q[1]) / 2), sl >= 0 ? `KG DN 150 · Gefälle ${fmt(sl * 100, 1)} %` : `KG DN 150 · steigt ${fmt(-sl * 100, 1)} % → Hebeanlage nötig`, M.c]); }
        if (rt.m === 'abwasser' && rt.name === 'Grundleitung' && !done.gl) { done.gl = 1; L.push([X((U(p) + U(q)) / 2), Y((p[1] + q[1]) / 2), `Grundleitung ${fmt(c.slope, 1)} %`, M.c]); }
      } else if (vp * vq < 0) {
        const t = vp / (vp - vq), u = U(p) + (U(q) - U(p)) * t, y = p[1] + (q[1] - p[1]) * t; o.push(`<circle cx="${X(u)}" cy="${Y(y)}" r="${Math.max(3, r * k)}" fill="${M.c}" stroke="#fff" stroke-width="1"/>`); rec.push({ L: medLayer(rt.m), t: 'ci', x: u, y, r: Math.max(.03, r) });
        if (rt.scope === 'main') L.push([X(u), Y(y), rt.lab, M.c]);
      }
    }
  });
  model.items.forEach(it => {
    if (it.m && !ui.layers[it.m]) return; const v = V(it.pos);
    if (it.t === 'cyl') { if (Math.abs(v - s) > 1.3) return; const u = U(it.pos), hw = it.r; rect(u - hw, u + hw, it.y0, it.y1, '#ffffff', 'stroke="#55524d" stroke-width="2"'); if (it.dome) rect(u - .35, u + .35, it.y1, 0, '#ffffff', 'stroke="#55524d" stroke-width="1.5"'); L.push([X(u), Y(it.y1 + .1), it.lab, '#55524d']); return; }
    if (Math.abs(v - s) > 1.5) return; const u = U(it.pos), sw = ax === 'x' ? it.size[2] : it.size[0];
    rect(u - sw / 2, u + sw / 2, it.pos[1] - it.size[1] / 2, it.pos[1] + it.size[1] / 2, it.col, 'stroke="#13202c" stroke-width=".8"'); L.push([X(u), Y(it.pos[1] + it.size[1] / 2), it.lab, it.col]);
  });
  const placed = [], leg = [], seen = {};
  L.forEach(([x, y, t, col]) => {
    if (seen[t] || x < 0 || x > Wd) return; const n = seen[t] = leg.push([t, col]); let cx = x, cy = y, g = 0;
    while (placed.some(p => Math.hypot(p[0] - cx, p[1] - cy) < 19) && g++ < 30) { cx += g % 2 ? 19 : 0; cy += g % 2 ? 0 : -19; }
    placed.push([cx, cy]); if (cx !== x || cy !== y) o.push(`<line x1="${x}" y1="${y}" x2="${cx}" y2="${cy}" stroke="${col}" stroke-width="1"/>`);
    o.push(`<circle cx="${cx}" cy="${cy}" r="9" fill="#fff" stroke="${col}" stroke-width="2"/><text x="${cx}" y="${cy + 4}" font-size="11" font-weight="700" text-anchor="middle" fill="#13202c">${n}</text>`);
  });
  $('#secLeg').innerHTML = leg.map(([t, col], i) => `<li><b style="border-color:${col}">${i + 1}</b>${esc(t)}</li>`).join('');
  secMeta.legend = leg.map(l => l[0]); secMeta.callouts = placed.map((p, i) => ({ x: p[0] / k + u0, y: yT - p[1] / k, n: i + 1 }));
  const sbx = 12, sby = Ht - 14; o.push(`<rect x="${sbx}" y="${sby - 6}" width="${5 * k}" height="6" fill="#13202c"/><rect x="${sbx + k}" y="${sby - 6}" width="${k}" height="6" fill="#fff"/><rect x="${sbx + 3 * k}" y="${sby - 6}" width="${k}" height="6" fill="#fff"/>`);
  txt(sbx + 5 * k + 6, sby, '5 m', 13, '#13202c', 'start', 600);
  svg.innerHTML = o.join('');
  $('#secTitle').textContent = (ax === 'x' ? 'Schnitt A–A' : 'Schnitt B–B') + ` · ${ax === 'x' ? 'x' : 'z'} = ${fmt(s)} m`;
}
new ResizeObserver(() => drawSection()).observe($('#secWrap'));

function renderList() {
  const g = {}; model.rts.forEach(rt => { if (rt.scope === 'main' || !ui.layers[rt.m] || (tradeOn() && TR().scopes && !TR().scopes.includes(rt.scope))) return; const key = rt.m + '|' + rt.scope; (g[key] || (g[key] = { m: rt.m, scope: rt.scope, len: 0 })).len += rt.pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - rt.pts[i - 1][0], p[1] - rt.pts[i - 1][1], p[2] - rt.pts[i - 1][2]) : a, 0); });
  const c = C(), order = Object.keys(MED), ak = model.rts.find(x => x.name === 'Anschlusskanal');
  const SC = { ext: 0, int: 1, site: 2 };
  $('#ltab').innerHTML = Object.values(g).sort((a, b) => order.indexOf(a.m) - order.indexOf(b.m) || SC[a.scope] - SC[b.scope]).map(r => {
    const M = MED[r.m];
    const lage = r.scope === 'site' ? (r.m === 'abwasser' ? `ab ${fmt(Math.max(.8, c.frost))} m Tiefe, ${fmt(c.slope, 1)} % Gefälle zum Revisionsschacht` : `Überdeckung ${fmt(r.m === 'wasser' ? Math.max(c.depth.wasser, c.frost) : c.depth[r.m])} m, im Graben`) : r.scope === 'ext' ? (r.m === 'abwasser' ? `Sohle am Schacht ca. ${fmt(-ak.pts[1][1])} m, Kanal −${fmt(c.kanal)} m` : r.m === 'regen' ? 'Überdeckung ca. 0,80 m' : r.m === 'heizung' ? 'frostfrei, ca. 0,60 m' : `Überdeckung ${fmt(c.depth[r.m])} m`) : r.m === 'abwasser' ? `Grundleitung ${fmt(c.slope, 1)} %, Fallleitung über Dach` : r.m === 'heizung' ? 'Estrich (FBH), Schacht' : 'Installationsschacht, Decke/Wand';
    return `<tr><td><span class="sw" style="background:${M.c}"></span>${M.n}</td><td>${{ ext: 'Anschluss / Außen', int: 'Hausinstallation', site: 'Außenanlagen' }[r.scope]}</td><td class="n">${fmt(r.len, 1)} m</td><td>${lage}</td><td>${r.scope !== 'int' ? M.mat.split(',')[0] : M.mat.split(',').slice(-1)[0].trim()}</td></tr>`;
  }).join('');
  $('#checks').innerHTML = model.checks.map(([l, t]) => `<li class="${l}">${esc(t)}</li>`).join('');
}
function refresh2D() { syncSecCtl(); drawSection(); renderList(); }

function commit(keepRooms) { save(); if (!keepRooms) renderRooms(); renderSite(); renderAus(); renderCost(); renderNach(); renderUmbau(); renderAsb(); renderVariants(); renderEnergy(); renderBau(); renderHaus(); renderConn(); renderFloors(); renderTools(); renderUnder(); renderPhotos(); renderData(); build(); resize(); refresh2D(); setTitle(); }

