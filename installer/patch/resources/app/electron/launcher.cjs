// What the launcher page may ask of the program.
const { contextBridge, ipcRenderer } = require('electron'), q = n => () => ipcRenderer.invoke('gate:' + n);
contextBridge.exposeInMainWorld('gate', { check: q('check'), today: q('today'), install: q('install'), play: q('play'), close: q('close'), minimize: q('minimize'), website: q('website'), shown: q('shown'), onProgress: f => { ipcRenderer.removeAllListeners('gate:progress'); ipcRenderer.on('gate:progress', (e, p) => f(p)); } });
