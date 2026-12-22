-- Correo y teléfono de los huéspedes: cifrados, y solo con su permiso. La clave se genera
-- aquí mismo y vive en el Vault de Supabase; no está en el código ni en las tablas.

create extension if not exists pgcrypto with schema extensions;

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'clave_contactos');

create function public.guardar_huesped(
  p_id uuid, p_nombre text, p_origen text, p_correo text, p_telefono text,
  p_consentimiento boolean, p_nota text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  clave text;
  correo text := nullif(btrim(p_correo), '');
  telefono text := nullif(btrim(p_telefono), '');
  guardado uuid;
begin
  if not public.es_admin() then
    raise exception 'Tu cuenta no tiene permiso para esto.' using errcode = '42501';
  end if;
  if not p_consentimiento and (correo is not null or telefono is not null) then
    raise exception 'Para guardar el contacto hace falta el permiso del huésped.';
  end if;

  select decrypted_secret into strict clave
  from vault.decrypted_secrets where name = 'clave_contactos';

  insert into public.huespedes as h (
    id, nombre, origen, correo_cifrado, telefono_cifrado, consentimiento, consentimiento_at, nota
  ) values (
    coalesce(p_id, gen_random_uuid()), btrim(p_nombre), p_origen,
    extensions.pgp_sym_encrypt(correo, clave), extensions.pgp_sym_encrypt(telefono, clave),
    p_consentimiento, case when p_consentimiento then now() end, btrim(p_nota)
  )
  on conflict (id) do update set
    nombre = excluded.nombre,
    origen = excluded.origen,
    correo_cifrado = excluded.correo_cifrado,
    telefono_cifrado = excluded.telefono_cifrado,
    consentimiento = excluded.consentimiento,
    -- Se conserva la fecha en que dio el permiso.
    consentimiento_at = case
      when excluded.consentimiento then coalesce(h.consentimiento_at, now()) end,
    nota = excluded.nota
  returning h.id into guardado;
  return guardado;
end;
$$;

create function public.listar_huespedes() returns table (
  id uuid, nombre text, origen text, correo text, telefono text,
  consentimiento boolean, nota text
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  clave text;
begin
  if not public.es_admin() then
    return;
  end if;
  select decrypted_secret into strict clave
  from vault.decrypted_secrets v where v.name = 'clave_contactos';
  return query
    select h.id, h.nombre, h.origen,
      extensions.pgp_sym_decrypt(h.correo_cifrado, clave),
      extensions.pgp_sym_decrypt(h.telefono_cifrado, clave),
      h.consentimiento, h.nota
    from public.huespedes h;
end;
$$;

revoke execute on function public.guardar_huesped, public.listar_huespedes from public, anon;
grant execute on function public.guardar_huesped, public.listar_huespedes to authenticated;
