/* ---------- Leistungsverzeichnis je Gewerk ---------- */
// Lose (Gewerke) mit Zuordnung der Kostenzeilen; Innenausbau und Fassade kommen aus Raumflächen und Fassadenmengen
const LV_LOSE = [
  ['erd', 'Erdarbeiten und Entwässerung', r => r.g === 'Erdarbeiten' || r.g === 'Entwässerung'],
  ['roh', 'Rohbau, Maurer- und Abbrucharbeiten', r => (r.g === 'Gebäude' && r.k !== 'rolllaeden') || r.g === 'Umbau' || r.k === 'schornstein'],
  ['fas', 'Fassade, Dach und Sonnenschutz', r => r.k === 'rolllaeden'],
  ['hei', 'Heizung', r => (r.g === 'Heizung' && r.k !== 'schornstein') || ['l_heizung', 'l_gas'].includes(r.k)],
  ['san', 'Sanitär', r => r.g === 'Sanitär' || ['l_wasser', 'l_warmwasser', 'l_abwasser', 'l_regen'].includes(r.k)],
  ['ele', 'Elektro und Photovoltaik', r => r.g === 'Elektro' || r.g === 'Photovoltaik' || ['l_strom', 'l_telekom'].includes(r.k)],
  ['inn', 'Innenausbau: Maler, Fliesen, Bodenbelag', () => false],
  ['aus', 'Außenanlagen, Zäune, Nebengebäude', r => ['Außenanlagen', 'Zäune', 'Nebengebäude'].includes(r.g)],
  ['ans', 'Hausanschlüsse (beim Versorger beauftragen)', r => r.g === 'Hausanschlüsse']
];
const LV_U = { 'm²': 'm2', 'm³': 'm3', m: 'm', Stk: 'St', 'Stück': 'St', kWp: 'kWp', '€': 'psch' };
const LV_LT = {
  aushub: 'Baugrube nach Plan ausheben, Boden seitlich lagern oder abfahren, Böschungen nach DIN 4124. Bodenklasse und Grundwasser nach Baugrundgutachten.',
  graben: 'Leitungsgraben in frostfreier Tiefe herstellen, Leitungen in Sand einbetten, Warnband einlegen, lagenweise verfüllen und verdichten.',
  gebaeude: 'Rohbau und Ausbau des Wohngebäudes je m² Wohnfläche als Richtwert für Generalunternehmer-Angebote. Ausführung nach Plänen, Baubeschreibung und GEG.',
  keller: 'Kellergeschoss mit Bodenplatte, Außenwänden und Abdichtung nach DIN 18533, je m² Grundfläche.',
  schornstein: 'Systemschornstein mit Formteilen, Reinigungsöffnung und Kopfabdeckung; Höhe über Dach nach Landesbauordnung und Feuerungsverordnung, Abnahme durch Schornsteinfeger.',
  fbh: 'Fußbodenheizung im Nasssystem mit Trägerplatte, Randdämmstreifen, Heizrohr und Verteiler; Verlegeabstand nach Heizlastberechnung, hydraulischer Abgleich.',
  hk: 'Heizkörper liefern und montieren, mit Thermostatventil und Anbindung an die Verteilung, hydraulischer Abgleich.',
  bad: 'Bad komplett: Vorwandinstallation, WC, Waschtisch, Dusche oder Wanne mit Armaturen, Anschlüsse an Kalt-, Warm- und Abwasser.',
  wc: 'Gäste-WC komplett: Vorwandinstallation, WC, Handwaschbecken mit Armatur.',
  uv: 'Zählerschrank bzw. Unterverteilung nach TAB des Netzbetreibers mit Überspannungsschutz, Fehlerstrom-Schutzschaltern und Beschriftung.',
  kreis: 'Stromkreis mit Leitungsschutzschalter nach DIN VDE 0100, Leitung NYM in Rohr oder unter Putz.',
  sd: 'Steckdose bzw. Geräteanschluss unter Putz mit Leitung, Dose und Abdeckung.',
  rwm: 'Rauchwarnmelder nach DIN 14676 in Schlafräumen, Kinderzimmern und Fluren.',
  pv: 'Photovoltaikanlage je kWp: Module, Unterkonstruktion, Wechselrichter, Verkabelung, Anmeldung beim Netzbetreiber.',
  abbruch_wand: 'Wände abbrechen, Bauschutt trennen, laden, abfahren und entsorgen inkl. Gebühren. Tragende Wände nur nach Statik mit Abfangung.',
  durchbruch: 'Wanddurchbruch herstellen mit Sturz bzw. Abfangträger nach Statik, Laibungen beiputzen.',
  zumauern: 'Vorhandene Öffnung schließen, Mauerwerk im Verband, beidseitig beiputzen, Fenster bzw. Tür ausbauen und entsorgen.'
};
const lvLong = r => LV_LT[r.k] || `${r.n}: liefern bzw. herstellen nach Plan, einschließlich aller Neben- und Befestigungsarbeiten, nach Herstellerangaben und den anerkannten Regeln der Technik.`;

