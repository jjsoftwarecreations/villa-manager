// @vitest-environment node
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { RepositorioSupabase } from '../src/datos/supabase';
import { contrato } from './contrato';

/*
 * Las mismas pruebas de la demostración, contra un Supabase de verdad y vacío:
 *   npx supabase start
 *   SUPABASE_URL=... SUPABASE_ANON_KEY=... npm test
 */
const url = process.env.SUPABASE_URL ?? '';
const clave = process.env.SUPABASE_ANON_KEY ?? '';
const CONTRASENA = 'clave-de-prueba-123';

const conectar = () =>
  new RepositorioSupabase(createClient(url, clave, { auth: { persistSession: false } }));

async function crearCuenta(nombre: string) {
  const correo = `cuenta-${crypto.randomUUID()}@example.com`;
  const { data, error } = await createClient(url, clave, {
    auth: { persistSession: false },
  }).auth.signUp({ email: correo, password: CONTRASENA, options: { data: { nombre } } });
  if (error) throw error;
  return { correo, id: data.user!.id };
}

describe.runIf(url && clave)('con SUPABASE_URL y SUPABASE_ANON_KEY', () => {
  contrato('Supabase', async () => {
    // La primera cuenta queda como administración; las siguientes, como limpieza.
    const admin = await crearCuenta('admin');
    const limpieza = await crearCuenta('limpieza');
    const otra = await crearCuenta('otra');
    const repos = { admin: conectar(), limpieza: conectar(), otra: conectar() };
    await repos.admin.entrar(admin.correo, CONTRASENA);
    await repos.limpieza.entrar(limpieza.correo, CONTRASENA);
    await repos.otra.entrar(otra.correo, CONTRASENA);

    return {
      ids: { admin: admin.id, limpieza: limpieza.id, otra: otra.id },
      como: async (quien) => repos[quien],
    };
  });

  it('entra, recuerda quién es y sale', async () => {
    const { correo } = await crearCuenta('Rosa Díaz');
    const repo = conectar();
    await expect(repo.entrar(correo, 'otra-clave')).rejects.toThrow('no coinciden');
    expect(await repo.perfil()).toBeNull();
    expect(await repo.entrar(correo, CONTRASENA)).toMatchObject({
      nombre: 'Rosa Díaz',
      rol: 'limpieza',
    });
    const avisar = vi.fn();
    repo.alSalir(avisar);
    await repo.salir();
    expect(await repo.perfil()).toBeNull();
    expect(avisar).toHaveBeenCalled();
  });
});
