-- Quién puede qué. Administración ve todo; limpieza solo las limpiezas que tiene asignadas,
-- sin precios, sin huéspedes y sin gastos.

create function public.es_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles where id = (select auth.uid()) and rol = 'admin'
  );
$$;

-- Cada cuenta nueva recibe su perfil. La primera queda como administración.
create function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, rol)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'nombre'), ''),
      split_part(new.email, '@', 1)
    ),
    case
      when exists (select 1 from public.perfiles where rol = 'admin') then 'limpieza'
      else 'admin'
    end
  );
  return new;
end;
$$;

create trigger al_crear_cuenta after insert on auth.users
  for each row execute function public.crear_perfil();

create function public.cuidar_ultimo_admin() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.rol = 'admin' and new.rol <> 'admin'
     and not exists (select 1 from public.perfiles where rol = 'admin' and id <> old.id) then
    raise exception 'Debe quedar al menos una persona en administración.';
  end if;
  return new;
end;
$$;

create trigger antes_de_cambiar_rol before update of rol on public.perfiles
  for each row execute function public.cuidar_ultimo_admin();

alter table public.propiedades enable row level security;
alter table public.perfiles enable row level security;
alter table public.huespedes enable row level security;
alter table public.reservas enable row level security;
alter table public.gastos enable row level security;
alter table public.plantilla_pasos enable row level security;
alter table public.limpiezas enable row level security;
alter table public.limpieza_pasos enable row level security;

create policy administracion on public.propiedades for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy administracion on public.huespedes for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy administracion on public.reservas for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy administracion on public.gastos for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy administracion on public.plantilla_pasos for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy ver_perfil on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or (select public.es_admin()));
create policy cambiar_perfil on public.perfiles for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy limpieza_propia on public.limpiezas for all to authenticated
  using (asignada_a = (select auth.uid()) or (select public.es_admin()))
  with check (asignada_a = (select auth.uid()) or (select public.es_admin()));

-- La subconsulta pasa por la política anterior: quien no ve la limpieza no ve sus pasos.
create policy pasos_de_limpieza_propia on public.limpieza_pasos for all to authenticated
  using (exists (select 1 from public.limpiezas l where l.id = limpieza_id))
  with check (exists (select 1 from public.limpiezas l where l.id = limpieza_id));

-- Se empieza de cero: solo queda permitido lo que se nombra, y a veces solo unas columnas.
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update on public.propiedades to authenticated;
grant select, insert, update, delete on public.reservas, public.gastos, public.plantilla_pasos
  to authenticated;
grant select, update (nombre, rol) on public.perfiles to authenticated;
grant select (id, nombre, origen, consentimiento, nota), delete on public.huespedes
  to authenticated;
grant select, update (estado, novedad, asignada_a, evidencia_inicial, evidencia_final)
  on public.limpiezas to authenticated;
grant select, update (hecho) on public.limpieza_pasos to authenticated;
