/* ---------- Gewerke-Modus ---------- */
const TRADES = {
  alle: { n: 'Alle Gewerke' },
  sanitaer: { n: 'Sanitär', med: ['wasser', 'warmwasser', 'abwasser', 'regen'], it: k => !!LIB[k].wet, cost: (k, g) => g === 'Sanitär' || ['l_wasser', 'l_warmwasser', 'l_abwasser', 'l_regen', 'schacht', 'zisterne', 'rigole', 'ha_wasser', 'ha_kanal'].includes(k) },
  heizung: { n: 'Heizung', med: ['heizung', 'gas', 'oel'], it: k => LIB[k].g === 'heiz', cost: (k, g) => g === 'Heizung' || ['l_heizung', 'l_gas', 'ha_gas'].includes(k) },
  elektro: { n: 'Elektro', med: ['strom', 'telekom'], it: k => LIB[k].g === 'elektro', cost: (k, g) => g === 'Elektro' || g === 'Photovoltaik' || ['l_strom', 'l_telekom', 'ha_strom', 'ha_telekom'].includes(k) },
  rohbau: { n: 'Rohbau / Maurer', med: [], it: k => !!LIB[k].stair || k === 'innentuer' || k === 'schornstein', cost: (k, g) => g === 'Umbau' || ['gebaeude', 'keller', 'schornstein'].includes(k) },
  dach: { n: 'Dachdecker / Zimmerer', med: ['regen'], it: () => false, cost: (k, g) => g === 'Photovoltaik' },
  tiefbau: { n: 'Tiefbau / Erdarbeiten', med: ['strom', 'telekom', 'wasser', 'gas', 'abwasser', 'regen'], scopes: ['main', 'ext', 'site'], it: () => false, cost: (k, g) => ['Erdarbeiten', 'Hausanschlüsse', 'Entwässerung'].includes(g) || k === 'sonde' },
  galabau: { n: 'Garten- und Landschaftsbau', med: [], it: () => false, cost: (k, g) => g === 'Außenanlagen' || g === 'Zäune' },
  innenausbau: { n: 'Innenausbau / Tischler', med: [], it: k => LIB[k].g === 'moebel' || k === 'innentuer' || !!LIB[k].stair, cost: (k, g) => k === 'einrichtung' },
  maler: { n: 'Maler / Bodenleger / Einrichtung', med: [], it: k => ['moebel', 'deko', 'licht'].includes(LIB[k].g), cost: (k, g) => g === 'Einrichtung' }
};
const TR = () => TRADES[ui.trade] || TRADES.alle;
const tradeOn = () => ui.trade && ui.trade !== 'alle';
const tradeItem = k => !tradeOn() || TR().it(k);
const tradeCost = r => !tradeOn() || r.g === 'Zuschläge' || TR().cost(r.k, r.g);
function setTrade(t) {
  ui.trade = TRADES[t] ? t : 'alle';
  for (const k of Object.keys(MED)) ui.layers[k] = !tradeOn() || TR().med.includes(k);
  renderLayers(); commit(); saveUi(); if (tradeOn()) toast(`Gewerk ${TR().n}: Darstellung, Listen, Kosten und Exporte zeigen nur dieses Gewerk.`);
}

