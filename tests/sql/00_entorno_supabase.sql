-- ==========================================================
-- Entorno mínimo que imita Supabase en un PostgreSQL normal,
-- para correr los scripts sql/01..09 en la integración continua.
--   · roles anon / authenticated
--   · auth.users y auth.uid() (lee el "JWT" de request.jwt.claim.sub)
--   · esquemas cron, storage y la publicación supabase_realtime
--   · los 4 usuarios de prueba (como si se crearan en Authentication)
-- ==========================================================
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb default '{}'
);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;

-- pg_cron (simulado)
create schema if not exists cron;
create table if not exists cron.job (jobid bigserial primary key, jobname text, schedule text, command text);
create or replace function cron.schedule(n text, s text, c text) returns bigint language sql as $$
  insert into cron.job (jobname, schedule, command) values (n, s, c) returning jobid
$$;
create or replace function cron.unschedule(j bigint) returns boolean language sql as $$
  delete from cron.job where jobid = j returning true
$$;

-- Storage (simulado)
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated;
grant all on storage.objects to authenticated;

-- Realtime
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;

-- Usuarios de prueba (en Supabase se crean en Authentication → Users)
insert into auth.users (email) values
  ('cliente@gabruso.pe'), ('operador@gabruso.pe'), ('operador2@gabruso.pe'), ('admin@gabruso.pe');
