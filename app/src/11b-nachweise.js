/* ---------- Nachweise für den Bauantrag (2.2): DIN 277, Abstandsflächen, Stellplätze, Barrierefreiheit ---------- */
const VF_TYPES = new Set(['flur']), TF_TYPES = new Set(['technik']);
const ROOF_VOL = { sattel: .5, pult: .5, walm: .38, zelt: .33, mansard: .7, flach: 0 };
// Flächen nach DIN 277 und umbauter Raum (Brutto-Rauminhalt)
function din277() {
  const rows = []; let bgf = 0, nrf = 0, nuf = 0, vf = 0, tf = 0, bri = 0, gfz = 0;
  for (const f of FL()) {
    const ring = isDG(f) ? houseOutline(FL().filter(q => q >= 0 && !isDG(q)).at(-1)) : houseOutline(f); if (!ring) continue;
    const B = Math.abs(polyArea(ring)), rs = HR().filter(r => r.f === f), net = r => roomSurfaces(r).floor, N = rs.reduce((s, r) => s + net(r), 0), V = rs.filter(r => VF_TYPES.has(r.type)).reduce((s, r) => s + net(r), 0), Tt = rs.filter(r => TF_TYPES.has(r.type)).reduce((s, r) => s + net(r), 0);
    const hh = isDG(f) ? 0 : fH(f); rows.push({ f, B, N, V, T: Tt, NU: N - V - Tt, K: Math.max(0, B - N), bri: B * hh });
    bgf += B; nrf += N; vf += V; tf += Tt; nuf += N - V - Tt; bri += B * hh; if (f >= 0 && !isDG(f)) gfz += B;
  }
  const p = houseRoof(), top = FL().filter(q => q >= 0 && !isDG(q)).at(-1) ?? 0, ringTop = houseOutline(top), A = ringTop ? Math.abs(polyArea(ringTop)) : 0, rise = H().roof === 'flach' ? .3 : (p.field ? p.rise : roofRise(p));
  const roofV = A * rise * (H().roof === 'flach' ? 1 : ROOF_VOL[H().roof] ?? .5); bri += roofV;
  return { rows, bgf, nrf, nuf, vf, tf, kgf: Math.max(0, bgf - nrf), bri, roofV, gfz: gfz / (plotArea() || 1), grz: plotCheck().grz, wfl: HR().filter(r => FL().includes(r.f)).reduce((s, r) => { const w = woflv(r); return s + (w.keller ? 0 : w.area); }, 0) };
}
// Abstandsflächen: Tiefe 0,4 H, mindestens 3 m; H = Wandhöhe, Giebeldreieck zu einem Drittel (vereinfachte Regel vieler Landesbauordnungen)
function abstandsflaechen() {
  const h = H(), S0 = S.permit || {}, fac = S0.abstF ?? .4, min = S0.abstMin ?? 3, f0 = FL().find(f => f >= 0) ?? 0, ring0 = houseOutline(f0); if (!ring0) return { areas: [], bad: 0 };
  const P = polyArea(ring0) < 0 ? [...ring0].reverse() : ring0, eave = hTop(), p = houseRoof(), out = [];
  // erweitertes Grundstück: bis zur Straßenmitte (3 m) darf die Abstandsfläche reichen
  const pp = plotPoly(), ext = insetEdges(pp, pp.map((a, i) => { const b = pp[(i + 1) % pp.length]; return Math.max(a[1], b[1]) < .5 ? -3 : 0; }));
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = V2.dist(a, b); if (L < .3) continue; const u = V2.mul(V2.sub(b, a), 1 / L), n = [u[1], -u[0]];
    let gable = 0; for (let k = 0; k <= 10; k++) { const q = V2.add(V2.add(a, V2.mul(u, L * k / 10)), V2.mul(n, -.3)), y = roofG(p, q[0], q[1]); if (y != null) gable = Math.max(gable, y - eave); }
    const Hw = eave + Math.max(0, gable) / 3 - (h.y0 || 0) * 0, T = Math.max(min, fac * Hw), A = [a, b, V2.add(b, V2.mul(n, T)), V2.add(a, V2.mul(n, T))].map(([x, z]) => [h.x + x, h.z + z]);
    let over = 0; for (let k = 0; k <= 8; k++) for (const s of [0, .5, 1]) { const q = V2.add(V2.add(A[0], V2.mul(V2.sub(A[1], A[0]), k / 8)), V2.mul(V2.sub(A[3], A[0]), s)); if (!inPoly(q[0], q[1], ext)) over = Math.max(over, s * T); }
    const mid = V2.add(V2.mul(V2.add(a, b), .5), [h.x, h.z]), wallTo = S.objects.some(o => KINDS[o.k].nb && inside(o, mid[0] + n[0] * .3, mid[1] + n[1] * .3, .15));
    if (wallTo) continue; // an die Nachbarhälfte angebaut: keine Abstandsfläche
    out.push({ poly: A, T, H: Hw, over, L });
  }
  return { areas: out, bad: out.filter(q => q.over > .05).length };
}
// Stellplätze: vorhandene Garagen und Carports gegen den Bedarf je Wohneinheit
function stellplaetze() {
  const P = S.permit || {}, we = P.we ?? 1, per = P.perWE ?? 2, need = Math.ceil(we * per), have = S.objects.filter(o => ['garage', 'carport'].includes(o.k)).reduce((s, o) => s + (Math.min(o.w, o.d) >= 5.5 ? 2 : 1), 0) + (P.extra ?? 0);
  return { we, per, need, have, ok: have >= need };
}
// Barrierefreiheit nach DIN 18040-2 (Auswahl der wichtigsten Punkte, Richtwerte)
function barrierefrei() {
  const out = [], add = (ok, t) => out.push({ ok, t }), f0 = FL().find(f => f >= 0) ?? 0;
  const doors = S.items.filter(i => i.k === 'innentuer' && !i.b), narrow = doors.filter(i => i.w < .99);
  add(!narrow.length, narrow.length ? `${narrow.length} von ${doors.length} Innentüren schmaler als 1,01 m Rohbaumaß (lichte Breite unter 0,90 m)` : `Alle ${doors.length} Innentüren mit mindestens 0,90 m lichter Breite`);
  const ext = FL().filter(f => f >= 0).flatMap(f => extOpenings(f).filter(o => o.sill < .05 && !o.garage)), extN = ext.filter(o => o.w < .99);
  add(!extN.length, extN.length ? `${extN.length} Außentür(en) schmaler als 0,90 m lichte Breite` : 'Haustür und Außentüren mit mindestens 0,90 m lichter Breite');
  add((H().y0 || 0) < .03 && !(H().cellar && fy(f0) > .2), fy(f0) > .03 ? `Erdgeschoss liegt ${fmt(fy(f0))} m über Gelände: stufenloser Zugang braucht eine Rampe (höchstens 6 % Gefälle, also ca. ${fmt(fy(f0) / .06, 1)} m lang) oder Geländeanpassung` : 'Eingang stufenlos erreichbar');
  for (const r of HR().filter(q => VF_TYPES.has(q.type))) { const w = r.poly ? Math.min(...(() => { const b = polyBox(r.poly); return [b[2] - b[0], b[3] - b[1]]; })()) : Math.min(r.w, r.d); if (w < 1.2) add(false, `${r.name}: Flur nur ${fmt(w)} m breit (mindestens 1,20 m)`); }
  for (const r of HR().filter(q => ['bad', 'wc'].includes(q.type))) {
    const fix = S.items.filter(i => !i.b && i.f === r.f && LIB[i.k]?.wet && roomHas(r, i.x, i.z)).map(itemBox), b = r.poly ? polyBox(r.poly) : [r.x, r.z, r.x + r.w, r.z + r.d]; let fits = false;
    for (let x = b[0] + .1; x + 1.2 <= b[2] - .1 && !fits; x += .1) for (let z = b[1] + .1; z + 1.2 <= b[3] - .1 && !fits; z += .1) if (roomHas(r, x, z) && roomHas(r, x + 1.2, z + 1.2) && !fix.some(q => x < q[2] && x + 1.2 > q[0] && z < q[3] && z + 1.2 > q[1])) fits = true;
    add(fits, `${r.name}: ${fits ? 'Bewegungsfläche 1,20 × 1,20 m frei' : 'keine freie Bewegungsfläche 1,20 × 1,20 m vor den Sanitärobjekten'}`);
    if (r.type === 'bad') { const sh = S.items.some(i => !i.b && i.f === r.f && ['dusche', 'walkin'].includes(i.k) && roomHas(r, i.x, i.z)); add(sh, `${r.name}: ${sh ? 'Dusche vorhanden (bodengleich ausführen, 1,20 × 1,20 m)' : 'keine Dusche – für Barrierefreiheit bodengleiche Dusche vorsehen'}`); }
  }
  const stairs = S.items.filter(i => LIB[i.k]?.stair && !i.b); if (FL().filter(f => f >= 0 && !isDG(f)).length > 1) add(stairs.every(i => i.w >= 1.0), stairs.length ? (stairs.every(i => i.w >= 1.0) ? 'Treppe mindestens 1,00 m breit (Treppenlift nachrüstbar)' : 'Treppe schmaler als 1,00 m – Treppenlift wird eng') : 'Mehrgeschossig: Treppe einzeichnen und Breite prüfen');
  return out;
}
function renderNach() {
  const el = $('#pNach'); if (!el) return; const D = din277(), A = abstandsflaechen(), St = stellplaetze(), B = barrierefrei(), P = S.permit || {};
  el.innerHTML = `<div class="h3">Flächen nach DIN 277</div><table class="tbl"><thead><tr><th>Geschoss</th><th style="text-align:right">BGF</th><th style="text-align:right">NRF</th><th style="text-align:right">KGF</th></tr></thead><tbody>${D.rows.map(r => `<tr><td>${fname(r.f)}</td><td style="text-align:right">${fmt(r.B, 1)}</td><td style="text-align:right">${fmt(r.N, 1)}</td><td style="text-align:right">${fmt(r.K, 1)}</td></tr>`).join('')}
  <tr><td><b>Summe</b></td><td style="text-align:right"><b>${fmt(D.bgf, 1)}</b></td><td style="text-align:right"><b>${fmt(D.nrf, 1)}</b></td><td style="text-align:right"><b>${fmt(D.kgf, 1)}</b></td></tr></tbody></table>
  <p class="note" style="margin:0">m² · NRF zwischen den Wandoberflächen = Nutzfläche ${fmt(D.nuf, 1)} + Technikfläche ${fmt(D.tf, 1)} + Verkehrsfläche ${fmt(D.vf, 1)} · Wohnfläche (WoFlV) ${fmt(D.wfl, 1)} m²</p>
  <p class="kpi"><b>${fmt(D.bri, 0)} m³</b><span>Brutto-Rauminhalt (umbauter Raum), davon Dach ca. ${fmt(D.roofV, 0)} m³ · GRZ ${fmt(D.grz, 2)} · GFZ ${fmt(D.gfz, 2)}</span></p>
  <div class="h3">Abstandsflächen</div><div class="g2"><label class="f">Faktor (H × …)<input type="number" step=".05" min=".2" max="1" data-pm="abstF" value="${P.abstF ?? .4}"></label><label class="f">Mindesttiefe m<input type="number" step=".5" min="0" max="10" data-pm="abstMin" value="${P.abstMin ?? 3}"></label></div>
  <label class="ck"><input type="checkbox" id="abstShow" ${ui.abst ? 'checked' : ''}> im Lageplan und in 3D zeigen</label>
  <ul class="chk">${A.areas.map((q, i) => `<li class="${q.over > .05 ? 'warn' : 'ok'}">Wand ${i + 1} (${fmt(q.L, 1)} m): H = ${fmt(q.H)} m, Tiefe ${fmt(q.T)} m${q.over > .05 ? ` – reicht ${fmt(q.over)} m über die Grenze` : ''}</li>`).join('')}</ul>
  <div class="h3">Stellplätze</div><div class="g3"><label class="f">Wohneinheiten<input type="number" min="1" max="20" step="1" data-pm="we" value="${St.we}"></label><label class="f">Stellplätze je WE<input type="number" min="0" max="4" step=".5" data-pm="perWE" value="${St.per}"></label><label class="f">weitere offene Stellplätze<input type="number" min="0" max="20" step="1" data-pm="extra" value="${P.extra ?? 0}"></label></div>
  <p class="note" style="margin:0" ${St.ok ? '' : 'style="color:#c0392b"'}>${St.ok ? '✓' : '✗'} benötigt ${St.need}, vorhanden ${St.have} (Garagen und Carports im Lageplan zählen mit). Die Zahl je Wohneinheit regelt die Stellplatzsatzung der Gemeinde.</p>
  <div class="h3">Barrierefreiheit (DIN 18040-2)</div><ul class="chk">${B.map(q => `<li class="${q.ok ? 'ok' : 'warn'}">${esc(q.t)}</li>`).join('')}</ul>
  <p class="note" style="margin:0">Alle Werte sind Richtwerte nach den üblichen Regeln. Maßgeblich sind Landesbauordnung, Bebauungsplan und die Prüfung durch Entwurfsverfasser und Bauamt.</p>`;
  el.querySelectorAll('[data-pm]').forEach(inp => inp.onchange = () => { push(); S.permit = { ...(S.permit || {}), [inp.dataset.pm]: +inp.value }; commit(); });
  $('#abstShow').onchange = e => { ui.abst = e.target.checked; saveUi(); build(); };
}
function buildAbst() {
  if (!ui.abst || !(ui.site || ui.mode === 'aussen')) return; const A = abstandsflaechen();
  for (const q of A.areas) { const sh = new THREE.Shape(q.poly.map(([x, z]) => new THREE.Vector2(x, -z))), m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: q.over > .05 ? '#e74c3c' : '#2ecc71', transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = .12; add(m, { deco: 1 }); }
}
