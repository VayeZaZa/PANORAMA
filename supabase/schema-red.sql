-- PANORAMA 2.0 · Red de empresas: equipos, invitaciones, perfiles, conexiones, muro, chat,
-- archivos, tareas, puntos y administración.
-- Ejecutar DESPUÉS de schema.sql en el SQL Editor. Se puede repetir sin perder datos.
-- Principio: todo con RLS. Las acciones sensibles pasan por funciones que validan el rol.
begin;

------------------------------------------------------------------------------
-- 0. Utilidades
------------------------------------------------------------------------------
create or replace function public.try_uuid(t text) returns uuid
language sql immutable as $$
  select case when t ~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then t::uuid end
$$;

------------------------------------------------------------------------------
-- 1. Roles de equipo: owner (dueño), admin, editor, lector + cargo libre
------------------------------------------------------------------------------
alter table public.company_members drop constraint if exists company_members_role_check;
alter table public.company_members add constraint company_members_role_check
  check (role in ('owner','admin','editor','lector'));
alter table public.company_members add column if not exists cargo text check (char_length(cargo) <= 60);
alter table public.company_members add column if not exists joined_at timestamptz not null default now();

-- Los compañeros de una empresa se ven entre sí.
drop policy if exists member_read on public.company_members;
create policy member_read on public.company_members for select to authenticated
  using (user_id = auth.uid() or public.is_member(company_id, array['owner','admin','editor','lector']));
-- Dueño: gestiona admins, editores y lectores. Admin: gestiona editores y lectores.
drop policy if exists member_manage on public.company_members;
drop policy if exists member_update on public.company_members;
create policy member_update on public.company_members for update to authenticated
  using (role <> 'owner' and (public.is_member(company_id, array['owner'])
         or (role in ('editor','lector') and public.is_member(company_id, array['admin']))))
  with check (role <> 'owner' and (public.is_member(company_id, array['owner'])
         or (role in ('editor','lector') and public.is_member(company_id, array['admin']))));
drop policy if exists member_delete on public.company_members;
create policy member_delete on public.company_members for delete to authenticated
  using (role <> 'owner' and (user_id = auth.uid()                       -- salir del equipo
         or public.is_member(company_id, array['owner'])
         or (role in ('editor','lector') and public.is_member(company_id, array['admin']))));
revoke insert on public.company_members from authenticated;            -- solo por invitación o trigger
grant update (role, cargo) on public.company_members to authenticated;

-- Las políticas de la empresa reconocen al admin.
drop policy if exists co_update on public.companies;
create policy co_update on public.companies for update to authenticated
  using (public.is_member(id, array['owner','admin','editor']));
create or replace function public.save_company(p_id uuid,p_info jsonb,p_data jsonb,p_version int)
returns int language plpgsql security invoker set search_path = public as $$
declare v int;
begin
  if not public.is_member(p_id,array['owner','admin','editor']) then raise exception 'sin permiso'; end if;
  update public.companies set info=p_info,data=p_data where id=p_id and version=p_version returning version into v;
  if not found then raise exception 'conflicto'; end if;
  return v;
end $$;
create or replace function public.add_member(company uuid,email text,role text) returns void
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if $3 is null or $3 not in ('admin','editor','lector')
     or not (public.is_member($1,array['owner']) or ($3 <> 'admin' and public.is_member($1,array['admin'])))
  then raise exception 'sin permiso'; end if;
  select p.id into target from public.profiles p join auth.users u on p.id=u.id
    where lower(u.email)=lower(trim($2)) and u.email_confirmed_at is not null;
  if target is null then raise exception 'cuenta no confirmada'; end if;
  if exists (select 1 from public.company_members m where m.company_id=$1 and m.user_id=target and m.role='owner')
  then raise exception 'es propietario'; end if;
  insert into public.company_members(company_id,user_id,role) values($1,target,$3)
    on conflict(company_id,user_id) do update set role=excluded.role;
end $$;

