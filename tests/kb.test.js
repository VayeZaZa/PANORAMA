'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');
const { revisado, sectores } = JSON.parse(read('data', 'sectores.json'));
const kb = read('js', 'kb.js');
const modules = new Set();
for (const file of fs.readdirSync(path.join(root, 'js')).filter((name) => name.endsWith('.js'))) {
  for (const [, id] of read('js', file).matchAll(/PP\.register\(\s*\{\s*id\s*:\s*['"]([^'"]+)['"]/g)) {
    modules.add(id);
  }
}
const calculations = new Set([...kb.matchAll(/\bcase\s+['"]([^'"]+)['"]\s*:/g)].map((match) => match[1]));

assert.equal(revisado, '2026-12');
// Cada sector de la configuración (PP.SECTORS en js/demo.js) debe tener su perfil, y viceversa.
const sectorIds = [...read('js', 'demo.js').matchAll(/^\s*\['([a-z]+)', '[^']+', '[^']*', '[a-z]+'\],?$/gm)].map(m => m[1]);
assert.ok(sectorIds.length >= 9, 'No se pudieron leer los sectores de js/demo.js');
// Todo sector que se puede elegir hoy tiene perfil...
for (const id of sectorIds) assert.ok(sectores[id], 'Sector sin perfil en data/sectores.json: ' + id);
// ...y los perfiles extra (café, cacao) tienen su archivo en js/sectores/ listo para activarse.
const sectorFiles = new Set(fs.readdirSync(path.join(root, 'js', 'sectores')).map(f => f.replace(/\.js$/, '')));
for (const id of Object.keys(sectores)) assert.ok(sectorIds.includes(id) || sectorFiles.has(id), 'Perfil sin sector: ' + id);

// La copia incluida en la app debe estar al día con data/sectores.json (se regenera con scripts/gen-sectores.mjs).
const datosJs = read('js', 'sectores', 'datos.js');
const embedded = JSON.parse(datosJs.slice(datosJs.indexOf('=') + 1).trim().replace(/;$/, ''));
assert.deepEqual(embedded, sectores, 'js/sectores/datos.js está desactualizado: ejecuta node scripts/gen-sectores.mjs');
const paisajes = ['bosque', 'lavanda', 'laguna', 'glaciar', 'anochecer', 'fresa', 'atardecer', 'volcan'];

for (const [id, profile] of Object.entries(sectores)) {
  // Tema visual: colores válidos y un paisaje que exista en assets/entornos.
  assert.match(profile.tema?.color || '', /^#[0-9a-f]{6}$/i, id + ' / tema.color');
  assert.match(profile.tema?.acento || '', /^#[0-9a-f]{6}$/i, id + ' / tema.acento');
  assert.ok(paisajes.includes(profile.tema.paisaje) && fs.existsSync(path.join(root, 'assets', 'entornos', profile.tema.paisaje + '.jpg')), id + ' / tema.paisaje');
  assert.ok(profile.indicadores.length >= 5 && profile.indicadores.length <= 6, id);
  assert.ok(profile.riesgos.length >= 4 && profile.riesgos.length <= 5, id);
  for (const { codigo } of profile.ciiu) {
    assert.match(codigo, /^\d{4}$/, id);
  }
  for (const { url } of [...profile.datos_abiertos, ...profile.obligaciones.map((item) => item.fuente)]) {
    assert.equal(new URL(url).protocol, 'https:', id + ' / ' + url);
  }
  for (const moduleId of profile.modulos) {
    assert.ok(modules.has(moduleId), id + ' / módulo desconocido: ' + moduleId);
  }
  for (const { calc } of profile.indicadores) {
    assert.ok(calculations.has(calc), id + ' / cálculo sin implementar: ' + calc);
  }
}

console.log('Base de conocimiento validada para ' + Object.keys(sectores).length + ' sectores.');