function lvData(lose) {
  const cs = costs(S, costMeasuresU()), rows = cs.rows.filter(r => r.u !== '%' && r.g !== 'Einrichtung'), used = new Set(), out = [];
  for (const [id, n, fit] of LV_LOSE) {
    let its = rows.filter(r => !used.has(r) && fit(r)).map(r => { used.add(r); return { kt: r.n, lt: lvLong(r), q: r.u === '€' ? 1 : r.q, u: LV_U[r.u] || r.u, ep: r.u === '€' ? r.sum : r.p }; });
    if (id === 'fas' && S.facade) its = facadeQty().rows.map(r => ({ kt: r.n, lt: `${r.n}: liefern und fachgerecht herstellen bzw. verlegen nach Herstellerangaben, einschließlich Anschlüssen, Ecken und Kanten.`, q: r.q, u: LV_U[r.u] || r.u, ep: r.p }));
    if (id === 'inn') its = lvInnen();
    its = its.filter(i => i.q > 0);
    if (its.length && (!lose || lose === id)) out.push({ id, n, its });
  }
  out.forEach((L, i) => { L.oz = String(i + 1).padStart(2, '0'); L.its.forEach((it, j) => { it.oz = `${L.oz}.${String((j + 1) * 10).padStart(4, '0')}`; it.q = it.u === 'St' || it.u === 'psch' ? Math.ceil(it.q) : Math.round(it.q * 100) / 100; }); });
  return out;
}
// Maler, Fliesen und Bodenbelag aus den Raumflächen
function lvInnen() {
  const floors = new Map(); let wand = 0, decke = 0, fliese = 0, sockel = 0, wandFl = 0;
  for (const r of HR().filter(q => FL().includes(q.f))) {
    const R = roomSurfaces(r), wm = WALLMAT[r.fin?.wall?.m], fm = FLOORMAT[r.fin?.floor?.m], wet = ['bad', 'wc', 'dusche'].includes(r.type);
    if (wm?.pat === 'fliese') wandFl += R.wallNet; else wand += R.wallNet;
    fliese += R.tile; decke += R.floor; sockel += Math.max(0, R.perim - R.doors);
    const k = fm ? fm.n : wet ? 'Fliesen (Boden)' : 'Bodenbelag nach Wahl des Bauherrn'; floors.set(k, (floors.get(k) || 0) + R.floor);
  }
  const it = (kt, lt, q, u, ep) => ({ kt, lt, q, u, ep });
  return [
    it('Wandflächen spachteln und streichen', 'Untergrund prüfen, spachteln Q2, Grundierung, zwei Anstriche Dispersionsfarbe, Kanten und Anschlüsse.', wand, 'm2', 14),
    it('Deckenflächen spachteln und streichen', 'Wie vor, jedoch Deckenflächen; Gerüst bzw. Arbeitsbühne einrechnen.', decke, 'm2', 15),
    it('Wandfliesen verlegen', 'Wandfliesen im Dünnbett verlegen, Abdichtung in Nassbereichen nach DIN 18534, verfugen, Silikonfugen.', wandFl + fliese, 'm2', 75),
    ...[...floors].map(([n, a]) => it(`${n} verlegen`, `${n}: Untergrund vorbereiten, liefern und verlegen, Übergänge und Abschlussprofile; Materialpreis nach Bemusterung.`, a, 'm2', /Fliesen/.test(n) ? 75 : 40)),
    it('Sockelleisten', 'Sockelleisten passend zum Bodenbelag liefern und montieren, Ecken auf Gehrung.', sockel, 'm', 12)
  ];
}

