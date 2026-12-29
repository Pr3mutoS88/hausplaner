/* ---------- Grundstück als Vieleck und Baufenster (2.0) ---------- */
// Grenze in Lageplan-Koordinaten (x ab linker Ecke an der Straße, z von der Straße weg)
const plotPoly = () => { const P = S.plot; return P.poly?.length >= 3 ? P.poly : [[0, 0], [P.w, 0], [P.w, P.d], [0, P.d]]; };
const plotArea = () => Math.abs(polyArea(plotPoly()));
// Breite und Tiefe folgen dem Vieleck, damit Gelände, Straße und Ansicht passen
function plotNorm() { const P = S.plot; if (!P.poly) return; P.poly = P.poly.map(([x, z]) => [Math.max(0, Math.round(x * 100) / 100), Math.max(0, Math.round(z * 100) / 100)]); const b = polyBox(P.poly); P.w = Math.max(8, b[2]); P.d = Math.max(10, b[3]); }
// Vieleck mit je Kante eigenem Abstand nach innen versetzen
function insetEdges(p, ds) {
  const P = polyArea(p) < 0 ? [...p].reverse() : p, D = polyArea(p) < 0 ? [...ds].reverse().map((d, i, a) => a[(i + a.length - 1) % a.length]) : ds, n = P.length;
  const L = P.map((a, i) => { const b = P[(i + 1) % n], d = V2.sub(b, a), l = V2.len(d) || 1, nn = [-d[1] / l, d[0] / l]; return { a: V2.add(a, V2.mul(nn, D[i])), d }; });
  return L.map((e, i) => { const f = L[(i - 1 + n) % n], den = f.d[0] * e.d[1] - f.d[1] * e.d[0]; if (Math.abs(den) < 1e-9) return e.a; const w = V2.sub(e.a, f.a), t = (w[0] * e.d[1] - w[1] * e.d[0]) / den; return V2.add(f.a, V2.mul(f.d, t)); });
}
// Baufenster: Abstand zur Straße (Kanten an der Straße) und zu den übrigen Grenzen
function baufenster() {
  const B = S.plot.bf; if (!B?.on) return null; const p = plotPoly(), n = p.length;
  const ds = p.map((a, i) => { const b = p[(i + 1) % n]; return Math.max(a[1], b[1]) < .5 ? B.front : B.side; });
  return insetEdges(p, ds);
}
// Grundfläche des Hauses im Lageplan (mit Flügeln als einzelne Rechtecke)
function housePolysWorld() {
  const h = H(); if (isFree()) { const fp = footprint(FL().find(f => f >= 0) ?? 0); return fp ? [fp.map(([x, z]) => [h.x + x, h.z + z])] : []; }
  return [[[h.x, h.z], [h.x + h.w, h.z], [h.x + h.w, h.z + h.d], [h.x, h.z + h.d]], ...S.wings.map(q => { const [a, b, c2, d2] = wingRect(q); return [[h.x + a, h.z + b], [h.x + c2, h.z + b], [h.x + c2, h.z + d2], [h.x + a, h.z + d2]]; })];
}
// Prüfung: Haus im Baufenster, Grundflächenzahl
function plotCheck() {
  const bf = baufenster(), hp = housePolysWorld(), area = hp.reduce((s, p) => s + Math.abs(polyArea(p)), 0), grz = area / (plotArea() || 1);
  let out = 0; if (bf) for (const p of hp) for (const [x, z] of p) if (!inPoly(x, z, bf)) { out = Math.max(out, Math.min(...bf.map((q, i) => { const r = bf[(i + 1) % bf.length], ab = V2.sub(r, q), L2 = ab[0] ** 2 + ab[1] ** 2 || 1, t = clamp(((x - q[0]) * ab[0] + (z - q[1]) * ab[1]) / L2, 0, 1); return V2.dist([x, z], V2.add(q, V2.mul(ab, t))); }))); }
  return { bf, area, grz, out };
}
function buildPlot() {
  const lp = [...plotPoly(), plotPoly()[0]].map(([x, z]) => new THREE.Vector3(x, .09, z));
  add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: '#ffffff' })), { deco: 1 });
  plotPoly().forEach(([x, z], i) => box(.12, .5, .12, ui.selPv === i ? '#ff5a1f' : '#f4f4f4', x, .25, z, { deco: 1 }));
  const bf = baufenster(); if (bf) add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(bf.map(([x, z]) => new THREE.Vector3(x, .1, z))), new THREE.LineDashedMaterial({ color: '#d1361f', dashSize: .5, gapSize: .3 })), { deco: 1 }).computeLineDistances();
}
function renderPlotCard() {
  const P = S.plot, B = P.bf || { on: false, front: 3, side: 3 }, c = plotCheck();
  return `<div style="margin:0 0 6px"><button class="btn" id="geoBtn">Flurstück und Gelände aus amtlichen Daten …</button>${S.geo ? `<small class="note" style="display:block;margin-top:3px">Flurstück ${esc(S.geo.flst || '')} · UTM ${S.geo.zone}${S.geo.h0 !== undefined ? ` · 0,00 = ${fmt(S.geo.h0, 2)} m ü. NHN` : ''}</small>` : ''}</div>
  <label class="ck"><input type="checkbox" id="plotPoly" ${P.poly ? 'checked' : ''}> Grundstück mit freien Ecken (Vieleck)</label>
  ${P.poly ? `<div class="pvList">${P.poly.map(([x, z], i) => `<div class="g4" data-pv="${i}"><label class="f">Ecke ${i + 1} x m<input type="number" step=".1" data-c="0" value="${x}"></label><label class="f">z m<input type="number" step=".1" data-c="1" value="${z}"></label><span></span><button class="x" data-del aria-label="Ecke löschen" ${P.poly.length < 4 ? 'disabled' : ''}>×</button></div>`).join('')}</div>
  <button class="btn" id="pvAdd">+ Ecke</button><p class="note" style="margin:0">x ab linker Ecke an der Straße, z von der Straße weg. Im Lageplan Ecken mit „Auswählen“ ziehen.</p>` : ''}
  <p class="kpi"><b>${fmt(plotArea(), 0)} m²</b><span>Grundstück · bebaut ${fmt(c.area, 1)} m² · GRZ ${fmt(c.grz, 2)}</span></p>
  <label class="ck"><input type="checkbox" id="bfOn" ${B.on ? 'checked' : ''}> Baufenster einzeichnen</label>
  ${B.on ? `<div class="g2"><label class="f">Abstand zur Straße m<input type="number" step=".5" id="bfFront" value="${B.front}"></label><label class="f">Abstand zu den übrigen Grenzen m<input type="number" step=".5" id="bfSide" value="${B.side}"></label></div>
  <p class="note" style="margin:0">${c.out > .01 ? `<b style="color:#c0392b">Das Haus ragt bis ${fmt(c.out)} m aus dem Baufenster.</b>` : 'Das Haus liegt im Baufenster.'} Maßgeblich sind Bebauungsplan und Abstandsflächen der Landesbauordnung (oft 0,4 H, mindestens 3 m).</p>` : ''}`;
}
function bindPlotCard() {
  const P = S.plot;
  $('#geoBtn').onclick = geoHelp;
  $('#plotPoly').onchange = e => { push(); if (e.target.checked) P.poly = plotPoly().map(p => [...p]); else { delete P.poly; } plotNorm(); commit(); };
  document.querySelectorAll('[data-pv]').forEach(el => { const i = +el.dataset.pv;
    el.querySelectorAll('[data-c]').forEach(inp => inp.onchange = () => { push(); P.poly[i][+inp.dataset.c] = Math.max(0, +inp.value || 0); plotNorm(); commit(); });
    el.querySelector('[data-del]').onclick = () => { if (P.poly.length < 4) return; push(); P.poly.splice(i, 1); plotNorm(); commit(); }; });
  $('#pvAdd')?.addEventListener('click', () => { push(); let bi = 0, bl = 0; P.poly.forEach((a, i) => { const L = V2.dist(a, P.poly[(i + 1) % P.poly.length]); if (L > bl) { bl = L; bi = i; } }); const a = P.poly[bi], b = P.poly[(bi + 1) % P.poly.length]; P.poly.splice(bi + 1, 0, V2.mul(V2.add(a, b), .5)); plotNorm(); commit(); });
  $('#bfOn').onchange = e => { push(); P.bf = { front: 3, side: 3, ...(P.bf || {}), on: e.target.checked }; commit(); };
  $('#bfFront')?.addEventListener('change', e => { push(); P.bf.front = clamp(+e.target.value || 0, 0, 50); commit(); });
  $('#bfSide')?.addEventListener('change', e => { push(); P.bf.side = clamp(+e.target.value || 0, 0, 50); commit(); });
}
// Mengen und GRZ mit Vieleck-Grundstück und freier Hausgrundfläche
const houseArea = () => housePolysWorld().reduce((s, p) => s + Math.abs(polyArea(p)), 0);
const quants = () => quantities({ ...S, plot: { ...S.plot, w: plotArea(), d: 1 }, house: { ...S.house, w: houseArea(), d: 1 }, wings: [] });
