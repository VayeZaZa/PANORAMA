// Ejecutar: npm run test:rls · Prueba de seguridad (RLS) de los esquemas de Panorama sobre Postgres real (PGlite),
// simulando lo que trae Supabase: roles, auth.uid(), storage y permisos por defecto.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const DIR = process.argv[2] || fileURLToPath(new URL('../supabase', import.meta.url));
const db = new PGlite();
const ok = [], bad = [];
const check = (name, cond) => (cond ? ok : bad).push(name);

await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
grant select on auth.users to service_role;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid default auth.uid());
alter table storage.objects enable row level security;
grant select, insert, delete on storage.objects to authenticated;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant execute on function storage.foldername(text) to authenticated;
create publication supabase_realtime;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);
await db.exec(readFileSync(DIR + '/schema.sql', 'utf8'));
await db.exec(readFileSync(DIR + '/schema-red.sql', 'utf8'));
await db.exec(readFileSync(DIR + '/schema-red.sql', 'utf8')); // idempotente
check('esquemas se ejecutan dos veces sin error', true);

const U = { A: '00000000-0000-0000-0000-00000000000a', B: '00000000-0000-0000-0000-00000000000b', C: '00000000-0000-0000-0000-00000000000c', D: '00000000-0000-0000-0000-00000000000d', E: '00000000-0000-0000-0000-00000000000e' };
for (const [k, id] of Object.entries(U)) await db.query(`insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values ($1,$2,now(),$3)`, [id, k.toLowerCase() + '@t.co', { name: 'User ' + k }]);

async function as(user, sql, params = []) {
  await db.exec('reset role');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user]);
  await db.exec('set role authenticated');
  try { const r = await db.query(sql, params); return { rows: r.rows, n: r.affectedRows }; }
  catch (e) { return { error: e.message }; }
  finally { await db.exec('reset role'); }
}
const sup = async (sql, p = []) => { await db.exec('reset role'); return (await db.query(sql, p)).rows; };

// Empresas
const X = (await as(U.A, `insert into companies(info,data) values ('{"name":"Tienda X","sector":"comercio"}','{}') returning id`)).rows?.[0]?.id;
check('dueño crea empresa (insert … returning)', !!X);
const Y = (await as(U.D, `insert into companies(info,data) values ('{"name":"Fábrica Y"}','{}') returning id`)).rows[0].id;
check('al crear empresa nace su perfil público oculto', (await sup(`select visible from company_profiles where company_id=$1`, [X]))[0]?.visible === false);
check('al crear empresa nace el canal General', (await sup(`select count(*)::int n from conversations where kind='equipo' and company_a=$1`, [X]))[0].n === 1);
check('ajeno no ve la empresa', (await as(U.C, `select * from companies where id=$1`, [X])).rows.length === 0);

// Invitaciones
const code = (await as(U.A, `select create_invite($1,'editor',7,5,'Ventas') c`, [X])).rows?.[0]?.c;
check('dueño crea código con formato XXXX-XXXX', /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(code || ''));
check('ajeno no ve códigos', (await as(U.C, `select * from company_invites`)).rows.length === 0);
const joined = await as(U.B, `select join_with_code($1) c`, [code.toLowerCase().replace('-', ' ')]);
check('unirse con código (minúsculas/espacios)', joined.rows?.[0]?.c === X);
check('se asigna rol y cargo del código', (await sup(`select role,cargo from company_members where user_id=$1`, [U.B]))[0]?.cargo === 'Ventas');
check('editor no puede crear invitaciones', !!(await as(U.B, `select create_invite($1,'lector')`, [X])).error);
check('código inválido se rechaza', !!(await as(U.C, `select join_with_code('AAAA-AAAA')`)).error);
check('puntos: invitar +20, unirse +10', (await sup(`select points from profiles where id=$1`, [U.A]))[0].points === 20 && (await sup(`select points from profiles where id=$1`, [U.B]))[0].points === 10);
check('nadie edita sus puntos', !!(await as(U.B, `update profiles set points=9999 where id=$1`, [U.B])).error);
check('nadie se hace admin de plataforma', !!(await as(U.B, `update profiles set is_admin=true where id=$1`, [U.B])).error);
check('nadie se inserta como miembro directo', !!(await as(U.C, `insert into company_members values ($1,$2,'admin')`, [X, U.C])).error);
check('editor no se sube a admin', (await as(U.B, `update company_members set role='admin' where user_id=$1 returning *`, [U.B])).rows?.length === 0);
check('compañeros se ven entre sí', (await as(U.B, `select * from company_members where company_id=$1`, [X])).rows.length === 2);
const codeL = (await as(U.A, `select create_invite($1,'lector') c`, [X])).rows[0].c;
await as(U.E, `select join_with_code($1)`, [codeL]);
check('lector no puede guardar la empresa', !!(await as(U.E, `select save_company($1,'{}','{}',1)`, [X])).error);
check('editor sí guarda la empresa', !(await as(U.B, `select save_company($1,'{"name":"Tienda X"}','{}',1)`, [X])).error);
check('admin no puede invitar admins', await (async () => { await sup(`update company_members set role='admin' where user_id=$1`, [U.B]); const r = await as(U.B, `select create_invite($1,'admin')`, [X]); await sup(`update company_members set role='editor' where user_id=$1`, [U.B]); return !!r.error; })());