/* --- Ausgabe --- */
const lvHead = () => { const P = S.pk || {}; return [['Bauvorhaben', S.name], ['Bauherr', P.bauherr], ['Baustelle', P.ort], ['Flurstück', [P.gemarkung && 'Gemarkung ' + P.gemarkung, P.flur && 'Flur ' + P.flur, P.flst && 'Flurstück ' + P.flst].filter(Boolean).join(', ')], ['Aufgestellt', new Date().toLocaleDateString('de-DE')]].filter(r => r[1]); };
function lvHtml(L, prices) {
  const e2 = v => prices ? v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
  const sum = c => c.its.reduce((a, i) => a + i.q * i.ep, 0);
  const css = `@page{size:A4;margin:16mm 14mm 18mm}body{font:9.5pt/1.4 Archivo,Arial,sans-serif;color:#13202c;margin:0}h1{font-size:18pt;margin:0 0 2mm}h2{font-size:12pt;margin:7mm 0 2mm;page-break-after:avoid}
@font-face{font-family:Archivo;font-weight:400;src:url(vendor/fonts/archivo-400.woff2)}@font-face{font-family:Archivo;font-weight:600 700;src:url(vendor/fonts/archivo-700.woff2)}
table{border-collapse:collapse;width:100%}table.kv{width:auto}th,td{border-bottom:.2mm solid #cfd6dd;padding:1.5mm 1.5mm;text-align:left;vertical-align:top}th{font-size:8pt;color:#5a6774}td.n{text-align:right;white-space:nowrap}
.lt{color:#5a6774;font-size:8.5pt;margin-top:.8mm}.blank{border-bottom:.3mm solid #13202c;display:inline-block;min-width:18mm;height:4mm}tr{page-break-inside:avoid}.s td{font-weight:700;border-top:.4mm solid #13202c}
.kv td{border:0;padding:.6mm 3mm .6mm 0}.note{font-size:8.5pt;color:#5a6774}`;
  const head = lvHead().map(([a, b]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join('');
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(S.name)} – Leistungsverzeichnis</title><style>${css}</style></head><body>
<h1>Leistungsverzeichnis${L.length === 1 ? ' – ' + esc(L[0].n) : ''}</h1><table class="kv">${head}</table>
<p class="note">Mengen aus der Planung mit Hausplaner 3D ${APP_VERSION}, vor Angebotsabgabe am Bau prüfen. ${prices ? 'Eingetragene Preise sind Richtwerte zur Orientierung.' : 'Bitte Einheitspreise (EP) netto eintragen; Gesamtpreis (GP) = Menge × EP.'}</p>
${L.map(c => `<h2>${c.oz} ${esc(c.n)}</h2><table><tr><th style="width:17mm">OZ</th><th>Leistung</th><th style="width:16mm;text-align:right">Menge</th><th style="width:11mm">Einh.</th><th style="width:20mm;text-align:right">EP €</th><th style="width:24mm;text-align:right">GP €</th></tr>
${c.its.map(i => `<tr><td>${i.oz}</td><td><b>${esc(i.kt)}</b><div class="lt">${esc(i.lt)}</div></td><td class="n">${fmt(i.q, i.u === 'St' || i.u === 'psch' ? 0 : 2)}</td><td>${esc(i.u)}</td><td class="n">${prices ? e2(i.ep) : '<span class="blank"></span>'}</td><td class="n">${prices ? e2(i.q * i.ep) : '<span class="blank"></span>'}</td></tr>`).join('')}
<tr class="s"><td></td><td>Summe ${c.oz} ${esc(c.n)}</td><td></td><td></td><td></td><td class="n">${prices ? e2(sum(c)) : '<span class="blank"></span>'}</td></tr></table>`).join('')}
${L.length > 1 ? `<h2>Zusammenstellung</h2><table>${L.map(c => `<tr><td style="width:17mm">${c.oz}</td><td>${esc(c.n)}</td><td class="n">${prices ? e2(sum(c)) : '<span class="blank"></span>'}</td></tr>`).join('')}<tr class="s"><td></td><td>Summe netto</td><td class="n">${prices ? e2(L.reduce((a, c) => a + sum(c), 0)) : '<span class="blank"></span>'}</td></tr></table>` : ''}
<p class="note" style="margin-top:8mm">Ort, Datum, Unterschrift und Firmenstempel des Bieters: ______________________________________________</p></body></html>`;
}

// kleines ZIP ohne Kompression, reicht für .xlsx
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC_T[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  for (const [name, text] of files) {
    const nb = enc.encode(name), d = typeof text === 'string' ? enc.encode(text) : text, c = crc32(d), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, d);
    const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint32(16, c, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, nb.length, true); e.setUint32(42, off, true);
    cd.push(new Uint8Array(e.buffer), nb); off += 30 + nb.length + d.length;
  }
  const cdLen = cd.reduce((a, p) => a + p.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdLen, true); end.setUint32(16, off, true);
  const all = [...parts, ...cd, new Uint8Array(end.buffer)], out = new Uint8Array(all.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of all) { out.set(p, o); o += p.length; } return out;
}
const xe = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function lvXlsx(L, prices) {
  const rows = [], C = (r, c) => String.fromCharCode(65 + c) + r;
  const cell = (r, c, v, st = 0) => v === null || v === undefined || v === '' ? '' : typeof v === 'number' ? `<c r="${C(r, c)}" s="${st}"><v>${v}</v></c>` : typeof v === 'object' ? `<c r="${C(r, c)}" s="${st}"><f>${xe(v.f)}</f></c>` : `<c r="${C(r, c)}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
  const row = (cells) => { const r = rows.length + 1; rows.push(`<row r="${r}">${cells.map((v, c) => Array.isArray(v) ? cell(r, c, v[0], v[1]) : cell(r, c, v)).join('')}</row>`); return r; };
  row([[`Leistungsverzeichnis – ${S.name}`, 1]]); for (const [a, b] of lvHead()) row([[a, 1], b]); row([]);
  row(['OZ', 'Kurztext', 'Langtext', 'Menge', 'Einheit', 'EP €', 'GP €'].map(v => [v, 1]));
  const sums = [];
  for (const c of L) {
    row([[c.oz, 1], [c.n, 1]]); const r0 = rows.length + 1;
    for (const i of c.its) { const r = rows.length + 1; row([i.oz, i.kt, i.lt, [i.q, 2], i.u, prices ? [Math.round(i.ep * 100) / 100, 2] : '', [{ f: `D${r}*F${r}` }, 2]]); }
    const r1 = rows.length; sums.push(row(['', [`Summe ${c.oz} ${c.n}`, 1], '', '', '', '', [{ f: `SUM(G${r0}:G${r1})` }, 3]]));
  }
  row([]); row(['', ['Summe netto', 1], '', '', '', '', [{ f: sums.map(r => 'G' + r).join('+') || '0' }, 3]]);
  const r9 = rows.length; row(['', 'Umsatzsteuer 19 %', '', '', '', '', [{ f: `G${r9}*0.19` }, 2]]); row(['', ['Summe brutto', 1], '', '', '', '', [{ f: `G${r9}*1.19` }, 3]]);
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="11" customWidth="1"/><col min="2" max="2" width="42" customWidth="1"/><col min="3" max="3" width="70" customWidth="1"/><col min="4" max="5" width="9" customWidth="1"/><col min="6" max="7" width="13" customWidth="1"/></cols><sheetData>${rows.join('')}</sheetData><pageSetup orientation="landscape"/></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/><xf numFmtId="164" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return zipStore([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Leistungsverzeichnis" sheetId="1" r:id="rId1"/></sheets><calcPr fullCalcOnLoad="1"/></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml', sheet], ['xl/styles.xml', styles]
  ]);
}
// GAEB DA XML 3.3, Datenart 83 (Angebotsaufforderung)
function lvGaeb(L) {
  const P = (t) => `<p><span>${xe(t)}</span></p>`, d = new Date().toISOString().slice(0, 10);
  const item = i => `<Item RNoPart="${i.oz.split('.')[1]}"><Qty>${i.q.toFixed(3)}</Qty><QU>${xe(i.u)}</QU><Description><CompleteText><DetailTxt><Text>${P(i.lt)}</Text></DetailTxt><OutlineText><OutlTxt><TextOutlTxt>${P(i.kt.slice(0, 70))}</TextOutlTxt></OutlTxt></OutlineText></CompleteText></Description></Item>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<GAEB xmlns="http://www.gaeb.de/GAEB_DA_XML/DA83/3.3">
<GAEBInfo><Version>3.3</Version><VersDate>2021-05</VersDate><Date>${d}</Date><ProgSystem>Hausplaner 3D</ProgSystem><ProgName>Hausplaner 3D ${APP_VERSION}</ProgName></GAEBInfo>
<PrjInfo><NamePrj>${xe(S.name)}</NamePrj><LblPrj>${xe(S.name)}${S.pk?.ort ? ', ' + xe(S.pk.ort) : ''}</LblPrj><Cur>EUR</Cur><CurLbl>Euro</CurLbl></PrjInfo>
<Award><DP>83</DP><Cur>EUR</Cur><CurLbl>Euro</CurLbl><BoQ ID="LV1"><BoQInfo><Name>LV</Name><LblTx>${P('Leistungsverzeichnis ' + S.name)}</LblTx><Date>${d}</Date>
<BoQBkdn><Type>BoQLevel</Type><LblTx>${P('Los')}</LblTx><Length>2</Length><Num>Yes</Num><Alignment>right</Alignment></BoQBkdn><BoQBkdn><Type>Item</Type><LblTx>${P('Position')}</LblTx><Length>4</Length><Num>Yes</Num><Alignment>right</Alignment></BoQBkdn></BoQInfo>
<BoQBody>${L.map(c => `<BoQCtgy RNoPart="${c.oz}"><LblTx>${P(c.n)}</LblTx><BoQBody><Itemlist>${c.its.map(item).join('')}</Itemlist></BoQBody></BoQCtgy>`).join('\n')}</BoQBody></BoQ></Award>
</GAEB>`;
}

async function lvDialog() {
  const all = lvData();
  if (!all.length) return toast('Noch keine Mengen für ein Leistungsverzeichnis.');
  const r = await ask('Leistungsverzeichnis', `<label class="f">Gewerk<select name="lo"><option value="">Alle Gewerke (${all.length})</option>${all.map(c => `<option value="${c.id}">${c.oz} ${esc(c.n)} (${c.its.length} Pos.)</option>`).join('')}</select></label>
    <label class="opt"><input type="radio" name="fm" value="pdf" checked><span><b>PDF</b> – zum Ausdrucken oder Verschicken, mit leeren Preisspalten für den Betrieb</span></label>
    <label class="opt"><input type="radio" name="fm" value="xlsx"><span><b>Excel (.xlsx)</b> – Preise eintragen, Summen rechnen sich selbst</span></label>
    <label class="opt"><input type="radio" name="fm" value="x83"><span><b>GAEB DA XML 3.3 (.x83)</b> – Angebotsaufforderung für die Kalkulationssoftware von Handwerksbetrieben</span></label>
    <label class="ck"><input type="checkbox" name="pr"> Richtpreise eintragen (nur zur eigenen Orientierung, nicht an Bieter geben)</label>
    <p class="note">Mengen stammen aus der Planung und sind vor Angebotsabgabe am Bau zu prüfen. Bauherr und Baustelle kommen aus dem Plankopf (Projekt und Export).</p>`, [['Abbrechen', ''], ['Erstellen', 'ok', 1]]);
  if (!r) return;
  const L = lvData(r.lo || ''), pr = !!r.pr, base = `${S.name || 'Haus'} – Leistungsverzeichnis${L.length === 1 ? ' ' + L[0].n.split(/[,:(]/)[0].trim() : ''}`;
  if (r.fm === 'xlsx') return exportBin(base + '.xlsx', lvXlsx(L, pr).buffer, 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  if (r.fm === 'x83') return exportFile(base + '.x83', lvGaeb(L), 'x83', 'application/xml');
  const html = lvHtml(L, pr), name = safeName(base + '.pdf');
  if (NATIVE?.exportPdf) { try { const p = await NATIVE.exportPdf({ html, name, a4: true }); if (p) toast('Exportiert: ' + p.split(/[\\/]/).pop()); } catch (e) { toast('PDF fehlgeschlagen: ' + (e.message || e)); } return; }
  const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-10px'; document.body.appendChild(fr);
  fr.srcdoc = html; fr.onload = () => { try { fr.contentWindow.print(); } catch (e) { toast('Drucken nicht möglich.'); } setTimeout(() => fr.remove(), 60000); };
  toast('Im Druckdialog „Als PDF speichern“ wählen.');
}
