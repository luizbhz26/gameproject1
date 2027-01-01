// A única ponte entre a página e o sistema.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  mode: (mode) => ipcRenderer.send('mode', mode),
  nextSize: () => ipcRenderer.send('next-size'),
  hide: () => ipcRenderer.send('hide'),
  onRest: (run) => { ipcRenderer.on('rest', (_e, on) => run(on)); },
});
