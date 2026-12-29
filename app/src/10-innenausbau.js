/* ---------- Innenausbau in der Seitenleiste ---------- */
const spName = sp => sp.b ? S.objects.find(o => o.id === sp.b)?.name || 'Nebengebäude' : fname(sp.f);
const spDoors = sp => spaceItems(sp).filter(i => i.k === 'innentuer').map(i => ({ x: i.x, z: i.z, w: i.w, rot: i.rot, name: i.name }))
  .concat(sp.b ? [] : ['front', 'back', 'left', 'right'].flatMap(side => openings(side, sp.f).filter(o => o.door || o.k === 'terrasse').map(o => { const h = H(), c = (o.a + o.b) / 2; return side === 'front' ? { x: c, z: 0, w: o.b - o.a, rot: 0, name: 'die Außentür' } : side === 'back' ? { x: c, z: h.d, w: o.b - o.a, rot: 0, name: 'die Außentür' } : side === 'left' ? { x: 0, z: c, w: o.b - o.a, rot: 90, name: 'die Außentür' } : { x: h.w, z: c, w: o.b - o.a, rot: 90, name: 'die Außentür' }; })));
// Elektro-Vorschlag für Räume (ersetzt nur automatisch gesetzte Elemente)
function suggestElec(spaces) {
  let n = 0;
  for (const sp of spaces) {
    const rooms = sp.rooms(), doors = spDoors(sp);
    for (const r of rooms) {
      S.items = S.items.filter(i => !(i.auto && LIB[i.k].g === 'elektro' && (i.b || null) === (sp.b || null) && (sp.b || i.f === sp.f) && i.x >= r.x - .01 && i.x <= r.x + r.w + .01 && i.z >= r.z - .01 && i.z <= r.z + r.d + .01));
      for (const q of dinSuggest(r, doors)) { const it = newItem(q.k, sp.f, sp.b, q.x, q.z, { rot: q.rot, auto: true, ...(q.name ? { name: q.name } : {}) }); if (r.poly && !sp.b && isFree()) { if (!roomHas(r, it.x, it.z)) { const c = roomCenter(r); it.x = it.x * .7 + c[0] * .3; it.z = it.z * .7 + c[1] * .3; } snapItem(it, [r]); } S.items.push(it); n++; }
    }
  }
  return n;
}
const allSpaces = () => FL().map(f => ({ b: null, f, w: H().w, d: H().d, rooms: () => HR().filter(r => r.f === f) }))
  .concat(S.objects.filter(o => KINDS[o.k].rooms).flatMap(o => Array.from({ length: o.floors || 1 }, (_, f) => ({ b: o.id, f, w: o.w, d: o.d, rooms: () => S.rooms.filter(r => r.b === o.id && (r.f || 0) === f) }))));
