/* ---------- Dateien: Drag & Drop, Einfügen, Auswahl ---------- */
let dragDepth = 0;
const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; $('#drop').classList.add('on'); });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('dragleave', e => { if (!hasFiles(e)) return; if (--dragDepth <= 0) { dragDepth = 0; $('#drop').classList.remove('on'); } });
addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth = 0; $('#drop').classList.remove('on'); handleFiles(e.dataTransfer.files); });
addEventListener('paste', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const files = [...(e.clipboardData?.items || [])].filter(i => i.kind === 'file').map(i => i.getAsFile()).filter(Boolean)
    .map((f, i) => f.name && f.name !== 'image.png' ? f : new File([f], `Eingefügt ${today()} ${i + 1}.${(f.type.split('/')[1] || 'png')}`, { type: f.type }));
  if (files.length) { e.preventDefault(); handleFiles(files); }
});
$('#fileIn').onchange = e => { handleFiles(e.target.files); e.target.value = ''; };
$('#projIn').onchange = async e => { const f = e.target.files[0]; if (f) openProjectText(await f.text(), null, f.name); e.target.value = ''; };
$('#bImport').onclick = $('#bImport2').onclick = () => $('#fileIn').click();
$('#bOpen').onclick = openProject; $('#bExport').onclick = exportMenu; $('#bSave').onclick = () => saveProject(false);
$('#undo').onclick = undo;