------------------------------------------------------------------------------
-- 2. Perfiles de persona (visibles para usuarios autenticados; sin correo)
------------------------------------------------------------------------------
alter table public.profiles add column if not exists avatar jsonb;
alter table public.profiles add column if not exists cargo text check (char_length(cargo) <= 60);
alter table public.profiles add column if not exists bio text check (char_length(bio) <= 300);
alter table public.profiles add column if not exists city text check (char_length(city) <= 60);
alter table public.profiles add column if not exists skills text[] not null default '{}' check (cardinality(skills) <= 12);
alter table public.profiles add column if not exists points int not null default 0;
alter table public.profiles add column if not exists is_admin boolean not null default false;  -- admin de la plataforma: solo por SQL
alter table public.profiles add column if not exists bonus_claimed boolean not null default false;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();
drop policy if exists profile_read on public.profiles;
create policy profile_read on public.profiles for select to authenticated using (true);
drop policy if exists profile_update on public.profiles;
create policy profile_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
grant update (name, avatar, cargo, bio, city, skills) on public.profiles to authenticated;

create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

------------------------------------------------------------------------------
-- 3. Perfil público de empresa (para el directorio de la red; oculto por defecto)
------------------------------------------------------------------------------
create table if not exists public.company_profiles (
  company_id uuid primary key references public.companies on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  sector text, city text,
  description text check (char_length(description) <= 600),
  logo text check (char_length(logo) <= 200000),
  looking_for text[] not null default '{}' check (cardinality(looking_for) <= 10),
  offers text[] not null default '{}' check (cardinality(offers) <= 10),
  visible boolean not null default false,
  points int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.company_profiles enable row level security;
drop policy if exists cp_read on public.company_profiles;
create policy cp_read on public.company_profiles for select to authenticated
  using (visible or public.is_member(company_id, array['owner','admin','editor','lector']));
drop policy if exists cp_update on public.company_profiles;
create policy cp_update on public.company_profiles for update to authenticated
  using (public.is_member(company_id, array['owner','admin']))
  with check (public.is_member(company_id, array['owner','admin']));
revoke all on public.company_profiles from anon, authenticated;  -- Supabase concede todo por defecto
grant select on public.company_profiles to authenticated;
grant update (name, sector, city, description, logo, looking_for, offers, visible) on public.company_profiles to authenticated;

------------------------------------------------------------------------------
-- 4. Invitaciones por código
------------------------------------------------------------------------------
create table if not exists public.company_invites (
  code text primary key,
  company_id uuid not null references public.companies on delete cascade,
  role text not null check (role in ('admin','editor','lector')),
  cargo text check (char_length(cargo) <= 60),
  created_by uuid not null default auth.uid() references auth.users on delete cascade,
  expires_at timestamptz not null,
  max_uses int not null default 10 check (max_uses between 1 and 100),
  uses int not null default 0,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.company_invites enable row level security;
drop policy if exists inv_read on public.company_invites;
create policy inv_read on public.company_invites for select to authenticated
  using (public.is_member(company_id, array['owner','admin']));
drop policy if exists inv_revoke on public.company_invites;
create policy inv_revoke on public.company_invites for update to authenticated
  using (public.is_member(company_id, array['owner','admin']))
  with check (public.is_member(company_id, array['owner','admin']));
revoke all on public.company_invites from anon, authenticated;  -- Supabase concede todo por defecto
grant select on public.company_invites to authenticated;
grant update (revoked) on public.company_invites to authenticated;

-- Crea un código tipo K7QM-2XPA (sin letras confusas: 0/O, 1/I/L).
create or replace function public.create_invite(p_company uuid, p_role text, p_days int default 7, p_max_uses int default 10, p_cargo text default null)
returns text language plpgsql security definer set search_path = public as $$
declare alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  if p_role not in ('admin','editor','lector')
     or not (public.is_member(p_company, array['owner']) or (p_role <> 'admin' and public.is_member(p_company, array['admin'])))
  then raise exception 'sin permiso'; end if;
  loop
    c := '';
    for i in 1..8 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
      if i = 4 then c := c || '-'; end if;
    end loop;
    exit when not exists (select 1 from public.company_invites where code = c);
  end loop;
  insert into public.company_invites(code, company_id, role, cargo, expires_at, max_uses)
  values (c, p_company, p_role, nullif(trim(p_cargo), ''), now() + make_interval(days => least(greatest(coalesce(p_days, 7), 1), 30)),
          least(greatest(coalesce(p_max_uses, 10), 1), 100));
  return c;
end $$;

------------------------------------------------------------------------------
-- 5. Puntos (juego serio): solo los otorga el servidor, con tope diario
------------------------------------------------------------------------------
create table if not exists public.activity (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  company_id uuid references public.companies on delete cascade,
  action text not null, points int not null, created_at timestamptz not null default now()
);
create index if not exists activity_user_idx on public.activity(user_id, action, created_at);
alter table public.activity enable row level security;
drop policy if exists act_read on public.activity;
create policy act_read on public.activity for select to authenticated
  using (user_id = auth.uid() or (company_id is not null and public.is_member(company_id, array['owner','admin','editor','lector'])));
revoke all on public.activity from anon, authenticated;  -- Supabase concede todo por defecto
grant select on public.activity to authenticated;

create or replace function public.award(p_user uuid, p_company uuid, p_action text, p_points int, p_daily_cap int default 1000)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  if (select count(*) from public.activity where user_id = p_user and action = p_action
      and created_at > now() - interval '1 day') >= p_daily_cap then return; end if;
  insert into public.activity(user_id, company_id, action, points) values (p_user, p_company, p_action, p_points);
  update public.profiles set points = points + p_points where id = p_user;
  if p_company is not null then update public.company_profiles set points = points + p_points where company_id = p_company; end if;
end $$;

-- Unirse con código: valida y suma puntos a quien invitó y a quien llega.
create or replace function public.join_with_code(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv public.company_invites; norm text := upper(regexp_replace(coalesce(p_code,''), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then raise exception 'sin sesion'; end if;
  if length(norm) <> 8 then raise exception 'codigo invalido'; end if;
  select * into inv from public.company_invites where code = substr(norm,1,4) || '-' || substr(norm,5,4) for update;
  if not found or inv.revoked or inv.expires_at < now() or inv.uses >= inv.max_uses then raise exception 'codigo invalido'; end if;
  if exists (select 1 from public.company_members where company_id = inv.company_id and user_id = auth.uid()) then
    return inv.company_id;
  end if;
  insert into public.company_members(company_id, user_id, role, cargo) values (inv.company_id, auth.uid(), inv.role, inv.cargo);
  update public.company_invites set uses = uses + 1 where code = inv.code;
  perform public.award(auth.uid(), inv.company_id, 'unirse_equipo', 10, 3);
  perform public.award(inv.created_by, inv.company_id, 'invitar', 20, 10);
  return inv.company_id;
end $$;

-- Bono único por completar el perfil (nombre, cargo, bio, avatar).
create or replace function public.claim_profile_bonus() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.profiles where id = auth.uid() and not bonus_claimed
             and coalesce(name,'') <> '' and coalesce(cargo,'') <> '' and coalesce(bio,'') <> '' and avatar is not null) then
    update public.profiles set bonus_claimed = true where id = auth.uid();
    perform public.award(auth.uid(), null, 'perfil_completo', 15);
    return true;
  end if;
  return false;
end $$;

------------------------------------------------------------------------------
-- 6. Conexiones entre empresas
------------------------------------------------------------------------------
create table if not exists public.company_connections (
  id uuid primary key default gen_random_uuid(),
  from_company uuid not null references public.companies on delete cascade,
  to_company uuid not null references public.companies on delete cascade,
  status text not null default 'pendiente' check (status in ('pendiente','aceptada','rechazada')),
  message text check (char_length(message) <= 300),
  requested_by uuid not null default auth.uid() references auth.users on delete cascade,
  responded_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(), responded_at timestamptz,
  check (from_company <> to_company)
);
create unique index if not exists connections_pair_idx on public.company_connections
  (least(from_company, to_company), greatest(from_company, to_company));
alter table public.company_connections enable row level security;

create or replace function public.connected(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.company_connections c where c.status = 'aceptada'
    and ((c.from_company = a and c.to_company = b) or (c.from_company = b and c.to_company = a)))
$$;
-- ¿Alguna empresa mía está conectada con (o es) esta empresa?
create or replace function public.near_company(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_member(c, array['owner','admin','editor','lector']) or exists (
    select 1 from public.company_members m where m.user_id = auth.uid() and public.connected(m.company_id, c))
$$;

drop policy if exists con_read on public.company_connections;
create policy con_read on public.company_connections for select to authenticated
  using (public.is_member(from_company, array['owner','admin','editor','lector'])
      or public.is_member(to_company, array['owner','admin','editor','lector']));
drop policy if exists con_insert on public.company_connections;
create policy con_insert on public.company_connections for insert to authenticated
  with check (status = 'pendiente' and requested_by = auth.uid()
    and public.is_member(from_company, array['owner','admin'])
    and exists (select 1 from public.company_profiles p where p.company_id = to_company and p.visible));
drop policy if exists con_respond on public.company_connections;
create policy con_respond on public.company_connections for update to authenticated
  using (status = 'pendiente' and public.is_member(to_company, array['owner','admin']))
  with check (status in ('aceptada','rechazada') and public.is_member(to_company, array['owner','admin']));
drop policy if exists con_delete on public.company_connections;
create policy con_delete on public.company_connections for delete to authenticated
  using (public.is_member(from_company, array['owner','admin']) or public.is_member(to_company, array['owner','admin']));
revoke all on public.company_connections from anon, authenticated;  -- Supabase concede todo por defecto
grant select, delete on public.company_connections to authenticated;
grant insert (from_company, to_company, message) on public.company_connections to authenticated;
grant update (status) on public.company_connections to authenticated;

------------------------------------------------------------------------------
-- 7. Conversaciones y mensajes (equipo, entre empresas, directos)
------------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('equipo','empresas','directo')),
  company_a uuid references public.companies on delete cascade,
  company_b uuid references public.companies on delete cascade,
  title text check (char_length(title) <= 60),
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check ((kind = 'equipo' and company_a is not null and company_b is null)
      or (kind = 'empresas' and company_a is not null and company_b is not null)
      or (kind = 'directo' and company_a is null and company_b is null))
);
create table if not exists public.conversation_participants (
  conversation_id uuid references public.conversations on delete cascade,
  user_id uuid references auth.users on delete cascade,
  primary key (conversation_id, user_id)
);
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;

create or replace function public.can_access_conv(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversations v where v.id = c and (
    (v.kind = 'equipo' and public.is_member(v.company_a, array['owner','admin','editor','lector']))
    or (v.kind = 'empresas' and public.connected(v.company_a, v.company_b)
        and (public.is_member(v.company_a, array['owner','admin','editor','lector'])
          or public.is_member(v.company_b, array['owner','admin','editor','lector'])))
    or (v.kind = 'directo' and exists (select 1 from public.conversation_participants p
        where p.conversation_id = v.id and p.user_id = auth.uid()))))
$$;

drop policy if exists conv_read on public.conversations;
create policy conv_read on public.conversations for select to authenticated using (
  (kind = 'equipo' and public.is_member(company_a, array['owner','admin','editor','lector']))
  or (kind = 'empresas' and public.connected(company_a, company_b)
      and (public.is_member(company_a, array['owner','admin','editor','lector']) or public.is_member(company_b, array['owner','admin','editor','lector'])))
  or (kind = 'directo' and exists (select 1 from public.conversation_participants p where p.conversation_id = conversations.id and p.user_id = auth.uid())));
drop policy if exists conv_insert on public.conversations;
create policy conv_insert on public.conversations for insert to authenticated
  with check (kind = 'equipo' and public.is_member(company_a, array['owner','admin']));
drop policy if exists conv_update on public.conversations;
create policy conv_update on public.conversations for update to authenticated
  using (kind = 'equipo' and public.is_member(company_a, array['owner','admin']));
drop policy if exists conv_delete on public.conversations;
create policy conv_delete on public.conversations for delete to authenticated
  using (kind = 'equipo' and public.is_member(company_a, array['owner','admin']));
drop policy if exists part_read on public.conversation_participants;
create policy part_read on public.conversation_participants for select to authenticated
  using (public.can_access_conv(conversation_id));
revoke all on public.conversations from anon, authenticated;  -- Supabase concede todo por defecto
grant select, delete on public.conversations to authenticated;
grant insert (kind, company_a, title) on public.conversations to authenticated;
grant update (title) on public.conversations to authenticated;
revoke all on public.conversation_participants from anon, authenticated;  -- Supabase concede todo por defecto
grant select on public.conversation_participants to authenticated;

-- Mensaje directo: solo entre personas que comparten empresa o cuyas empresas están conectadas.
create or replace function public.start_direct(p_other uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null or p_other is null or p_other = auth.uid() then raise exception 'sin permiso'; end if;
  if not exists (select 1 from public.company_members a join public.company_members b on b.user_id = p_other
                 where a.user_id = auth.uid() and (a.company_id = b.company_id or public.connected(a.company_id, b.company_id)))
  then raise exception 'sin permiso'; end if;
  select p1.conversation_id into cid from public.conversation_participants p1
    join public.conversation_participants p2 on p2.conversation_id = p1.conversation_id and p2.user_id = p_other
    join public.conversations v on v.id = p1.conversation_id and v.kind = 'directo'
    where p1.user_id = auth.uid() limit 1;
  if cid is null then
    insert into public.conversations(kind) values ('directo') returning id into cid;
    insert into public.conversation_participants values (cid, auth.uid()), (cid, p_other);
  end if;
  return cid;
end $$;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  body text check (char_length(body) <= 4000),
  file jsonb,          -- {path, name, size, mime}
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  check (coalesce(body, '') <> '' or file is not null)
);
create index if not exists messages_conv_idx on public.messages(conversation_id, created_at desc);
alter table public.messages enable row level security;
drop policy if exists msg_read on public.messages;
create policy msg_read on public.messages for select to authenticated using (public.can_access_conv(conversation_id));
drop policy if exists msg_insert on public.messages;
create policy msg_insert on public.messages for insert to authenticated
  with check (author = auth.uid() and public.can_access_conv(conversation_id));
drop policy if exists msg_update on public.messages;
create policy msg_update on public.messages for update to authenticated using (author = auth.uid()) with check (author = auth.uid());
drop policy if exists msg_delete on public.messages;
create policy msg_delete on public.messages for delete to authenticated using (author = auth.uid());
revoke all on public.messages from anon, authenticated;  -- Supabase concede todo por defecto
grant select, delete on public.messages to authenticated;
grant insert (conversation_id, body, file) on public.messages to authenticated;
grant update (body) on public.messages to authenticated;

-- Último leído por persona (para contar no leídos).
create table if not exists public.conversation_reads (
  conversation_id uuid references public.conversations on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
alter table public.conversation_reads enable row level security;
drop policy if exists reads_own on public.conversation_reads;
create policy reads_own on public.conversation_reads for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_access_conv(conversation_id));
revoke all on public.conversation_reads from anon, authenticated;  -- Supabase concede todo por defecto
grant select, insert, update, delete on public.conversation_reads to authenticated;

------------------------------------------------------------------------------
-- 8. Archivos compartidos (metadatos; el archivo vive en Storage, bucket 'archivos')
--    Rutas: empresa/<company_id>/<uuid>-<nombre>  ·  chat/<conversation_id>/<uuid>-<nombre>
------------------------------------------------------------------------------
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies on delete cascade,
  conversation_id uuid references public.conversations on delete cascade,
  path text not null unique,
  name text not null check (char_length(name) <= 160),
  size bigint not null check (size between 0 and 20971520),
  mime text,
  kind text not null default 'archivo' check (kind in ('archivo','informe','excel')),
  uploaded_by uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  check (company_id is not null or conversation_id is not null),
  check ((company_id is not null and path like 'empresa/' || company_id::text || '/%')
      or (conversation_id is not null and path like 'chat/' || conversation_id::text || '/%'))
);
alter table public.files enable row level security;
drop policy if exists files_read on public.files;
create policy files_read on public.files for select to authenticated using (
  (company_id is not null and public.is_member(company_id, array['owner','admin','editor','lector']))
  or (conversation_id is not null and public.can_access_conv(conversation_id)));
drop policy if exists files_insert on public.files;
create policy files_insert on public.files for insert to authenticated with check (uploaded_by = auth.uid() and (
  (company_id is not null and public.is_member(company_id, array['owner','admin','editor']))
  or (company_id is null and conversation_id is not null and public.can_access_conv(conversation_id))));
drop policy if exists files_delete on public.files;
create policy files_delete on public.files for delete to authenticated using (uploaded_by = auth.uid()
  or (company_id is not null and public.is_member(company_id, array['owner','admin'])));
revoke all on public.files from anon, authenticated;  -- Supabase concede todo por defecto
grant select, delete on public.files to authenticated;
grant insert (company_id, conversation_id, path, name, size, mime, kind) on public.files to authenticated;

------------------------------------------------------------------------------
-- 9. Muro de la red: publicaciones, comentarios y apoyos
------------------------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null default 'novedad' check (kind in ('novedad','pregunta','ofrezco','busco','logro')),
  body text not null check (char_length(body) between 1 and 2000),
  visibility text not null default 'red' check (visibility in ('red','conexiones')),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts(created_at desc);
alter table public.posts enable row level security;

create or replace function public.can_see_post(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.posts x where x.id = p and (
    public.is_platform_admin()
    or (not x.hidden and (public.near_company(x.company_id)
        or (x.visibility = 'red' and exists (select 1 from public.company_profiles cp where cp.company_id = x.company_id and cp.visible))))))
$$;
drop policy if exists posts_read on public.posts;
-- Condición sobre la fila (no por id) para que funcione insert … returning.
create policy posts_read on public.posts for select to authenticated using (
  public.is_platform_admin() or (not hidden and (public.near_company(company_id)
    or (visibility = 'red' and exists (select 1 from public.company_profiles cp where cp.company_id = posts.company_id and cp.visible)))));
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated
  with check (author = auth.uid() and public.is_member(company_id, array['owner','admin','editor']));
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated
  using (author = auth.uid() or public.is_member(company_id, array['owner','admin']) or public.is_platform_admin());
revoke all on public.posts from anon, authenticated;  -- Supabase concede todo por defecto
grant select, delete on public.posts to authenticated;
grant insert (company_id, kind, body, visibility) on public.posts to authenticated;

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.post_comments enable row level security;
drop policy if exists com_read on public.post_comments;
create policy com_read on public.post_comments for select to authenticated using (public.can_see_post(post_id));
drop policy if exists com_insert on public.post_comments;
create policy com_insert on public.post_comments for insert to authenticated
  with check (author = auth.uid() and public.can_see_post(post_id));
drop policy if exists com_delete on public.post_comments;
create policy com_delete on public.post_comments for delete to authenticated using (author = auth.uid() or public.is_platform_admin());
revoke all on public.post_comments from anon, authenticated;  -- Supabase concede todo por defecto
grant select, delete on public.post_comments to authenticated;
grant insert (post_id, body) on public.post_comments to authenticated;

create table if not exists public.post_reactions (
  post_id uuid references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('apoyo','util','idea')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, kind)
);
alter table public.post_reactions enable row level security;
drop policy if exists rx_read on public.post_reactions;
create policy rx_read on public.post_reactions for select to authenticated using (public.can_see_post(post_id));
drop policy if exists rx_insert on public.post_reactions;
create policy rx_insert on public.post_reactions for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_post(post_id));
drop policy if exists rx_delete on public.post_reactions;
create policy rx_delete on public.post_reactions for delete to authenticated using (user_id = auth.uid());
revoke all on public.post_reactions from anon, authenticated;  -- Supabase concede todo por defecto
grant select, delete on public.post_reactions to authenticated;
grant insert (post_id, kind) on public.post_reactions to authenticated;

