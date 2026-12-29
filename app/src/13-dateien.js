/* ---------- Unterlagen & Fotos ---------- */
const levelOpts = (v, withSite = true) => (withSite ? [['site', 'Lageplan (Grundstück)']] : []).concat(FL().map(f => [String(f), 'Grundriss ' + fname(f)])).map(([a, b]) => `<option value="${a}" ${String(v) === a ? 'selected' : ''}>${b}</option>`).join('');
function renderUnder() {
  const us = S.underlays;
  $('#pUnder').innerHTML = us.length ? `<div class="h3">Planunterlagen</div>${us.map(u => {
    const a = S.assets[u.asset] || {};
    return `<div class="ul" data-u="${esc(u.id)}"><div class="top"><img src="${esc(a.thumb || a.data || '')}" alt=""><span class="nm" title="${esc(a.name)}">${esc(a.name || 'Plan')}</span><label class="ck" title="anzeigen"><input type="checkbox" data-v="on" ${u.on !== false ? 'checked' : ''}></label><button class="x" data-del aria-label="Unterlage löschen">×</button></div>
    <div class="g2"><label class="f">Ebene<select data-v="f">${levelOpts(u.f)}</select></label><label class="f">Breite im Modell m<input type="number" step="0.01" data-v="w" value="${(+u.w).toFixed(2)}"></label>
    <label class="f">Deckkraft<input type="range" min="0.1" max="1" step="0.05" data-v="op" value="${u.op}"></label><label class="f">Drehung ° <input type="range" min="-180" max="180" step="0.5" data-v="rot" value="${u.rot}"></label></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" data-go="calib">Maßstab festlegen</button><button class="btn" data-go="move">Verschieben</button>${u.f !== 'site' ? '<button class="btn" data-go="draw">Räume nachzeichnen</button>' : ''}</div></div>`;
  }).join('')}` : '';
  $('#pUnder').querySelectorAll('.ul').forEach(el => {
    const u = S.underlays.find(q => q.id === el.dataset.u);
    el.querySelectorAll('[data-v]').forEach(inp => {
      const k = inp.dataset.v;
      inp.addEventListener(inp.type === 'range' ? 'input' : 'change', () => {
        if (inp.type !== 'range') push();
        u[k] = k === 'on' ? inp.checked : k === 'f' ? (inp.value === 'site' ? 'site' : +inp.value) : +inp.value;
        if (inp.type === 'range') { rebuildSoon(); save(); } else commit();
      });
      if (inp.type === 'range') inp.addEventListener('pointerdown', push, { once: false });
    });
    el.querySelector('[data-del]').onclick = () => { push(); S.underlays = S.underlays.filter(q => q !== u); commit(); };
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => focusUnderlay(u, b.dataset.go));
  });
}
function focusUnderlay(u, tool) {
  ui.site = u.f === 'site'; if (!ui.site) ui.f = u.f; ui.tool = tool; calib = []; drawFx();
  setMode('grundriss'); ui.site = u.f === 'site'; renderFloors(); renderTools(); resize(); build();
  view.scrollIntoView({ block: 'nearest' });
}
function phLabel(p) {
  if (p.room) { const r = S.rooms.find(q => q.id === p.room); if (!r) return 'Raum gelöscht'; const o = r.b && S.objects.find(q => q.id === r.b); return `${r.name} (${o ? o.name : fname(r.f)})`; }
  if (p.obj) { const o = S.objects.find(q => q.id === p.obj); return o ? o.name : 'Objekt gelöscht'; }
  if (p.dia) { const a = S.diary.find(q => q.id === p.dia); return a ? 'Tagebuch: ' + (a.title || a.date) : 'Eintrag gelöscht'; }
  if (p.asb) { const a = S.asbuilt.find(q => q.id === p.asb); return a ? 'Bestand: ' + a.name : 'Bestand gelöscht'; }
  if (p.m) return 'Anschluss ' + MED[p.m].n; return 'Allgemein'; }
function assignOpts(p) {
  const fl = FL();
  const og = (label, list) => `<optgroup label="${esc(label)}">${list.map(r => `<option value="room:${esc(r.id)}" ${p.room === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`;
  return `<option value="">Allgemein</option>${fl.map(f => og('Räume ' + fname(f), HR().filter(r => r.f === f))).join('')}${S.objects.filter(o => KINDS[o.k].rooms).map(o => og('Räume ' + o.name, S.rooms.filter(r => r.b === o.id))).join('')}<optgroup label="Nebengebäude und Garten">${S.objects.filter(o => KINDS[o.k].g !== 'flaeche').map(o => `<option value="obj:${esc(o.id)}" ${p.obj === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</optgroup>${S.diary.length ? `<optgroup label="Bautagebuch">${S.diary.slice(-30).reverse().map(a => `<option value="dia:${esc(a.id)}" ${p.dia === a.id ? 'selected' : ''}>${esc((a.date ? a.date.split('-').reverse().join('.') + ' ' : '') + (a.title || 'Eintrag'))}</option>`).join('')}</optgroup>` : ''}${S.asbuilt.length ? `<optgroup label="Bestand (wie gebaut)">${S.asbuilt.map(a => `<option value="asb:${esc(a.id)}" ${p.asb === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</optgroup>` : ''}<optgroup label="Anschlüsse">${Object.entries(MED).map(([k, m]) => `<option value="m:${k}" ${p.m === k ? 'selected' : ''}>${m.n}</option>`).join('')}</optgroup>`;
}
function renderPhotos() {
  const all = S.photos; if (!all.length) { $('#pPhotos').innerHTML = ''; return; }
  const f = ui.phFilter || 'all';
  const list = all.filter(p => f === 'all' || (f === 'sel' ? p.room && p.room === ui.sel : f.startsWith('room:') ? p.room === f.slice(5) : f === 'conn' ? !!p.m : f === 'gen' ? !p.room && !p.m : true));
  const fr = f.startsWith('room:') ? S.rooms.find(r => r.id === f.slice(5)) : null;
  $('#pPhotos').innerHTML = `<div class="h3">Fotos und Dokumente (${all.length})</div>
  <label class="f">Anzeigen<select id="phF"><option value="all">Alle</option><option value="sel" ${f === 'sel' ? 'selected' : ''}>Ausgewählter Raum</option><option value="conn" ${f === 'conn' ? 'selected' : ''}>Anschlüsse</option><option value="gen" ${f === 'gen' ? 'selected' : ''}>Allgemein</option>${fr ? `<option value="${esc(f)}" selected>${esc(fr.name)}</option>` : ''}</select></label>
  <div class="gal">${list.map(p => { const a = S.assets[p.asset] || {}; return `<button data-p="${esc(p.id)}" title="${esc(p.note || a.name)}"><img src="${esc(a.thumb || a.data || '')}" alt=""><span>${esc(phLabel(p))}</span></button>`; }).join('') || '<p class="note" style="grid-column:1/-1;margin:0">Keine Fotos in dieser Auswahl.</p>'}</div>`;
  $('#phF').onchange = e => { ui.phFilter = e.target.value; renderPhotos(); saveUi(); };
  $('#pPhotos').querySelectorAll('[data-p]').forEach(b => b.onclick = () => openPhoto(S.photos.find(p => p.id === b.dataset.p)));
}
async function openPhoto(p) {
  const a = S.assets[p.asset];
  const r = await ask(a.name || 'Foto', `<img class="lb" src="${esc(a.data)}" alt=""><div class="g2"><label class="f">Zuordnung<select name="as">${assignOpts(p)}</select></label><label class="f">Datum<input type="date" name="dt" value="${esc(p.date || '')}"></label></div><label class="f">Notiz<textarea name="nt" placeholder="z. B. Lage der Hauseinführung, Zählerstand, Mangel …">${esc(p.note || '')}</textarea></label>`,
    [['Löschen', 'del', 2], ['Schließen', ''], ['Übernehmen', 'ok', 1]], true);
  if (!r) return;
  push();
  if (r.v === 'del') S.photos = S.photos.filter(q => q !== p);
  else { p.room = r.as.startsWith('room:') ? r.as.slice(5) : null; p.obj = r.as.startsWith('obj:') ? r.as.slice(4) : null; p.m = r.as.startsWith('m:') ? r.as.slice(2) : null; p.asb = r.as.startsWith('asb:') ? r.as.slice(4) : null; p.dia = r.as.startsWith('dia:') ? r.as.slice(4) : null; p.note = r.nt; p.date = r.dt; }
  commit();
}

/* ---------- Dateien einlesen ---------- */
const MAXPX = 2600;
function canvasFrom(src, w, h, max, keepAlpha) { const k = Math.min(1, max / Math.max(w, h)); const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k); const g = cv.getContext('2d', { willReadFrequently: true }); if (!keepAlpha) { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); } g.drawImage(src, 0, 0, cv.width, cv.height); return cv; }
// Weißes Papier transparent machen, damit Pläne das Modell nicht verdecken
function paperToAlpha(cv) { const g = cv.getContext('2d'), d = g.getImageData(0, 0, cv.width, cv.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const l = Math.min(p[i], p[i + 1], p[i + 2]); if (l > 225) p[i + 3] = Math.round(255 * (255 - l) / 30); } g.putImageData(d, 0, 0); return cv; }
const enc = cv => { const u = cv.toDataURL('image/webp', .88); return u.startsWith('data:image/webp') ? u : cv.toDataURL('image/jpeg', .88); };
function mkAsset(name, srcCanvas, extra = {}) { const id = uid('a'); const th = canvasFrom(srcCanvas, srcCanvas.width, srcCanvas.height, 320, true); S.assets[id] = { name, data: enc(srcCanvas), thumb: enc(th), w: srcCanvas.width, h: srcCanvas.height, ...extra }; return id; }
let pdfjs = null;
async function readPdf(file) {
  if (!pdfjs) { pdfjs = await import('./vendor/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href; }
  const base = new URL('./vendor/pdfjs/', import.meta.url).href;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, enableScripting: false, standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', useSystemFonts: false }).promise;
  let pages = [1];
  if (pdf.numPages > 1) {
    const r = await ask(`„${file.name}“ hat ${pdf.numPages} Seiten`, `<label class="f">Welche Seiten importieren? (z. B. 1 oder 1-3, 5)<input name="p" value="1" autofocus></label>`);
    if (!r) return [];
    pages = [...new Set(String(r.p).split(',').flatMap(s => { const [a, b] = s.split('-').map(x => parseInt(x)); return b ? Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i) : [a]; }))].filter(n => n >= 1 && n <= pdf.numPages);
  }
  const out = [];
  for (const n of pages) {
    const pg = await pdf.getPage(n), v0 = pg.getViewport({ scale: 1 }), sc = Math.min(4, MAXPX / Math.max(v0.width, v0.height)), vp = pg.getViewport({ scale: sc });
    const cv = document.createElement('canvas'); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height); const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext: g, canvas: cv, viewport: vp }).promise;
    out.push({ name: file.name.replace(/\.pdf$/i, '') + (pdf.numPages > 1 ? ` S. ${n}` : ''), cv, ptW: v0.width, isPdf: true });
  }
  return out;
}
async function readImage(file) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error(`„${file.name}“ kann nicht gelesen werden (HEIC/RAW bitte vorher als JPG exportieren).`); }
  const cv = canvasFrom(bmp, bmp.width, bmp.height, MAXPX); bmp.close?.();
  return [{ name: file.name.replace(/\.[^.]+$/, ''), cv, date: file.lastModified ? new Date(file.lastModified) : null }];
}
const isImg = f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|heic)$/i.test(f.name);
const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
const isCsv = f => /\.(csv|txt|tsv)$/i.test(f.name) || f.type === 'text/csv';
const isProj = f => /\.(hausplan|json)$/i.test(f.name);
const isCad = f => /\.(dxf|ifc)$/i.test(f.name), isModel = f => /\.(glb|gltf|obj)$/i.test(f.name);

