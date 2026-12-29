// Schmale, sichere Brücke zwischen Oberfläche und Dateisystem
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('native', {
  openProject: () => ipcRenderer.invoke('project:open'),
  saveProject: (opts) => ipcRenderer.invoke('project:save', opts),
  exportFile: (opts) => ipcRenderer.invoke('file:export', opts),
  exportPdf: (opts) => ipcRenderer.invoke('pdf:export', opts),
  autosaveWrite: (content) => ipcRenderer.invoke('autosave:write', content),
  autosaveRead: () => ipcRenderer.invoke('autosave:read'),
  autosaveFlush: (content) => ipcRenderer.sendSync('autosave:flush', content),
  setTitle: (t) => ipcRenderer.send('win:title', t),
  checkUpdate: (manual) => ipcRenderer.invoke('update:check', !!manual),
  updateAuto: (on) => ipcRenderer.invoke('update:auto', on),
  setLang: (l) => ipcRenderer.invoke('lang:set', l),
  openDownload: () => ipcRenderer.invoke('update:open'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  restartUpdate: () => ipcRenderer.invoke('update:restart'),
  onUpdateProgress: (fn) => ipcRenderer.on('update:progress', (_e, p) => fn(Number(p) || 0)),
  onMenu: (cb) => ipcRenderer.on('menu', (_e, a) => cb(a)),
  onOpenFile: (cb) => ipcRenderer.on('open-file', (_e, f) => cb(f))
});
