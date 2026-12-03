/* Panorama para Windows (Electron). Sirve www/ con un protocolo propio seguro (app://panorama)
   para que funcionen fetch, service worker y almacenamiento como en la web. */
const { app, BrowserWindow, protocol, net, shell, Menu, ipcMain } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const WWW = path.join(__dirname, '..', 'www');
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, allowServiceWorkers: true } }
]);

if (!app.requestSingleInstanceLock()) app.quit();

// Páginas oficiales que la app puede leer desde Windows (sus sitios no permiten la lectura desde el navegador).
// Hoy: el precio interno de referencia del café que publica la Federación Nacional de Cafeteros.
const PERMITIDAS = ['federaciondecafeteros.org'];
ipcMain.handle('leer-pagina', async (_e, url) => {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !PERMITIDAS.some(h => u.hostname === h || u.hostname.endsWith('.' + h))) throw new Error('Página no permitida');
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await net.fetch(u.toString(), { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Panorama' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return (await r.text()).slice(0, 3e6);
  } finally { clearTimeout(t); }
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 380, minHeight: 600,
    title: 'Panorama', backgroundColor: '#f8f7f1',
    icon: path.join(WWW, 'assets', 'icon-512.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true, preload: path.join(__dirname, 'preload.js') }
  });
  // Enlaces externos (fuentes oficiales, SECOP, RUES…) se abren en el navegador del sistema.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  win.loadURL('app://panorama/index.html');
  return win;
}

app.whenReady().then(() => {
  protocol.handle('app', req => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(WWW, decodeURIComponent(pathname)));
    if (!file.startsWith(WWW + path.sep)) return new Response('No encontrado', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  Menu.setApplicationMenu(null);
  createWindow();
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