------------------------------------------------------------------------------
-- 10. Tareas del equipo (procesos)
------------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  detail text check (char_length(detail) <= 1000),
  assignee uuid references auth.users on delete set null,
  status text not null default 'pendiente' check (status in ('pendiente','en_curso','hecha')),
  due date,
  created_by uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
alter table public.tasks enable row level security;
drop policy if exists task_read on public.tasks;
create policy task_read on public.tasks for select to authenticated
  using (public.is_member(company_id, array['owner','admin','editor','lector']));
drop policy if exists task_insert on public.tasks;
create policy task_insert on public.tasks for insert to authenticated
  with check (created_by = auth.uid() and public.is_member(company_id, array['owner','admin','editor'])
    and (assignee is null or exists (select 1 from public.company_members m where m.company_id = tasks.company_id and m.user_id = assignee)));
drop policy if exists task_update on public.tasks;
create policy task_update on public.tasks for update to authenticated
  using (public.is_member(company_id, array['owner','admin','editor']) or assignee = auth.uid())
  with check (public.is_member(company_id, array['owner','admin','editor']) or assignee = auth.uid());
drop policy if exists task_delete on public.tasks;
create policy task_delete on public.tasks for delete to authenticated
  using (created_by = auth.uid() or public.is_member(company_id, array['owner','admin']));
