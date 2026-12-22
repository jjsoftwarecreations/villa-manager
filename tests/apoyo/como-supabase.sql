-- Lo mínimo de Supabase que usan las migraciones, para probarlas en un Postgres corriente.
create role anon nologin;
create role authenticated nologin;
create schema extensions;
create schema auth;
create schema vault;
create schema storage;
grant usage on schema extensions, auth, storage to anon, authenticated;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb
);
create function auth.uid() returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;

create table vault.secretos (name text primary key, decrypted_secret text not null);
create view vault.decrypted_secrets as select * from vault.secretos;
create function vault.create_secret(secreto text, nombre text) returns void language sql
as $$ insert into vault.secretos values (nombre, secreto) $$;

create table storage.buckets (
  id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (bucket_id text references storage.buckets, name text);
alter table storage.objects enable row level security;
grant select, insert on storage.objects to authenticated;

create publication supabase_realtime;
