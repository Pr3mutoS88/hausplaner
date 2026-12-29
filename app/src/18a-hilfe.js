/* ---------- Einführung und Tastenkürzel (2.2) ---------- */
const SHORTCUTS = [
  ['Strg + N / O / S', 'Neues Projekt, öffnen, speichern (Strg + Umschalt + S: speichern unter)'], ['Strg + Z / Strg + Y', 'Rückgängig / wiederholen'], ['Strg + I', 'Pläne, Bilder und Fotos importieren'],
  ['Strg + E / Strg + P', 'Planmappe als PDF / 3D-Ansicht als PNG'], ['Strg + 1 … 5', 'Außen, Innen, Grundriss, Schnitt, Rundgang'],
  ['Entf', 'Ausgewähltes löschen (Element, Fenster, Wand, Objekt)'], ['R', 'Ausgewähltes drehen'], ['Esc', 'Zeichnen abbrechen, Werkzeug verlassen'], ['Enter / Doppelklick', 'Wandzug, Zaun oder Fläche beenden'],
  ['L', 'beim Wandzeichnen: Länge und Richtung eingeben'], ['Umschalt', 'beim Zeichnen: ohne Winkelraster'], ['W A S D / Pfeiltasten', 'im Rundgang gehen'],
  ['Maus ziehen', 'Ansicht drehen; rechte Maustaste: verschieben; Rad: zoomen'], ['?', 'diese Übersicht']
];
function showShortcuts() { ask('Tastenkürzel', `<table class="tbl"><tbody>${SHORTCUTS.map(([k, t]) => `<tr><td style="white-space:nowrap"><b>${esc(k)}</b></td><td>${esc(t)}</td></tr>`).join('')}</tbody></table>`, [['Schließen', 'ok', 1]], true); }
const TOUR = [
  ['#modes', 'Ansichten', 'Hier wechselst du zwischen Außenansicht, Innenansicht mit Schnitthöhe, Grundriss und Lageplan, Schnitt und Rundgang (Strg + 1 bis 5).'],
  ['#view', '3D-Ansicht', 'Mit der Maus drehen, mit der rechten Maustaste verschieben, mit dem Rad zoomen. Klick auf Räume, Möbel oder Objekte wählt sie aus.'],
  ['#tools', 'Werkzeuge', 'Im Grundriss: Räume oder freie Wände zeichnen, Fenster und Türen setzen, Möbel und Elektro platzieren. Im Lageplan: Zäune, Gartenflächen und Objekte.'],
  ['#dHaus', 'Grundstück und Haus', 'Grundstück, Baukörper, Geschosse, Dachform, Fassade und den freien Grundriss stellst du hier ein.'],
  ['#dRooms', 'Räume', 'Raumliste mit Flächen, Oberflächen und Einrichtungsstil. Ein PDF-Grundriss lässt sich ins Fenster ziehen und nachzeichnen.'],
  ['#dSite', 'Außenanlagen', 'Garage, Garten, Pflanzen, Teich, Außenbeleuchtung und Anbauten wie Balkon oder Wintergarten.'],
  ['#layers', 'Leitungen', 'Strom, Wasser, Gas, Telekom, Abwasser, Heizung: hier ein- und ausblenden. Die Leitungen plant das Programm automatisch vom Hausanschluss bis in die Räume.'],
  ['#side', 'Kosten, Energie und Pläne', 'Weiter unten in der Seitenleiste: Kostenschätzung, Heizlast, Bauablauf, Nachweise für den Bauantrag und Exporte (PDF-Planmappe, DXF, IFC).']
];
let tourI = -1;
function tour(i = 0) {
  document.querySelector('#tourBox')?.remove(); document.querySelectorAll('.tourHi').forEach(e => e.classList.remove('tourHi'));
  if (i < 0 || i >= TOUR.length) { tourI = -1; try { localStorage.setItem('hp_tour', '1'); } catch (e) { /* ohne Speicher */ } return; }
  tourI = i; const [sel, t, txt] = TOUR[i], el = document.querySelector(sel); if (el?.tagName === 'DETAILS') el.open = true; el?.scrollIntoView({ block: 'nearest' }); el?.classList.add('tourHi');
  const r = el?.getBoundingClientRect(), box = document.createElement('div'); box.id = 'tourBox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Einführung');
  box.innerHTML = `<small>${i + 1} von ${TOUR.length}</small><h3>${esc(t)}</h3><p>${esc(txt)}</p><div><button class="btn" data-t="end">Beenden</button>${i ? '<button class="btn" data-t="prev">Zurück</button>' : ''}<button class="btn primary" data-t="next">${i === TOUR.length - 1 ? 'Fertig' : 'Weiter'}</button></div>`;
  document.body.appendChild(box);
  const bw = box.offsetWidth, bh = box.offsetHeight; let x = r ? r.left + Math.min(r.width, 340) / 2 - bw / 2 : innerWidth / 2 - bw / 2, y = r ? (r.bottom + bh + 12 < innerHeight ? r.bottom + 10 : Math.max(10, r.top - bh - 10)) : innerHeight / 2;
  if (r && r.height > innerHeight * .6) { y = Math.min(innerHeight - bh - 20, r.top + 60); x = r.left > innerWidth / 2 ? r.left - bw - 14 : r.left + 40; }
  box.style.left = clamp(x, 10, innerWidth - bw - 10) + 'px'; box.style.top = clamp(y, 10, innerHeight - bh - 10) + 'px';
  box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => tour(b.dataset.t === 'end' ? -1 : b.dataset.t === 'prev' ? i - 1 : i + 1)); box.querySelector('[data-t=next]').focus();
}
addEventListener('keydown', e => {
  if (tourI >= 0 && e.key === 'Escape') { e.preventDefault(); tour(-1); return; }
  if (e.key === '?' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') && !$('#dlg')?.open) { e.preventDefault(); showShortcuts(); }
});
