/* ---------- Kosten ---------- */
function costMeasures() {
  const h = H(), c = C(), M = {}, add = (k, v) => { if (v > 0) M[k] = (M[k] || 0) + v; };
  const hr = HR().filter(r => FL().includes(r.f)), wfl = hr.filter(r => r.f >= 0).reduce((a, r) => a + roomArea(r), 0);
  const fpA = isFree() ? houseArea() : h.w * h.d; add('gebaeude', wfl || fpA * h.floors * .8); if (h.cellar) add('keller', fpA);
  add('aushub', excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6).vol);
  const m = model || compute();
  let gr = h.z + 2; for (const o of S.objects) if (o.conn && Object.values(o.conn).some(Boolean)) gr += Math.hypot(o.x - (h.x + h.w / 2), o.z - (h.z + h.d / 2)) * .9;
  if (c.regen !== 'kanal') gr += Math.hypot(c.zis.x - (h.x + h.w / 2), c.zis.z - (h.z + h.d)); add('graben', gr);
  ['strom', 'wasser', 'telekom'].forEach(k => add('ha_' + k, 1)); if (c.heat === 'gas') add('ha_gas', 1); add('ha_kanal', 1); add('schacht', 1);
  const rc = rainNow(); if (c.regen === 'zisterne') { add('zisterne', 1); add('rigole', rc.rig); } else if (c.regen === 'versickerung') add('rigole', rc.rig);
  for (const rt of m.rts) { if (rt.scope === 'main' || rt.fbh) continue; let L = 0; for (let i = 1; i < rt.pts.length; i++) L += Math.hypot(rt.pts[i][0] - rt.pts[i - 1][0], rt.pts[i][1] - rt.pts[i - 1][1], rt.pts[i][2] - rt.pts[i - 1][2]); add('l_' + rt.m, L); }
  const allR = HR().filter(r => FL().includes(r.f)).concat(S.rooms.filter(r => r.b));
  add('fbh', allR.filter(r => HEAT.has(r.type)).reduce((a, r) => a + roomArea(r), 0)); add({ wp: 'wp', sole: 'sole', gas: 'therme', oel: 'oel', pellet: 'pellet', fern: 'fern' }[c.heat], 1); if (c.heat === 'sole') add('sonde', energyNow().sonde);
  const hk = HR().filter(r => FL().includes(r.f) && heatedRoom(r) && emitOf(r) === 'hk').length; add('hk', hk); if (hk) M.fbh = Math.max(0, (M.fbh || 0) - HR().filter(r => FL().includes(r.f) && heatedRoom(r) && emitOf(r) === 'hk').reduce((a, r) => a + roomArea(r), 0));
  add('kamin', S.items.filter(i => i.k === 'kamin').length); add('schornstein', (model?.chs || []).reduce((a, ch) => a + (ch.top - ch.y0), 0));
  add('bad', allR.filter(r => r.type === 'bad').length); add('wc', allR.filter(r => r.type === 'wc').length); add('nass', allR.filter(r => r.type === 'kueche' || r.type === 'hwr').length);
  const ci = allCircuits(); add('uv', ci.length); add('kreis', ci.reduce((a, u) => a + u.rows.length, 0));
  const ic = k => S.items.filter(i => i.k === k).length;
  add('sd', ic('steckdose') + ic('steckdose2') + ic('geraet') + ic('herd')); add('schalter', ic('schalter')); add('leuchte', ic('leuchte')); add('netz', ic('netz') + ic('tv')); add('rwm', ic('rwm'));
  add('einrichtung', S.items.filter(i => ['moebel', 'deko', 'licht'].includes(LIB[i.k].g)).reduce((a, i) => a + itemPrice(i), 0)); add('oberflaechen', finishTable().cost);
  add('wallbox', S.objects.filter(o => (o.k === 'garage' || o.k === 'doppelgarage') && o.conn?.strom).length);
  if (S.pv.on) add('pv', pvNow().kwp);
  const area = o => o.shape === 'oval' ? Math.PI * o.w * o.d / 4 : o.w * o.d;
  for (const o of S.objects) { const K = KINDS[o.k]; if (K.g === 'bau') add('b_' + o.k, area(o) * (o.floors || 1)); else if (K.g === 'wasser') add(o.k, area(o)); else if (K.g === 'flaeche') add('f_' + (o.mat === 'beton' ? 'pflaster' : o.mat), objArea(o)); else if (K.plant) add('pflanzen', (PLANTS[o.sp]?.price || 0) * (o.n || 1)); else if (K.g === 'garten' || K.g === 'bewaesserung') add('garten_el', K.price || 0); else if (K.g === 'licht') add('aussenlicht', K.price || 0); else if (K.g === 'anbau') add('anbau', K.price || 0); else add('baum', 1); }
  if (S.facade?.roll) add('rolllaeden', facadeQty().rows.find(r => r.n.startsWith('Rollläden'))?.q || 0);
  for (const f of S.fences) { const L = fenceLength(f) - (f.gates || []).reduce((a, g) => a + g.w, 0); add('z_' + f.t, f.t === 'mauer' || f.t === 'gabione' ? L * f.h : L); for (const g of f.gates || []) add('t_' + g.k, 1); }
  return M;
}
const eur = v => Math.round(v).toLocaleString('de-DE') + ' €';
function tradeCosts() { const cs = costs(S, costMeasuresU()); if (!tradeOn()) return cs; const rows0 = cs.rows.filter(r => r.u !== '%' && tradeCost(r)), net = rows0.reduce((a, r) => a + r.sum, 0), rows = [...rows0, ...cs.rows.filter(r => r.u === '%').map(r => ({ ...r, p: net, sum: net * r.q / 100 }))], byG = {}; for (const q of rows) byG[q.g] = (byG[q.g] || 0) + q.sum; return { rows, net, total: rows.reduce((a, q) => a + q.sum, 0), byG }; }
function costTable(cs, compact) {
  const groups = [...new Set(cs.rows.map(r => r.g))];
  return `<table class="qty kv">${groups.map(g => `<tr class="grp"><th colspan="${compact ? 2 : 4}">${esc(g)}</th><th style="text-align:right">${eur(cs.byG[g])}</th></tr>${compact ? '' : cs.rows.filter(r => r.g === g).map(r => `<tr><td>${esc(r.n)}</td><td style="text-align:right">${r.u === '%' ? '' : fmt(r.q, r.u === 'Stk' ? 0 : 1)}</td><td>${r.u === '%' ? fmt(r.q, 0) + ' %' : r.u}</td><td style="text-align:right">${r.u === '%' ? '' : eur(r.p)}</td><td style="text-align:right">${eur(r.sum)}</td></tr>`).join('')}`).join('')}
  <tr class="grp"><th colspan="${compact ? 2 : 4}">Summe brutto</th><th style="text-align:right">${eur(cs.total)}</th></tr></table>`;
}
function renderCost() {
  const el = $('#pCost'); if (!el) return; const cs = tradeCosts();
  el.innerHTML = `<p class="kpi"><b>${eur(cs.total)}</b><span>geschätzte Kosten brutto${tradeOn() ? ` · Gewerk ${TR().n}` : ''}</span></p>
  <label class="ck"><input type="checkbox" id="costAll" ${ui.costAll ? 'checked' : ''}> Alle Positionen zeigen</label>
  ${costTable(cs, !ui.costAll)}
  ${(() => { const F = finishTable(); return F.tot.length ? `<details><summary class="h3" style="cursor:pointer">Materialmengen Wand, Boden und Decke</summary><table class="tbl"><thead><tr><th>Material</th><th style="text-align:right">Menge</th><th style="text-align:right">Material €</th></tr></thead><tbody>${F.tot.map(q => `<tr><td>${esc(q.n)}<br><small>${esc(q.hint || '')}</small></td><td style="text-align:right">${fmt(q.q, 1)} ${q.u}</td><td style="text-align:right">${eur(q.q * q.p)}</td></tr>`).join('')}</tbody></table><p class="note" style="margin:0">Aus ${F.per.length} Räumen mit festgelegten Oberflächen, Öffnungen abgezogen, mit Verschnitt. Nur Material, ohne Arbeitslohn.</p></details>` : ''; })()}
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="costEdit">Preise anpassen…</button><button class="btn" id="costCsv">Als CSV</button></div>
  <p class="note" style="margin:0">Grobe Schätzung aus den Mengen des Modells mit Richtpreisen (brutto). Preise schwanken regional und mit der Ausstattung stark – für Angebote und Finanzierung immer Fachleute fragen.</p>`;
  $('#costAll').onchange = e => { ui.costAll = e.target.checked; saveUi(); renderCost(); };
  $('#costEdit').onclick = editPrices; $('#costCsv').onclick = () => exportCosts(cs);
}
async function editPrices() {
  const groups = [...new Set(PRICES.map(p => p[1]))];
  const r = await ask('Preise anpassen', `<p class="note" style="margin:0">Einheitspreise brutto in Euro. Leer lassen = Richtwert.</p><div class="scroll" style="max-height:60vh">${groups.map(g => `<div class="h3">${esc(g)}</div><div class="g2">${PRICES.filter(p => p[1] === g).map(([k, , n, u, d]) => `<label class="f">${esc(n)} (${u === '%' ? '%' : '€/' + u})<input name="${k}" type="number" step="any" min="0" placeholder="${d}" value="${Number.isFinite(S.prices[k]) ? S.prices[k] : ''}"></label>`).join('')}</div>`).join('')}</div>`, [['Abbrechen', ''], ['Alle auf Richtwert', 'reset', 2], ['Übernehmen', 'ok', 1]], true);
  if (!r) return; push();
  if (r.v === 'reset') S.prices = {}; else for (const [k] of PRICES) { const v = parseFloat(String(r[k] ?? '').replace(',', '.')); if (Number.isFinite(v) && v >= 0) S.prices[k] = v; else delete S.prices[k]; }
  commit();
}
function exportCosts(cs = tradeCosts()) {
  const rows = [['Gewerk', 'Position', 'Menge', 'Einheit', 'Einheitspreis €', 'Gesamt €']].concat(cs.rows.map(r => [r.g, r.n, r.u === '%' ? fmt(r.q, 0) : fmt(r.q, 2), r.u, r.u === '%' ? '' : fmt(r.p, 2), fmt(r.sum, 2)]), [['', 'Summe brutto', '', '', '', fmt(cs.total, 2)]]);
  return exportFile(`${S.name || 'Haus'} – Kostenschätzung.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}

/* ---------- Regenwasser, Photovoltaik, Sonne, Gelände ---------- */
function rainNow() {
  const h = H(), ov = h.roof === 'flach' ? 0 : OV, roofs = [{ a: (h.w + 2 * ov) * (h.d + 2 * ov), c: RUNOFF[h.roof] }];
  for (const o of S.objects) if (KINDS[o.k].g === 'bau') roofs.push({ a: o.w * o.d, c: RUNOFF[o.roof] || .8 });
  const surfaces = S.objects.filter(o => KINDS[o.k].g === 'flaeche' && o.mat !== 'beet').map(o => ({ a: o.w * o.d, c: RUNOFF[o.mat] ?? .5 }));
  const R0 = S.rain; return rainCalc({ roofs, surfaces, mm: R0.mm, persons: R0.persons, garden: R0.garden, rain: R0.storm, pore: R0.pore, kf: R0.kf });
}
function pvNow() { const faces = simpleRoof() ? pvRoof(houseRoof(), S.loc.north, S.loc.lat) : pvField(), on = faces.filter((F, i) => F.flat || S.pv.faces[i]); return { faces, kwp: on.reduce((a, F) => a + F.kwp, 0), kwh: on.reduce((a, F) => a + F.kwh, 0), n: on.reduce((a, F) => a + F.n, 0) }; }
// Sonnenstunden an einem Punkt für einen Tag (Blick zur Sonne alle 10 Minuten, Verschattung durch Gebäude, Bäume, Zäune)
function sunHours(x, z, y0, dateStr) {
  const [Y, Mo, D] = dateStr.split('-').map(Number); let hrs = 0; const rc = new THREE.Raycaster(), casters = [];
  world.traverse(o => { if (o.isMesh && o.castShadow && o.visible !== false) casters.push(o); });
  for (let t = 4; t <= 22; t += 1 / 6) {
    const sp = sunPos(deTime(Y, Mo - 1, D, t), S.loc.lat, S.loc.lon); if (sp.alt <= 1) continue;
    const v = sunVec(sp.alt, sp.az, S.loc.north); rc.set(Wv(x, y0, z), new THREE.Vector3(v[0], v[1], -v[2])); rc.far = 200;
    if (!rc.intersectObjects(casters, false).length) hrs += 1 / 6;
  }
  return hrs;
}
function applySun() {
  const on = ui.sun?.on; $('#sunbar').style.display = on && ui.mode !== 'grundriss' ? 'flex' : 'none';
  if (!on) { fitSun(); sun.intensity = ui.night ? .05 : dark ? 1.4 : 2.2; invalidate(); return; }
  const [Y, Mo, D] = (ui.sun.date || '2026-06-21').split('-').map(Number), sp = sunPos(deTime(Y, Mo - 1, D, ui.sun.hour), S.loc.lat, S.loc.lon);
  const v = sunVec(Math.max(sp.alt, .5), sp.az, S.loc.north), t = sun.target.position;
  sun.position.set(t.x + v[0] * 70, t.y + v[1] * 70, t.z - v[2] * 70); sun.intensity = ui.night ? .05 : sp.alt > 0 ? (dark ? 1.4 : 2.4) * Math.min(1, .25 + sp.alt / 30) : .05;
  const hh = Math.floor(ui.sun.hour), mm = Math.round((ui.sun.hour - hh) * 60);
  $('#sunVal').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} Uhr · ${sp.alt > 0 ? `Sonnenhöhe ${fmt(sp.alt, 0)}°, aus ${compass(sp.az)} (${fmt(sp.az, 0)}°)` : 'Sonne untergegangen'}`;
  invalidate();
}
async function showSunHours() {
  const d = ui.sun?.date || '2026-06-21', h = H(), spots = S.objects.filter(o => ['terrasse', 'pool', 'teich', 'beet'].includes(o.k)).map(o => [o.name, o.x, o.z]);
  spots.push(['Garten hinter dem Haus', h.x + h.w / 2, Math.min(S.plot.d - 1, h.z + h.d + (S.plot.d - h.z - h.d) / 2)], ['Vorgarten', h.x + h.w / 2, Math.max(1, h.z / 2)]);
  const rows = spots.map(([n, x, z]) => [n, sunHours(x, z, tY(x, z) + .4, d)]);
  ask('Sonnenstunden am ' + d.split('-').reverse().join('.'), `<table class="qty kv">${rows.map(([n, v]) => `<tr><td>${esc(n)}</td><td style="text-align:right"><b>${fmt(v, 1)} h</b></td></tr>`).join('')}</table><p class="note" style="margin:0">Direkte Sonne in 0,4 m Höhe, berechnet alle 10 Minuten mit Verschattung durch Haus, Nebengebäude, Bäume und Zäune. Ort ${fmt(S.loc.lat, 2)}° N, ${fmt(S.loc.lon, 2)}° O, ohne Wolken und ohne Nachbarbebauung.</p>`, [['Schließen', 'ok', 1]]);
}

/* ---------- Heizung und Energie ---------- */
function energyNow() {
  const L = (model || compute()).loads || roomLoads(), vals = Object.values(L), H2 = vals.reduce((a, q) => a + q.HT + q.HV, 0), load = vals.reduce((a, q) => a + q.W, 0);
  const area = HR().filter(r => L[r.id]).reduce((a, r) => a + roomArea(r), 0) + S.rooms.filter(r => r.b && L[r.id]).reduce((a, r) => a + roomArea(r), 0);
  return { ...energyBalance({ H: H2, load, persons: S.energy.persons, gen: C().heat, emit: C().emit, pvKwh: S.pv.on ? pvNow().kwh : 0, bat: S.energy.bat, gt: S.energy.gt, area }), H: H2, load, area };
}
function renderEnergy() {
  const el = $('#pEnergy'); if (!el) return; const E = S.energy, en = energyNow(), L = model?.loads || {}, G = GENS[C().heat], kwh = v => fmt(v, 0) + ' kWh';
  const rows = [['Heizlast Gebäude', `${fmt(en.load / 1000, 1)} kW (${fmt(en.area ? en.load / en.area : 0, 0)} W/m²)`], ['Wärmeerzeuger', `${G.n}, ca. <b>${en.size} kW</b>`],
    ['Heizwärme im Jahr', kwh(en.heat)], ['Warmwasser im Jahr', kwh(en.dhw)], ...(en.jaz ? [['Jahresarbeitszahl (Richtwert)', fmt(en.jaz, 1)], ['Strom für die Wärmepumpe', kwh(en.heatEl)]] : [[{ fern: 'Fernwärme', gas: 'Gas', oel: 'Heizöl', pellet: 'Pellets' }[G.src], kwh(en.fuel) + (en.pellets ? ` (ca. ${fmt(en.pellets, 1)} t)` : '') + (en.oelL ? ` (ca. ${fmt(en.oelL, 0)} l)` : '')]]),
    ['Haushaltsstrom', kwh(en.house)], ...(S.pv.on ? [['PV-Ertrag', kwh(pvNow().kwh)], ['Eigenverbrauch', `${kwh(en.ev)} (${fmt(en.evShare * 100, 0)} % des Ertrags)`], ['Autarkie', fmt(en.aut * 100, 0) + ' %'], ['Einspeisung', kwh(en.feed)]] : []),
    ['Energiekosten im Jahr (Richtwert)', '<b>' + eur(en.cost) + '</b>'], ...(en.sonde ? [['Erdsonden', `${en.sondes} × ca. ${fmt(en.sonde / en.sondes, 0)} m (${fmt(en.sonde, 0)} m gesamt)`]] : []), ...(en.lager ? [['Pelletlager', `ca. ${fmt(en.lager, 1)} m³`]] : []), ...(en.tank ? [['Öltank (1,2 Jahresmengen)', `ca. ${fmt(Math.max(3000, en.tank), 0)} l`]] : [])];
  const rr = HR().filter(r => L[r.id]).concat(S.rooms.filter(r => r.b && L[r.id]));
  el.innerHTML = `<div class="g2">${sel('energy.std', 'Gebäudestandard', E.std, Object.entries(STANDARDS).map(([k, v]) => [k, v.n]))}${num('energy.te', 'Norm-Außentemperatur °C', E.te, 1, -30, 5)}${num('energy.persons', 'Personen im Haushalt', E.persons, 1, 1, 20)}${num('energy.bat', 'Batteriespeicher kWh', E.bat, 1, 0, 100)}</div>
  <p class="kpi"><b>${fmt(en.load / 1000, 1)} kW</b><span>Heizlast · ${en.size} kW Wärmeerzeuger · ${eur(en.cost)} Energiekosten im Jahr</span></p>
  <table class="qty kv">${rows.map(([a, b]) => `<tr><td>${a}</td><td style="text-align:right">${b}</td></tr>`).join('')}</table>
  <details><summary class="h3" style="cursor:pointer">Heizlast je Raum</summary><table class="qty kv"><tr><th>Raum</th><th>°C</th><th>Heizlast</th><th>Heizfläche</th></tr>${rr.map(r => { const q = L[r.id], e = r.b ? 'fbh' : emitOf(r); return `<tr><td>${esc(r.name)} <small>${r.b ? esc(S.objects.find(o => o.id === r.b)?.name || '') : fname(r.f)}</small></td><td>${q.dT + E.te}</td><td style="text-align:right">${fmt(q.W, 0)} W</td><td>${EMIT[e][0]}${e === 'hk' ? ` ${fmt(radiatorLen(q.W).len, 1)} m` : ''}</td></tr>`; }).join('')}</table></details>
  <p class="note" style="margin:0">Überschlag angelehnt an DIN EN 12831 mit typischen U-Werten des Gebäudestandards, Gradtagzahl ${fmt(E.gt, 0)} Kd, Energiepreise ${fmt(PRICE_E.strom * 100, 0)} ct (Strom), ${fmt(PRICE_E.wpstrom * 100, 0)} ct (WP-Tarif), Einspeisung ${fmt(PRICE_E.feed * 100, 0)} ct je kWh. Ersetzt nicht die Heizlastberechnung durch Fachleute.</p>`;
  bind('#pEnergy');
}

/* ---------- Bestandsdokumentation ---------- */
function renderAsb() {
  const el = $('#pAsb'); if (!el) return; const h = H(), P = S.plot;
  el.innerHTML = `<p class="note" style="margin:0">Vor dem Verfüllen einmessen: Verlauf im Lageplan anklicken, Tiefe und Datum eintragen, Foto mit Zollstock zuordnen. So findest du jede Leitung auch Jahre später wieder.</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn pri" id="asbNew">Leitung einmessen</button>${S.asbuilt.length ? '<button class="btn" id="asbCsv">Als CSV</button>' : ''}</div>
  ${S.asbuilt.map(a => { const ph = S.photos.filter(p => p.asb === a.id).length, first = refMeasure(h, P, ...a.pts[0]), last = refMeasure(h, P, ...a.pts.at(-1)); return `<div class="obj ${ui.selAsb === a.id ? 'on' : ''}" data-asb="${esc(a.id)}"><div class="top"><i class="dot" style="background:${MED[a.m].c}"></i><input type="text" data-a="name" value="${esc(a.name)}" aria-label="Bezeichnung"><button class="x" data-del aria-label="Löschen">×</button></div>
    <div class="g4"><label class="f">Leitung<select data-a="m">${Object.entries(MED).map(([k, m]) => `<option value="${k}" ${k === a.m ? 'selected' : ''}>${m.n}</option>`).join('')}</select></label><label class="f">Tiefe m<input type="number" step=".05" data-a="depth" value="${a.depth}"></label><label class="f" style="grid-column:span 2">Datum<input type="date" data-a="date" value="${a.date}"></label></div>
    <small>${a.pts.length > 1 ? `${fmt(polyLen(a.pts), 1)} m · ` : ''}Anfang: ${esc(first.corner)} (${esc(first.border)})${a.pts.length > 1 ? `<br>Ende: ${esc(last.corner)} (${esc(last.border)})` : ''}${ph ? `<br>${ph} Foto${ph > 1 ? 's' : ''}` : ''}</small>
    <label class="f">Notiz<textarea data-a="note" rows="2">${esc(a.note)}</textarea></label></div>`; }).join('')}`;
  $('#asbNew').onclick = () => { ui.site = true; ui.bld = null; ui.tool = 'asbuilt'; if (ui.mode !== 'grundriss') setMode('grundriss'); else { renderFloors(); renderTools(); setMode('grundriss', true); ui.site = true; } renderTools(); toast('Verlauf im Lageplan anklicken, Enter beendet.'); };
  $('#asbCsv')?.addEventListener('click', exportAsbuilt);
  el.querySelectorAll('[data-asb]').forEach(c => {
    const a = S.asbuilt.find(q => q.id === c.dataset.asb);
    c.querySelectorAll('[data-a]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.a; a[k] = k === 'depth' ? clamp(+inp.value || 0, 0, 8) : inp.value; commit(); });
    c.querySelector('[data-del]').onclick = () => { push(); S.asbuilt = S.asbuilt.filter(q => q !== a); S.photos.forEach(p => { if (p.asb === a.id) p.asb = null; }); commit(); };
  });
}
function exportAsbuilt() {
  const h = H(), P = S.plot, rows = [['Bezeichnung', 'Leitung', 'Datum', 'Tiefe m', 'Länge m', 'Punkt', 'x m', 'z m', 'Bezug Hausecke', 'Bezug Grenze', 'Notiz']];
  for (const a of S.asbuilt) a.pts.forEach((p, i) => { const r = refMeasure(h, P, ...p); rows.push([a.name, MED[a.m].n, a.date, fmt(a.depth), fmt(polyLen(a.pts)), i + 1, fmt(p[0]), fmt(p[1]), r.corner, r.border, i ? '' : a.note]); });
  return exportFile(`${S.name || 'Haus'} – Bestandsplan.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}