// Stromkreise je Gebäude
function allCircuits() {
  const out = [], c = C(), h = H();
  const extra = [['Netzwerk/Router (Technik)', 'B16', 'NYM-J 3×1,5']];
  if (c.heat === 'wp' || c.heat === 'sole') extra.push(['Wärmepumpe', '3× B16', 'NYM-J 5×2,5', 3], ['Wärmepumpe Steuerung/Heizstab', 'B16', 'NYM-J 3×2,5']); else extra.push([GENS[c.heat].n, 'B16', 'NYM-J 3×1,5']);
  if (S.objects.some(o => o.k === 'terrasse')) extra.push(['Außensteckdosen Terrasse/Garten', 'B16', 'NYY-J 3×2,5']);
  for (const o of S.objects) if (o.conn?.strom) {
    if (o.k === 'garage' || o.k === 'doppelgarage') extra.push([`Zuleitung ${o.name} (mit Wallbox)`, '3× B32', 'NYY-J 5×10', 3]);
    else if (KINDS[o.k].rooms) extra.push([`Zuleitung Unterverteilung ${o.name}`, '3× B25', 'NYY-J 5×6', 3]);
    else extra.push([`${o.name} (Pumpe/Beleuchtung)`, 'B16', 'NYY-J 3×2,5']);
  }
  if (S.pv.on) extra.push(['Photovoltaik-Wechselrichter', '3× B16', 'NYM-J 5×2,5', 3]);
  out.push({ name: 'Hauptverteilung ' + (S.name || 'Haus'), rows: circuits(HR().filter(r => FL().includes(r.f)), S.items.filter(i => !i.b && LIB[i.k].g === 'elektro'), extra, fname) });
  for (const o of S.objects.filter(o => KINDS[o.k].rooms && o.conn?.strom)) out.push({ name: 'Unterverteilung ' + o.name, rows: circuits(S.rooms.filter(r => r.b === o.id), S.items.filter(i => i.b === o.id && LIB[i.k].g === 'elektro'), [], () => o.name) });
  for (const o of S.objects.filter(o => (o.k === 'garage' || o.k === 'doppelgarage') && o.conn?.strom)) out.push({ name: 'Unterverteilung ' + o.name, rows: circuits([], [], [['Wallbox 11 kW', '3× B16', 'NYM-J 5×2,5', 3], [`Licht und Steckdosen ${o.name}`, 'B16', 'NYM-J 3×1,5']]) });
  void h; return out;
}
const circTable = rows => `<table class="qty kv"><tr><th>Nr.</th><th>Stromkreis</th><th>Schutz</th><th>Leitung</th><th>FI</th></tr>${rows.map(r => `<tr><td>${r.nr}</td><td>${esc(r.name)}${r.n > 1 ? ` <small>(${r.n})</small>` : ''}</td><td>${r.schutz}</td><td>${r.leitung}</td><td><small>${esc(r.fi)}</small></td></tr>`).join('')}</table>`;
function allItemChecks() {
  const out = [];
  for (const sp of allSpaces()) {
    if (!sp.b && !FL().includes(sp.f)) continue;
    out.push(...itemChecks(spaceItems(sp), sp.rooms(), spDoors(sp), sp, sp.b ? (S.objects.find(o => o.id === sp.b)?.h || 2.5) : fH(sp.f), spName(sp)));
  }
  // Rauchwarnmelder in Schlaf-, Kinderzimmern und Fluren
  for (const sp of allSpaces()) for (const r of sp.rooms().filter(r => ['schlafen', 'kind', 'flur'].includes(r.type))) {
    const has = spaceItems(sp).some(i => i.k === 'rwm' && i.x >= r.x && i.x <= r.x + r.w && i.z >= r.z && i.z <= r.z + r.d);
    if (!has && spaceItems(sp).some(i => LIB[i.k].g === 'elektro')) out.push(['info', `${spName(sp)}: In „${r.name}“ fehlt ein Rauchwarnmelder (Pflicht nach Landesbauordnung).`]);
  }
  return out;
}
function renderAus() {
  const el = $('#pAus'); if (!el) return;
  const sp = space(), its = spaceItems(sp), si = S.items.find(i => i.id === ui.selItem), so = S.ops?.find(o => o.id === ui.selOp);
  const cnt = k => its.filter(i => i.k === k).length, elN = its.filter(i => LIB[i.k].g === 'elektro').length;
  const libBtns = g => Object.entries(LIB).filter(([, L]) => L.g === g).map(([k, L]) => `<button data-place="${k}" data-q="${esc((L.n + ' ' + (L.cat || '')).toLowerCase())}" aria-pressed="${ui.tool === 'place' && ui.placeK === k}">${L.n}</button>`).join('');
  const cats = ['moebel', 'deko', 'licht'], catOf = (k, L) => L.cat || BASE_CAT[k] || 'Wohnen';
  const libCats = () => FURN_CATS.map(c => { const items = Object.entries(LIB).filter(([k, L]) => cats.includes(L.g) && !L.hide && catOf(k, L) === c); return items.length ? `<details class="libcat" ${ui.libOpen === c ? 'open' : ''} data-cat="${esc(c)}"><summary>${esc(c)} <small>${items.length}</small></summary><div class="lib">${items.map(([k, L]) => `<button data-place="${k}" data-q="${esc((L.n + ' ' + c).toLowerCase())}" aria-pressed="${ui.tool === 'place' && ui.placeK === k}">${L.n}${L.price ? ` <small>${eur(L.price)}</small>` : ''}</button>`).join('')}</div></details>` : ''; }).join('');
  let card = '';
  if (si) {
    const L = LIB[si.k], stS = L.stair ? stairSteps(si, sp.b ? 2.5 : fH(si.f)) : null, st = stS ? { ...stS, len: stS.g * (stS.n - 1), fits: stS.gAct >= stS.g - .01 } : null;
    card = `<div class="obj on selcard"><div class="top"><input type="text" data-it="name" value="${esc(si.name)}" aria-label="Name"><small>${L.n}</small></div>
    <div class="g4">${['x', 'z', ...(L.g === 'elektro' ? [] : ['w', 'd'])].map(k => `<label class="f">${{ x: 'x', z: 'z', w: 'Breite', d: 'Tiefe' }[k]}<input type="number" step=".05" data-it="${k}" value="${Math.round(si[k] * 100) / 100}"></label>`).join('')}</div>
    ${['moebel', 'deko', 'licht'].includes(L.g) ? `<div class="g2"><label class="f">Farbe<input type="color" data-itc value="${si.c || L.col}"></label><p class="note" style="margin:0;align-self:end">${itemPrice(si) ? `Richtpreis ${eur(itemPrice(si))}` : ''}${L.lm ? ` · ${L.lm} lm` : ''}${L.wall ? ` · an der Wand in ${fmt(L.y)} m` : ''}${L.hang ? ' · an der Decke' : ''}${si.c ? ' · <a href="#" id="itcReset">Farbe zurücksetzen</a>' : ''}</p></div>` : ''}
    ${L.adj ? adjCard(si, L) : ''}
    ${L.g === 'elektro' ? `<p class="note" style="margin:0">${L.y === 'decke' ? 'An der Decke' : `Montagehöhe ${fmt(L.y)} m`}${si.auto ? ' · aus dem Vorschlag' : ''}</p>` : ''}
    ${st ? `<p class="note" style="margin:0">${st.n} Steigungen à ${fmt(st.h * 100, 1)} cm, Auftritt nötig ${fmt(st.g * 100, 1)} cm, geplant ${fmt(st.gAct * 100, 1)} cm auf der Lauflinie ${st.fits ? '✓' : '<b>– zu knapp</b>'}. Die Decke darüber wird ausgespart.</p>` : ''}
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm" data-rot="-90">↺ 90°</button><button class="sm" data-rot="90">↻ 90°</button><button class="sm" id="itDup">Kopieren</button><button class="sm" id="itDel">Löschen</button></div></div>`;
  } else if (so) {
    card = `<div class="obj on selcard"><div class="top"><b>${OPKINDS[so.k].n}</b><small>${so.wall ? 'freie Wand' : { front: 'Straßenseite', back: 'Rückseite', left: 'links', right: 'rechts' }[so.side]} · ${fname(so.f)}</small></div>
    <div class="g4"><label class="f">Art<select data-op="k">${Object.entries(OPKINDS).map(([k, o]) => `<option value="${k}" ${k === so.k ? 'selected' : ''}>${o.n}</option>`).join('')}</select></label>${['pos', 'w', 'h', 'sill'].map(k => `<label class="f">${{ pos: 'Lage', w: 'Breite', h: 'Höhe', sill: 'Brüstung' }[k]}<input type="number" step=".05" data-op="${k}" value="${so[k]}"></label>`).join('')}</div>
    ${phaseBtns('ops', so)}<div style="display:flex;gap:6px"><button class="sm" id="opDel">Löschen</button></div><p class="note" style="margin:0">${so.wall ? 'Lage = Mitte ab Wandanfang.' : 'Lage = Mitte ab linker bzw. vorderer Hausecke.'}</p></div>`;
  }
  const chk = allItemChecks().filter(c => c[1].startsWith(spName(sp) + ':'));
  el.innerHTML = `<p class="note" style="margin:0">Für <b>${esc(spName(sp))}</b> (Geschoss oder Gebäude oben links wählen). Element anklicken, dann im Grundriss auf die Stelle klicken. Ziehen verschiebt, R dreht um 90°, Entf löscht.</p>
  ${sp.b ? '' : `<div class="h3">Einrichtungsstil</div><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:end"><label class="f" style="flex:1">Stil<select id="styK">${Object.entries(STYLES).map(([k, q]) => `<option value="${k}" ${(S.style || 'skandi') === k ? 'selected' : ''}>${q.n}</option>`).join('')}</select></label><button class="btn" id="styRooms">Oberflächen für alle Räume</button><button class="btn" id="styFurn">Möbelfarben angleichen</button><button class="btn" id="styDeco">Deko ergänzen</button></div>
  <p class="note" style="margin:0">Setzt Wandfarbe, Boden, Decke und Fliesenspiegel je Raumtyp, färbt Polster, Holz und Leuchten passend und stellt typische Deko in Wohn- und Schlafräume. Einzelne Räume änderst du danach in der Raumliste unter „Oberflächen“. Rückgängig mit Strg+Z.</p>`}
  <div class="h3">Möbel, Deko und Leuchten</div><input type="search" id="libQ" placeholder="Suchen, z. B. Sofa, Pflanze, Pendel …" value="${esc(ui.libQ || '')}" style="width:100%">
  <div id="libCats">${libCats()}</div>
  ${LIBGROUPS.filter(([g]) => !cats.includes(g)).map(([g, n]) => `<div class="h3">${n}</div><div class="lib">${libBtns(g)}</div>`).join('')}
  ${card}
  <div class="h3">Elektro</div>
  <p class="note" style="margin:0">${elN ? `${cnt('steckdose') + cnt('steckdose2') + cnt('geraet')} Steckdosen, ${cnt('schalter')} Schalter, ${cnt('leuchte')} Leuchten, ${cnt('netz')} Netzwerk, ${cnt('rwm')} Rauchmelder in ${esc(spName(sp))}.` : 'Noch keine Elektro-Elemente.'}</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="elThis">Vorschlag für ${esc(spName(sp))}</button><button class="btn" id="elAll">Vorschlag für alle Gebäude</button></div>
  <p class="note" style="margin:0">${DIN_NOTE} Selbst gesetzte Elemente bleiben beim Vorschlag erhalten.</p>
  <details><summary class="h3" style="cursor:pointer">Stromkreise und Belegung der Verteilung</summary>${allCircuits().map(u => `<p class="note" style="margin:8px 0 4px"><b>${esc(u.name)}</b> · ${u.rows.length} Stromkreise</p>${circTable(u.rows)}`).join('')}<p class="note" style="margin:6px 0 0">Richtwerte für die Abstimmung mit dem Elektriker; Leitungsquerschnitte nach Länge und Verlegeart prüfen lassen.</p></details>
  ${sp.b ? '' : `<div class="h3">Fenster und Außentüren</div>
  <p class="note" style="margin:0">${S.ops ? `${S.ops.filter(o => o.f === sp.f).length} Öffnungen in ${fname(sp.f)}, selbst festgelegt.` : 'Werden automatisch gleichmäßig verteilt.'} Mit dem Werkzeug „Fenster / Außentür“ im Grundriss auf eine Außenwand klicken.</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><label class="f" style="flex:1">Neue Öffnung<select id="opK">${Object.entries(OPKINDS).map(([k, o]) => `<option value="${k}" ${k === (ui.opK || 'fenster') ? 'selected' : ''}>${o.n}</option>`).join('')}</select></label><button class="btn" id="opTool" style="align-self:end">Fenster setzen</button>${S.ops ? '<button class="btn" id="opAuto" style="align-self:end">Wieder automatisch</button>' : ''}</div>`}
  ${chk.length ? `<div class="h3">Prüfung der Einrichtung</div><ul class="chk">${chk.map(([t, m]) => `<li class="${t}">${esc(m.slice(spName(sp).length + 2))}</li>`).join('')}</ul>` : ''}`;
  const libFilter = () => { const q = (ui.libQ || '').trim().toLowerCase(); el.querySelectorAll('#libCats [data-place]').forEach(b => { b.hidden = !!q && !b.dataset.q.includes(q); }); el.querySelectorAll('#libCats details').forEach(d => { const any = [...d.querySelectorAll('[data-place]')].some(b => !b.hidden); d.hidden = !any; if (q) d.open = any; }); };
  const styK = () => $('#styK').value;
  $('#styRooms')?.addEventListener('click', () => { push(); applyStyle(styK(), { rooms: true, furn: false }); commit(); toast(`Stil „${STYLES[styK()].n}“: Oberflächen für ${HR().length} Räume gesetzt.`); });
  $('#styFurn')?.addEventListener('click', () => { push(); applyStyle(styK(), { rooms: false, furn: true }); commit(); toast('Möbelfarben angeglichen.'); });
  $('#styDeco')?.addEventListener('click', () => { push(); const n = decorate(styK()); S.style = styK(); commit(); toast(n ? `${n} Deko-Stücke ergänzt.` : 'Keine weitere Deko nötig.'); });
  $('#libQ').oninput = e => { ui.libQ = e.target.value; libFilter(); }; libFilter();
  el.querySelectorAll('#libCats details').forEach(d => d.ontoggle = () => { if (d.open && !ui.libQ) ui.libOpen = d.dataset.cat; });
  el.querySelectorAll('[data-place]').forEach(b => b.onclick = () => {
    const k = b.dataset.place; if (ui.tool === 'place' && ui.placeK === k) { ui.tool = 'select'; renderTools(); renderAus(); return; }
    ui.placeK = k; ui.tool = 'place'; if (ui.mode !== 'grundriss') { ui.site = false; setMode('grundriss'); } else { ui.site = false; renderFloors(); renderTools(); }
    renderAus(); toast(`${LIB[k].n}: in den Grundriss klicken. Esc beendet.`);
  });
  if (si) {
    el.querySelector('[data-itc]')?.addEventListener('change', e => { push(); si.c = e.target.value; commit(); });
    el.querySelector('#itcReset')?.addEventListener('click', e => { e.preventDefault(); push(); delete si.c; commit(); });
    el.querySelectorAll('[data-it]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.it; if (k === 'name') si.name = inp.value.slice(0, 60) || LIB[si.k].n; else si[k] = clamp(+inp.value || 0, k === 'w' || k === 'd' ? .1 : -5, 80); si.auto = false; commit(); });
    el.querySelectorAll('[data-rot]').forEach(b => b.onclick = () => { push(); si.rot = ((si.rot + +b.dataset.rot) + 540) % 360 - 180; si.auto = false; commit(); });
    bindAdj(el, si);
    $('#itDup').onclick = () => { push(); const c = { ...si, id: uid('i'), x: si.x + .3, z: si.z + .3, auto: false, ph: undefined }; S.items.push(c); ui.selItem = c.id; commit(); };
    $('#itDel').onclick = () => { push(); S.items = S.items.filter(i => i !== si); ui.selItem = null; commit(); };
  }
  if (so) {
    el.querySelectorAll('[data-op]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.op; if (k === 'k') { const K = OPKINDS[inp.value]; Object.assign(so, { k: inp.value, w: K.w, h: K.h, sill: K.sill }); } else so[k] = clamp(+inp.value || 0, k === 'sill' ? 0 : .3, 60); commit(); });
    $('#opDel').onclick = () => { push(); S.ops = S.ops.filter(o => o !== so); ui.selOp = null; commit(); };
  }
  $('#elThis').onclick = () => { push(); const n = suggestElec([sp]); commit(); toast(`${n} Elektro-Elemente vorgeschlagen.`); };
  $('#elAll').onclick = () => { push(); const n = suggestElec(allSpaces()); commit(); toast(`${n} Elektro-Elemente in allen Gebäuden vorgeschlagen.`); };
  $('#opK')?.addEventListener('change', e => { ui.opK = e.target.value; });
  $('#opTool')?.addEventListener('click', () => { ui.opK = $('#opK').value; ui.tool = 'opening'; ui.site = false; if (ui.mode !== 'grundriss') setMode('grundriss'); else { renderFloors(); renderTools(); } toast('Auf eine Außenwand klicken.'); });
  $('#opAuto')?.addEventListener('click', () => { push(); S.ops = null; ui.selOp = null; commit(); });
}

