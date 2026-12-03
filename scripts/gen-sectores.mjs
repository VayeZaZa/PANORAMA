/* Genera, desde data/sectores.json (única fuente):
   - js/sectores/datos.js: los perfiles incluidos en la app (funcionan sin internet y en file://).
   - supabase/seed-sectores.sql: los mismos perfiles para la tabla public.sector_profiles.
   Se ejecuta solo con `npm run build:web`, o a mano con `node scripts/gen-sectores.mjs`. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { revisado, sectores } = JSON.parse(readFileSync(join(ROOT, 'data', 'sectores.json'), 'utf8'));

writeFileSync(join(ROOT, 'js', 'sectores', 'datos.js'),
  '/* Generado por scripts/gen-sectores.mjs desde data/sectores.json. No editar a mano. */\n' +
  'PP.SECTORES_DATOS = ' + JSON.stringify(sectores) + ';\n');

const lit = value => "'" + JSON.stringify(value).replace(/'/g, "''") + "'::jsonb";
const rows = Object.entries(sectores).map(([id, data]) => `  ('${id}', ${lit(data)})`).join(',\n');
writeFileSync(join(ROOT, 'supabase', 'seed-sectores.sql'),
`-- Perfiles por sector de Panorama (revisión ${revisado}): tema visual, indicadores, obligaciones, riesgos y datos abiertos.
-- Generado por scripts/gen-sectores.mjs desde data/sectores.json. No editar a mano.
-- Cómo usarlo: Supabase → SQL Editor → New query → pegar todo → Run. Se puede ejecutar varias veces.
-- La app lee esta tabla con la sesión del usuario (política sector_read) y, si no hay conexión, usa la copia incluida.
insert into public.sector_profiles (id, data) values
${rows}
on conflict (id) do update set data = excluded.data, updated_at = now();
`);
console.log('Sectores generados:', Object.keys(sectores).length);
