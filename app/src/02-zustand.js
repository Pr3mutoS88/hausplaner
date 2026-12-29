/* ---------- Zustand, Speichern ---------- */
let S, filePath = null, dirty = false;
const ui = { mode: 'aussen', f: 0, site: false, tool: 'select', axis: 'x', s: null, detail: true, labels: true, soilT: false, sel: null, cut: 1.25, phFilter: 'all', layers: Object.fromEntries(Object.keys(MED).map(k => [k, true])) };
const LS = 'hausplaner.v1';
try { Object.assign(ui, JSON.parse(localStorage.getItem(LS + '.ui')) || {}); } catch (e) { /* ohne gespeicherte Ansicht */ }
ui.tool = 'select'; ui.sel = null;
for (const k of Object.keys(MED)) if (typeof ui.layers[k] !== 'boolean') ui.layers[k] = true;

// Nur Bilder speichern, die noch benutzt werden; S.assets selbst bleibt für Rückgängig erhalten.
const pack = () => {
  const used = new Set([...S.underlays.map(u => u.asset), ...S.photos.map(p => p.asset)]);
  const assets = Object.fromEntries(Object.entries(S.assets).filter(([k]) => used.has(k)));
  const mu = new Set(S.items.map(i => i.mdl).filter(Boolean)), models = Object.fromEntries(Object.entries(S.models || {}).filter(([k]) => mu.has(k)));
  return { format: 'hausplaner', version: 1, app: APP_VERSION, saved: new Date().toISOString(), project: { ...S, assets, models } };
};
const unpack = txt => {
  const d = typeof txt === 'string' ? JSON.parse(txt) : txt;
  const p = d && d.format === 'hausplaner' ? d.project : d && d.S ? d.S : d;
  if (!p || !p.house || !p.plot) throw new Error('Keine Hausplaner-Datei');
  return migrate(p);
};
let asT = 0;
function persist(sync) {
  clearTimeout(asT); asT = 0;
  const doc = JSON.stringify({ ...pack(), filePath, dirty });
  if (NATIVE) { if (sync) NATIVE.autosaveFlush(doc); else NATIVE.autosaveWrite(doc).catch(() => toast('Automatische Sicherung fehlgeschlagen')); }
  else { try { localStorage.setItem(LS, doc); } catch (e) { toast('Browser-Speicher voll – bitte Projekt speichern.'); } }
}
const saveUi = () => { try { localStorage.setItem(LS + '.ui', JSON.stringify(ui)); } catch (e) { /* egal */ } };
const save = () => { dirty = true; setTitle(); saveUi(); clearTimeout(asT); asT = setTimeout(persist, 700); };
// Beim Schließen eine noch ausstehende Sicherung sofort schreiben
addEventListener('beforeunload', () => { if (asT) persist(true); });
function setTitle() {
  const t = `${S.name || 'Unbenannt'}${dirty && filePath ? ' •' : ''} – Hausplaner 3D`;
  document.title = t; NATIVE?.setTitle(t);
  $('#pname').textContent = (S.name || 'Unbenannt') + (filePath ? ' · ' + filePath.split(/[\\/]/).pop() : ' · nicht gespeichert');
}
let hist = [];
const snapState = () => JSON.stringify(S, (k, v) => k === 'assets' || k === 'models' ? undefined : v);
const push = () => { hist.push(snapState()); if (hist.length > 60) hist.shift(); };
function undo() { if (!hist.length) return toast('Nichts zum Rückgängigmachen'); const a = S.assets, md = S.models; S = JSON.parse(hist.pop()); S.assets = a; S.models = md; commit(); }

let tT = 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(tT); tT = setTimeout(() => el.style.display = 'none', 3800); }

function ask(title, html, btns = [['Abbrechen', ''], ['OK', 'ok', 1]], big) {
  return new Promise(res => {
    const d = $('#dlg'); d.className = big ? 'big' : '';
    d.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3><div class="db">${html}</div><menu>${btns.map(([t, v, p]) => `<button value="${v}" class="btn ${p === 1 ? 'pri' : p === 2 ? 'warn' : ''}">${t}</button>`).join('')}</menu></form>`;
    const f = d.querySelector('form');
    d.returnValue = '';
    d.onclose = () => { const fd = Object.fromEntries(new FormData(f)); res(d.returnValue ? { v: d.returnValue, ...fd } : null); };
    d.showModal();
    d.querySelector('[autofocus]')?.focus();
  });
}

