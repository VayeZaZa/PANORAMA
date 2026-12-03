/* Puente mínimo y seguro entre la app y Windows: solo expone la lectura de páginas oficiales permitidas
   (la lista está en main.js). La página no recibe acceso a Node ni a archivos. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('panoramaNative', {
  leerPagina: url => ipcRenderer.invoke('leer-pagina', String(url))
});
