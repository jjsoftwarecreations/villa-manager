-- El recorrido de una limpieza. Los candados están en la base: tampoco se pueden saltar
-- llamando a la API sin pasar por la pantalla.

-- Cambia la zona horaria si tus alojamientos están en otra.
create function public.fecha_local(momento timestamptz) returns date
language sql stable set search_path = ''
as $$ select (momento at time zone 'America/Guayaquil')::date $$;

create function public.guardar_plantilla(p_propiedad uuid, p_pasos jsonb) returns void
language plpgsql set search_path = ''
as $$
begin
  delete from public.plantilla_pasos where propiedad_id = p_propiedad;
  insert into public.plantilla_pasos (propiedad_id, orden, zona, descripcion)
  select p_propiedad, n, btrim(paso ->> 'zona'), btrim(paso ->> 'descripcion')
  from jsonb_array_elements(p_pasos) with ordinality as lista (paso, n);
end;
$$;

create function public.crear_limpieza(p_propiedad uuid, p_asignada uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  nueva uuid;
begin
  if not public.es_admin() then
    raise exception 'Tu cuenta no tiene permiso para esto.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.plantilla_pasos where propiedad_id = p_propiedad) then
    raise exception 'Esta propiedad no tiene lista de limpieza. Créala primero.';
  end if;
  insert into public.limpiezas (propiedad_id, asignada_a)
  values (p_propiedad, p_asignada) returning id into nueva;
  insert into public.limpieza_pasos (limpieza_id, orden, zona, descripcion)
  select nueva, orden, zona, descripcion
  from public.plantilla_pasos where propiedad_id = p_propiedad;
  return nueva;
end;
$$;

-- Lo que se ve de una limpieza: el nombre y la dirección de la casa, y cuándo llega la
-- siguiente persona, pero no quién es ni cuánto paga.
create function public.listar_limpiezas() returns table (
  id uuid, propiedad text, direccion text, asignada_a uuid, asignada text, estado text,
  evidencia_inicial text, evidencia_final text, novedad text, creada_at timestamptz,
  cerrada_at timestamptz, proxima_llegada date, pasos bigint, hechos bigint
)
language sql stable security definer set search_path = ''
as $$
  select
    l.id, p.nombre, p.direccion, l.asignada_a, q.nombre, l.estado,
    l.evidencia_inicial, l.evidencia_final, l.novedad, l.creada_at, l.cerrada_at,
    (select min(r.llegada) from public.reservas r
      where r.propiedad_id = l.propiedad_id and r.estado <> 'cancelada'
        and r.llegada >= public.fecha_local(l.creada_at)),
    (select count(*) from public.limpieza_pasos s where s.limpieza_id = l.id),
    (select count(*) from public.limpieza_pasos s where s.limpieza_id = l.id and s.hecho)
  from public.limpiezas l
  join public.propiedades p on p.id = l.propiedad_id
  join public.perfiles q on q.id = l.asignada_a
  where public.es_admin() or l.asignada_a = (select auth.uid());
$$;

create function public.evidencia_subida(limpieza uuid, ruta text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select split_part(ruta, '/', 1) = limpieza::text and exists (
    select 1 from storage.objects where bucket_id = 'evidencias' and name = ruta
  );
$$;

create function public.revisar_limpieza() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.estado = 'cerrada' and not public.es_admin() then
    raise exception 'La limpieza ya está cerrada.';
  end if;
  if (new.evidencia_inicial is distinct from old.evidencia_inicial
      and not coalesce(public.evidencia_subida(new.id, new.evidencia_inicial), false))
     or (new.evidencia_final is distinct from old.evidencia_final
      and not coalesce(public.evidencia_subida(new.id, new.evidencia_final), false)) then
    raise exception 'La evidencia no está en el almacén.';
  end if;

  if new.estado = 'cerrada' then
    if old.estado <> 'cerrada' then
      if not public.es_admin() and exists (
        select 1 from public.limpieza_pasos where limpieza_id = new.id and not hecho
      ) then
        raise exception 'Faltan pasos por marcar.';
      end if;
      new.cerrada_at := now();
    end if;
  else
    new.cerrada_at := null;
    new.estado := case when new.evidencia_inicial is null then 'abierta' else 'en_curso' end;
  end if;
  return new;
end;
$$;

create trigger antes_de_cambiar before update on public.limpiezas
  for each row execute function public.revisar_limpieza();

create function public.revisar_paso() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  limpieza public.limpiezas;
begin
  select * into limpieza from public.limpiezas where id = new.limpieza_id;
  if limpieza.estado = 'cerrada' then
    raise exception 'La limpieza ya está cerrada.';
  end if;
  if limpieza.evidencia_inicial is null then
    raise exception 'Sube primero la evidencia inicial.';
  end if;
  new.hecho_at := case when new.hecho then now() end;
  new.hecho_por := case when new.hecho then auth.uid() end;
  return new;
end;
$$;

create trigger antes_de_marcar before update on public.limpieza_pasos
  for each row execute function public.revisar_paso();

-- Evidencias: fotos o videos privados, una carpeta por limpieza.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidencias', 'evidencias', false, 50 * 1024 * 1024, array['image/*', 'video/*']);

create function public.puede_usar_carpeta(carpeta text, para_subir boolean) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.limpiezas
    where id::text = carpeta
      and (public.es_admin() or asignada_a = (select auth.uid()))
      and (estado <> 'cerrada' or not para_subir)
  );
$$;

create policy ver_evidencias on storage.objects for select to authenticated
  using (bucket_id = 'evidencias' and public.puede_usar_carpeta(split_part(name, '/', 1), false));
create policy subir_evidencias on storage.objects for insert to authenticated
  with check (bucket_id = 'evidencias' and public.puede_usar_carpeta(split_part(name, '/', 1), true));

-- El avance llega en vivo a las demás pantallas abiertas.
alter publication supabase_realtime add table public.limpiezas, public.limpieza_pasos;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
