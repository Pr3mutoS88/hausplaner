// Hausplaner 3D – Electron-Hauptprozess
'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, shell, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const pkg = require('../package.json');

const APP_DIR = path.join(__dirname, '..', 'app');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.pfb': 'application/octet-stream' };
const EXT = 'hausplan';
const FILTER_PROJECT = [{ name: 'Hausplaner-Projekt', extensions: [EXT] }, { name: 'JSON', extensions: ['json'] }];

// Ohne nutzbare Grafikkarte (z. B. in VMs) auf Software-WebGL ausweichen. Unbedenklich,
// weil die App nur ihre eigenen Seiten anzeigt und keine fremden Webinhalte.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
]);

let win = null;
const projectArg = argv => { const f = argv.find(a => !a.startsWith('-') && a.toLowerCase().endsWith('.' + EXT)); return f ? path.resolve(f) : null; };
let pendingFile = projectArg(process.argv.slice(app.isPackaged ? 1 : 2));

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', (_e, argv) => {
  const f = projectArg(argv.slice(1));
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); if (f) sendFile(f); }
});

async function sendFile(file) {
  try {
    const content = await fs.readFile(file, 'utf8');
    win.webContents.send('open-file', { path: file, content });
    app.addRecentDocument(file);
  } catch (e) { dialog.showErrorBox('Datei konnte nicht geöffnet werden', String(e.message || e)); }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 900, minHeight: 600,
    title: 'Hausplaner 3D', backgroundColor: '#143a6b',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  });
  win.loadURL('app://hausplaner/index.html');
  win.webContents.on('did-finish-load', () => { if (pendingFile) { sendFile(pendingFile); pendingFile = null; } });
  // Keine Navigation weg von der App; externe Links im Standardbrowser
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  buildMenu();
}