// Chat del equipo
const gen = (await sup(`select id from conversations where kind='equipo' and company_a=$1`, [X]))[0].id;
check('miembro escribe en el canal', !(await as(U.B, `insert into messages(conversation_id,body) values ($1,'hola')`, [gen])).error);
check('ajeno no lee el canal', (await as(U.C, `select * from messages where conversation_id=$1`, [gen])).rows.length === 0);
check('ajeno no escribe en el canal', !!(await as(U.C, `insert into messages(conversation_id,body) values ($1,'spam')`, [gen])).error);
check('no se suplanta autor', !!(await as(U.B, `insert into messages(conversation_id,body,author) values ($1,'x',$2)`, [gen, U.A])).error);

check('admin/dueño crea canal (insert … returning)', !!(await as(U.A, `insert into conversations(kind,company_a,title) values ('equipo',$1,'Ventas') returning id`, [X])).rows?.[0]?.id);
check('editor no crea canales', !!(await as(U.B, `insert into conversations(kind,company_a,title) values ('equipo',$1,'x')`, [X])).error);
check('nadie crea chats entre empresas a mano', !!(await as(U.A, `insert into conversations(kind,company_a,company_b) values ('empresas',$1,$2)`, [X, Y])).error);
// Red: conexiones
check('no se conecta con empresa oculta', !!(await as(U.A, `insert into company_connections(from_company,to_company) values ($1,$2)`, [X, Y])).error);
await as(U.D, `update company_profiles set visible=true where company_id=$1`, [Y]);
check('editor no puede pedir conexión', !!(await as(U.B, `insert into company_connections(from_company,to_company) values ($1,$2)`, [X, Y])).error);
check('dueño pide conexión', !(await as(U.A, `insert into company_connections(from_company,to_company,message) values ($1,$2,'hola')`, [X, Y])).error);
check('quien pidió no puede auto-aceptar', (await as(U.A, `update company_connections set status='aceptada' returning *`)).rows?.length === 0);
check('chat entre empresas no existe aún', (await as(U.B, `select * from conversations where kind='empresas'`)).rows.length === 0);
check('DM antes de conectar: prohibido', !!(await as(U.B, `select start_direct($1)`, [U.D])).error);
check('la otra empresa acepta', (await as(U.D, `update company_connections set status='aceptada' returning *`)).rows?.length === 1);
check('al aceptar nace el chat entre empresas', (await as(U.B, `select * from conversations where kind='empresas'`)).rows.length === 1);
check('ajeno no ve el chat entre empresas', (await as(U.C, `select * from conversations where kind='empresas'`)).rows.length === 0);
const dm = (await as(U.B, `select start_direct($1) c`, [U.D])).rows?.[0]?.c;
check('DM entre empresas conectadas', !!dm);
check('DM repetido reutiliza la conversación', (await as(U.D, `select start_direct($1) c`, [U.B])).rows?.[0]?.c === dm);
check('ajeno no puede abrir DM', !!(await as(U.C, `select start_direct($1)`, [U.A])).error);
check('ajeno no lee el DM', (await as(U.C, `select * from messages where conversation_id=$1`, [dm])).rows.length === 0);

