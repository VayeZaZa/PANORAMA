/* Sirve SOLO esta carpeta en tu red Wi-Fi para abrir la app desde el celular.
   Uso: doble clic en ABRIR_EN_CELULAR.bat (o `node servidor-celular.js`). Cierra la ventana para detenerlo. */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = __dirname, PORT = 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };

http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0]); } catch (_) { res.writeHead(400); return res.end(); }
  if (rel === '/') rel = '/index.html';
  const file = path.join(ROOT, path.normalize(rel));
  const type = TYPES[path.extname(file)];
  if (!file.startsWith(ROOT + path.sep) || !type || path.basename(file) === path.basename(__filename)) { res.writeHead(404); return res.end('No encontrado'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('No encontrado'); }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(PORT, process.env.HOST, () => {
  console.log('\n  Panorama está disponible:\n');
  console.log('  En este computador:  http://localhost:' + PORT);
  Object.values(os.networkInterfaces()).flat().filter(n => n && n.family === 'IPv4' && !n.internal)
    .forEach(n => console.log('  En tu celular:       http://' + n.address + ':' + PORT));
  console.log('\n  El celular debe estar en la misma red Wi-Fi. Cierra esta ventana para detenerlo.\n');
});
