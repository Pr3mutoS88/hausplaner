/* ---------- PDF-Planmappe (A3 quer) ---------- */
function render3D(w = 1800, h = 1000) {
  const keep = { w: view.clientWidth, h: view.clientHeight, mode: ui.mode, pos: pcam.position.clone(), tgt: ctl.target.clone(), labels: ui.labels, soil: ui.soilT };
  const hh = H(), P = S.plot;
  if (ui.mode !== 'aussen') { ui.mode = 'aussen'; ui.site = false; build(); }
  pcam.position.copy(Wv(-8, Math.max(P.w, P.d) * .75, hh.z - 18)); ctl.target.copy(Wv(P.w / 2, 0, P.d * .45)); pcam.lookAt(ctl.target);
  renderer.setSize(w, h, false); pcam.aspect = w / h; pcam.updateProjectionMatrix();
  renderer.render(scene, pcam); const url = renderer.domElement.toDataURL('image/jpeg', .9);
  pcam.position.copy(keep.pos); ctl.target.copy(keep.tgt);
  if (keep.mode !== 'aussen') { ui.mode = keep.mode; build(); }
  resize(); invalidate();
  return url;
}
function tableHtml(head, rows, raw) { return `<table><thead><tr>${head.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${raw ? c : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
async function buildReport() {
  const sheets = allSheets(), h = H(), P = S.plot, q = quants(), d = new Date(), date = d.toLocaleDateString('de-DE');
  const AREA = [400, 236];
  const fills = { UMBAU_NEU: '#e85a5a', UMBAU_ABBRUCH: '#f6d64a', HAUS: '#ece7df', NEBENGEBAEUDE: '#e4ded3', WASSER: '#cfe5f3', FLAECHEN: '#ecebe6', BAEUME: '#e3eedc', RAEUME: '#fbfaf7', WAENDE: '#d9d4cc', FENSTER: '#e7f3fa', TECHNIK: '#fff1e6' };
  const PK = S.pk || {}, pkFl = [PK.gemarkung && 'Gemarkung ' + PK.gemarkung, PK.flur && 'Flur ' + PK.flur, PK.flst && 'Flurstück ' + PK.flst].filter(Boolean).join(' · ');
  const pkRows = [PK.bauherr && ['Bauherr', PK.bauherr], PK.ort && ['Baustelle', PK.ort], pkFl && ['Grundstück', pkFl], PK.verfasser && ['Entwurfsverfasser', PK.verfasser]].filter(Boolean).map(([a, b]) => `<span class="pk"><i>${a}</i>${esc(b)}</span>`).join('');
  const head = (title, scale) => `<div class="sf"><b>${esc(S.name)}${tradeOn() ? ' · Gewerk ' + esc(TR().n) : ''}</b>${pkRows}<span>${esc(title)}</span><span>${scale ? `Maßstab 1:${scale} (A3)` : 'ohne Maßstab'} · ${PK.stand ? 'Planstand ' + esc(PK.stand) + ' · ' : ''}${date}</span><span>Erstellt mit Hausplaner 3D ${APP_VERSION} · Planungsentwurf, keine Ausführungsplanung</span>${PK.verfasser ? '<span class="sig"><i>Unterschrift Entwurfsverfasser</i></span>' : ''}</div>`;
  const pages = [];
  const img = render3D();
  const living = HR().filter(r => r.f >= 0 && !['technik', 'abstell'].includes(r.type)).reduce((a, r) => a + roomArea(r), 0);
  const facts = [['Grundstück', `${fmt(P.w)} × ${fmt(P.d)} m = ${fmt(P.w * P.d, 0)} m²`], ['Haus', `${fmt(h.w)} × ${fmt(h.d)} m, ${h.floors} Vollgeschoss(e)${h.cellar ? ' + Keller' : ''}`], ['Dach', `${{ sattel: 'Satteldach', pult: 'Pultdach', flach: 'Flachdach' }[h.roof]} ${h.roof !== 'flach' ? fmt(h.pitch, 0) + '°' : ''}, First ${sg(hTop() + roofMax())} m`],
    ['Raumfläche Haus (ohne Technik/Abstell)', `${fmt(living, 1)} m²`], ['Nebengebäude', S.objects.filter(isBuilding).map(o => o.name).join(', ') || '–'], ['Überbaute Fläche', `${fmt(q.built, 1)} m² · GRZ ≈ ${fmt(q.grz, 2)}`], ['Befestigte Fläche gesamt', `${fmt(q.sealed, 1)} m² (${fmt(q.grz2 * 100, 0)} %)`], ['Heizung', C().heat === 'wp' ? 'Luft-Wasser-Wärmepumpe' : 'Gas-Brennwert']];
  pages.push(`<section class="page cover"><div class="ct"><h1>${esc(S.name)}</h1><p>Planmappe · ${date}</p></div><img src="${img}" alt=""><div class="facts">${tableHtml(['Kennwert', 'Wert'], facts)}<div><h3>Inhalt</h3><ol>${sheets.map(s2 => `<li>${esc(s2.title)}</li>`).join('')}<li>Leitungsliste und Prüfung</li><li>Räume und Mengen</li></ol></div></div>${head('Deckblatt')}</section>`);
  for (const sh of sheets) {
    if (sh.sec) {
      const m = sh.sec, scale = chooseScale([m.u0, m.yB, m.u1, m.yT], AREA[0], AREA[1] - 40), wmm = (m.u1 - m.u0) * 1000 / scale, hmm = (m.yT - m.yB) * 1000 / scale;
      m.svg.setAttribute('width', wmm + 'mm'); m.svg.setAttribute('height', hmm + 'mm'); m.svg.removeAttribute('style');
      pages.push(`<section class="page"><h2>${esc(sh.title)}</h2><div class="draw">${new XMLSerializer().serializeToString(m.svg)}</div><ol class="leg">${m.legendHtml}</ol>${head(sh.title, scale)}</section>`);
    } else {
      const b = bounds(sh.prims, 1.2), scale = chooseScale(b, AREA[0], AREA[1]), sv = toSvg(sh.prims, b, scale, fills);
      pages.push(`<section class="page"><h2>${esc(sh.title)}</h2><div class="draw">${sv.svg}</div><div class="lay">${[...new Set(sh.prims.map(p => p.L))].filter(L => L.startsWith('LEITUNG_')).map(L => `<span><i style="background:${LAYERS[L][1]}"></i>${MED[L.slice(8).toLowerCase()].n}</span>`).join('')}</div>${head(sh.title, scale)}</section>`);
    }
  }
  pages.push(`<section class="page flow"><h2>Leitungsliste</h2><table>${$('#ltab').closest('table').innerHTML}</table><h2>Prüfung</h2><ul class="chk">${model.checks.map(([l, t]) => `<li class="${l}">${esc(t)}</li>`).join('')}</ul>${head('Leitungsliste und Prüfung')}</section>`);
  const rooms = [...HR().map(r => [fname(r.f), r.name, TYPES[r.type][0], fmt(r.w), fmt(r.d), fmt(roomArea(r), 1)]), ...S.rooms.filter(r => r.b).map(r => [S.objects.find(o => o.id === r.b)?.name || '', r.name, TYPES[r.type][0], fmt(r.w), fmt(r.d), fmt(roomArea(r), 1)])];
  const WF = woflvAll();
  pages.push(`<section class="page flow"><div class="cols"><div><h2>Wohnfläche nach WoFlV: ${fmt(WF.total, 1)} m²</h2>${tableHtml(['Raum', 'Geschoss', 'Wohnfläche m²', 'Hinweis'], WF.rows.map(q => [q.name, q.where, fmt(q.a, 2), q.note]))}${WF.gast.length ? `<p>${WF.gast.map(g => `${esc(g.name)}: ${fmt(g.a, 1)} m² (eigene Wohneinheit)`).join(' · ')}</p>` : ''}</div><div><h2>Heizung und Energie</h2>${(() => { const en = energyNow(); return tableHtml(['Kennwert', 'Wert'], [['Gebäudestandard', STANDARDS[S.energy.std].n], ['Heizlast', fmt(en.load / 1000, 1) + ' kW'], ['Wärmeerzeuger', `${GENS[C().heat].n}, ${en.size} kW`], ['Heizflächen', EMIT[C().emit][0] + ' (Standard)'], ['Wärmebedarf Heizung + Warmwasser', fmt(en.need, 0) + ' kWh/a'], ['Strom gesamt', fmt(en.elec, 0) + ' kWh/a'], ...(S.pv.on ? [['PV-Autarkie', fmt(en.aut * 100, 0) + ' %']] : []), ['Energiekosten (Richtwert)', eur(en.cost) + ' im Jahr']]); })()}</div></div>${head('Wohnfläche und Energie')}</section>`);
  pages.push(`<section class="page flow"><div class="cols"><div><h2>Räume</h2>${tableHtml(['Geschoss / Gebäude', 'Raum', 'Nutzung', 'Breite m', 'Tiefe m', 'Fläche m²'], rooms)}</div><div><h2>Außenanlagen und Mengen</h2>${tableHtml(['Objekt', 'Art', 'Menge'], q.rows)}<p>Überbaute Fläche ${fmt(q.built, 1)} m² (GRZ ≈ ${fmt(q.grz, 2)}), befestigt gesamt ${fmt(q.sealed, 1)} m² (${fmt(q.grz2 * 100, 0)} % des Grundstücks).</p></div></div>
    <p class="hint">Tiefen, Materialien und Abstände sind übliche Richtwerte (u. a. DIN 1998, DIN 18012, DIN 1986-100) und ersetzen keine Fach- oder Ausführungsplanung. Trassen und Hauseinführung mit Versorgern und Kommune abstimmen.</p>${head('Räume und Mengen')}</section>`);
  // Elektro, Kosten, Bestand, Kennwerte
  const ci = allCircuits(), ic = k => S.items.filter(i => i.k === k).length;
  if (S.items.some(i => LIB[i.k].g === 'elektro') && (!tradeOn() || ui.trade === 'elektro')) pages.push(`<section class="page flow"><h2>Elektroplanung</h2><p>${ic('steckdose') + ic('steckdose2') + ic('geraet')} Steckdosen (davon ${ic('steckdose2')} doppelt, ${ic('geraet')} Gerätesteckdosen), ${ic('herd')} Herdanschluss, ${ic('schalter')} Schalter, ${ic('leuchte')} Leuchtenauslässe, ${ic('netz')} Netzwerk-, ${ic('tv')} TV-Dosen, ${ic('rwm')} Rauchwarnmelder.</p>
    <div class="cols">${ci.map(u => `<div><h3>${esc(u.name)}</h3>${tableHtml(['Nr.', 'Stromkreis', 'Schutz', 'Leitung', 'Phase', 'FI'], u.rows.map(r => [r.nr, r.name + (r.n > 1 ? ` (${r.n})` : ''), r.schutz, r.leitung, r.phase, r.fi]))}</div>`).join('')}</div>
    <p class="hint">${esc(DIN_NOTE)} Belegung als Vorschlag für die Abstimmung mit dem Elektrofachbetrieb; Querschnitte nach Leitungslänge, Verlegeart und Häufung bemessen.</p>${head('Elektroplanung')}</section>`);
  const cs = tradeCosts();
  pages.push(`<section class="page flow"><h2>Kostenschätzung${tradeOn() ? ' – ' + esc(TR().n) : ''}</h2><div class="cols"><div>${tableHtml(['Gewerk', 'Position', 'Menge', 'Einheit', 'EP €', 'Gesamt €'], cs.rows.map(r => [r.g, r.n, r.u === '%' ? fmt(r.q, 0) : fmt(r.q, r.u === 'Stk' ? 0 : 1), r.u, r.u === '%' ? '' : eur(r.p), eur(r.sum)]))}</div>
    <div>${tableHtml(['Gewerk', 'Summe'], Object.entries(cs.byG).map(([g, v]) => [esc(g), eur(v)]).concat([['<b>Gesamt brutto</b>', `<b>${eur(cs.total)}</b>`]]), true)}<p class="hint">Grobe Schätzung aus den Mengen des Modells mit Richtpreisen (brutto, Stand ${date}). Ersetzt keine Angebote und keine Kostenberechnung nach DIN 276.</p></div></div>${head('Kostenschätzung')}</section>`);
  const rc = rainNow(), ex = excavation(S.terrain, S.plot, h, h.cellar ? fy(-1) - .35 : -.6), pv = S.pv.on ? pvNow() : null;
  const kv = [['Lage', `${fmt(S.loc.lat, 2)}° N, ${fmt(S.loc.lon, 2)}° O${S.loc.place ? ' · ' + S.loc.place : ''} · Grundstück hinten nach ${compass(S.loc.north)}`], ['Gelände', S.terrain.on ? `Ecken vorn ${fmt(S.terrain.vl)} / ${fmt(S.terrain.vr)} m, hinten ${fmt(S.terrain.hl)} / ${fmt(S.terrain.hr)} m` : 'eben (±0)'],
    ['Aushub Baugrube', `ca. ${fmt(ex.vol, 0)} m³, Tiefe ${fmt(ex.depth)} m`], ['Regenwasser', `A_u ${fmt(rc.Au, 0)} m², Ertrag ${fmt(rc.yield, 0)} m³/a, Zisterne ${rc.tank} m³, Rigole ${fmt(rc.rig, 1)} m³`],
    ['Photovoltaik', pv ? `${pv.n} Module, ${fmt(pv.kwp, 1)} kWp, ca. ${fmt(pv.kwh, 0)} kWh/a` : 'nicht geplant']];
  const asbRows = S.asbuilt.flatMap(a2 => a2.pts.map((p, i) => { const rf = refMeasure(h, P, ...p); return [i ? '' : a2.name, i ? '' : MED[a2.m].n, i ? '' : a2.date.split('-').reverse().join('.'), i ? '' : fmt(a2.depth), i + 1, rf.corner, rf.border]; }));
  pages.push(`<section class="page flow"><h2>Kennwerte</h2>${tableHtml(['Thema', 'Wert'], kv)}${S.asbuilt.length ? `<h2 style="margin-top:8mm">Bestand (wie gebaut)</h2>${tableHtml(['Leitung', 'Art', 'Datum', 'Tiefe m', 'Punkt', 'Bezug Hausecke', 'Bezug Grenze'], asbRows)}` : ''}<p class="hint">Überschläge zur Vorplanung (DIN 1989-1, DWA-A 138, PV-Ertrag nach Ausrichtung). Bestandsmaße wie eingetragen.</p>${head('Kennwerte und Bestand')}</section>`);
  if (S.phases.length || S.diary.length || S.offers.length || S.budget) { const ph = phaseDates(), br = budgetRows();
    pages.push(`<section class="page flow"><div class="cols"><div><h2>Bauzeitenplan</h2>${tableHtml(['Abschnitt', 'Beginn', 'Ende', 'Tage', 'Stand'], ph.map(q => [q.name, deDate(q.st), deDate(q.en), q.days, q.done ? 'erledigt' : '']))}<h2 style="margin-top:6mm">Angebote und Budget</h2>${tableHtml(['Gewerk', 'Schätzung', 'Angebot', 'Stand'], br.map(q => [q.g, eur(q.est), q.off == null ? '–' : eur(q.off), q.state]))}${S.budget ? `<p>Budget ${eur(S.budget)}</p>` : ''}</div>
    <div><h2>Bautagebuch</h2>${tableHtml(['Datum', 'Eintrag', 'Notiz'], [...S.diary].sort((a, b) => a.date.localeCompare(b.date)).map(q => [deDate(q.date), q.title, q.note]))}</div></div>${head('Bauablauf und Budget')}</section>`); }
  const css = `@page{size:420mm 297mm;margin:0}*{box-sizing:border-box}body{margin:0;font:10pt/1.4 Archivo,Arial,sans-serif;color:#13202c}
@font-face{font-family:Archivo;font-weight:400;src:url(vendor/fonts/archivo-400.woff2)}@font-face{font-family:Archivo;font-weight:600 700;src:url(vendor/fonts/archivo-700.woff2)}
.page{width:420mm;height:297mm;padding:10mm 10mm 32mm;position:relative;page-break-after:always;overflow:hidden}.page.flow{height:auto;min-height:297mm}
h1{font-size:30pt;margin:0}h2{font-size:15pt;margin:0 0 4mm}h3{font-size:11pt;margin:0 0 2mm}
.draw{display:flex;justify-content:center;align-items:center;height:236mm}.draw svg{max-width:400mm}
.sf{position:absolute;right:10mm;bottom:8mm;width:150mm;border:.4mm solid #13202c;display:grid;font-size:8.5pt}.sf>*{padding:1.2mm 3mm;border-top:.2mm solid #13202c}.sf b{border:0;font-size:11pt}.sf .pk{display:grid;grid-template-columns:32mm 1fr}.sf i{font-style:normal;color:#5a6774}.sf .sig{height:14mm}
.cover img{width:260mm;height:144mm;object-fit:cover;border-radius:2mm;margin:4mm 0}.cover .ct p{margin:1mm 0 0;color:#5a6774}.facts{display:grid;grid-template-columns:2fr 1fr;gap:10mm}
table{border-collapse:collapse;width:100%;font-size:8.5pt}th,td{border-bottom:.2mm solid #cfd6dd;padding:1.2mm 2mm;text-align:left;vertical-align:top}th{color:#5a6774}
.lay{position:absolute;left:10mm;bottom:10mm;display:flex;gap:5mm;font-size:8.5pt}.lay i{display:inline-block;width:6mm;height:1.2mm;margin-right:1.5mm;vertical-align:middle}
.leg{columns:4;font-size:7.5pt;margin:2mm 0 0;padding-left:5mm;position:absolute;left:10mm;right:170mm;bottom:8mm}.leg b{display:none}
.chk{list-style:none;padding:0;columns:2;font-size:8.5pt}.chk li{break-inside:avoid;margin:0 0 1.5mm;padding:1mm 2mm;border-left:1mm solid #2e9e4f;background:#f2f5f8}.chk li.warn{border-color:#ff5a1f}.chk li.info{border-color:#1f6fd1}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:10mm}.hint{font-size:8pt;color:#5a6774;margin-top:6mm}.sw{display:inline-block;width:2.5mm;height:2.5mm;border-radius:50%;margin-right:1.5mm}`;
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(S.name)} – Planmappe</title><style>${css}</style></head><body>${pages.join('')}</body></html>`;
}
async function exportPdf() {
  toast('Planmappe wird erstellt …');
  const html = await buildReport(), name = safeName(`${S.name || 'Haus'} – Planmappe.pdf`);
  if (NATIVE?.exportPdf) { try { const p = await NATIVE.exportPdf({ html, name }); if (p) toast('Exportiert: ' + p.split(/[\\/]/).pop()); } catch (e) { toast('PDF fehlgeschlagen: ' + (e.message || e)); } return; }
  // Browser: über den Druckdialog als PDF speichern
  const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-10px'; document.body.appendChild(fr);
  fr.srcdoc = html; fr.onload = () => { try { fr.contentWindow.print(); } catch (e) { toast('Drucken nicht möglich.'); } setTimeout(() => fr.remove(), 60000); };
  toast('Im Druckdialog „Als PDF speichern“ und A3 quer wählen.');
}
async function exportMenu() {
  const r = await ask('Exportieren', `
    <label class="opt"><input type="radio" name="k" value="pdf" checked><span><b>Planmappe als PDF (A3 quer)</b><br>Deckblatt mit 3D-Ansicht, Lageplan, alle Grundrisse mit Einrichtung und Elektro, zwei Schnitte im Maßstab, Bestandsplan, Leitungsliste, Prüfung, Elektro-Belegung, Kosten und Kennwerte – zum Weitergeben an Architekt, Bauamt oder Versorger.</span></label>
    <label class="opt"><input type="radio" name="k" value="dxf"><span><b>Zeichnung als DXF (CAD)</b><br>Lageplan, Grundrisse und Schnitte in Metern mit Layern je Bauteil und Leitungsart. Öffnet in AutoCAD, ArchiCAD, Allplan, Vectorworks, BricsCAD und LibreCAD; dort auch als DWG speicherbar.</span></label>
    <label class="opt"><input type="radio" name="k" value="ifc"><span><b>Gebäudemodell als IFC (BIM)</b><br>Wände mit Fenstern und Türen, Decken, Dach, Räume, Treppen, Einrichtung, Elektro, Leitungen und Bestand als Bauteile mit Eigenschaften. Für ArchiCAD, Revit, Allplan, Vectorworks und BIM-Viewer.</span></label>
    <label class="opt"><input type="radio" name="k" value="html"><span><b>3D-Ansicht zum Teilen (HTML)</b><br>Eine einzelne Datei, die das Haus drehbar im Browser zeigt – am Rechner, Tablet und Handy, ohne Installation und ohne Internet. Zum Verschicken an Familie, Bank oder Handwerker.</span></label>
    <label class="opt"><input type="radio" name="k" value="glb"><span><b>3D-Modell als glTF (.glb)</b><br>Mit Farben und Texturen für Blender, SketchUp, Twinmotion, Unreal und Online-Betrachter.</span></label>
    <label class="opt"><input type="radio" name="k" value="obj"><span><b>3D-Modell als OBJ</b><br>OBJ mit Materialdatei (MTL) für ältere Programme; Farben ohne Bildtexturen.</span></label>
    <label class="opt"><input type="radio" name="k" value="lv"><span><b>Leistungsverzeichnis</b><br>Positionen je Gewerk mit Mengen für Angebote: PDF zum Ausdrucken, Excel mit Preisspalten oder GAEB DA XML (X83) für Handwerksbetriebe.</span></label>
    <label class="opt"><input type="radio" name="k" value="svg"><span><b>Aktueller Schnitt als SVG</b></span></label>
    <label class="opt"><input type="radio" name="k" value="png"><span><b>3D-Ansicht als PNG</b></span></label>
    <label class="opt"><input type="radio" name="k" value="csv"><span><b>Listen als CSV</b> – Leitungen, Räume, Außenanlagen, Kosten${S.asbuilt.length ? ', Bestand' : ''}</span></label>`, [['Abbrechen', ''], ['Exportieren', 'ok', 1]]);
  if (!r) return;
  ({ pdf: exportPdf, dxf: exportDxf, svg: exportSvg, png: exportPng, ifc: exportIfc, html: exportViewer, glb: exportGlb, obj: exportObj, lv: lvDialog, csv: async () => { await exportLines(); await exportRooms(); await exportSite(); await exportCosts(); if (S.asbuilt.length) await exportAsbuilt(); } })[r.k]();
}
function exportSite() {
  const q = quants(), rows = [['Objekt', 'Art', 'Menge / Maße']].concat(q.rows, [['Überbaute Fläche', 'GRZ ' + fmt(q.grz, 2), fmt(q.built, 1) + ' m²'], ['Befestigt gesamt', fmt(q.grz2 * 100, 0) + ' %', fmt(q.sealed, 1) + ' m²']]);
  return exportFile(`${S.name || 'Haus'} – Außenanlagen.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}