revoke all on public.tasks from anon, authenticated;  -- Supabase concede todo por defecto
grant select, delete on public.tasks to authenticated;
grant insert (company_id, title, detail, assignee, status, due) on public.tasks to authenticated;
grant update (title, detail, assignee, status, due) on public.tasks to authenticated;

------------------------------------------------------------------------------
-- 11. Reportes y administración de la plataforma
------------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  target_kind text not null check (target_kind in ('post','comentario','mensaje','empresa','persona')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 500),
  reporter uuid not null default auth.uid() references auth.users on delete cascade,
  status text not null default 'abierto' check (status in ('abierto','resuelto','descartado')),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
drop policy if exists rep_insert on public.reports;
create policy rep_insert on public.reports for insert to authenticated with check (reporter = auth.uid());
drop policy if exists rep_read on public.reports;
create policy rep_read on public.reports for select to authenticated using (reporter = auth.uid() or public.is_platform_admin());
drop policy if exists rep_update on public.reports;
create policy rep_update on public.reports for update to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
revoke all on public.reports from anon, authenticated;  -- Supabase concede todo por defecto
grant select on public.reports to authenticated;
grant insert (target_kind, target_id, reason) on public.reports to authenticated;
grant update (status) on public.reports to authenticated;

create or replace function public.admin_hide_post(p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'sin permiso'; end if;
  update public.posts set hidden = p_hidden where id = p_id;
end $$;
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'sin permiso'; end if;
  return jsonb_build_object(
    'personas', (select count(*) from public.profiles),
    'empresas', (select count(*) from public.companies),
    'empresas_en_red', (select count(*) from public.company_profiles where visible),
    'conexiones', (select count(*) from public.company_connections where status = 'aceptada'),
    'publicaciones_7d', (select count(*) from public.posts where created_at > now() - interval '7 days'),
    'mensajes_7d', (select count(*) from public.messages where created_at > now() - interval '7 days'),
    'reportes_abiertos', (select count(*) from public.reports where status = 'abierto'));
end $$;

------------------------------------------------------------------------------
-- 12. Triggers: perfil de empresa + canal general al crear empresa; chat al conectar; puntos
------------------------------------------------------------------------------
create or replace function public.company_bootstrap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.company_profiles(company_id, name, sector, city)
  values (new.id, left(coalesce(nullif(new.info->>'name', ''), 'Mi empresa'), 80), new.info->>'sector', new.info->>'city')
  on conflict do nothing;
  insert into public.conversations(kind, company_a, title, created_by) values ('equipo', new.id, 'General', new.owner);
  return new;
end $$;
drop trigger if exists panorama_company_bootstrap on public.companies;
create trigger panorama_company_bootstrap after insert on public.companies for each row execute function public.company_bootstrap();
-- Empresas que ya existían.
insert into public.company_profiles(company_id, name, sector, city)
  select id, left(coalesce(nullif(info->>'name', ''), 'Mi empresa'), 80), info->>'sector', info->>'city' from public.companies
  on conflict do nothing;
insert into public.conversations(kind, company_a, title, created_by)
  select 'equipo', c.id, 'General', c.owner from public.companies c
  where not exists (select 1 from public.conversations v where v.kind = 'equipo' and v.company_a = c.id);

create or replace function public.connection_events() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status <> old.status then
    new.responded_by := auth.uid(); new.responded_at := now();
  end if;
  return new;
end $$;
drop trigger if exists panorama_connection_respond on public.company_connections;
create trigger panorama_connection_respond before update on public.company_connections for each row execute function public.connection_events();

create or replace function public.connection_accepted() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'aceptada' and old.status <> 'aceptada' then
    if not exists (select 1 from public.conversations v where v.kind = 'empresas'
                   and ((v.company_a = new.from_company and v.company_b = new.to_company) or (v.company_a = new.to_company and v.company_b = new.from_company))) then
      insert into public.conversations(kind, company_a, company_b, created_by) values ('empresas', new.from_company, new.to_company, new.responded_by);
    end if;
    perform public.award(new.requested_by, new.from_company, 'conectar', 15, 10);
    perform public.award(new.responded_by, new.to_company, 'conectar', 15, 10);
  end if;
  return new;
end $$;
drop trigger if exists panorama_connection_accepted on public.company_connections;
create trigger panorama_connection_accepted after update on public.company_connections for each row execute function public.connection_accepted();

create or replace function public.message_events() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end $$;
drop trigger if exists panorama_message on public.messages;
create trigger panorama_message after insert on public.messages for each row execute function public.message_events();

create or replace function public.points_events() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  if tg_table_name = 'posts' then
    perform public.award(new.author, new.company_id, 'publicar', 5, 3);
  elsif tg_table_name = 'post_comments' then
    select author into a from public.posts where id = new.post_id;
    if a is distinct from new.author then perform public.award(new.author, null, 'ayudar', 3, 10); end if;
  elsif tg_table_name = 'post_reactions' then
    select author into a from public.posts where id = new.post_id;
    if a is distinct from new.user_id then perform public.award(a, null, 'recibir_apoyo', 2, 20); end if;
  elsif tg_table_name = 'files' then
    perform public.award(new.uploaded_by, new.company_id, 'compartir_archivo', 3, 5);
  end if;
  return new;
end $$;
drop trigger if exists panorama_points_posts on public.posts;
create trigger panorama_points_posts after insert on public.posts for each row execute function public.points_events();
drop trigger if exists panorama_points_comments on public.post_comments;
create trigger panorama_points_comments after insert on public.post_comments for each row execute function public.points_events();
drop trigger if exists panorama_points_reactions on public.post_reactions;
create trigger panorama_points_reactions after insert on public.post_reactions for each row execute function public.points_events();
drop trigger if exists panorama_points_files on public.files;
create trigger panorama_points_files after insert on public.files for each row execute function public.points_events();

create or replace function public.task_events() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Quien solo es responsable (lector) puede cambiar el estado, no reasignar ni reescribir la tarea.
  if not public.is_member(new.company_id, array['owner','admin','editor'])
     and (new.title is distinct from old.title or new.detail is distinct from old.detail
          or new.assignee is distinct from old.assignee or new.due is distinct from old.due) then
    raise exception 'sin permiso';
  end if;
  if new.status = 'hecha' and old.status <> 'hecha' then
    new.done_at := now();
    perform public.award(coalesce(new.assignee, auth.uid()), new.company_id, 'completar_tarea', 5, 10);
  elsif new.status <> 'hecha' then
    new.done_at := null;
  end if;
  return new;
end $$;
drop trigger if exists panorama_task on public.tasks;
create trigger panorama_task before update on public.tasks for each row execute function public.task_events();

------------------------------------------------------------------------------
-- 13. Storage: bucket privado 'archivos' (20 MB por archivo)
------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('archivos', 'archivos', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists panorama_files_read on storage.objects;
create policy panorama_files_read on storage.objects for select to authenticated using (
  bucket_id = 'archivos' and (
    ((storage.foldername(name))[1] = 'empresa' and public.is_member(public.try_uuid((storage.foldername(name))[2]), array['owner','admin','editor','lector']))
    or ((storage.foldername(name))[1] = 'chat' and public.can_access_conv(public.try_uuid((storage.foldername(name))[2])))));
drop policy if exists panorama_files_write on storage.objects;
create policy panorama_files_write on storage.objects for insert to authenticated with check (
  bucket_id = 'archivos' and (
    ((storage.foldername(name))[1] = 'empresa' and public.is_member(public.try_uuid((storage.foldername(name))[2]), array['owner','admin','editor']))
    or ((storage.foldername(name))[1] = 'chat' and public.can_access_conv(public.try_uuid((storage.foldername(name))[2])))));
drop policy if exists panorama_files_delete on storage.objects;
create policy panorama_files_delete on storage.objects for delete to authenticated using (
  bucket_id = 'archivos' and (owner = auth.uid()
    or ((storage.foldername(name))[1] = 'empresa' and public.is_member(public.try_uuid((storage.foldername(name))[2]), array['owner','admin']))));

------------------------------------------------------------------------------
-- 14. Tiempo real para chat, muro y tareas (RLS también aplica en Realtime)
------------------------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['messages','posts','tasks','company_connections'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

------------------------------------------------------------------------------
-- 15. Permisos de funciones
------------------------------------------------------------------------------
revoke all on function public.award(uuid,uuid,text,int,int), public.company_bootstrap(), public.connection_events(),
  public.connection_accepted(), public.message_events(), public.points_events(), public.task_events() from public, anon, authenticated;
revoke all on function public.create_invite(uuid,text,int,int,text), public.join_with_code(text), public.claim_profile_bonus(),
  public.start_direct(uuid), public.admin_hide_post(uuid,boolean), public.admin_stats(), public.is_platform_admin(),
  public.connected(uuid,uuid), public.near_company(uuid), public.can_access_conv(uuid), public.can_see_post(uuid), public.try_uuid(text) from public, anon;
grant execute on function public.create_invite(uuid,text,int,int,text), public.join_with_code(text), public.claim_profile_bonus(),
  public.start_direct(uuid), public.admin_hide_post(uuid,boolean), public.admin_stats(), public.is_platform_admin(),
  public.connected(uuid,uuid), public.near_company(uuid), public.can_access_conv(uuid), public.can_see_post(uuid), public.try_uuid(text) to authenticated;

commit;

-- Para nombrarte administrador de la plataforma (una sola vez, con tu correo):
-- update public.profiles set is_admin = true where id = (select id from auth.users where email = 'TU_CORREO');
