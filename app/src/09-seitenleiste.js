/* ---------- Overlays ---------- */
function renderFloors() {
  const fl = FL(), b = curBld(); if (b) ui.f = clamp(ui.f || 0, 0, (b.floors || 1) - 1); else if (!fl.includes(ui.f)) ui.f = fl.includes(0) ? 0 : fl[0];
  const show = ['innen', 'grundriss', 'begehen'].includes(ui.mode);
  const blds = S.objects.filter(o => KINDS[o.k].rooms);
  if (!b) ui.bld = null;
  const chips = (ui.mode === 'grundriss' ? [`<button class="chip ${ui.site ? 'sel' : ''}" data-site="1">Lageplan</button>`] : [])
    .concat(fl.map(f => `<button class="chip ${f === ui.f && !ui.site && !b ? 'sel' : ''}" data-f="${f}">${fname(f)}</button>`))
    .concat(ui.mode === 'begehen' ? [] : blds.flatMap(o => Array.from({ length: o.floors || 1 }, (_, i) => `<button class="chip ${b === o && !ui.site && (o.floors > 1 ? ui.f === i : true) ? 'sel' : ''}" data-b="${esc(o.id)}" data-bf="${i}">${esc(o.name)}${o.floors > 1 ? ' ' + (i ? i + '. OG' : 'EG') : ''}</button>`)));
  $('#floors').innerHTML = show ? chips.join('') : '';
  $('#floors').querySelectorAll('button').forEach(b => b.onclick = () => {
    if (b.dataset.site) { ui.site = true; ui.bld = null; } else if (b.dataset.b) { ui.site = false; ui.bld = b.dataset.b; ui.f = +b.dataset.bf || 0; } else { ui.site = false; ui.bld = null; ui.f = +b.dataset.f; }
    calib = []; drawFx(); renderRooms(); renderUnder(); setMode(ui.mode); if (ui.site) ui.site = true;
  });
}
function renderTools() {
  const el = $('#tools');
  if (ui.mode !== 'grundriss') { el.innerHTML = ''; setHint(); return; }
  const T2 = ui.site ? [['select', 'Auswählen / verschieben'], ['fence', 'Zaun zeichnen'], ['area', 'Gartenfläche'], ['gate', 'Tor setzen'], ['asbuilt', 'Leitung einmessen'], ['draw', 'Hausumriss zeichnen'], ['move', 'Unterlage verschieben'], ['calib', 'Maßstab (2 Punkte)']]
    : [['select', 'Auswählen'], ...(isFree() && !curBld() ? [['wall', 'Wand zeichnen'], ['arc', 'Bogenwand'], ['roomfind', 'Raum erkennen']] : [['draw', 'Raum zeichnen']]), ['elsym', ui.elSym === false ? 'Elektro einblenden' : 'Elektro ausblenden'], ...(curBld() ? [] : [['opening', isFree() ? 'Fenster / Tür' : 'Fenster / Außentür']]), ...(ui.tool === 'place' && LIB[ui.placeK] ? [['place', LIB[ui.placeK].n + ' setzen']] : []), ['move', 'Unterlage verschieben'], ['calib', 'Maßstab (2 Punkte)']];
  if (!T2.some(t => t[0] === ui.tool)) ui.tool = 'select';
  el.innerHTML = T2.map(([k, l]) => `<button class="chip tool ${ui.tool === k ? 'sel' : ''}" data-t="${k}">${l}</button>`).join('') + (ui.tool === 'wall' || ui.tool === 'arc' ? `<select id="wallK" class="chip" aria-label="Wandart"><option value="">Wandart automatisch</option>${Object.entries(WALLK).map(([k, q]) => `<option value="${k}" ${ui.wallK === k ? 'selected' : ''}>${q.n} ${fmt(q.t * 100, 1)} cm</option>`).join('')}</select>` : '');
  $('#wallK')?.addEventListener('change', e => { ui.wallK = e.target.value || null; });
  el.querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.t === 'elsym') { ui.elSym = ui.elSym === false; saveUi(); renderTools(); build(); return; } ui.tool = b.dataset.t; calib = []; draft = null; hover = null; drawFx(); renderTools(); });
  setHint();
}
function renderLayers() {
  $('#layers').innerHTML = Object.entries(MED).map(([k, m]) => `<button class="chip" data-l="${k}" aria-pressed="${ui.layers[k]}"><i style="background:${m.c}"></i>${m.n}</button>`).join('');
  $('#layers').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.l; ui.layers[k] = !ui.layers[k]; b.setAttribute('aria-pressed', ui.layers[k]); applyVis(); drawSection(); saveUi(); });
}
$('#tLabels').onclick = e => { ui.labels = !ui.labels; e.currentTarget.setAttribute('aria-pressed', ui.labels); applyVis(); saveUi(); };
$('#tFlow').onclick = e => { ui.flow = !ui.flow; e.currentTarget.setAttribute('aria-pressed', ui.flow); build(); drawSection(); saveUi(); if (ui.flow) toast('Fluss: Strom gelb, Kaltwasser blau, Warmwasser rot – Teilchen laufen in Flussrichtung.'); };
// Sonnenstand-Leiste
function syncSunbar() { const on = !!ui.sun?.on; $('#tSun').setAttribute('aria-pressed', on); if (!on) return; $('#sunDate').value = ui.sun.date; $('#sunHour').value = ui.sun.hour; }
let sunTimer = 0;
$('#tSun').onclick = () => { ui.sun = { date: '2026-06-21', hour: 15, ...(ui.sun || {}), on: !ui.sun?.on }; if (!ui.sun.on) { clearInterval(sunTimer); sunTimer = 0; $('#sunPlay').setAttribute('aria-pressed', false); } syncSunbar(); applySun(); saveUi(); if (ui.sun.on) toast(`Sonne für ${S.loc.place || `${fmt(S.loc.lat, 1)}° N`} · Datum und Uhrzeit unten einstellen.`); };
$('#sunDate').onchange = e => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { ui.sun.date = e.target.value; applySun(); saveUi(); } };
$('#sunHour').oninput = e => { ui.sun.hour = +e.target.value; applySun(); };
$('#sunHour').onchange = saveUi;
$('#sunPlay').onclick = e => { if (sunTimer) { clearInterval(sunTimer); sunTimer = 0; e.currentTarget.setAttribute('aria-pressed', false); return; } e.currentTarget.setAttribute('aria-pressed', true); sunTimer = setInterval(() => { ui.sun.hour = ui.sun.hour >= 21.75 ? 5 : ui.sun.hour + .25; $('#sunHour').value = ui.sun.hour; applySun(); }, 180); };
$('#sunHrs').onclick = showSunHours;
$('#tNight').onclick = e => { ui.night = !ui.night; e.currentTarget.setAttribute('aria-pressed', ui.night); saveUi(); build(); applyNight(); };
$('#tSoil').onclick = e => { ui.soilT = !ui.soilT; e.currentTarget.setAttribute('aria-pressed', ui.soilT); applyVis(); saveUi(); };
document.querySelectorAll('#modes button').forEach(b => b.onclick = () => setMode(b.dataset.mode));

