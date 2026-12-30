// The only things the game page may ask of the program: read the save's copy, write it, ask for the real date, and, when this version has a server, talk to it, keep the account's record and open the server's privacy policy in the browser.
const { contextBridge, ipcRenderer } = require('electron');
const live = ipcRenderer.sendSync('net:on');
contextBridge.exposeInMainWorld('astral', { ...(live && { policy: () => ipcRenderer.send('policy'), net: (path, body, token) => ipcRenderer.invoke('net', path, body, token), kept: () => ipcRenderer.sendSync('kept'), keep: s => ipcRenderer.send('keep', s) }), load: () => ipcRenderer.sendSync('save:load'), save: s => ipcRenderer.send('save:put', s), time: () => ipcRenderer.invoke('time') });