async function handleFiles(files) {
  files = [...files]; if (!files.length) return;
  const proj = files.find(isProj); if (proj) { const t = await proj.text(); if (/\.json$/i.test(proj.name) && /"type"\s*:\s*"Feature(Collection)?"/.test(t.slice(0, 4000))) { const g = geoFromGeoJson(t); return importParcel(g.feats, g.crs, proj.name); } return openProjectText(t, null, proj.name); }
  for (const f of files.filter(isCsv)) await importCsv(await f.text(), f.name);
  if (files.some(isGeo)) await handleGeoFiles(files.filter(isGeo));
  for (const f of files.filter(isModel)) await importModel(f);
  for (const f of files.filter(isCad)) { const t = await f.text(); if (/\.ifc$/i.test(f.name)) await importIfc(t, f.name); else await importDxf(t, f.name); }
  const media = files.filter(f => isImg(f) || isPdf(f));
  const other = files.filter(f => !isImg(f) && !isPdf(f) && !isCsv(f) && !isProj(f) && !isCad(f) && !isModel(f) && !isGeo(f));
  if (other.length) toast(`Nicht unterstützt: ${other.map(f => f.name).join(', ')}`);
  if (!media.length) return;
  const anyPdf = media.some(isPdf);
  const guessPlan = anyPdf || media.some(f => /grundriss|plan|lageplan|schnitt|ansicht|eg|og|kg/i.test(f.name));
  const lvl = ui.site ? 'site' : String(ui.f);
  const r = await ask(media.length === 1 ? `„${media[0].name}“ importieren` : `${media.length} Dateien importieren`, `
    <label class="opt"><input type="radio" name="k" value="plan" ${guessPlan ? 'checked' : ''}><span><b>Planunterlage</b><br>Wird maßstäblich unter das Modell gelegt; Räume lassen sich darauf nachzeichnen.
      <span class="g2" style="margin-top:8px"><label class="f">Ebene<select name="lv">${levelOpts(lvl)}</select></label><label class="f">Planmaßstab (nur PDF) 1:<input name="ms" type="number" value="100" min="1" step="1"></label></span></span></label>
    <label class="opt"><input type="radio" name="k" value="photo" ${guessPlan ? '' : 'checked'}><span><b>Foto / Dokument</b><br>Zur Baudokumentation, einem Raum oder Anschluss zugeordnet.
      <label class="f" style="margin-top:8px">Zuordnung<select name="as">${assignOpts({ room: ui.sel })}</select></label></span></label>
    <p class="note" style="margin:0">PDF-Pläne mit bekanntem Maßstab werden automatisch richtig skaliert. Bei Fotos oder Scans danach „Maßstab festlegen“ nutzen.</p>`,
    [['Abbrechen', ''], ['Importieren', 'ok', 1]]);
  if (!r) return;
  toast('Dateien werden gelesen …');
  push();
  let lastU = null, n = 0;
  for (const f of media) {
    let parts = [];
    try { parts = isPdf(f) ? await readPdf(f) : await readImage(f); } catch (e) { toast(e.message || String(e)); continue; }
    for (const p of parts) {
      const aid = mkAsset(p.name, r.k === 'plan' ? paperToAlpha(p.cv) : p.cv, p.ptW ? { ptW: p.ptW } : {}); n++;
      if (r.k === 'plan') { lastU = addUnderlay(aid, r.lv === 'site' ? 'site' : +r.lv, p.ptW ? +r.ms : 0); }
      else S.photos.push({ id: uid('p'), asset: aid, room: r.as.startsWith('room:') ? r.as.slice(5) : null, obj: r.as.startsWith('obj:') ? r.as.slice(4) : null, m: r.as.startsWith('m:') ? r.as.slice(2) : null, note: '', date: p.date ? `${p.date.getFullYear()}-${String(p.date.getMonth() + 1).padStart(2, '0')}-${String(p.date.getDate()).padStart(2, '0')}` : today() });
    }
  }
  if (!n) { hist.pop(); return; }
  commit();
  $('#dPlans').open = true;
  if (lastU) {
    const a = S.assets[lastU.asset];
    focusUnderlay(lastU, a.ptW && r.ms ? 'move' : 'calib');
    toast(a.ptW && +r.ms ? `Plan im Maßstab 1:${r.ms} eingelegt – zum Ausrichten verschieben und drehen.` : 'Plan eingelegt – jetzt zwei Punkte mit bekanntem Abstand anklicken.');
  } else toast(`${n} Foto${n > 1 ? 's' : ''} hinzugefügt.`);
}
function addUnderlay(aid, f, M) {
  const a = S.assets[aid], h = H(), P = S.plot, site = f === 'site';
  const w = M && a.ptW ? a.ptW / 72 * .0254 * M : (site ? Math.max(P.w, P.d) * 1.3 : Math.max(h.w, h.d) * 1.5);
  const u = { id: uid('u'), asset: aid, f, x: site ? P.w / 2 : h.x + h.w / 2, z: site ? P.d / 2 : h.z + h.d / 2, w, rot: 0, op: site ? .85 : .65, on: true };
  S.underlays.push(u); return u;
}

