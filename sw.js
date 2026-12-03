/* Panorama · trabaja sin conexión: guarda los archivos de la app. Los datos de internet siempre se piden en vivo. */
const CACHE = 'panorama-equipo-v32';
const FILES = ["css/chat.css","css/equipo.css","js/vendor/supabase.js","js/config.js","js/cloud.js","js/net.js","js/mod-chat.js","js/mod-equipo.js",'./', 'index.html', 'manifest.webmanifest', 'css/fonts.css', 'css/app.css', 'css/verificacion.css', 'css/sector.css', ...['atardecer', 'bosque', 'laguna', 'volcan', 'fresa', 'lavanda', 'anochecer', 'glaciar'].map(n => 'assets/entornos/' + n + '.jpg'),
  ...['registro', 'ilustraciones', 'datos', 'cafe', 'cacao', 'agro', 'comercio', 'manufactura', 'alimentos', 'servicios', 'tecnologia', 'construccion', 'logistica', 'otro'].map(n => 'js/sectores/' + n + '.js'), 'js/kb.js', 'js/sector-tema.js',
  ...['cafe', 'cacao', 'agro', 'comercio', 'manufactura', 'alimentos', 'servicios', 'tecnologia', 'construccion', 'logistica', 'otro'].flatMap(n => ['assets/sectores/' + n + '.webp', 'assets/sectores/chat/' + n + '.webp']), 'assets/ilustracion-panorama.png', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-180.png', 'assets/ilustracion-cajas.png',
  ...['initial-data', 'core', 'illustrations', 'charts', 'export', 'live', 'geo', 'verify', 'web', 'colombia', 'map', 'demo', 'avatares', 'perfil', 'onboarding', 'mod-dashboard', 'mod-envios', 'mod-divisas', 'mod-proveedores', 'mod-inventario', 'mod-finanzas', 'scenario-art', 'scenario-engine', 'mod-escenarios', 'mod-gestion', 'mod-entorno', 'mod-reportes', 'mod-ajustes', 'app'].map(n => 'js/' + n + '.js')];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('panorama-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Primero la red (para recibir cambios); si no hay, la copia guardada.
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
