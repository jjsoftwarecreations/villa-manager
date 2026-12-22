// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

/*
 * Las migraciones, en un Postgres embebido: aquí se intenta lo que alguien haría llamando
 * a la API por su cuenta, sin pasar por la pantalla.
 */
let base: PGlite;
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

const ADMIN = '00000000-0000-0000-0000-00000000000a';
const LIMPIA = '00000000-0000-0000-0000-00000000000b';
const OTRA = '00000000-0000-0000-0000-00000000000c';
let casa: string;
let limpieza: string;

async function como<T extends Record<string, unknown>>(quien: string | null, sql: string) {
  return base.transaction(async (t) => {
    const datos = JSON.stringify(quien ? { sub: quien } : {});
    await t.query(`select set_config('request.jwt.claims', $1, true)`, [datos]);
    await t.exec(`set local role ${quien ? 'authenticated' : 'anon'}`);
    return (await t.query<T>(sql)).rows;
  });
}

beforeAll(async () => {
  base = await PGlite.create({ extensions: { btree_gist, pgcrypto } });
  await base.exec(leer('./apoyo/como-supabase.sql'));
  for (const archivo of readdirSync(new URL('../supabase/migrations', import.meta.url)).sort()) {
    await base.exec(leer(`../supabase/migrations/${archivo}`));
  }
  await base.exec(`insert into auth.users (id, email) values
    ('${ADMIN}', 'julia@example.com'), ('${LIMPIA}', 'elias@example.com'),
    ('${OTRA}', 'rocio@example.com')`);
  [{ id: casa }] = (await como<{ id: string }>(
    ADMIN,
    `insert into public.propiedades (nombre) values ('Casa') returning id`,
  )) as [{ id: string }];
  await como(
    ADMIN,
    `select public.guardar_plantilla('${casa}', '[{"zona":"Sala","descripcion":"Barrer"}]')`,
  );
  [{ id: limpieza }] = (await como<{ id: string }>(
    ADMIN,
    `select public.crear_limpieza('${casa}', '${LIMPIA}') as id`,
  )) as [{ id: string }];
});

afterAll(() => base.close());

it('la primera cuenta administra y las demás limpian', async () => {
  const filas = await como(ADMIN, 'select nombre, rol from public.perfiles order by nombre');
  expect(filas).toEqual([
    { nombre: 'elias', rol: 'limpieza' },
    { nombre: 'julia', rol: 'admin' },
    { nombre: 'rocio', rol: 'limpieza' },
  ]);
});

it('sin entrar no se lee ninguna tabla ni se llama a ninguna función', async () => {
  const { rows } = await base.query<{ tabla: string }>(
    `select tablename as tabla from pg_tables where schemaname = 'public'`,
  );
  expect(rows.length).toBeGreaterThan(5);
  for (const { tabla } of rows) {
    await expect(como(null, `select * from public.${tabla}`)).rejects.toThrow('permission denied');
  }
  await expect(como(null, 'select * from public.listar_huespedes()')).rejects.toThrow(
    'permission denied',
  );
});

it('todas las tablas tienen activada la seguridad por fila', async () => {
  const { rows } = await base.query(
    `select relname from pg_class where relnamespace = 'public'::regnamespace
     and relkind = 'r' and not relrowsecurity`,
  );
  expect(rows).toEqual([]);
});

it('el contacto queda cifrado y ni la administración lee las columnas directamente', async () => {
  await como(
    ADMIN,
    `select public.guardar_huesped(null, 'Ana', 'directa', 'ana@example.com', null, true, '')`,
  );
  const { rows } = await base.query<{ texto: string }>(
    `select encode(correo_cifrado, 'escape') as texto from public.huespedes`,
  );
  expect(rows[0]!.texto).not.toContain('ana@');
  await expect(como(ADMIN, 'select correo_cifrado from public.huespedes')).rejects.toThrow(
    'permission denied',
  );
  expect(await como(ADMIN, 'select correo from public.listar_huespedes()')).toEqual([
    { correo: 'ana@example.com' },
  ]);
  expect(await como(LIMPIA, 'select correo from public.listar_huespedes()')).toEqual([]);
});

it('no se puede fingir la evidencia escribiendo cualquier texto', async () => {
  const fingir = (ruta: string) =>
    como(LIMPIA, `update public.limpiezas set evidencia_inicial = '${ruta}'`);
  await expect(fingir('no-existe.jpg')).rejects.toThrow('no está en el almacén');

  // Tampoco sirve un archivo que pertenece a otra limpieza.
  await base.exec(`insert into storage.objects values ('evidencias', 'otra/inicial.jpg')`);
  await expect(fingir('otra/inicial.jpg')).rejects.toThrow('no está en el almacén');
  await expect(como(LIMPIA, `update public.limpieza_pasos set hecho = true`)).rejects.toThrow(
    'Sube primero la evidencia inicial',
  );
});

it('cada quien sube archivos solo en la carpeta de sus limpiezas', async () => {
  const subir = (quien: string) =>
    como(quien, `insert into storage.objects values ('evidencias', '${limpieza}/inicial.jpg')`);
  await expect(subir(OTRA)).rejects.toThrow('row-level security');
  await subir(LIMPIA);
  expect(await como(OTRA, 'select name from storage.objects')).toEqual([]);
  expect(await como(LIMPIA, 'select name from storage.objects')).toHaveLength(1);
});

it('quien limpia no cambia la hora, la autoría ni el texto de los pasos', async () => {
  for (const cambio of [`hecho_por = '${OTRA}'`, `hecho_at = now()`, `descripcion = 'Nada'`]) {
    await expect(como(LIMPIA, `update public.limpieza_pasos set ${cambio}`)).rejects.toThrow(
      'permission denied',
    );
  }
  await como(LIMPIA, `update public.limpiezas set evidencia_inicial = '${limpieza}/inicial.jpg'`);
  await como(LIMPIA, `update public.limpieza_pasos set hecho = true`);
  const { rows } = await base.query('select hecho, hecho_por from public.limpieza_pasos');
  expect(rows).toEqual([{ hecho: true, hecho_por: LIMPIA }]);
});

it('las fechas de cierre las pone la base', async () => {
  await expect(
    como(LIMPIA, `update public.limpiezas set cerrada_at = '2020-01-01'`),
  ).rejects.toThrow('permission denied');
});
