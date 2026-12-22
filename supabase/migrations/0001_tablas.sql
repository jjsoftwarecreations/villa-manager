-- Tablas. Las reglas que no dependen de quién entra viven aquí, como restricciones.

create extension if not exists btree_gist with schema extensions;

create table public.propiedades (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (btrim(nombre) <> ''),
  direccion text not null default '',
  activa boolean not null default true,
  comision_pct numeric(5, 2) not null default 15 check (comision_pct between 0 and 100),
  precio_noche numeric(10, 2) check (precio_noche >= 0)
);

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null check (btrim(nombre) <> ''),
  rol text not null default 'limpieza' check (rol in ('admin', 'limpieza'))
);

create table public.huespedes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (btrim(nombre) <> ''),
  origen text not null default 'airbnb',
  correo_cifrado bytea,
  telefono_cifrado bytea,
  consentimiento boolean not null default false,
  consentimiento_at timestamptz,
  nota text not null default '',
  -- Sin permiso del huésped no se guarda ningún contacto.
  constraint contacto_con_consentimiento
    check (consentimiento or (correo_cifrado is null and telefono_cifrado is null))
);

create table public.reservas (
  id uuid primary key default gen_random_uuid(),
  propiedad_id uuid not null references public.propiedades (id),
  huesped_id uuid not null references public.huespedes (id),
  llegada date not null,
  salida date not null,
  personas int not null default 1 check (personas > 0),
  canal text not null check (canal in ('airbnb', 'directa')),
  precio_cliente numeric(10, 2) not null check (precio_cliente >= 0),
  comision numeric(10, 2) not null default 0,
  ganancia numeric(10, 2) generated always as (precio_cliente - comision) stored,
  costo_limpieza numeric(10, 2) not null default 0 check (costo_limpieza >= 0),
  estado text not null default 'confirmada'
    check (estado in ('confirmada', 'completada', 'cancelada')),
  nota text not null default '',
  constraint reservas_fechas check (salida > llegada),
  constraint reservas_comision check (comision between 0 and precio_cliente),
  -- Dos reservas de la misma casa no pueden cruzarse. El día de salida queda libre
  -- para que llegue otra persona, y las canceladas no ocupan.
  constraint reservas_sin_cruces exclude using gist (
    propiedad_id with =,
    daterange(llegada, salida) with &&
  ) where (estado <> 'cancelada')
);

create table public.gastos (
  id uuid primary key default gen_random_uuid(),
  propiedad_id uuid not null references public.propiedades (id),
  categoria text not null check (btrim(categoria) <> ''),
  monto numeric(10, 2) not null check (monto > 0),
  fecha date not null,
  nota text not null default ''
);

create table public.plantilla_pasos (
  id uuid primary key default gen_random_uuid(),
  propiedad_id uuid not null references public.propiedades (id) on delete cascade,
  orden int not null,
  zona text not null check (btrim(zona) <> ''),
  descripcion text not null check (btrim(descripcion) <> '')
);

create table public.limpiezas (
  id uuid primary key default gen_random_uuid(),
  propiedad_id uuid not null references public.propiedades (id),
  asignada_a uuid not null references public.perfiles (id),
  estado text not null default 'abierta' check (estado in ('abierta', 'en_curso', 'cerrada')),
  evidencia_inicial text,
  evidencia_final text,
  novedad text not null default '',
  creada_at timestamptz not null default now(),
  cerrada_at timestamptz
);

-- Copia de la plantilla al crear la limpieza: cambiarla después no altera las anteriores.
create table public.limpieza_pasos (
  id uuid primary key default gen_random_uuid(),
  limpieza_id uuid not null references public.limpiezas (id) on delete cascade,
  orden int not null,
  zona text not null,
  descripcion text not null,
  hecho boolean not null default false,
  hecho_at timestamptz,
  hecho_por uuid references public.perfiles (id)
);

create index on public.reservas (propiedad_id, llegada);
create index on public.reservas (huesped_id);
create index on public.gastos (propiedad_id, fecha);
create index on public.plantilla_pasos (propiedad_id, orden);
create index on public.limpiezas (asignada_a);
create index on public.limpiezas (propiedad_id);
create index on public.limpieza_pasos (limpieza_id, orden);