// Muro
const post = (await as(U.B, `insert into posts(company_id,kind,body) values ($1,'busco','Busco proveedor de cajas') returning id`, [X])).rows?.[0]?.id;
check('editor publica', !!post);
check('lector no publica', !!(await as(U.E, `insert into posts(company_id,body) values ($1,'x')`, [X])).error);
check('empresa conectada ve la publicación', (await as(U.D, `select * from posts where id=$1`, [post])).rows.length === 1);
check('ajeno no ve publicación de empresa oculta', (await as(U.C, `select * from posts where id=$1`, [post])).rows.length === 0);
await as(U.A, `update company_profiles set visible=true where company_id=$1`, [X]);
check('al hacerse visible, la red la ve', (await as(U.C, `select * from posts where id=$1`, [post])).rows.length === 1);
check('ajeno no puede ocultar publicación', !!(await as(U.C, `update posts set hidden=true where id=$1`, [post])).error);
await as(U.D, `insert into post_reactions(post_id,kind) values ($1,'apoyo')`, [post]);
await as(U.D, `insert into post_comments(post_id,body) values ($1,'Te paso un contacto')`, [post]);
check('puntos: ayudar +3 y recibir apoyo +2', (await sup(`select points from profiles where id=$1`, [U.D]))[0].points === 15 + 3 && (await sup(`select points from profiles where id=$1`, [U.B]))[0].points === 10 + 5 + 2);
for (let i = 0; i < 5; i++) await as(U.B, `insert into posts(company_id,body) values ($1,'spam')`, [X]);
check('tope diario: publicar da puntos máx 3 veces', (await sup(`select count(*)::int n from activity where user_id=$1 and action='publicar'`, [U.B]))[0].n === 3);

// Tareas
const task = (await as(U.B, `insert into tasks(company_id,title,assignee) values ($1,'Contar inventario',$2) returning id`, [X, U.E])).rows?.[0]?.id;
check('editor crea tarea para un compañero', !!task);
check('no se asigna tarea a un ajeno', !!(await as(U.B, `insert into tasks(company_id,title,assignee) values ($1,'x',$2)`, [X, U.C])).error);
check('responsable lector cambia el estado', (await as(U.E, `update tasks set status='hecha' where id=$1 returning done_at`, [task])).rows?.[0]?.done_at != null);
check('responsable lector no reescribe la tarea', !!(await as(U.E, `update tasks set title='otra' where id=$1`, [task])).error);
check('ajeno no ve tareas', (await as(U.C, `select * from tasks`)).rows.length === 0);

// Archivos (storage)
check('miembro sube archivo de empresa', !(await as(U.B, `insert into storage.objects(bucket_id,name) values ('archivos',$1)`, ['empresa/' + X + '/1-ventas.xlsx'])).error);
check('lector no sube a la biblioteca', !!(await as(U.E, `insert into storage.objects(bucket_id,name) values ('archivos',$1)`, ['empresa/' + X + '/2.xlsx'])).error);
check('ajeno no sube archivo', !!(await as(U.C, `insert into storage.objects(bucket_id,name) values ('archivos',$1)`, ['empresa/' + X + '/3.xlsx'])).error);
check('ajeno no ve archivo', (await as(U.C, `select * from storage.objects`)).rows.length === 0);
check('ruta con id falso no rompe ni pasa', !!(await as(U.C, `insert into storage.objects(bucket_id,name) values ('archivos','empresa/xx/1.txt')`)).error);
check('adjunto en chat entre empresas', !(await as(U.D, `insert into storage.objects(bucket_id,name) values ('archivos',$1)`, ['chat/' + dm + '/a.pdf'])).error);
check('metadatos: ruta debe coincidir con empresa', !!(await as(U.B, `insert into files(company_id,path,name,size) values ($1,$2,'x',1)`, [X, 'empresa/' + Y + '/x'])).error);
check('metadatos válidos se guardan', !(await as(U.B, `insert into files(company_id,path,name,size,kind) values ($1,$2,'ventas.xlsx',100,'excel')`, [X, 'empresa/' + X + '/1-ventas.xlsx'])).error);

// Admin
check('no-admin no ve estadísticas', !!(await as(U.A, `select admin_stats()`)).error);
await sup(`update profiles set is_admin=true where id=$1`, [U.C]);
check('admin ve estadísticas', !!(await as(U.C, `select admin_stats() s`)).rows?.[0]?.s?.personas);
check('admin oculta publicación', !(await as(U.C, `select admin_hide_post($1,true)`, [post])).error && (await as(U.D, `select * from posts where id=$1`, [post])).rows.length === 0);
check('bono de perfil solo con perfil completo', (await as(U.A, `select claim_profile_bonus() b`)).rows[0].b === false);
await as(U.A, `update profiles set cargo='Gerente', bio='Tienda', avatar='{"skin":1}' where id=$1`, [U.A]);
check('bono de perfil una sola vez', (await as(U.A, `select claim_profile_bonus() b`)).rows[0].b === true && (await as(U.A, `select claim_profile_bonus() b`)).rows[0].b === false);
check('anon no lee nada', !!(await (async () => { await db.exec('set role anon'); try { await db.query('select * from profiles'); return null; } catch (e) { return e.message; } finally { await db.exec('reset role'); } })()));

console.log(ok.length + ' pruebas OK');
if (bad.length) { console.log('FALLAN:\n - ' + bad.join('\n - ')); process.exit(1); }