const send = a => win && win.webContents.send('menu', a);
// Sprache des Programmmenüs (die Oberfläche übersetzt sich selbst)
let LANG = 'de';
const MENU_EN = {"3D-Ansicht als PNG…": "3D view as PNG…", "Alles auswählen": "Select all", "Ansicht": "View", "Ausschneiden": "Cut", "Außenanlagen als CSV…": "Outdoor area as CSV…", "Bearbeiten": "Edit", "Beenden": "Quit", "Beim Start nach Updates suchen": "Check for updates at startup", "Datei": "File", "Einfügen": "Paste", "Einführung": "Introduction", "Entwicklerwerkzeuge": "Developer tools", "Exportieren": "Export", "Gebäudemodell als IFC (BIM)…": "Building model as IFC (BIM)…", "Hilfe": "Help", "Kopieren": "Copy", "Kostenschätzung als CSV…": "Cost estimate as CSV…", "Leitungsliste als CSV…": "Pipe list as CSV…", "Liste leeren": "Clear list", "Lizenzen Dritter": "Third-party licences", "Nach Updates suchen…": "Check for updates…", "Neues Projekt…": "New project…", "Originalgröße": "Actual size", "Planmappe als PDF (A3)…": "Plan set as PDF (A3)…", "Pläne, Bilder, Fotos importieren…": "Import plans, images, photos…", "Produktseite": "Product page", "Raumliste (CSV) importieren…": "Import room list (CSV)…", "Raumliste als CSV…": "Room list as CSV…", "Rückgängig": "Undo", "Schnitt als SVG…": "Section as SVG…", "Speichern": "Save", "Speichern unter…": "Save as…", "Tastenkürzel": "Keyboard shortcuts", "Vergrößern": "Zoom in", "Verkleinern": "Zoom out", "Vollbild": "Full screen", "Zeichnung als DXF (CAD)…": "Drawing as DXF (CAD)…", "Zuletzt geöffnet": "Open recent", "Öffnen…": "Open…", "Über Hausplaner 3D": "About Hausplaner 3D", "Über": "About", "Projekt öffnen": "Open project", "Projekt speichern": "Save project", "PDF speichern": "Save PDF", "Planmappe speichern": "Save plan set"};
const ML = s => LANG === 'en' ? (MENU_EN[s] || s) : s;
function buildMenu() {
  const tpl = [
    { label: ML('Datei'), submenu: [
      { label: ML('Neues Projekt…'), accelerator: 'CmdOrCtrl+N', click: () => send('new') },
      { label: ML('Öffnen…'), accelerator: 'CmdOrCtrl+O', click: () => send('open') },
      { role: 'recentDocuments', label: ML('Zuletzt geöffnet'), submenu: [{ role: 'clearRecentDocuments', label: ML('Liste leeren') }] },
      { type: 'separator' },
      { label: ML('Speichern'), accelerator: 'CmdOrCtrl+S', click: () => send('save') },
      { label: ML('Speichern unter…'), accelerator: 'CmdOrCtrl+Shift+S', click: () => send('saveAs') },
      { type: 'separator' },
      { label: ML('Pläne, Bilder, Fotos importieren…'), accelerator: 'CmdOrCtrl+I', click: () => send('import') },
      { label: ML('Raumliste (CSV) importieren…'), click: () => send('importCsv') },
      { label: ML('Exportieren'), submenu: [
        { label: ML('Planmappe als PDF (A3)…'), accelerator: 'CmdOrCtrl+E', click: () => send('exportPdf') },
        { label: ML('Zeichnung als DXF (CAD)…'), click: () => send('exportDxf') },
        { label: ML('Gebäudemodell als IFC (BIM)…'), click: () => send('exportIfc') },
        { label: ML('Kostenschätzung als CSV…'), click: () => send('exportCosts') },
        { type: 'separator' },
        { label: ML('Schnitt als SVG…'), click: () => send('exportSvg') },
        { label: ML('3D-Ansicht als PNG…'), accelerator: 'CmdOrCtrl+P', click: () => send('exportPng') },
        { label: ML('Leitungsliste als CSV…'), click: () => send('exportLines') },
        { label: ML('Raumliste als CSV…'), click: () => send('exportRooms') },
        { label: ML('Außenanlagen als CSV…'), click: () => send('exportSite') }
      ] },
      { type: 'separator' },
      { role: 'quit', label: ML('Beenden') }
    ] },
    { label: ML('Bearbeiten'), submenu: [
      { label: ML('Rückgängig'), accelerator: 'CmdOrCtrl+Z', click: () => send('undo') },
      { type: 'separator' },
      { role: 'cut', label: ML('Ausschneiden') }, { role: 'copy', label: ML('Kopieren') }, { role: 'paste', label: ML('Einfügen') }, { role: 'selectAll', label: ML('Alles auswählen') }
    ] },
    { label: ML('Ansicht'), submenu: [
      ...['Außen', 'Innen', 'Grundriss', 'Schnitt', 'Rundgang'].map((l, i) => ({ label: l, accelerator: 'CmdOrCtrl+' + (i + 1), click: () => send('mode:' + i) })),
      { type: 'separator' },
      { role: 'resetZoom', label: ML('Originalgröße') }, { role: 'zoomIn', label: ML('Vergrößern') }, { role: 'zoomOut', label: ML('Verkleinern') },
      { role: 'togglefullscreen', label: ML('Vollbild') },
      { type: 'separator' }, { role: 'toggleDevTools', label: ML('Entwicklerwerkzeuge') }
    ] },
    { label: ML('Hilfe'), submenu: [
      { label: ML('Einführung'), click: () => send('tour') },
      { label: ML('Tastenkürzel'), accelerator: 'F1', click: () => send('shortcuts') },
      { label: ML('Produktseite'), click: () => shell.openExternal(pkg.homepage) },
      { label: ML('Lizenzen Dritter'), click: () => send('licenses') },
      { label: ML('Nach Updates suchen…'), click: () => send('updateCheck') },
      { label: ML('Beim Start nach Updates suchen'), type: 'checkbox', checked: true, id: 'autoUpdate', click: (it) => send(it.checked ? 'updateAutoOn' : 'updateAutoOff') },
      { type: 'separator' },
      { label: ML('Über Hausplaner 3D'), click: () => dialog.showMessageBox(win, { type: 'info', title: ML('Über'), message: 'Hausplaner 3D ' + app.getVersion(), detail: '3D-Planer für Haus, Grundstück, Räume und Hausanschlüsse.\n\n© 2026 Maximilian Baumbach · Alle Rechte vorbehalten.\nFür enthaltene Bausteine Dritter gelten deren eigene Lizenzen (Hilfe → Lizenzen Dritter).' }) }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
  readSettings().then(st => { const it = Menu.getApplicationMenu()?.getMenuItemById('autoUpdate'); if (it) it.checked = st.updateCheck !== false; });
}

// ---------- IPC ----------
const autosaveFile = () => path.join(app.getPath('userData'), 'autosave.' + EXT);
async function atomicWrite(file, data) {
  const tmp = file + '.tmp';
  await fs.writeFile(tmp, data);
  await fs.rename(tmp, file);
}

ipcMain.handle('project:open', async () => {
  const r = await dialog.showOpenDialog(win, { title: ML('Projekt öffnen'), filters: FILTER_PROJECT, properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = r.filePaths[0];
  app.addRecentDocument(p);
  return { path: p, content: await fs.readFile(p, 'utf8') };
});

ipcMain.handle('project:save', async (_e, { path: p, content, name }) => {
  if (typeof content !== 'string') throw new Error('Ungültiger Inhalt');
  let target = p;
  if (!target) {
    const r = await dialog.showSaveDialog(win, { title: ML('Projekt speichern'), defaultPath: (name || 'Hausprojekt') + '.' + EXT, filters: FILTER_PROJECT });
    if (r.canceled || !r.filePath) return null;
    target = r.filePath.toLowerCase().endsWith('.' + EXT) || r.filePath.toLowerCase().endsWith('.json') ? r.filePath : r.filePath + '.' + EXT;
  }
  await atomicWrite(target, content);
  app.addRecentDocument(target);
  return target;
});

ipcMain.handle('file:export', async (_e, { name, data, base64, ext }) => {
  const r = await dialog.showSaveDialog(win, { title: ML('Exportieren'), defaultPath: name, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (r.canceled || !r.filePath) return null;
  await fs.writeFile(r.filePath, base64 ? Buffer.from(data, 'base64') : data);
  return r.filePath;
});

// PDF-Planmappe: Bericht in einem unsichtbaren Fenster ohne JavaScript laden und drucken
let reportHtml = '';
ipcMain.handle('pdf:export', async (_e, { html, name, a4 }) => {
  if (typeof html !== 'string' || html.length > 200e6) throw new Error('Ungültiger Bericht');
  const r = await dialog.showSaveDialog(win, { title: ML(a4 ? 'PDF speichern' : 'Planmappe speichern'), defaultPath: name || 'Planmappe.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return null;
  reportHtml = html;
  const pw = new BrowserWindow({ show: false, width: 1600, height: 1130, webPreferences: { javascript: false, sandbox: true, contextIsolation: true } });
  try {
    await pw.loadURL('app://hausplaner/__planmappe.html');
    const pdf = await pw.webContents.printToPDF(a4 ? { pageSize: 'A4', landscape: false, printBackground: true, margins: { top: .63, bottom: .71, left: .55, right: .55 } } : { pageSize: 'A3', landscape: true, printBackground: true, margins: { marginType: 'none' }, preferCSSPageSize: true });
    const file = r.filePath.toLowerCase().endsWith('.pdf') ? r.filePath : r.filePath + '.pdf';
    await fs.writeFile(file, pdf);
    return file;
  } finally { reportHtml = ''; pw.destroy(); }
});

ipcMain.handle('autosave:write', async (_e, content) => {
  if (typeof content !== 'string') return false;
  await fs.mkdir(app.getPath('userData'), { recursive: true });
  await atomicWrite(autosaveFile(), content);
  return true;
});
// Synchrone Sicherung beim Schließen des Fensters, damit nichts verloren geht
ipcMain.on('autosave:flush', (e, content) => {
  try { if (typeof content === 'string') { fsSync.mkdirSync(app.getPath('userData'), { recursive: true }); fsSync.writeFileSync(autosaveFile() + '.tmp', content); fsSync.renameSync(autosaveFile() + '.tmp', autosaveFile()); } e.returnValue = true; }
  catch { e.returnValue = false; }
});
// Update-Hinweis: fragt nur die öffentliche Release-Liste auf GitHub ab, in einer eigenen Sitzung ohne Cookies; abschaltbar
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
async function readSettings() { try { return JSON.parse(await fs.readFile(settingsFile(), 'utf8')) || {}; } catch { return {}; } }
// Versionen vergleichen; eine Vorabversion (2.0.0-beta.1) liegt vor der fertigen Version (2.0.0)
const verCmp = (a, b) => { const [ma, pa] = String(a).split('-'), [mb, pb] = String(b).split('-'), x = ma.split('.').map(Number), y = mb.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return pa === pb ? 0 : !pa ? 1 : !pb ? -1 : pa.localeCompare(pb, 'en', { numeric: true }); };
ipcMain.handle('update:check', async (_e, manual) => {
  const st = await readSettings(); if (!manual && st.updateCheck === false) return { off: true };
  const ses = session.fromPartition('updatecheck', { cache: false });
  const r = await ses.fetch('https://api.github.com/repos/Pr3mutoS88/hausplaner/releases/latest', { headers: { 'User-Agent': 'Hausplaner3D', Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('GitHub antwortet nicht (' + r.status + ')');
  const j = await r.json(), latest = String(j.tag_name || '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(latest)) throw new Error('Unbekannte Antwort');
  return { latest, current: app.getVersion(), newer: verCmp(latest, app.getVersion()) > 0, kind: updateKind() };
});
// Wie kommt das Update? Windows: selbst herunterladen und beim Beenden installieren.
// Linux-.deb mit Paketquelle: über die Aktualisierungsverwaltung. Sonst: Download-Seite.
function updateKind() {
  if (!app.isPackaged) return 'manual';
  if (process.platform === 'win32') return 'win';
  if (process.env.FLATPAK_ID) return 'flatpak';
  if (process.platform === 'linux' && fsSync.existsSync('/etc/apt/sources.list.d/hausplaner.list')) return 'apt';
  return 'manual';
}
let updater = null;
function getUpdater() {
  if (updater) return updater;
  updater = require('electron-updater').autoUpdater; // eigene Sitzung „electron-updater“, nur GitHub-Releases
  updater.autoDownload = false; updater.autoInstallOnAppQuit = true; updater.allowPrerelease = false; updater.logger = null;
  updater.on('download-progress', p => win?.webContents.send('update:progress', Math.round(p.percent || 0)));
  return updater;
}
// Herunterladen (nur Windows); prüft die Datei über die SHA-512-Prüfsumme aus latest.yml
ipcMain.handle('update:download', async () => {
  if (updateKind() !== 'win') throw new Error('Nur unter Windows');
  const u = getUpdater(), r = await u.checkForUpdates(); if (!r?.isUpdateAvailable) return { none: true };
  await u.downloadUpdate(); return { ok: true, version: r.updateInfo.version };
});
ipcMain.handle('update:restart', () => { if (updater) setImmediate(() => updater.quitAndInstall(false, true)); });
ipcMain.handle('lang:set', async (_e, l) => { const st = await readSettings(); st.lang = l === 'en' ? 'en' : 'de'; LANG = st.lang; await fs.mkdir(app.getPath('userData'), { recursive: true }); await fs.writeFile(settingsFile(), JSON.stringify(st)); buildMenu(); return true; });
ipcMain.handle('update:auto', async (_e, on) => { const st = await readSettings(); if (typeof on === 'boolean') { st.updateCheck = on; await fs.mkdir(app.getPath('userData'), { recursive: true }); await fs.writeFile(settingsFile(), JSON.stringify(st)); } return st.updateCheck !== false; });
ipcMain.handle('update:open', () => shell.openExternal(pkg.homepage + '#herunterladen'));
ipcMain.handle('autosave:read', async () => { try { return await fs.readFile(autosaveFile(), 'utf8'); } catch { return null; } });
ipcMain.on('win:title', (_e, t) => { if (win && typeof t === 'string') win.setTitle(t.slice(0, 200)); });

app.whenReady().then(() => {
  readSettings().then(st => { if (st.lang === 'en') { LANG = 'en'; if (win) buildMenu(); } });
  // Die App braucht weder Kamera, Mikrofon, Standort noch Benachrichtigungen
  session.defaultSession.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  // Vollständig offline: keine Rechtschreib-Wörterbücher laden, keine Anfragen ins Internet
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.setSpellCheckerLanguages([]);
  session.defaultSession.setSpellCheckerDictionaryDownloadURL('app://hausplaner/keine-woerterbuecher/');
  session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(app|data|blob|devtools|chrome-extension):/.test(d.url) }));
  // app://hausplaner/… liefert nur Dateien aus dem app-Ordner aus
  protocol.handle('app', req => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '');
    if (rel === '__planmappe.html' && reportHtml) return new Response(reportHtml, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    const file = path.normalize(path.join(APP_DIR, rel || 'index.html'));
    if (!file.startsWith(APP_DIR + path.sep)) return new Response('Nicht erlaubt', { status: 403 });
    // Datei direkt lesen statt über das Netzwerk-Modul: so greift die Netzsperre unten nicht
    return fs.readFile(file).then(buf => new Response(buf, { headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' } }), () => new Response('Nicht gefunden', { status: 404 }));
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());
