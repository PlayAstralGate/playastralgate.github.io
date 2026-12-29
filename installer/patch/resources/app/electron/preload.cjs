// The only three things the game page may ask of the program: read the save's copy, write it, and ask for the real date.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('astral', { load: () => ipcRenderer.sendSync('save:load'), save: s => ipcRenderer.send('save:put', s), time: () => ipcRenderer.invoke('time') });
