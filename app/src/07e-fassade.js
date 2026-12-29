/* ---------- Fassade, Sockel, Fenster und Dacheindeckung (2.2) ---------- */
const FAC0 = { mat: 'putz', col: '#efe9df', upper: null, sockel: 'putz_dunkel', sockelH: .5, win: '#f4f4f2', roll: true, sill: true, roofMat: null };
const FAC = () => ({ ...FAC0, ...(S.facade || {}) });
// Außenumriss eines Geschosses (Hauskoordinaten, gegen den Uhrzeigersinn): freier Grundriss oder Rechteck mit Flügeln
function houseOutline(f) {
  if (isFree()) return footprint(f);
  const h = H(), rects = [[0, 0, h.w, h.d], ...S.wings.filter(q => wingOnFloor(q, f)).map(wingRect)];
  if (rects.length === 1) return [[0, 0], [h.w, 0], [h.w, h.d], [0, h.d]];
  const segs = rects.flatMap(([a, b, c, d]) => [[[a, b], [c, b]], [[c, b], [c, d]], [[c, d], [a, d]], [[a, d], [a, b]]]).map(([a, b]) => ({ a, b }));
  const fs = wallFaces(segs).filter(q => q.area < -.5).sort((x, y) => x.area - y.area); return fs[0] ? [...fs[0].p].reverse() : [[0, 0], [h.w, 0], [h.w, h.d], [0, h.d]];
}
// Außenöffnungen eines Geschosses (ohne Innentüren)
const extOpenings = f => openingsLocal(f).filter(o => !o.door || o.extDoor);
function facadeStrips(f, y0, y1, ring) {
  const P = polyArea(ring) < 0 ? [...ring].reverse() : ring, n = P.length, ops = extOpenings(f), out = [], deco = [];
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], L = V2.dist(a, b); if (L < .05) continue; const u = V2.mul(V2.sub(b, a), 1 / L), nn = [u[1], -u[0]], A = V2.add(a, V2.mul(nn, .012)), cuts = [];
    for (const o of ops) { if (Math.abs(u[0] * o.d[1] - u[1] * o.d[0]) > .25) continue; const v = V2.sub(o.c, a), s = v[0] * u[0] + v[1] * u[1], dd = Math.abs(v[0] * u[1] - v[1] * u[0]); if (dd > .7 || s < -.1 || s > L + .1) continue; const s0 = clamp(s - o.w / 2, 0, L), s1 = clamp(s + o.w / 2, 0, L); if (s1 - s0 > .05) { cuts.push([s0, s1, o]); deco.push({ p: V2.add(A, V2.mul(u, (s0 + s1) / 2)), u, nn, w: s1 - s0, o }); } }
    cuts.sort((x, y) => x[0] - y[0]); let s = 0; const put = (p, q, ya, yb) => { if (q - p > .01 && yb - ya > .01) out.push({ a: V2.add(A, V2.mul(u, p)), b: V2.add(A, V2.mul(u, q)), s0: p, y0: ya, y1: () => yb }); };
    for (const [s0, s1, o] of cuts) { if (s0 > s) put(s, s0, y0, y1); const oy0 = fy(f) + o.sill, oy1 = oy0 + o.h; put(s0, s1, y0, Math.min(y1, oy0)); put(s0, s1, Math.max(y0, oy1), y1); s = Math.max(s, s1); }
    put(s, L, y0, y1);
  }
  return { strips: out, deco };
}
function facadeMat(key, col) { const F = FACADE[key] || FACADE.putz; return finMat(F.pat, col || F.col, F.tile || .3); }
function buildFacade() {
  if (ui.mode !== 'aussen' && ui.mode !== 'begehen' || isCut()) return;
  const h = H(), F = FAC(), fl = FL().filter(f => f >= 0 && !isDG(f)); if (!fl.length) return; const grp = new THREE.Group(); grp.position.set(h.x, 0, h.z);
  const S0 = SOCKEL[F.sockel] || SOCKEL.putz_dunkel, sTop = Math.max(fy(fl[0]) + .05, F.sockelH), winM = mat(F.win), alu = mat('#c8c8c3'), box3 = (w, hh, d, p, y, u, m) => { const o = new THREE.Mesh(boxG, m); o.scale.set(w, hh, d); o.position.set(p[0], y, p[1]); o.rotation.y = -Math.atan2(u[1], u[0]); o.castShadow = true; grp.add(o); };
  fl.forEach((f, i) => {
    const ring = houseOutline(f); if (!ring) return; const ya = i === 0 ? sTop : fy(f), yb = fy(f) + fH(f), { strips, deco } = facadeStrips(f, ya, yb, ring);
    const upper = F.upper && i > 0, m = upper ? facadeMat(F.upper.mat, F.upper.col) : facadeMat(F.mat, F.col);
    if (strips.length) grp.add(new THREE.Mesh(stripGeo(strips), m));
    if (i === 0) { const sk = facadeStrips(f, -.25, sTop, ring); if (sk.strips.length) grp.add(new THREE.Mesh(stripGeo(sk.strips), finMat(S0.pat, S0.col))); }
    for (const { p, u, nn, w, o } of deco) { // Rahmen, Fensterbank, Rollladenkasten
      const y0 = fy(f) + o.sill, y1 = y0 + o.h, c = V2.sub(p, V2.mul(nn, .05));
      box3(w, .06, .07, c, y1 - .03, u, winM); box3(.06, o.h, .07, V2.add(c, V2.mul(u, -w / 2 + .03)), (y0 + y1) / 2, u, winM); box3(.06, o.h, .07, V2.add(c, V2.mul(u, w / 2 - .03)), (y0 + y1) / 2, u, winM);
      if (o.sill > .05) { box3(w, .06, .07, c, y0 + .03, u, winM); if (F.sill) box3(w + .1, .03, .2, V2.add(p, V2.mul(nn, .06)), y0 - .015, u, alu); }
      if (F.roll && !o.garage) box3(w + .04, .2, .14, V2.add(p, V2.mul(nn, .05)), y1 + .1, u, winM);
    }
  });
  add(grp, { facade: 1 });
}
// Dacheindeckung: Textur auf die Dachflächen legen (UV aus den Koordinaten der Fläche)
function applyRoofCover(root) {
  const R = ROOFMAT[FAC().roofMat]; if (!R) return; const m = finMat(R.pat, H().roofColor || R.col, .3);
  root.traverse(o => { if (!o.isMesh || !o.geometry?.attributes.position || o.material?.userData?.keep) return; const c = o.material?.color; if (!c || c.getHexString() !== new THREE.Color(H().roofColor).getHexString()) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.geometry = g; o.material = m; });
}
// Mengen für Fassade, Sockel, Fensterbänke, Rollläden und Dacheindeckung
function facadeQty() {
  const F = FAC(), fl = FL().filter(f => f >= 0 && !isDG(f)), rows = []; let area = 0, up = 0, sockel = 0, nWin = 0, nRoll = 0, sillLen = 0;
  fl.forEach((f, i) => { const ring = houseOutline(f); if (!ring) return; const per = ring.reduce((s, q, k) => s + V2.dist(q, ring[(k + 1) % ring.length]), 0), hh = fH(f) - (i === 0 ? Math.max(0, F.sockelH - fy(f)) : 0), ops = extOpenings(f), opA = ops.reduce((s, o) => s + o.w * o.h, 0), net = Math.max(0, per * hh - opA);
    if (F.upper && i > 0) up += net; else area += net; if (i === 0) sockel = per * (F.sockelH + .25); nWin += ops.filter(o => o.sill > .05).length; nRoll += ops.filter(o => !o.garage).length; sillLen += ops.filter(o => o.sill > .05).reduce((s, o) => s + o.w + .1, 0); });
  const Fm = FACADE[F.mat] || FACADE.putz; rows.push({ n: Fm.n + (F.upper ? ' (Erdgeschoss)' : ''), q: area, u: 'm²', p: Fm.price });
  if (F.upper) { const U = FACADE[F.upper.mat] || FACADE.putz; rows.push({ n: U.n + ' (Obergeschosse)', q: up, u: 'm²', p: U.price }); }
  const So = SOCKEL[F.sockel] || SOCKEL.putz_dunkel; rows.push({ n: So.n, q: sockel, u: 'm²', p: So.price });
  if (F.sill) rows.push({ n: 'Fensterbänke außen (Alu)', q: sillLen, u: 'm', p: 45 });
  if (F.roll) rows.push({ n: 'Rollläden mit Kasten', q: nRoll, u: 'Stück', p: 480 });
  const R = ROOFMAT[F.roofMat]; if (R) { const p = houseRoof(), b = polyBox(roofFootprint() || [[0, 0], [1, 1]]), A = (b[2] - b[0] + 2 * OV) * (b[3] - b[1] + 2 * OV) / Math.cos((H().roof === 'flach' ? 0 : H().pitch) * RAD); rows.push({ n: R.n, q: A, u: 'm²', p: R.price }); void p; }
  return { rows, total: rows.reduce((s, r) => s + r.q * r.p, 0), nWin };
}
// Seitenleiste: Fassade und Dacheindeckung
function facadeCard() {
  const F = FAC(), o = (list, v) => list.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join(''), q = facadeQty();
  return `<details class="fac" ${ui.facOpen ? 'open' : ''}><summary class="h3" style="cursor:pointer">Fassade und Dacheindeckung</summary>
  <div class="g2"><label class="f">Fassade<select data-fac="mat">${o(Object.entries(FACADE).map(([k, v]) => [k, v.n]), F.mat)}</select></label><label class="f">Farbe<span style="display:flex;gap:4px"><select data-fac="shade" style="flex:1">${shadeOpts(SHADES.find(s => s[2] === F.col)?.[0] || '')}</select><input type="color" data-fac="col" value="${F.col}" aria-label="Fassadenfarbe"></span></label></div>
  <label class="ck"><input type="checkbox" data-fac="upperOn" ${F.upper ? 'checked' : ''}> Obergeschosse anders (z. B. Holz über Putz)</label>
  ${F.upper ? `<div class="g2"><label class="f">Obergeschosse<select data-fac="upper.mat">${o(Object.entries(FACADE).map(([k, v]) => [k, v.n]), F.upper.mat)}</select></label><label class="f">Farbe<input type="color" data-fac="upper.col" value="${F.upper.col}"></label></div>` : ''}
  <div class="g2"><label class="f">Sockel<select data-fac="sockel">${o(Object.entries(SOCKEL).map(([k, v]) => [k, v.n]), F.sockel)}</select></label><label class="f">Sockelhöhe m<input type="number" step=".05" min="0" max="1.5" data-fac="sockelH" value="${F.sockelH}"></label>
  <label class="f">Fenster und Türen<select data-fac="win">${o(WINCOL, F.win)}</select></label><label class="f">Dacheindeckung<select data-fac="roofMat"><option value="">nur Farbe</option>${o(Object.entries(ROOFMAT).map(([k, v]) => [k, v.n]), F.roofMat)}</select></label></div>
  <label class="ck"><input type="checkbox" data-fac="roll" ${F.roll ? 'checked' : ''}> Rollläden mit Kasten</label> <label class="ck"><input type="checkbox" data-fac="sill" ${F.sill ? 'checked' : ''}> Fensterbänke außen</label>
  <table class="tbl"><tbody>${q.rows.map(r => `<tr><td>${esc(r.n)}</td><td style="text-align:right">${fmt(r.q, r.u === 'Stück' ? 0 : 1)} ${r.u}</td><td style="text-align:right">${eur(r.q * r.p)}</td></tr>`).join('')}</tbody></table>
  <p class="note" style="margin:0">Richtpreise eingebaut. Fassade und Dach stecken in den Baukosten je m² schon mit einem Standard drin; nur Rollläden und Anbauten kommen in der Kostenschätzung dazu. Balkon, Terrassendach, Wintergarten, Vordach und Markise findest du unter Außenanlagen → Anbauten am Haus.</p></details>`;
}
function bindFacadeCard() {
  const d = $('details.fac'); if (!d) return; d.ontoggle = () => { ui.facOpen = d.open; };
  d.querySelectorAll('[data-fac]').forEach(inp => inp.addEventListener('change', () => {
    push(); const F = S.facade = { ...FAC() }, k = inp.dataset.fac, v = inp.type === 'checkbox' ? inp.checked : inp.value;
    if (k === 'mat') { F.mat = v; F.col = FACADE[v].col; } else if (k === 'shade') { const s = SHADES.find(q => q[0] === v); if (s) F.col = s[2]; }
    else if (k === 'upperOn') F.upper = v ? { mat: 'holz_v', col: FACADE.holz_v.col } : null;
    else if (k === 'upper.mat') F.upper = { mat: v, col: FACADE[v].col }; else if (k === 'upper.col') F.upper = { ...F.upper, col: v };
    else if (k === 'sockelH') F.sockelH = clamp(+v || 0, 0, 1.5);
    else if (k === 'roofMat') { F.roofMat = v || null; if (v) H().roofColor = ROOFMAT[v].col; }
    else F[k] = v;
    if (['mat', 'shade', 'col', 'upperOn', 'upper.mat', 'upper.col'].includes(k)) H().color = F.upper ? F.upper.col : F.col; // Giebel und Gauben passend
    commit();
  }));
}
