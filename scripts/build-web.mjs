/* Copia los archivos de la app web a www/ (lo que empaquetan Electron y Capacitor). */
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import './gen-sectores.mjs'; // perfiles de sector al día antes de copiar
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'www');
const ITEMS = ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'assets', 'data'];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const item of ITEMS) {
  const src = join(ROOT, item);
  if (existsSync(src)) cpSync(src, join(OUT, item), { recursive: true });
}
console.log('www/ listo:', ITEMS.filter(i => existsSync(join(ROOT, i))).join(', '));