/* ---------- Seitenleiste ---------- */
const num = (k, l, v, st = .05, mn = '', mx = '') => `<label class="f">${l}<input type="number" data-k="${k}" value="${v}" step="${st}" min="${mn}" max="${mx}"></label>`;
const sel = (k, l, v, opts) => `<label class="f">${l}<select data-k="${k}">${opts.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
function renderHaus() {
  const h = H(), P = S.plot;
  $('#pHaus').innerHTML = `<div class="h3">Grundstück</div>${P.poly ? '' : `<div class="g2">${num('plot.w', 'Breite (an der Straße) m', P.w, .5, 8, 120)}${num('plot.d', 'Tiefe m', P.d, .5, 10, 200)}</div>`}${renderPlotCard()}
  <div class="h3">Lage des Hauses</div><div class="g2">${num('house.x', 'Abstand linke Grenze m', h.x, .25, 0)}${num('house.z', 'Abstand zur Straße m', h.z, .25, 0)}</div>
  <div class="h3">Baukörper</div>${S.objects.some(o => o.k === 'nachbarhaus') ? '' : '<div style="margin:0 0 8px"><button class="btn" id="nbAdd" title="Doppelhaus oder Reihenhaus: Nachbarhälfte als Bestand auf dem Nachbargrundstück">+ Nachbarhälfte (Doppelhaus)</button></div>'}${isFree() ? `<p class="kpi"><b>Freier Grundriss</b><span>${S.walls.length} Wände · Außenmaß ${fmt(h.w)} × ${fmt(h.d)} m${footprint(FL().find(f => f >= 0) ?? 0) ? ` · Grundfläche ${fmt(Math.abs(polyArea(footprint(FL().find(f => f >= 0) ?? 0))), 1)} m²` : ''}</span></p><p class="note" style="margin:0">Wände zeichnest du im Grundriss mit „Wand zeichnen“ und „Bogenwand“, Räume legt „Raum erkennen“ an.</p><button class="btn" id="freeOff">Zurück zum Rechteck-Haus</button>` : `<p class="note" style="margin:0">Schräge Wände, Rundungen und Vielecke: </p><button class="btn" id="freeOn">Freien Grundriss beginnen</button>`}<div class="g2">${isFree() ? '' : num('house.w', 'Breite m', h.w, .25, 4, 40) + num('house.d', 'Tiefe m', h.d, .25, 4, 40)}
  ${sel('house.floors', 'Vollgeschosse', String(h.floors), [['1', '1 (EG)'], ['2', '2 (EG + OG)'], ['3', '3']])}${num('house.fh', 'Geschosshöhe m', h.fh, .05, 2.4, 3.5)}</div>
  <label class="ck"><input type="checkbox" data-k="house.cellar" ${h.cellar ? 'checked' : ''}> Keller (KG, 2,60 m)</label>
  ${h.roof !== 'flach' ? `<div class="g2"><label class="ck" style="align-self:end"><input type="checkbox" data-k="house.dg" ${h.dg ? 'checked' : ''}> Dachgeschoss ausgebaut</label>${h.dg ? num('house.knee', 'Kniestock m', h.knee, .05, 0, 2) : '<span></span>'}</div>` : ''}
  <div class="g2">${sel('house.roof', 'Dachform', h.roof, ROOFS)}${num('house.pitch', 'Dachneigung °', h.pitch, 1, 3, 55)}
  ${sel('house.ridge', 'First', h.ridge, [['x', 'parallel zur Straße'], ['z', 'senkrecht zur Straße']])}<span></span>
  <label class="f">Fassade<input type="color" data-k="house.color" value="${h.color}"></label><label class="f">Dach<input type="color" data-k="house.roofColor" value="${h.roofColor}"></label></div>
  ${isFree() ? '<!--' : ''}<div class="h3">Gebäudeflügel (L-, U-, T-Form)</div>
  ${S.wings.map((q, i) => `<div class="obj" data-wg="${i}"><div class="top"><input type="text" data-q="name" value="${esc(q.name)}" aria-label="Name"><button class="x" data-del aria-label="Löschen">×</button></div><div class="g4">
    <label class="f">Seite<select data-q="side">${[['front', 'vorn'], ['back', 'hinten'], ['left', 'links'], ['right', 'rechts']].map(([k, l]) => `<option value="${k}" ${q.side === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${[['off', 'Versatz m'], ['w', 'Breite m'], ['d', 'Tiefe m']].map(([k, l]) => `<label class="f">${l}<input type="number" step=".25" data-q="${k}" value="${q[k]}"></label>`).join('')}
    <label class="f">Geschosse<select data-q="floors">${[1, 2, 3].filter(n => n <= h.floors).map(n => `<option ${q.floors === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="f">Dach<select data-q="roof">${[['flach', 'Flach'], ['pult', 'Pult'], ['sattel', 'Sattel']].map(([k, l]) => `<option value="${k}" ${q.roof === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f">Neigung °<input type="number" step="1" data-q="pitch" value="${q.pitch}"></label><label class="f">First<select data-q="ridge"><option value="x">quer</option><option value="z" ${q.ridge === 'z' ? 'selected' : ''}>längs</option></select></label></div>${phaseBtns('wings', q)}</div>`).join('')}
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="wgL">+ L-Form</button><button class="btn" id="wgU">+ U-Form</button><button class="btn" id="wgT">+ T-Form</button><button class="btn" id="wgAdd">+ Flügel</button></div>
  <p class="note" style="margin:0">Versatz = Lage entlang der Hausseite ab linker bzw. vorderer Ecke. Räume im Flügel zeichnest du im selben Geschoss wie im Haus; eine Innentür auf der Hauswand wird zum Durchgang.</p>${isFree() ? '-->' : ''}
  ${facadeCard()}
  ${!simpleRoof() ? `<p class="note" style="margin:0">Gauben und Dachfenster gibt es für Sattel-, Pult- und Flachdach über einer rechteckigen Grundfläche.${['walm', 'zelt'].includes(h.roof) ? ' PV-Module werden je Dachfläche in Reihen belegt.' : h.roof === 'mansard' ? ' PV-Belegung gibt es für das Mansarddach noch nicht.' : ''}</p>` : ''}${h.roof !== 'flach' && simpleRoof() ? `<div class="h3">Dachfenster und Gauben</div>
  ${S.roofOps.map((q, i) => `<div class="obj" data-ro="${i}"><div class="top"><b>${q.k === 'gaube' ? 'Gaube' : 'Dachfenster'}</b><button class="x" data-del aria-label="Löschen">×</button></div><div class="g4">
    <label class="f">Dachfläche<select data-q="face"><option value="0">${h.ridge === 'x' ? 'vorn (Straße)' : 'links'}</option>${h.roof === 'sattel' ? `<option value="1" ${q.face ? 'selected' : ''}>${h.ridge === 'x' ? 'hinten' : 'rechts'}</option>` : ''}</select></label>
    ${[['u', 'Lage m'], ['v', 'ab Wand m'], ['w', 'Breite'], ['h', 'Höhe']].map(([k, l]) => `<label class="f">${l}<input type="number" step=".05" data-q="${k}" value="${q[k]}"></label>`).join('')}</div></div>`).join('')}
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="roAddW">+ Dachfenster</button><button class="btn" id="roAddG">+ Gaube</button></div>
  <p class="note" style="margin:0">Lage = Mitte entlang des Firsts ab linker bzw. vorderer Hausecke, „ab Wand“ = Abstand der Unterkante von der Außenwand im Grundriss. Gauben vergrößern die Fläche mit voller Höhe im Dachgeschoss.</p>` : ''}
  <div class="h3">Lage und Himmelsrichtung</div>
  <div class="g2">${num('loc.lat', 'Breitengrad °', S.loc.lat, .01, -66, 66)}${num('loc.lon', 'Längengrad °', S.loc.lon, .01, -180, 180)}
  ${num('loc.north', 'Grundstück hinten zeigt nach ° (0 = Nord)', S.loc.north, 5, -360, 360)}<label class="f">Ort (optional)<input type="text" data-k="loc.place" value="${esc(S.loc.place)}"></label></div>
  <p class="note" style="margin:0">Hinten zeigt nach <b>${compass(S.loc.north)}</b>, die Straße liegt im <b>${compass(S.loc.north + 180)}</b>. Standard: Mitte Deutschlands. Im Lageplan zeigt ein roter Pfeil nach Norden.</p>
  <button class="btn" id="sunOpen">Sonnenstand und Schatten zeigen</button>
  <div class="h3">Photovoltaik</div>
  <label class="ck"><input type="checkbox" data-k="pv.on" ${S.pv.on ? 'checked' : ''}> PV-Module auf dem Hausdach</label>
  ${S.pv.on ? (() => { const pv = pvNow(); return `${pv.faces.map((F, i) => `<label class="ck"><input type="checkbox" data-k="pv.faces.${i}" ${F.flat || S.pv.faces[i] ? 'checked' : ''} ${F.flat ? 'disabled' : ''}> ${F.flat ? 'Flachdach, aufgeständert 15° nach Süden' : `Dachfläche nach ${compass(F.az)} (${fmt(F.az, 0)}°), ${fmt(F.tilt, 0)}° Neigung`}: ${F.n} Module, ${fmt(F.kwp, 1)} kWp, ca. ${fmt(F.kwh, 0)} kWh/a</label>`).join('')}
  <p class="kpi"><b>${fmt(pv.kwp, 1)} kWp</b><span>${pv.n} Module · ca. ${fmt(pv.kwh, 0)} kWh im Jahr</span></p>`; })() : ''}
  <p class="note" style="margin:0">Überschlag mit Modulen 1,76 × 1,13 m (430 Wp), 40 cm Randabstand, ohne Dachfenster und Verschattung.</p>
  <div class="h3">Gelände</div>
  <label class="ck"><input type="checkbox" data-k="terrain.on" ${S.terrain.on ? 'checked' : ''}> Grundstück hat Gefälle (Höhen an den Ecken)</label>
  ${num('house.y0', 'Höhenlage Haus über Straße m (Rohfußboden EG = Wert)', h.y0 || 0, .05, -3, 5)}${S.terrain.on ? '<button class="btn" id="yFit">Haus ans Gelände anpassen</button>' : ''}
  ${S.terrain.on ? (() => { const ex = excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6); return `<div class="g2">${num('terrain.hl', 'hinten links m', S.terrain.hl, .1, -20, 20)}${num('terrain.hr', 'hinten rechts m', S.terrain.hr, .1, -20, 20)}${num('terrain.vl', 'vorn links (Straße) m', S.terrain.vl, .1, -20, 20)}${num('terrain.vr', 'vorn rechts (Straße) m', S.terrain.vr, .1, -20, 20)}</div>
  <p class="note" style="margin:0">Höhen über (+) oder unter (−) der Straße. Gelände am Haus ${fmt(ex.min)} bis ${fmt(ex.max)} m, Baugrube ca. ${fmt(ex.depth)} m tief, <b>Aushub ca. ${fmt(ex.vol, 0)} m³</b> (mit Arbeitsraum und Böschung). Das Haus liegt auf ${fmt(h.y0 || 0)} m.</p>`; })() : `<p class="note" style="margin:0">Aushub der Baugrube bei ebenem Gelände: ca. ${fmt(excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6).vol, 0)} m³.</p>`}`;
  bind('#pHaus'); bindPlotCard();
  $('#pHaus').querySelectorAll('[data-ro]').forEach(el => { const q = S.roofOps[+el.dataset.ro];
    el.querySelectorAll('[data-q]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.q; q[k] = k === 'face' ? +inp.value : clamp(+inp.value || 0, k === 'w' || k === 'h' ? .4 : 0, 60); commit(); });
    el.querySelector('[data-del]').onclick = () => { push(); S.roofOps = S.roofOps.filter(x => x !== q); commit(); }; });
  $('#pHaus').querySelectorAll('[data-wg]').forEach(el => { const q = S.wings[+el.dataset.wg];
    el.querySelectorAll('[data-q]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.q; q[k] = ['side', 'roof', 'ridge', 'name'].includes(k) ? inp.value : k === 'floors' ? +inp.value : clamp(+inp.value || 0, k === 'off' ? -30 : 2, 60); commit(); });
    el.querySelector('[data-del]').onclick = () => { push(); S.wings = S.wings.filter(x => x !== q); commit(); }; });
  const wg = (side, off, w, d, name) => ({ id: uid('f'), name, side, off, w, d, floors: h.floors, roof: 'sattel', pitch: h.pitch, ridge: side === 'front' || side === 'back' ? 'z' : 'x' });
  const addW = list => { push(); S.wings.push(...list); commit(); toast('Flügel angelegt – Maße in der Seitenleiste anpassen, Räume im Grundriss zeichnen.'); };
  $('#freeOn')?.addEventListener('click', async () => { if (!await ask('Freien Grundriss beginnen', '<p>Haus, Flügel, Innenwände, Fenster und Türen werden in einzelne Wände umgewandelt. Danach kannst du jede Wand verschieben, schräg stellen oder als Bogen zeichnen.</p><p class="note">Das ausgebaute Dachgeschoss wird dabei vorerst ausgeschaltet; geneigte Dächer über freien Grundrissen folgen in der nächsten Vorabversion. Rückgängig mit Strg+Z.</p>', [['Abbrechen', ''], ['Umwandeln', 'ok', 1]])) return; push(); toFree(); commit(); toast('Grundriss umgewandelt – Wände im Grundriss anklicken und ziehen.'); });
  $('#freeOff')?.addEventListener('click', async () => { if (!await ask('Zurück zum Rechteck-Haus', '<p>Alle Wände werden entfernt, das Haus wird wieder ein Rechteck mit den heutigen Außenmaßen. Räume behalten ihr umschließendes Rechteck. Rückgängig mit Strg+Z.</p>', [['Abbrechen', ''], ['Zurück zum Rechteck', 'ok', 2]])) return; push(); delete h.mode; S.walls = []; S.ops = (S.ops || []).filter(o => !o.wall); if (!S.ops.length) S.ops = null; HR().forEach(r => delete r.poly); commit(); });
  bindFacadeCard();
  if ($('#wgL')) $('#wgL').onclick = () => addW([wg('back', 0, Math.min(5, h.w / 2), 5, 'Flügel L')]);
  if ($('#wgU')) $('#wgU').onclick = () => addW([wg('back', 0, Math.min(4.5, h.w / 3), 5, 'Flügel links'), wg('back', h.w - Math.min(4.5, h.w / 3), Math.min(4.5, h.w / 3), 5, 'Flügel rechts')]);
  if ($('#wgT')) $('#wgT').onclick = () => addW([wg('back', h.w / 2 - 2.5, 5, 5, 'Flügel T')]);
  if ($('#nbAdd')) $('#nbAdd').onclick = addNeighbour;
  if ($('#wgAdd')) $('#wgAdd').onclick = () => addW([{ ...wg('right', 0, Math.min(5, h.d), 4, 'Anbau'), roof: 'flach', floors: 1 }]);
  const roAdd = k => { push(); const L = h.ridge === 'x' ? h.w : h.d; S.roofOps.push({ id: uid('d'), k, face: 0, u: Math.round(L / 2 * 4) / 4, v: k === 'gaube' ? .6 : 1.2, w: k === 'gaube' ? 2.2 : .78, h: k === 'gaube' ? 1.4 : 1.18 }); if (!h.dg && k === 'gaube') toast('Tipp: „Dachgeschoss ausgebaut“ einschalten, damit die Gaube Wohnfläche bringt.'); commit(); };
  $('#roAddW')?.addEventListener('click', () => roAdd('dachfenster')); $('#roAddG')?.addEventListener('click', () => roAdd('gaube'));
  $('#yFit')?.addEventListener('click', () => { push(); const ex = excavation(S.terrain, S.plot, h, 0); h.y0 = Math.round(ex.max * 20) / 20; commit(); toast(`Haus auf +${fmt(h.y0)} m gesetzt (höchster Geländepunkt am Haus).`); });
  $('#sunOpen').onclick = () => { ui.sun = { date: '2026-06-21', hour: 15, ...(ui.sun || {}), on: true }; if (ui.mode === 'grundriss') setMode('aussen'); syncSunbar(); applySun(); saveUi(); };
}
function renderConn() {
  const c = C();
  $('#pConn').innerHTML = `<div class="g2">${num('conn.off', 'Hauseinführung ab linker Hauskante m', c.off, .1, .8)}${num('conn.frost', 'Frosttiefe m', c.frost, .05, .5, 1.5)}</div>
  <div class="h3">Überdeckung der Anschlussleitungen</div><div class="g2">${num('conn.depth.strom', 'Strom m', c.depth.strom, .05, .3, 2)}${num('conn.depth.telekom', 'Telekom m', c.depth.telekom, .05, .3, 2)}${num('conn.depth.wasser', 'Wasser m', c.depth.wasser, .05, .5, 2.5)}${num('conn.depth.gas', 'Gas m', c.depth.gas, .05, .3, 2)}</div>
  <div class="h3">Entwässerung</div><div class="g2">${num('conn.kanal', 'Kanalsohle unter Straße m', c.kanal, .1, 1, 6)}${num('conn.slope', 'Gefälle Grundleitung %', c.slope, .1, .5, 5)}
  ${sel('conn.regen', 'Regenwasser', c.regen, [['zisterne', 'Zisterne + Rigole'], ['versickerung', 'Versickerung'], ['kanal', 'in den Kanal']])}<span></span>
  ${num('conn.zis.x', 'Zisterne/Rigole x m', c.zis.x, .25, 0)}${num('conn.zis.z', 'Zisterne/Rigole Abstand Straße m', c.zis.z, .25, 0)}</div>
  <div class="h3">Haustechnik</div><div class="g2">${sel('conn.heat', 'Wärmeerzeuger', c.heat, Object.entries(GENS).map(([k, g]) => [k, g.n]))}${sel('conn.emit', 'Heizflächen (Standard)', c.emit, [['fbh', 'Fußbodenheizung'], ['hk', 'Heizkörper']])}
  ${num('conn.shaft.x', 'Installationsschacht x m', c.shaft.x, .1, 0)}${num('conn.shaft.z', 'Installationsschacht z m', c.shaft.z, .1, 0)}</div>
  <p class="note" style="margin:0">Maße von Schacht und Einführung ab linker vorderer Hausecke (Straßenseite).</p>
  <div class="h3">Regenwasser bemessen</div>
  <div class="g2">${num('rain.mm', 'Niederschlag mm im Jahr', S.rain.mm, 10, 200, 3000)}${num('rain.persons', 'Personen (WC-Spülung)', S.rain.persons, 1, 0, 30)}${num('rain.garden', 'Gartenfläche zum Gießen m²', S.rain.garden, 5, 0, 5000)}${num('rain.storm', 'Starkregen für Rigole mm', S.rain.storm, 1, 5, 100)}
  ${sel('rain.pore', 'Rigole', String(S.rain.pore), [['0.35', 'Kiesrigole (35 % Poren)'], ['0.95', 'Rigolenkörbe (95 %)']])}${sel('rain.kf', 'Boden', String(S.rain.kf), [['0.0001', 'Kies/Sand, gut durchlässig'], ['0.00001', 'Sand, schluffig'], ['0.000001', 'Lehm, schlecht durchlässig']])}</div>
  ${(() => { const rc = rainNow(); return `<table class="qty kv"><tr><td>Abflusswirksame Fläche</td><td style="text-align:right">${fmt(rc.Au, 0)} m²</td></tr><tr><td>Ertrag Dachflächen</td><td style="text-align:right">${fmt(rc.yield, 0)} m³/Jahr</td></tr><tr><td>Bedarf WC und Garten</td><td style="text-align:right">${fmt(rc.need, 0)} m³/Jahr</td></tr>
  <tr><td><b>Zisterne</b> (6 % nach DIN 1989)</td><td style="text-align:right"><b>${rc.tank} m³</b></td></tr><tr><td><b>Rigole</b> (Überschlag)</td><td style="text-align:right"><b>${fmt(rc.rig, 1)} m³</b></td></tr><tr><td>Deckung des Bedarfs</td><td style="text-align:right">${fmt(rc.cover * 100, 0)} %</td></tr></table>`; })()}
  <p class="note" style="margin:0">Überschlag zur Vorplanung: Abflussbeiwerte Steildach 0,8, Flachdach 0,6, Pflaster 0,6. Versickerung braucht meist eine Genehmigung; Bemessung nach DWA-A 138 durch Fachleute.</p>`;
  bind('#pConn');
}
function renderRooms() {
  const fl = FL(); if (!fl.includes(ui.f)) ui.f = fl.includes(0) ? 0 : fl[0];
  const bo = curBld(); if (!bo) ui.bld = null;
  const rs = bo ? S.rooms.filter(r => r.b === bo.id) : HR().filter(r => r.f === ui.f);
  $('#pRooms').innerHTML = `<div class="ftabs">${fl.map(f => `<button data-f="${f}" aria-pressed="${f === ui.f && !bo}">${fname(f)}</button>`).join('')}${S.objects.filter(o => KINDS[o.k].rooms).map(o => `<button data-b="${esc(o.id)}" aria-pressed="${bo === o}">${esc(o.name)}</button>`).join('')}</div>${bo ? '' : renderWallCard()}
  <p class="note" style="margin:0">${bo ? `x / z ab linker vorderer Ecke von „${esc(bo.name)}“` : 'x / z ab linker vorderer Hausecke'}, Breite / Tiefe in m. Im Grundriss auch per Ziehen oder „Raum zeichnen“.</p>
  ${rs.map(r => { const n = S.photos.filter(p => p.room === r.id).length; return `<div class="room ${r.id === ui.sel ? 'on' : ''}" data-id="${esc(r.id)}"><div class="top"><input type="text" data-r="name" value="${esc(r.name)}" aria-label="Raumname"><select data-r="type" aria-label="Raumtyp">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === r.type ? 'selected' : ''}>${v[0]}</option>`).join('')}</select><button class="x" data-del aria-label="Raum löschen">×</button></div>
  ${HEAT.has(r.type) ? `<label class="f">Heizfläche<select data-r="heat"><option value="">Standard (${EMIT[C().emit][0]})</option>${Object.entries(EMIT).map(([k, [n]]) => `<option value="${k}" ${r.heat === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
  ${r.poly ? '' : `<div class="g4">${['x', 'z', 'w', 'd'].map(k => `<label class="f">${{ x: 'x', z: 'z', w: 'Breite', d: 'Tiefe' }[k]}<input type="number" step=".25" data-r="${k}" value="${r[k]}"></label>`).join('')}</div>`}<small>${fmt(roomArea(r), 1)} m²${r.poly ? ` · ${r.poly.length} Ecken` : ''}${WET.has(r.type) ? ' · Wasser + Abwasser' : ''}${heatedRoom(r) ? ` · ${EMIT[emitOf(r)][0]}${model?.loads?.[r.id] ? `, Heizlast ${fmt(model.loads[r.id].W / 1000, 2)} kW` : ''}` : ''}${n ? ` · <button class="ph" data-ph>${n} Foto${n > 1 ? 's' : ''}</button>` : ''}</small>${bo ? '' : finCard(r)}</div>`; }).join('') || '<p class="note">Noch keine Räume in diesem Geschoss. Im Grundriss mit „Raum zeichnen“ über einen Plan ziehen oder eine Raumliste (CSV) importieren.</p>'}
  <button class="btn" id="addRoom">Raum hinzufügen</button>
  <p class="note" style="margin:0">Raumfläche ${bo ? esc(bo.name) : fname(ui.f)}: <b>${fmt(rs.reduce((a, r) => a + roomArea(r), 0), 1)} m²</b>${!bo && isDG(ui.f) ? ` · Wohnfläche nach WoFlV ${fmt(rs.reduce((a, r) => a + woflv(r).area, 0), 1)} m²` : ''}</p>
  ${(() => { const W = woflvAll(); return `<p class="kpi"><b>${fmt(W.total, 1)} m²</b><span>Wohnfläche Haupthaus nach WoFlV${W.gast.length ? ` · ${W.gast.map(g => `${esc(g.name)} ${fmt(g.a, 1)} m²`).join(', ')}` : ''}</span></p><p class="note" style="margin:0">Dachschrägen: unter 1 m lichter Höhe nicht, 1–2 m zur Hälfte; Keller nicht; Terrassen zu einem Viertel. Grundlage Fertigmaße der Räume.</p>`; })()}`;
  bindWallCard();
  $('#pRooms').querySelectorAll('.ftabs button').forEach(b => b.onclick = () => { if (b.dataset.b) { ui.bld = b.dataset.b; ui.f = 0; } else { ui.bld = null; ui.f = +b.dataset.f; } ui.site = false; renderRooms(); renderUnder(); if (['innen', 'grundriss', 'begehen'].includes(ui.mode)) setMode(ui.mode); else { renderFloors(); build(); } });
  $('#pRooms').querySelectorAll('.room').forEach(el => {
    const r = S.rooms.find(q => q.id === el.dataset.id);
    el.addEventListener('focusin', () => { if (ui.sel !== r.id) { ui.sel = r.id; el.classList.add('on'); build(); } });
    el.querySelectorAll('[data-r]').forEach(inp => inp.addEventListener('change', () => { push(); const k = inp.dataset.r; if (k === 'heat') { if (inp.value) r.heat = inp.value; else delete r.heat; } else r[k] = inp.type === 'number' ? Math.max(k === 'w' || k === 'd' ? .5 : 0, +inp.value || 0) : inp.value; commit(true); }));
    bindFinCard(el, r);
    el.querySelector('[data-del]').onclick = () => { push(); S.rooms = S.rooms.filter(q => q !== r); S.photos.forEach(p => { if (p.room === r.id) p.room = null; }); commit(); };
    el.querySelector('[data-ph]')?.addEventListener('click', () => { ui.phFilter = 'room:' + r.id; renderPhotos(); $('#dPlans').open = true; $('#pPhotos').scrollIntoView({ block: 'start' }); });
  });
  $('#addRoom').onclick = () => { if (isFree() && !bo) { ui.tool = 'roomfind'; if (ui.mode !== 'grundriss') setMode('grundriss'); renderTools(); return toast('In eine von Wänden umschlossene Fläche klicken.'); } push(); const id = uid('r'); S.rooms.push({ id, f: bo ? 0 : ui.f, ...(bo ? { b: bo.id } : {}), name: 'Neuer Raum', type: 'wohnen', x: 0, z: 0, w: Math.min(3, bo ? bo.w : 3), d: Math.min(3, bo ? bo.d : 3) }); ui.sel = id; commit(); };
}
function bind(sel) {
  document.querySelectorAll(sel + ' [data-k]').forEach(inp => inp.addEventListener('change', () => {
    push(); const ks = inp.dataset.k.split('.'); let o = S; ks.slice(0, -1).forEach(k => o = o[k]); const k = ks.at(-1);
    let v = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? +inp.value : inp.value; if (k === 'floors' || ks[0] === 'rain') v = +v; if (inp.type === 'number' && (ks[0] === 'energy' || ks[0] === 'rain')) v = clamp(v, +inp.min || -1e9, inp.max === '' ? 1e9 : +inp.max); if (inp.type === 'number' && isNaN(v)) return;
    o[k] = v; ui.s = null; commit();
  }));
}

/* ---------- Außenanlagen in der Seitenleiste ---------- */
// Freien Platz für ein neues Objekt suchen: bevorzugt im Garten hinter dem Haus
function freeSpot(w, d) {
  const P = S.plot, h = H(), want = [P.w / 2, Math.min(P.d - d / 2 - 1, h.z + h.d + (P.d - h.z - h.d) / 2)], solid = [houseRect(h), ...S.objects.filter(o => KINDS[o.k].g !== 'flaeche')];
  const cands = [];
  for (let x = w / 2 + .5; x <= P.w - w / 2 - .5; x += .5) for (let z = d / 2 + .5; z <= P.d - d / 2 - .5; z += .5) cands.push([x, z]);
  cands.sort((a, b) => Math.hypot(a[0] - want[0], a[1] - want[1]) - Math.hypot(b[0] - want[0], b[1] - want[1]));
  const free = ([x, z]) => { const A = [x - w / 2 - .5, z - d / 2 - .5, x + w / 2 + .5, z + d / 2 + .5]; return solid.every(o => { const B = aabb(o); return A[2] <= B[0] || B[2] <= A[0] || A[3] <= B[1] || B[3] <= A[1]; }); };
  return cands.find(free) || want;
}
function addObject(k, extra = {}) {
  const K = KINDS[k], P0 = K.plant ? PLANTS[extra.sp] : null, [x, z] = freeSpot(P0 ? P0.b : K.w, P0 ? P0.b : K.d), o = newObject(k, x, z, extra);
  const same = S.objects.filter(q => q.k === k && (!K.plant || q.sp === o.sp)).length; if (same) o.name = `${o.name} ${same + 1}`;
  push(); S.objects.push(o); ui.selObj = o.id;
  if (K.rooms) S.rooms.push({ id: uid('r'), f: 0, b: o.id, name: 'Wohnen', type: 'wohnen', x: 0, z: 0, w: o.w, d: o.d });
  commit(); toast(`${o.name} hinzugefügt – im Grundriss → Lageplan verschieben, drehen (R) oder in der Größe ändern.`);
}
function fenceAlongBorder() {
  const P = S.plot, h = H(); push();
  const f = newFence([[0, 0], [P.w, 0], [P.w, P.d], [0, P.d]], ui.fenceType || 'doppelstab', { closed: true });
  const door = S.objects.find(o => o.k === 'weg' && o.z - o.d / 2 < .5);
  f.gates.push({ s: 0, pos: clamp(door ? door.x : h.x + h.w / 2, .6, P.w - .6), w: 1, k: 'tuer' });
  const gar = S.objects.find(o => /garage|carport|stellplatz/.test(o.k) && o.z - o.d / 2 < 12);
  if (gar) f.gates.push({ s: 0, pos: clamp(gar.x, 1.8, P.w - 1.8), w: 3.5, k: 'tor' });
  S.fences.push(f); ui.selObj = f.id; commit();
}
function removeSel() {
  const id = ui.selObj; if (!id) return; push();
  if (S.objects.some(o => o.id === id)) {
    const gone = new Set(S.rooms.filter(r => r.b === id).map(r => r.id));
    S.rooms = S.rooms.filter(r => r.b !== id); S.objects = S.objects.filter(o => o.id !== id);
    S.photos.forEach(p => { if (gone.has(p.room)) p.room = null; if (p.obj === id) p.obj = null; }); if (ui.bld === id) ui.bld = null;
  } else S.fences = S.fences.filter(f => f.id !== id);
  ui.selObj = null; commit();
}
function dupObj(o) {
  push(); const c = { ...structuredClone(o), id: uid('o'), name: o.name + ' (Kopie)', x: o.x + 1, z: o.z + 1, ph: undefined };
  S.objects.push(c); S.rooms.filter(r => r.b === o.id).forEach(r => S.rooms.push({ ...r, id: uid('r'), b: c.id, ph: undefined })); ui.selObj = c.id; commit();
}
function focusSite(id) { ui.selObj = id; ui.site = true; ui.bld = null; ui.tool = 'select'; setMode('grundriss'); renderSite(); view.scrollIntoView({ block: 'nearest' }); }
function renderSite() {
  const el = $('#pSite'); if (!el) return;
  const o2 = (o, k, l, st = .25, extra = '') => `<label class="f">${l}<input type="number" step="${st}" data-o="${k}" value="${+(+o[k]).toFixed(2)}" ${extra}></label>`;
  const optsOf = (list, v) => list.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('');
  const objCard = o => {
    const K = KINDS[o.k], on = ui.selObj === o.id;
    let body = '';
    if (on) {
      body = `<div class="g4">${o2(o, 'x', 'Mitte x')}${o2(o, 'z', 'Mitte z')}${K.plant ? '' : K.g === 'pflanze' ? o2(o, 'w', 'Krone Ø') + o2(o, 'h', 'Höhe', .5) : o.poly ? '' : o2(o, 'w', 'Breite') + o2(o, 'd', 'Tiefe')}</div>`;
      body += gardenCard(o);
      if (K.g !== 'pflanze') body += `<label class="f">Drehung ${fmt(o.rot, 0)}°<input type="range" min="-180" max="180" step="5" data-o="rot" value="${o.rot}"></label>`;
      if (K.floors) body += `<label class="f">Geschosse<select data-o="floors">${[1, 2, 3].map(n => `<option value="${n}" ${(o.floors || 1) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
      if (K.nb) body += `<p class="note" style="margin:0">Steht auf dem Nachbargrundstück: wird gezeichnet und im Schatten berücksichtigt, zählt aber nicht zu Kosten, GRZ und Grenzprüfung.</p>`;
      if (K.g === 'bau') body += `<div class="g2">${o2(o, 'h', 'Wandhöhe m', .1)}<label class="f">Dachform<select data-o="roof">${optsOf([['flach', 'Flachdach'], ['pult', 'Pultdach'], ['sattel', 'Satteldach']], o.roof)}</select></label>
        ${o2(o, 'pitch', 'Dachneigung °', 1)}<label class="f">First<select data-o="ridge">${optsOf([['x', 'entlang der Breite'], ['z', 'entlang der Tiefe']], o.ridge)}</select></label>
        <label class="f">Wände<input type="color" data-o="col" value="${o.col}"></label><label class="f">Dach<input type="color" data-o="roofCol" value="${o.roofCol}"></label></div>`;
      if (K.g === 'wasser') body += `<div class="g2">${o2(o, 'depth', 'Tiefe m', .1)}<label class="f">Form<select data-o="shape">${optsOf([['oval', 'oval / rund'], ['rect', 'rechteckig']], o.shape)}</select></label></div>`;
      if (K.g === 'flaeche' && o.poly) body += `<p class="note" style="margin:0">Freie Fläche mit ${o.poly.length} Ecken, ${fmt(objArea(o), 1)} m².</p>`;
      if (K.g === 'flaeche') body += `<label class="f">Belag<select data-o="mat">${optsOf(Object.entries(SURFACES).map(([k, v]) => [k, v[0]]), o.mat)}</select></label>`;
      if (K.can) body += `<div class="h3">Anschlüsse vom Haupthaus</div><div style="display:flex;flex-wrap:wrap;gap:4px 14px">${K.can.map(m => `<label class="ck"><input type="checkbox" data-c="${m}" ${o.conn?.[m] ? 'checked' : ''}> ${CONN_N[m]}</label>`).join('')}</div>`;
      if (K.rooms) body += `<p class="note" style="margin:0">Räume: im Grundriss oben links „${esc(o.name)}“ wählen und mit „Raum zeichnen“ aufteilen, oder unter „Räume“.</p>`;
      body += phaseBtns('objects', o) + `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" data-a="site">Im Lageplan</button><button class="sm" data-a="dup">Kopieren</button>${K.rooms ? '<button class="sm" data-a="rooms">Räume</button>' : ''}</div>`;
    }
    return `<div class="obj ${on ? 'on' : ''}" data-oid="${esc(o.id)}"><div class="top"><input type="text" data-o="name" value="${esc(o.name)}" aria-label="Name"><small>${K.n}</small><button class="x" data-a="del" aria-label="Löschen">×</button></div>${body}</div>`;
  };
  const fenceCard = (f, i) => {
    const on = ui.selObj === f.id, L = fenceLength(f);
    let body = '';
    if (on) body = `<div class="g2"><label class="f">Art<select data-f="t">${optsOf(Object.entries(FENCES).map(([k, v]) => [k, v.n]), f.t)}</select></label><label class="f">Höhe m<input type="number" step=".1" data-f="h" value="${f.h}"></label></div>
      <label class="ck"><input type="checkbox" data-f="closed" ${f.closed ? 'checked' : ''}> geschlossen (rundherum)</label>
      ${(f.gates || []).map((g, j) => `<div class="top" style="display:flex;gap:6px;align-items:center"><select data-g="${j}" data-gk="k" aria-label="Torart">${optsOf(Object.entries(GATES).map(([k, v]) => [k, v[0]]), g.k)}</select><input type="number" step=".1" data-g="${j}" data-gk="w" value="${g.w}" aria-label="Torbreite" style="width:80px"><small>m</small><button class="x" data-gdel="${j}" aria-label="Tor entfernen">×</button></div>`).join('')}
      ${phaseBtns('fences', f)}<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" data-a="gate">Tor setzen</button><button class="sm" data-a="site">Im Lageplan</button></div>`;
    return `<div class="obj ${on ? 'on' : ''}" data-oid="${esc(f.id)}" data-fence="1"><div class="top"><b style="flex:1;font-size:14px">${FENCES[f.t].n} ${i + 1}</b><small>${fmt(L, 1)} m · ${f.gates?.length || 0} Tor(e)</small><button class="x" data-a="del" aria-label="Löschen">×</button></div>${body}</div>`;
  };
  const q = quants();
  el.innerHTML = `<div class="h3">Hinzufügen</div>
    ${GROUPS.map(([g, n]) => g === 'pflanze' ? plantLib() : `<div class="note" style="margin:0">${n}</div><div class="lib">${Object.entries(KINDS).filter(([, K]) => K.g === g).map(([k, K]) => `<button data-add="${k}">${K.n}</button>`).join('')}</div>`).join('')}
    <div class="note" style="margin:0">Freie Gartenfläche</div>
    <div class="g2"><label class="f">Belag<select id="aMat">${optsOf(Object.entries(SURFACES).map(([k, v]) => [k, v[0]]), ui.areaMat || 'rasen')}</select></label><button class="btn" id="aDraw" style="align-self:end">Fläche zeichnen</button></div>
    ${gardenSummary()}
    <div class="note" style="margin:0">Zäune</div>
    <div class="g2"><label class="f">Art<select id="fType">${optsOf(Object.entries(FENCES).map(([k, v]) => [k, v.n]), ui.fenceType || 'doppelstab')}</select></label><span></span></div>
    <div class="lib" style="grid-template-columns:1fr 1fr"><button id="fBorder">Entlang der Grenze</button><button id="fDraw">Zaun zeichnen</button></div>
    ${S.objects.length || S.fences.length ? `<div class="h3">Auf dem Grundstück</div>` : ''}
    ${S.objects.map(objCard).join('')}${S.fences.map(fenceCard).join('')}
    <div class="h3">Mengen und Flächen</div>
    <div class="scroll"><table class="qty"><tbody>${q.rows.map(rw => `<tr><td>${esc(rw[0])}</td><td>${esc(rw[1])}</td><td>${esc(rw[2])}</td></tr>`).join('')}
    <tr><td colspan="2">Überbaute Fläche (Haus + Nebengebäude)</td><td>${fmt(q.built, 1)} m² · GRZ ≈ ${fmt(q.grz, 2)}</td></tr>
    <tr><td colspan="2">Mit befestigten Flächen</td><td>${fmt(q.sealed, 1)} m² · ${fmt(q.grz2 * 100, 0)} % des Grundstücks</td></tr></tbody></table></div>
    <p class="note" style="margin:0">GRZ überschlägig; was angerechnet wird, regelt der Bebauungsplan (BauNVO § 19).</p>`;
  el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addObject(b.dataset.add));
  bindGardenLib(el);
  $('#fType').onchange = e => { ui.fenceType = e.target.value; saveUi(); };
  $('#fBorder').onclick = fenceAlongBorder;
  $('#fDraw').onclick = () => { ui.site = true; ui.bld = null; ui.tool = 'fence'; draft = null; setMode('grundriss'); view.scrollIntoView({ block: 'nearest' }); toast('Punkte im Lageplan anklicken, Doppelklick oder Enter beendet den Zaun.'); };
  el.querySelectorAll('.obj').forEach(c => {
    const id = c.dataset.oid, o = S.objects.find(x => x.id === id), f = S.fences.find(x => x.id === id);
    c.querySelector('.top').addEventListener('click', ev => { if (ev.target.closest('input,button,select')) return; selectObj(ui.selObj === id ? null : id, false); });
    c.querySelector('[data-o="name"]')?.addEventListener('focus', () => { if (ui.selObj !== id) { ui.selObj = id; build(); } });
    c.querySelectorAll('[data-o]').forEach(inp => inp.addEventListener(inp.type === 'range' ? 'input' : 'change', () => {
      const k = inp.dataset.o; if (inp.type !== 'range') push();
      let v = inp.type === 'number' || inp.type === 'range' ? +inp.value : inp.value; if (inp.type === 'number' && !Number.isFinite(v)) return;
      if (k === 'name') v = String(v).slice(0, 60) || KINDS[o.k].n;
      if (['w', 'd', 'h', 'depth'].includes(k)) v = Math.max(k === 'depth' ? .2 : .3, v);
      if (k === 'floors') { v = Math.round(clamp(+v || 1, 1, 3)); o.h = Math.round((v * BFH + .1) * 100) / 100; S.rooms.forEach(r => { if (r.b === o.id && r.f > v - 1) r.f = v - 1; }); S.items.forEach(i => { if (i.b === o.id && i.f > v - 1) i.f = v - 1; }); }
      o[k] = v; if (k === 'w' && KINDS[o.k].g === 'pflanze') o.d = v;
      if (inp.type === 'range') { inp.previousSibling.textContent = `Drehung ${fmt(v, 0)}°`; rebuildSoon(); save(); } else commit();
    }));
    c.querySelector('[data-o="rot"]')?.addEventListener('pointerdown', push);
    c.querySelector('[data-o="rot"]')?.addEventListener('change', () => commit());
    c.querySelectorAll('[data-c]').forEach(inp => inp.addEventListener('change', () => { push(); o.conn[inp.dataset.c] = inp.checked; commit(); }));
    if (o) bindGardenCard(c, o);
    c.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('change', () => { push(); const k = inp.dataset.f; f[k] = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? clamp(+inp.value || 1, .3, 4) : inp.value; commit(); }));
    c.querySelectorAll('[data-g]').forEach(inp => inp.addEventListener('change', () => { push(); const g = f.gates[+inp.dataset.g]; if (inp.dataset.gk === 'w') g.w = clamp(+inp.value || 1, .5, 8); else { g.k = inp.value; g.w = GATES[g.k][1]; } commit(); }));
    c.querySelectorAll('[data-gdel]').forEach(b => b.onclick = () => { push(); f.gates.splice(+b.dataset.gdel, 1); commit(); });
    c.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'del') { ui.selObj = id; removeSel(); }
      if (a === 'dup') dupObj(o);
      if (a === 'site') focusSite(id);
      if (a === 'gate') { ui.selObj = id; ui.site = true; ui.bld = null; ui.tool = 'gate'; setMode('grundriss'); view.scrollIntoView({ block: 'nearest' }); }
      if (a === 'rooms') { ui.bld = id; ui.f = 0; ui.site = false; renderRooms(); $('#dRooms').open = true; if (ui.mode === 'grundriss' || ui.mode === 'innen') setMode(ui.mode); $('#pRooms').scrollIntoView({ block: 'start' }); }
    });
  });
}

// Doppelhaus: Nachbarhälfte an die Seite mit dem kleineren Grenzabstand, gleiche Kubatur und Dachform
function addNeighbour() {
  const h = H(), P = S.plot, side = h.x <= P.w - (h.x + h.w) ? -1 : 1, roof = ['sattel', 'pult', 'flach'].includes(h.roof) ? h.roof : 'sattel';
  push(); const o = newObject('nachbarhaus', side < 0 ? h.x - h.w / 2 : h.x + h.w * 1.5, h.z + h.d / 2, { name: 'Nachbarhälfte', w: h.w, d: h.d, h: clamp(hTop() - (h.y0 || 0) - .1, 2, 10), roof, pitch: h.pitch, ridge: h.ridge, col: h.color, roofCol: h.roofColor });
  if (umbauOn()) o.ph = 'b'; S.objects.push(o); ui.selObj = o.id; commit(); toast(`Nachbarhälfte ${side < 0 ? 'links' : 'rechts'} angebaut – Lage und Maße unter „Außenanlagen und Nebengebäude“.`);
}