/* ---------- Bauablauf, Bautagebuch, Angebote und Budget ---------- */
const PHASES = [['Planung und Genehmigung', 90], ['Erdarbeiten, Keller/Bodenplatte', 21], ['Rohbau', 35], ['Dachstuhl und Dach', 14], ['Fenster und Außentüren', 7], ['Rohinstallation Haustechnik', 21], ['Estrich und Trocknung', 35], ['Innenputz und Trockenbau', 21], ['Fliesen und Bodenbeläge', 21], ['Malerarbeiten', 14], ['Fassade', 21], ['Außenanlagen', 21], ['Abnahme und Einzug', 3]];
const addDays = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const deDate = d => d ? d.split('-').reverse().join('.') : '–';
function phaseDates() { let cur = S.phases[0]?.start || today(); return S.phases.map(q => { const st = q.start || cur, en = addDays(st, q.days); cur = en; return { ...q, st, en }; }); }
function budgetRows() {
  const cs = costs(S, costMeasures()), groups = [...new Set([...Object.keys(cs.byG), ...S.offers.map(o => o.g)])];
  return groups.map(g => { const os = S.offers.filter(o => o.g === g && o.status !== 'abgelehnt'), won = os.filter(o => o.status === 'beauftragt'), best = won.length ? won.reduce((a, o) => a + o.amount, 0) : os.length ? Math.min(...os.map(o => o.amount)) : null;
    return { g, est: cs.byG[g] || 0, off: best, state: won.length ? 'beauftragt' : os.length ? `${os.length} Angebot${os.length > 1 ? 'e' : ''}` : '–' }; });
}
function renderBau() {
  const el = $('#pBau'); if (!el) return; const ph = phaseDates(), t0 = ph.length ? new Date(ph[0].st) : null, tEnd = ph.length ? new Date(ph.at(-1).en) : null, span = t0 ? Math.max(1, (tEnd - t0) / 864e5) : 1;
  const br = budgetRows(), estSum = br.reduce((a, q) => a + q.est, 0), planSum = br.reduce((a, q) => a + (q.off ?? q.est), 0), groups = [...new Set(PRICES.map(p => p[1]))];
  el.innerHTML = `<div class="h3">Bauzeitenplan</div>
  ${ph.length ? `<div class="gantt">${ph.map((q, i) => `<div class="gr" data-ph="${i}"><input type="text" data-p="name" value="${esc(q.name)}" aria-label="Abschnitt"><input type="date" data-p="start" value="${q.start}" title="leer = direkt nach dem vorigen"><input type="number" data-p="days" value="${q.days}" min="1" title="Dauer in Tagen"><input type="checkbox" data-p="done" ${q.done ? 'checked' : ''} title="erledigt"><button class="x" data-del aria-label="Löschen">×</button>
    <div class="bar"><i style="margin-left:${((new Date(q.st) - t0) / 864e5) / span * 100}%;width:${Math.max(1, q.days / span * 100)}%" class="${q.done ? 'done' : ''}"></i><small>${deDate(q.st)} – ${deDate(q.en)}</small></div></div>`).join('')}</div>
  <p class="note" style="margin:0">Fertigstellung voraussichtlich <b>${deDate(ph.at(-1).en)}</b>. Leeres Startdatum = direkt im Anschluss.</p>` : '<p class="note" style="margin:0">Noch kein Zeitplan.</p>'}
  <div style="display:flex;gap:6px;flex-wrap:wrap">${ph.length ? '' : '<label class="f">Baubeginn<input type="date" id="phStart"></label><button class="btn pri" id="phTpl" style="align-self:end">Typischen Bauablauf anlegen</button>'}<button class="btn" id="phAdd" style="align-self:end">+ Abschnitt</button></div>
  <div class="h3">Bautagebuch</div>
  <div class="g2"><label class="f">Datum<input type="date" id="tbDate" value="${today()}"></label><label class="f">Abschnitt<select id="tbPh"><option value="">–</option>${S.phases.map(q => `<option value="${esc(q.id)}">${esc(q.name)}</option>`).join('')}</select></label></div>
  <label class="f">Titel<input type="text" id="tbTitle" placeholder="z. B. Bodenplatte betoniert"></label><label class="f">Notiz<textarea id="tbNote" rows="2" placeholder="Wetter, Firmen vor Ort, Mängel, Absprachen"></textarea></label><button class="btn" id="tbAdd">Eintrag speichern</button>
  ${[...S.diary].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map(q => { const n = S.photos.filter(p => p.dia === q.id).length, pq = S.phases.find(x => x.id === q.phase); return `<div class="obj" data-tb="${esc(q.id)}"><div class="top"><b>${deDate(q.date)}</b><small>${pq ? esc(pq.name) : ''}</small><button class="x" data-del aria-label="Löschen">×</button></div><div>${esc(q.title)}</div>${q.note ? `<small>${esc(q.note)}</small>` : ''}${n ? `<small>${n} Foto${n > 1 ? 's' : ''}</small>` : ''}</div>`; }).join('')}
  <p class="note" style="margin:0">Fotos ordnest du unter „Pläne und Fotos“ einem Eintrag zu.</p>
  <div class="h3">Angebote und Budget</div>
  <div class="g2">${num('budget', 'Budget gesamt €', S.budget || '', 1000, 0)}<span></span></div>
  <div class="g2"><label class="f">Gewerk<select id="anG">${groups.concat(['Sonstiges']).map(g => `<option>${esc(g)}</option>`).join('')}</select></label><label class="f">Firma<input type="text" id="anF"></label><label class="f">Betrag brutto €<input type="number" id="anA" min="0" step="100"></label><label class="f">Status<select id="anS"><option value="offen">offen</option><option value="beauftragt">beauftragt</option></select></label></div><button class="btn" id="anAdd">Angebot eintragen</button>
  ${S.offers.map(o => `<div class="obj" data-an="${esc(o.id)}"><div class="top"><b>${esc(o.firm || 'Firma')}</b><small>${esc(o.g)}</small><button class="x" data-del aria-label="Löschen">×</button></div><div class="g2"><label class="f">Betrag €<input type="number" data-o="amount" value="${o.amount}"></label><label class="f">Status<select data-o="status">${['offen', 'beauftragt', 'abgelehnt'].map(k => `<option ${o.status === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div></div>`).join('')}
  <table class="qty kv"><tr><th>Gewerk</th><th>Schätzung</th><th>Angebot</th><th>Stand</th></tr>${br.map(q => `<tr><td>${esc(q.g)}</td><td style="text-align:right">${eur(q.est)}</td><td style="text-align:right">${q.off == null ? '–' : eur(q.off)}</td><td><small>${q.state}</small></td></tr>`).join('')}
  <tr class="grp"><th>Summe</th><th style="text-align:right">${eur(estSum)}</th><th style="text-align:right">${eur(planSum)}</th><th></th></tr></table>
  ${S.budget ? `<p class="kpi"><b style="color:${planSum > S.budget ? '#b3261e' : '#2e7d32'}">${planSum > S.budget ? '−' : '+'}${eur(Math.abs(S.budget - planSum))}</b><span>${planSum > S.budget ? 'über' : 'unter'} dem Budget (Angebote, sonst Schätzung)</span></p>` : ''}`;
  bind('#pBau');
  el.querySelectorAll('[data-ph]').forEach(row => { const q = S.phases[+row.dataset.ph];
    row.querySelectorAll('[data-p]').forEach(inp => inp.onchange = () => { push(); const k = inp.dataset.p; q[k] = k === 'done' ? inp.checked : k === 'days' ? Math.max(1, Math.round(+inp.value || 1)) : inp.value; commit(); });
    row.querySelector('[data-del]').onclick = () => { push(); S.phases = S.phases.filter(x => x !== q); commit(); }; });
  $('#phTpl')?.addEventListener('click', () => { push(); const st = $('#phStart').value || today(); S.phases = PHASES.map(([n, d], i) => ({ id: uid('ph'), name: n, start: i ? '' : st, days: d, done: false })); commit(); });
  $('#phAdd').onclick = () => { push(); S.phases.push({ id: uid('ph'), name: 'Bauabschnitt', start: S.phases.length ? '' : today(), days: 7, done: false }); commit(); };
  $('#tbAdd').onclick = () => { const t = $('#tbTitle').value.trim(), n = $('#tbNote').value.trim(); if (!t && !n) return toast('Bitte Titel oder Notiz eintragen.'); push(); S.diary.push({ id: uid('tb'), date: $('#tbDate').value || today(), title: t, note: n, phase: $('#tbPh').value || null }); commit(); toast('Eintrag gespeichert.'); };
  el.querySelectorAll('[data-tb]').forEach(c => c.querySelector('[data-del]').onclick = () => { push(); S.diary = S.diary.filter(q => q.id !== c.dataset.tb); S.photos.forEach(p => { if (p.dia === c.dataset.tb) p.dia = null; }); commit(); });
  $('#anAdd').onclick = () => { const a = +$('#anA').value; if (!a) return toast('Bitte einen Betrag eintragen.'); push(); S.offers.push({ id: uid('an'), g: $('#anG').value, firm: $('#anF').value.trim(), amount: a, date: today(), status: $('#anS').value, note: '' }); commit(); };
  el.querySelectorAll('[data-an]').forEach(c => { const o = S.offers.find(q => q.id === c.dataset.an);
    c.querySelectorAll('[data-o]').forEach(inp => inp.onchange = () => { push(); o[inp.dataset.o] = inp.dataset.o === 'amount' ? Math.max(0, +inp.value || 0) : inp.value; commit(); });
    c.querySelector('[data-del]').onclick = () => { push(); S.offers = S.offers.filter(q => q !== o); commit(); }; });
}

/* ---------- Varianten ---------- */
const variantData = () => { const p = JSON.parse(snapState()); delete p.variants; delete p.assets; return p; };
function metricsOf(p) {
  const keep = S, keepM = model;
  try {
    S = migrate(JSON.parse(JSON.stringify(p))); S.assets = keep.assets; S.variants = [];
    const m = compute(); model = m; const q = quants(), cs = costs(S, costMeasures()), pv = S.pv.on ? pvNow() : null;
    let len = 0; for (const rt of m.rts) if (rt.scope !== 'main' && !rt.fbh) for (let i = 1; i < rt.pts.length; i++) len += Math.hypot(rt.pts[i][0] - rt.pts[i - 1][0], rt.pts[i][1] - rt.pts[i - 1][1], rt.pts[i][2] - rt.pts[i - 1][2]);
    const wfl = HR().filter(r => r.f >= 0 && FL().includes(r.f)).reduce((a, r) => a + roomArea(r), 0) + S.rooms.filter(r => r.b).reduce((a, r) => a + roomArea(r), 0);
    return { wfl, rooms: S.rooms.length, len, grz: q.grz, sealed: q.sealed, total: cs.total, warn: m.checks.filter(c => c[0] === 'warn').length + allItemChecks().filter(c => c[0] === 'warn').length, pv: pv ? pv.kwh : 0, heat: C().heat === 'wp' ? 'Wärmepumpe' : 'Gas' };
  } finally { S = keep; model = keepM; }
}
async function compareVariants() {
  const cols = [['Aktueller Stand', variantData()], ...S.variants.map(v => [v.name, v.p])], ms = cols.map(([, p]) => metricsOf(p));
  const rowsDef = [['Wohnfläche (Räume)', m => fmt(m.wfl, 1) + ' m²'], ['Räume', m => m.rooms], ['Leitungen gesamt', m => fmt(m.len, 0) + ' m'], ['Grundflächenzahl', m => fmt(m.grz, 2)], ['Befestigte Fläche', m => fmt(m.sealed, 0) + ' m²'], ['Heizung', m => m.heat], ['PV-Ertrag', m => m.pv ? fmt(m.pv, 0) + ' kWh/a' : '–'], ['Kosten (Schätzung)', m => eur(m.total)], ['Warnungen', m => m.warn]];
  ask('Varianten vergleichen', `<div class="scroll"><table class="qty kv"><tr><th></th>${cols.map(([n]) => `<th>${esc(n)}</th>`).join('')}</tr>${rowsDef.map(([n, f]) => `<tr><td>${n}</td>${ms.map(m => `<td>${f(m)}</td>`).join('')}</tr>`).join('')}</table></div>`, [['Schließen', 'ok', 1]], true);
}
function renderVariants() {
  const el = $('#pVar'); if (!el) return;
  el.innerHTML = `<p class="note" style="margin:0">Mehrere Planungsstände in einem Projekt, z. B. „Gästehaus hinten“ und „Gästehaus links“. Laden ersetzt den aktuellen Stand (Rückgängig möglich).</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn pri" id="varSave">Aktuellen Stand als Variante sichern</button>${S.variants.length ? '<button class="btn" id="varCmp">Vergleichen</button>' : ''}</div>
  ${S.variants.map(v => `<div class="obj" data-v="${esc(v.id)}"><div class="top"><input type="text" data-vn value="${esc(v.name)}" aria-label="Name der Variante"><small>${esc(v.date)}</small></div><div style="display:flex;gap:6px"><button class="sm" data-load>Laden</button><button class="sm" data-upd>Mit aktuellem Stand überschreiben</button><button class="sm" data-del>Löschen</button></div></div>`).join('')}`;
  $('#varSave').onclick = async () => { const r = await ask('Variante sichern', `<label class="f">Name<input name="n" value="Variante ${S.variants.length + 1}" autofocus></label>`); if (!r) return; push(); S.variants.push({ id: uid('v'), name: (r.n || '').trim().slice(0, 60) || 'Variante', date: new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }), p: variantData() }); commit(); toast('Variante gesichert.'); };
  $('#varCmp')?.addEventListener('click', compareVariants);
  el.querySelectorAll('[data-v]').forEach(c => {
    const v = S.variants.find(q => q.id === c.dataset.v);
    c.querySelector('[data-vn]').onchange = e => { v.name = e.target.value.slice(0, 60) || 'Variante'; save(); };
    c.querySelector('[data-load]').onclick = () => { push(); const keepV = S.variants, a = S.assets; S = migrate(JSON.parse(JSON.stringify(v.p))); S.assets = a; S.variants = keepV; ui.sel = ui.selObj = ui.selItem = ui.selOp = null; commit(); toast(`„${v.name}“ geladen.`); };
    c.querySelector('[data-upd]').onclick = () => { push(); v.p = variantData(); v.date = new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }); commit(); };
    c.querySelector('[data-del]').onclick = () => { push(); S.variants = S.variants.filter(q => q !== v); commit(); };
  });
}