/* ---------- CSV-Raumliste ---------- */
function parseCsv(text) {
  text = text.replace(/^\uFEFF/, ''); const first = text.split(/\r?\n/)[0];
  const dl = [';', '\t', ','].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === dl) { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return { rows: rows.filter(r => r.some(c => c.trim())), dl };
}
const ALIAS = { bld: /^(gebäude|gebaeude|building|haus)$/, name: /^(name|raum|raumname|bezeichnung|room)$/, type: /^(typ|type|nutzung|art)$/, f: /^(geschoss|etage|ebene|floor|stockwerk|level)$/, x: /^(x|pos\.?\s*x|links)$/, z: /^(z|y|pos\.?\s*z|vorne)$/, w: /^(breite|b|w|width)$/, d: /^(tiefe|länge|laenge|l|t|d|depth|length)$/, a: /^(fläche|flaeche|area|m2|m²|qm)$/ };
function guessType(s) {
  s = String(s).toLowerCase();
  const map = [['kueche', /küche|kueche|kochen/], ['bad', /bad|dusch/], ['wc', /wc|toilette|gäste/], ['flur', /flur|diele|gang|treppe|eingang/], ['hwr', /hwr|hauswirt|wasch/], ['technik', /technik|heiz|anschluss|har/], ['abstell', /abstell|vorrat|lager|keller|ankleide|garderobe|speis/], ['kind', /kind/], ['schlafen', /schlaf|eltern/], ['arbeiten', /arbeit|büro|buero|gäste/], ['hobby', /hobby|fitness|sauna/], ['wohnen', /wohn|ess|lounge/]];
  if (TYPES[s]) return s; for (const [k, re] of map) if (re.test(s)) return k; return 'wohnen';
}
function parseFloor(s) {
  s = String(s).toLowerCase().trim(); if (s === '') return null;
  if (/^-?\d+$/.test(s)) return +s;
  if (/kg|keller|ug|unter/.test(s)) return -1; if (/eg|erd/.test(s)) return 0;
  const m = s.match(/(\d)\s*\.?\s*og/); if (m) return +m[1]; if (/og|ober/.test(s)) return 1; if (/dg|dach/.test(s)) return Math.max(1, H().floors);
  return null;
}
async function importCsv(text, name) {
  const { rows, dl } = parseCsv(text); if (rows.length < 2) return toast(`„${name}“: keine Daten gefunden.`);
  const head = rows[0].map(h => h.trim().toLowerCase()), idx = {};
  for (const [k, re] of Object.entries(ALIAS)) { const i = head.findIndex(h => re.test(h)); if (i >= 0) idx[k] = i; }
  if (idx.name === undefined) return toast('CSV braucht eine Spalte „Name“ oder „Raum“.');
  const numv = v => { if (v == null) return NaN; v = String(v).trim().replace(/\s|m²|m2|m$/gi, ''); if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.'); return parseFloat(v); };
  const list = rows.slice(1).map(r => {
    const g = k => idx[k] !== undefined ? r[idx[k]] : undefined;
    const nm = String(g('name') || '').trim(); if (!nm) return null;
    let w = numv(g('w')), d = numv(g('d')); const a = numv(g('a'));
    if (isNaN(w) && isNaN(d) && a > 0) { w = d = Math.round(Math.sqrt(a) * 4) / 4; } else if (isNaN(d) && a > 0 && w > 0) d = Math.round(a / w * 100) / 100; else if (isNaN(w) && a > 0 && d > 0) w = Math.round(a / d * 100) / 100;
    const f = parseFloor(g('f')), bn = String(g('bld') || '').trim().toLowerCase(), bo = bn && S.objects.find(o => KINDS[o.k].rooms && o.name.toLowerCase() === bn);
    return { name: nm, type: guessType(g('type') || nm), f: bo ? 0 : f ?? 0, b: bo ? bo.id : null, x: numv(g('x')), z: numv(g('z')), w: w > 0 ? w : 3, d: d > 0 ? d : 3 };
  }).filter(Boolean);
  if (!list.length) return toast('Keine Räume in der CSV erkannt.');
  const floors = [...new Set(list.filter(r => !r.b).map(r => r.f))].sort((a, b) => a - b), bIds = [...new Set(list.filter(r => r.b).map(r => r.b))], auto = list.filter(r => isNaN(r.x) || isNaN(r.z)).length;
  const r = await ask(`Raumliste „${name}“`, `<p style="margin:0">${list.length} Räume in ${[...floors.map(fname), ...bIds.map(id => S.objects.find(o => o.id === id).name)].map(esc).join(', ')} erkannt${auto ? `, ${auto} ohne Lage – diese werden automatisch angeordnet` : ''}.</p>
    <div class="scroll"><table><thead><tr><th>Name</th><th>Geschoss</th><th>Typ</th><th>Maße</th></tr></thead><tbody>${list.slice(0, 12).map(q => `<tr><td>${esc(q.name)}</td><td>${q.b ? esc(S.objects.find(o => o.id === q.b).name) : fname(q.f)}</td><td>${TYPES[q.type][0]}</td><td class="n">${fmt(q.w)} × ${fmt(q.d)}</td></tr>`).join('')}</tbody></table></div>
    ${list.length > 12 ? `<p class="note" style="margin:0">… und ${list.length - 12} weitere</p>` : ''}
    <label class="opt"><input type="radio" name="md" value="rep" checked><span><b>Ersetzen</b> – vorhandene Räume dieser Geschosse entfernen</span></label>
    <label class="opt"><input type="radio" name="md" value="add"><span><b>Ergänzen</b> – zu den vorhandenen Räumen hinzufügen</span></label>`, [['Abbrechen', ''], ['Importieren', 'ok', 1]]);
  if (!r) return;
  push();
  const h = H(); if (floors.includes(-1)) h.cellar = true; const maxF = floors.length ? Math.max(...floors) : 0; if (maxF + 1 > h.floors) h.floors = Math.min(3, maxF + 1);
  if (r.md === 'rep') S.rooms = S.rooms.filter(q => q.b ? !bIds.includes(q.b) : !floors.includes(q.f));
  // Räume je Geschoss bzw. Nebengebäude anordnen, Räume ohne Lage zeilenweise
  for (const key of [...floors.map(f => ({ f })), ...bIds.map(b => ({ b }))]) {
    const bo = key.b && S.objects.find(o => o.id === key.b), maxW = bo ? bo.w : h.w;
    let cx = 0, cz = 0, rowD = 0;
    S.rooms.filter(q => key.b ? q.b === key.b : !q.b && q.f === key.f).forEach(q => { cz = Math.max(cz, q.z + q.d); });
    list.filter(q => key.b ? q.b === key.b : !q.b && q.f === key.f).forEach(q => {
      if (isNaN(q.x) || isNaN(q.z)) { if (cx + q.w > maxW + .01) { cx = 0; cz += rowD; rowD = 0; } q.x = cx; q.z = cz; cx += q.w; rowD = Math.max(rowD, q.d); }
      S.rooms.push({ id: uid('r'), f: key.b ? 0 : key.f, ...(key.b ? { b: key.b } : {}), name: q.name, type: q.type, x: +q.x.toFixed(2), z: +q.z.toFixed(2), w: q.w, d: q.d });
    });
  }
  if (floors.length) ui.f = floors.includes(0) ? 0 : floors[0];
  commit(); toast(`${list.length} Räume importiert.${auto ? ' Automatisch angeordnete Räume im Grundriss zurechtschieben.' : ''}`);
}

/* ---------- Projekt öffnen / speichern / exportieren ---------- */
async function openProjectText(text, path, name) {
  let p; try { p = unpack(text); } catch (e) { return toast(`„${name || 'Datei'}“ ist kein Hausplaner-Projekt.`); }
  if (dirty && (S.rooms.length || S.underlays.length || S.photos.length)) {
    const r = await ask('Projekt öffnen', `<p style="margin:0">Das aktuelle Projekt wird ersetzt. Ungespeicherte Änderungen lassen sich danach mit „Rückgängig“ nicht wiederherstellen.</p>`, [['Abbrechen', ''], ['Öffnen', 'ok', 1]]);
    if (!r) return;
  }
  S = p; filePath = path; hist = []; ui.s = null; ui.sel = null; Object.keys(texCache).forEach(k => { texCache[k].dispose(); delete texCache[k]; });
  dirty = false; commit(); dirty = false; setTitle(); toast(`„${S.name}“ geöffnet.`);
}
async function openProject() {
  if (NATIVE) { const r = await NATIVE.openProject(); if (r) openProjectText(r.content, r.path, r.path); }
  else $('#projIn').click();
}
async function saveProject(as) {
  const content = JSON.stringify(pack());
  if (NATIVE) {
    try { const p = await NATIVE.saveProject({ path: as ? null : filePath, content, name: S.name }); if (p) { filePath = p; dirty = false; setTitle(); persist(); toast('Gespeichert: ' + p.split(/[\\/]/).pop()); } }
    catch (e) { toast('Speichern fehlgeschlagen: ' + (e.message || e)); }
  } else { download((S.name || 'Hausprojekt') + '.hausplan', content, 'application/json'); dirty = false; setTitle(); }
}
async function newProject() {
  const r = await ask('Neues Projekt', `<label class="f">Name<input name="n" value="Mein Haus" autofocus></label>
    <label class="opt"><input type="radio" name="t" value="empty" checked><span><b>Leer</b> – Grundstück und Haus mit Standardmaßen, keine Räume. Ideal, um einen Plan zu importieren und nachzuzeichnen.</span></label>
    <label class="opt"><input type="radio" name="t" value="sample"><span><b>Beispielhaus</b> – zweigeschossig mit Keller und allen Anschlüssen.</span></label>
    ${Object.entries(TEMPLATES).map(([k, t]) => `<label class="opt"><input type="radio" name="t" value="${k}"><span><b>${esc(t.n)}</b> – ${esc(t.d)}</span></label>`).join('')}
    <p class="note" style="margin:0">Vorlagen enthalten Räume, Zuweg und Terrasse; Elektro wird nach DIN 18015 vorgeschlagen. Alles lässt sich danach ändern.</p>`, [['Abbrechen', ''], ['Anlegen', 'ok', 1]], true);
  if (!r) return;
  hist = []; if (TEMPLATES[r.t]) { S = migrate(JSON.parse(JSON.stringify(TEMPLATES[r.t].make()))); suggestElec(allSpaces()); } else S = r.t === 'sample' ? sampleFull() : baseProject(); S.name = r.n && r.n !== 'Mein Haus' ? r.n : TEMPLATES[r.t]?.n || r.n || S.name; filePath = null; ui.s = null; ui.sel = null; commit();
  if (r.t === 'empty') toast('Tipp: Grundriss als PDF oder Bild ins Fenster ziehen.');
}
function download(name, data, mime) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const safeName = n => String(n).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Export';
async function exportFile(name, data, ext, mime) {
  name = safeName(name);
  if (NATIVE) { try { const p = await NATIVE.exportFile({ name, data, base64: false, ext }); if (p) toast('Exportiert: ' + p.split(/[\\/]/).pop()); } catch (e) { toast('Export fehlgeschlagen: ' + (e.message || e)); } }
  else download(name, data, mime);
}
async function exportPng() {
  renderer.render(scene, cam); lab.render(scene, cam); const url = renderer.domElement.toDataURL('image/png'), b64 = url.split(',')[1];
  if (NATIVE) { const p = await NATIVE.exportFile({ name: `${S.name || 'Haus'} – ${ui.mode}.png`, data: b64, base64: true, ext: 'png' }); if (p) toast('Exportiert: ' + p.split(/[\\/]/).pop()); }
  else { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); download(`${S.name || 'Haus'}.png`, new Blob([u8], { type: 'image/png' })); }
}
function exportSvg() {
  const svg = $('#sec').cloneNode(true); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const st = document.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = 'text{font-family:Archivo,Arial,sans-serif}'; svg.prepend(st);
  const leg = [...document.querySelectorAll('#secLeg li')].map((li, i) => `${i + 1} = ${li.textContent.replace(/^\d+/, '')}`);
  const vb = svg.viewBox.baseVal, extra = leg.length * 18 + 30, H0 = vb.height;
  svg.setAttribute('viewBox', `0 0 ${vb.width} ${H0 + extra}`); svg.setAttribute('height', H0 + extra);
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = `<rect y="${H0}" width="${vb.width}" height="${extra}" fill="#fff"/><text x="12" y="${H0 + 22}" font-size="14" font-weight="700">${esc($('#secTitle').textContent)} – ${esc(S.name)}</text>` + leg.map((t, i) => `<text x="12" y="${H0 + 42 + i * 18}" font-size="12">${esc(t)}</text>`).join('');
  svg.appendChild(g);
  exportFile(`${S.name || 'Haus'} – ${$('#secTitle').textContent.split('·')[0].trim()}.svg`, new XMLSerializer().serializeToString(svg), 'svg', 'image/svg+xml');
}
const csvCell = v => { v = String(v ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const dec = n => String(Math.round(n * 100) / 100).replace('.', ',');
function exportRooms() {
  const rows = [['Name', 'Typ', 'Geschoss', 'x', 'z', 'Breite', 'Tiefe', 'Fläche', 'Gebäude']].concat(S.rooms.slice().sort((a, b) => (a.b ? 1 : 0) - (b.b ? 1 : 0) || a.f - b.f).map(r => [r.name, r.type, fname(r.f), dec(r.x), dec(r.z), dec(r.w), dec(r.d), dec(roomArea(r)), r.b ? S.objects.find(o => o.id === r.b)?.name || '' : 'Wohnhaus']));
  exportFile(`${S.name || 'Haus'} – Raumliste.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}
function exportLines() {
  const rows = [['Medium', 'Bereich', 'Länge m', 'Lage', 'Material']].concat([...document.querySelectorAll('#ltab tr')].map(tr => [...tr.cells].map(c => c.textContent.replace(/ m$/, '').trim())));
  exportFile(`${S.name || 'Haus'} – Leitungsliste.csv`, '\uFEFF' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'csv', 'text/csv');
}
async function showLicenses() {
  let t = '';
  try { t = await (await fetch(new URL('./vendor/THIRD-PARTY-NOTICES.md', import.meta.url))).text(); } catch (e) { t = 'Die Datei THIRD-PARTY-NOTICES.md wurde nicht gefunden.'; }
  ask('Hinweise zu Bausteinen Dritter', `<p style="margin:0">Hausplaner 3D ${APP_VERSION} · © 2026 Maximilian Baumbach · Alle Rechte vorbehalten. Für die folgenden Bausteine Dritter gelten deren eigene Lizenzen:</p><pre style="white-space:pre-wrap;font-size:12px;background:var(--panel);padding:10px;border-radius:6px;max-height:55vh;overflow:auto">${esc(t)}</pre>`, [['Schließen', 'ok', 1]], true);
}
function renderData() {
  const PK = S.pk || {}, pki = (k, l, ph = '') => `<label class="f">${l}<input type="text" data-pk="${k}" value="${esc(PK[k] || '')}" placeholder="${ph}"></label>`;
  $('#pData').innerHTML = `<label class="f">Sprache / Language<select id="langSel"><option value="de" ${LANG === 'de' ? 'selected' : ''}>Deutsch</option><option value="en" ${LANG === 'en' ? 'selected' : ''}>English</option></select></label>${LANG === 'en' ? '<p class="note" style="margin:0">Plans, bills of quantities and permit documents stay in German (German standards and authorities).</p>' : ''}
  <label class="f">Projektname<input type="text" id="pnIn" value="${esc(S.name)}"></label>
  <details class="sub"><summary>Plankopf für Pläne und Leistungsverzeichnis</summary><div class="g2">${pki('bauherr', 'Bauherr')}${pki('ort', 'Baustelle (Adresse)')}${pki('gemarkung', 'Gemarkung')}${pki('flur', 'Flur')}${pki('flst', 'Flurstück')}${pki('stand', 'Planstand', 'z. B. Entwurf, Index A')}</div>${pki('verfasser', 'Entwurfsverfasser (Name, Kammer-Nr.)', 'für Bauantrag nach Landesbauordnung')}<p class="note" style="margin:0">Erscheint im Schriftfeld jeder Planseite und im Kopf des Leistungsverzeichnisses.</p></details>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="dNew">Neu…</button><button class="btn" id="dOpen">Öffnen…</button><button class="btn pri" id="dSave">Speichern</button><button class="btn" id="dSaveAs">Speichern unter…</button></div>
  <div class="h3">Exportieren</div>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn pri" id="ePdf">Planmappe (PDF)</button><button class="btn pri" id="eDxf">Zeichnung (DXF für CAD)</button></div>
  <p class="note" style="margin:0">Für Architekt und Planer: PDF in A3 mit Plänen im Maßstab, DXF mit Layern für AutoCAD, ArchiCAD, Allplan, Vectorworks oder LibreCAD (dort auch als DWG speicherbar).</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="eSvg">Schnitt (SVG)</button><button class="btn" id="ePng">3D-Ansicht (PNG)</button><button class="btn" id="eLines">Leitungsliste (CSV)</button><button class="btn" id="eRooms">Raumliste (CSV)</button><button class="btn" id="eSite">Außenanlagen (CSV)</button><button class="btn" id="eIfc">Gebäudemodell (IFC)</button><button class="btn" id="eCost">Kosten (CSV)</button></div>
  <p class="note" style="margin:0">Die Raumliste ist zugleich Vorlage für den CSV-Import: in einer Tabellenkalkulation bearbeiten und wieder hineinziehen. Spalten: Name; Typ; Geschoss; x; z; Breite; Tiefe (oder nur Fläche).</p>
  <button class="btn" id="dLic">Lizenzen Dritter</button>
  <p class="note" style="margin:0">${NATIVE ? 'Änderungen werden laufend automatisch gesichert und beim nächsten Start wiederhergestellt.' : 'Im Browser wird automatisch lokal gesichert; zum Weitergeben „Speichern“ nutzen.'} Bilder sind in der .hausplan-Datei enthalten.</p>`;
  $('#langSel').onchange = e => setLang(e.target.value);
  $('#pnIn').onchange = e => { S.name = e.target.value.trim() || 'Unbenannt'; save(); };
  $('#pData').querySelectorAll('[data-pk]').forEach(i => i.onchange = () => { push(); S.pk ||= {}; const v = i.value.trim().slice(0, 120); if (v) S.pk[i.dataset.pk] = v; else delete S.pk[i.dataset.pk]; save(); });
  $('#dNew').onclick = newProject; $('#dOpen').onclick = openProject; $('#dSave').onclick = () => saveProject(false); $('#dSaveAs').onclick = () => saveProject(true);
  $('#dLic').onclick = showLicenses;
  $('#eSvg').onclick = exportSvg; $('#ePdf').onclick = exportPdf; $('#eDxf').onclick = exportDxf; $('#eSite').onclick = exportSite; $('#ePng').onclick = exportPng; $('#eLines').onclick = exportLines; $('#eRooms').onclick = exportRooms;
  $('#eIfc').onclick = exportIfc; $('#eCost').onclick = () => exportCosts();
}

