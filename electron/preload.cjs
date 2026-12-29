// Lo único que la página puede pedirle a la ventana: programar recordatorios. No expone Electron ni Node.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('escritorio', {
  recordar: (json) => ipcRenderer.send('recordar', String(json)),
  fondo: (on) => ipcRenderer.invoke('fondo', on === undefined ? undefined : !!on),
  probar: (title, text) => ipcRenderer.send('probar', String(title), String(text)),
});
