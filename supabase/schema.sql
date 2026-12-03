-- Ejecutar en el SQL Editor del proyecto. La transacción permite repetir la instalación.
begin;
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text, created_at timestamptz not null default now()
);
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  info jsonb not null, data jsonb not null default '{}' check (pg_column_size(data) < 5000000),
  version int not null default 1, updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table if not exists public.company_members (
  company_id uuid references public.companies on delete cascade,
  user_id uuid references auth.users on delete cascade,
  role text not null check (role in ('owner','editor','lector')),
  primary key(company_id,user_id)
);
create index if not exists company_members_user_idx on public.company_members(user_id);
create table if not exists public.sector_profiles (
  id text primary key, data jsonb not null, updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.sector_profiles enable row level security;

create or replace function public.create_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id,name) values(new.id,new.raw_user_meta_data->>'name') on conflict do nothing;
  return new;
end $$;
drop trigger if exists panorama_profile on auth.users;
create trigger panorama_profile after insert on auth.users for each row execute function public.create_profile();
insert into public.profiles(id,name) select id,raw_user_meta_data->>'name' from auth.users on conflict do nothing;

create or replace function public.create_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.company_members values(new.id,new.owner,'owner');
  return new;
end $$;
drop trigger if exists panorama_owner on public.companies;
create trigger panorama_owner after insert on public.companies for each row execute function public.create_owner();

-- La consulta interna no vuelve a activar las políticas de miembros.
create or replace function public.is_member(company uuid, roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select from public.company_members m where m.company_id=$1 and m.user_id=auth.uid() and m.role=any($2))
$$;
drop policy if exists profile_read on public.profiles;
create policy profile_read on public.profiles for select to authenticated using(id=auth.uid());
drop policy if exists sector_read on public.sector_profiles;
create policy sector_read on public.sector_profiles for select to authenticated using(true);
drop policy if exists co_read on public.companies;
-- owner=auth.uid() permite el insert ... returning antes de que el trigger agregue al miembro.
create policy co_read on public.companies for select to authenticated using(owner=auth.uid() or public.is_member(id,array['owner','editor','lector']));
drop policy if exists co_insert on public.companies;
create policy co_insert on public.companies for insert to authenticated with check(owner=auth.uid());
drop policy if exists co_update on public.companies;
create policy co_update on public.companies for update to authenticated using(public.is_member(id,array['owner','editor']));
drop policy if exists co_delete on public.companies;
create policy co_delete on public.companies for delete to authenticated using(owner=auth.uid());
drop policy if exists member_read on public.company_members;
create policy member_read on public.company_members for select to authenticated using(user_id=auth.uid() or public.is_member(company_id,array['owner']));
-- El propietario puede administrar colaboradores sin transferir ni borrar la propiedad.
drop policy if exists member_manage on public.company_members;
create policy member_manage on public.company_members for all to authenticated
  using(role <> 'owner' and public.is_member(company_id,array['owner']))
  with check(role in ('editor','lector') and public.is_member(company_id,array['owner']));

-- Cada escritura incrementa la versión, incluso una actualización directa permitida por RLS.
create or replace function public.bump_version() returns trigger language plpgsql as $$
begin new.version=old.version+1; new.updated_at=now(); return new; end $$;
drop trigger if exists panorama_version on public.companies;
create trigger panorama_version before update on public.companies for each row execute function public.bump_version();
create or replace function public.save_company(p_id uuid,p_info jsonb,p_data jsonb,p_version int)
returns int language plpgsql security invoker set search_path = public as $$
declare v int;
begin
  if not public.is_member(p_id,array['owner','editor']) then raise exception 'sin permiso'; end if;
  update public.companies set info=p_info,data=p_data where id=p_id and version=p_version returning version into v;
  if not found then raise exception 'conflicto'; end if;
  return v;
end $$;

-- El correo se consulta en Auth y no se publica un directorio de usuarios.
create or replace function public.add_member(company uuid,email text,role text) returns void
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if not public.is_member($1,array['owner']) or $3 is null or $3 not in ('editor','lector') then raise exception 'sin permiso'; end if;
  select p.id into target from public.profiles p join auth.users u on p.id=u.id
    where lower(u.email)=lower(trim($2)) and u.email_confirmed_at is not null;
  if target is null then raise exception 'cuenta no confirmada'; end if;
  if target=auth.uid() then raise exception 'es propietario'; end if;
  insert into public.company_members values($1,target,$3)
    on conflict(company_id,user_id) do update set role=excluded.role;
end $$;

-- Permisos explícitos para proyectos con o sin concesiones automáticas de la API.
revoke all on public.profiles,public.companies,public.company_members,public.sector_profiles from public,anon,authenticated;
grant select on public.profiles,public.sector_profiles to authenticated;
grant select,delete,insert(id,owner,info,data),update(info,data) on public.companies to authenticated;
grant select,insert,delete,update(role) on public.company_members to authenticated;
grant all on public.sector_profiles to service_role;
revoke all on function public.create_profile(),public.create_owner(),public.bump_version(),public.is_member(uuid,text[]),public.save_company(uuid,jsonb,jsonb,int),public.add_member(uuid,text,text) from public,anon;
grant execute on function public.is_member(uuid,text[]),public.save_company(uuid,jsonb,jsonb,int),public.add_member(uuid,text,text) to authenticated;
commit;