if (NATIVE) {
  NATIVE.onMenu(a => {
    if (a.startsWith('mode:')) return setMode(['aussen', 'innen', 'grundriss', 'schnitt', 'begehen'][+a.slice(5)]);
    ({ tour: () => tour(0), shortcuts: showShortcuts, new: newProject, open: openProject, save: () => saveProject(false), saveAs: () => saveProject(true), import: () => $('#fileIn').click(),
      undo: () => { const t = document.activeElement; if (t && /INPUT|TEXTAREA/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox') document.execCommand('undo'); else undo(); }, importCsv: () => { $('#fileIn').accept = '.csv,.txt,.tsv'; $('#fileIn').click(); setTimeout(() => $('#fileIn').accept = '.pdf,image/*,.csv,.txt,.json,.hausplan,.dxf,.ifc', 500); }, exportSvg, exportPng, exportLines, exportIfc, exportCosts: () => exportCosts(), exportAsbuilt, updateCheck: () => checkUpdate(true), updateAutoOn: () => NATIVE.updateAuto(true).then(() => toast('Update-Prüfung beim Start ist an.')), updateAutoOff: () => NATIVE.updateAuto(false).then(() => toast('Update-Prüfung beim Start ist aus.')), exportRooms, exportPdf, exportDxf, exportSite, exportMenu, licenses: showLicenses })[a]?.();
  });
  NATIVE.onOpenFile(f => openProjectText(f.content, f.path, f.path));
}

// Neue Version? Nur in der App, nur GitHub-Releases, abschaltbar im Menü Hilfe
async function checkUpdate(manual) {
  if (!NATIVE?.checkUpdate) return;
  try {
    const r = await NATIVE.checkUpdate(manual); if (r.off) return;
    if (r.newer) {
      const head = `<p style="margin:0">Hausplaner 3D <b>${esc(r.latest)}</b> ist erschienen (installiert: ${esc(r.current)}). Deine Projekte bleiben beim Update erhalten.</p>`;
      if (r.kind === 'apt') return void await ask('Neue Version verfügbar', head + '<p class="note">Die Paketquelle ist eingerichtet: Das Update erscheint in der Aktualisierungsverwaltung. Alternativ im Terminal: <code>sudo apt update && sudo apt upgrade</code></p>', [['OK', 'ok', 1]]);
      if (r.kind === 'win') {
        if (!await ask('Neue Version verfügbar', head + '<p class="note">Das Update wird heruntergeladen und beim Beenden installiert.</p>', [['Später', ''], ['Herunterladen', 'ok', 1]])) return;
        NATIVE.onUpdateProgress?.(p => toast(`Update wird geladen … ${p} %`));
        const d = await NATIVE.downloadUpdate(); if (!d?.ok) return toast('Kein Update gefunden.');
        if (await ask('Update bereit', `<p style="margin:0">Hausplaner 3D ${esc(d.version)} ist heruntergeladen. Jetzt neu starten und installieren? Sonst wird es beim Beenden installiert.</p>`, [['Später', ''], ['Jetzt neu starten', 'ok', 1]])) NATIVE.restartUpdate();
        return;
      }
      const a = await ask('Neue Version verfügbar', head + (r.kind === 'flatpak' ? '<p class="note">Das Flatpak bitte über die Download-Seite neu herunterladen und installieren.</p>' : ''), [['Später', ''], ['Zur Download-Seite', 'ok', 1]]); if (a) NATIVE.openDownload();
    }
    else if (manual) toast(`Hausplaner 3D ${r.current} ist aktuell.`);
  } catch (e) { if (manual) toast('Update-Prüfung nicht möglich: ' + (e.message || e)); }
}
// Beispielhaus mit Elektro-Vorschlag in allen Räumen
function sampleFull() { S = sample(); suggestElec(allSpaces()); return S; }
// Testzugang für automatische Prüfungen (nur mit ?selftest in der Adresse)
if (new URLSearchParams(location.search).has('selftest')) window.__hp = { world, get ui() { return ui; }, get draft() { return draft; }, buildReport, sitePrims, floorPrims, allSheets, toDxf, buildIfc, costs: () => costs(S, costMeasures()), costsU: () => costs(S, costMeasuresU()), setPhase, umbauMeasures, umbauPrims, migrate, geoFromGeoJson, importParcel, importTerrain, llToUtm, utmToLL, build, get renderer() { return renderer; }, get scene() { return scene; }, get cam() { return cam; }, importModel, fitAdj, itemPrice, pvNow, pack: () => JSON.parse(JSON.stringify(S)), buildGlb, buildObj, buildViewer, lvDialog, lvData, lvXlsx, lvGaeb, lvHtml, exportGroup, set S(v) { S = v; }, get S() { return S; }, scr(x, z) { const r = renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(x, fy(ui.f), z).applyMatrix4(world.matrixWorld).project(ocam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, wallFaces, footprint, houseRoof, plotCheck, wallPath, LIB, finishTable, roomSurfaces, KINDS, PLANTS, importDxf, importIfc, ifcModel, parseDxf, floorPrimsF: f => floorPrims(f), din277, abstandsflaechen, barrierefrei, facadeQty, TEMPLATES };

/* ---------- Start ---------- */
async function boot() {
  let restored = null, wasDirty = false;
  try {
    const txt = NATIVE ? await NATIVE.autosaveRead() : localStorage.getItem(LS);
    if (txt) { const d = JSON.parse(txt); restored = unpack(d); filePath = typeof d.filePath === 'string' ? d.filePath : null; wasDirty = !!d.dirty; }
  } catch (e) { restored = null; }
  S = restored || sampleFull();
  renderLayers(); syncSunbar();
  $('#trade').innerHTML = Object.entries(TRADES).map(([k, t]) => `<option value="${k}" ${k === (ui.trade || 'alle') ? 'selected' : ''}>${t.n}</option>`).join(''); $('#trade').onchange = e => setTrade(e.target.value);
  $('#tLabels').setAttribute('aria-pressed', ui.labels); $('#tSoil').setAttribute('aria-pressed', ui.soilT); $('#tNight').setAttribute('aria-pressed', !!ui.night); if (ui.night) setTimeout(applyNight, 0); $('#tFlow').setAttribute('aria-pressed', !!ui.flow);
  commit(); dirty = false; setTitle();
  setMode(ONE(ui.mode, ['aussen', 'innen', 'grundriss', 'schnitt', 'begehen'], 'aussen'));
  dirty = wasDirty; setTitle();
  loop();
  setTimeout(() => checkUpdate(false), 5000);
  let toured = false; try { toured = !!localStorage.getItem('hp_tour'); } catch (e) { toured = true; }
  if (!restored && !toured && !new URLSearchParams(location.search).has('selftest')) setTimeout(() => tour(0), 1200);
  else if (!restored) setTimeout(() => toast('Tipp: Grundriss (PDF/Bild), Fotos oder eine Raumliste einfach ins Fenster ziehen.'), 900);
}
boot();

