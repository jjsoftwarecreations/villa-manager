import { beforeEach, expect, it, vi } from 'vitest';
import { RepositorioDemo } from '../src/datos/demo';
import { contrato } from './contrato';

contrato('demostración', async () => {
  localStorage.clear();
  const repo = new RepositorioDemo();
  const ids = { admin: 'julia', limpieza: 'elias', otra: 'rocio' };
  return {
    ids,
    como: async (quien) => {
      await repo.entrar(ids[quien]);
      return repo;
    },
  };
});

beforeEach(() => sessionStorage.clear());

it('lo guardado sigue ahí al volver a abrir', async () => {
  const antes = new RepositorioDemo();
  await antes.entrar('julia');
  await antes.guardarHuesped({
    nombre: 'Zoe Alba',
    origen: 'directa',
    correo: null,
    telefono: null,
    consentimiento: false,
    nota: '',
  });
  const despues = new RepositorioDemo();
  expect((await despues.huespedes()).map((h) => h.nombre)).toContain('Zoe Alba');
  despues.reiniciar();
  expect((await despues.huespedes()).map((h) => h.nombre)).not.toContain('Zoe Alba');
});

it('se entera de lo que cambia en otra pestaña', () => {
  const avisar = vi.fn();
  const dejar = new RepositorioDemo().alCambiar(avisar);
  dispatchEvent(new StorageEvent('storage', { key: 'villa-manager:demo:1' }));
  dispatchEvent(new StorageEvent('storage', { key: 'otra-cosa' }));
  dejar();
  dispatchEvent(new StorageEvent('storage', { key: 'villa-manager:demo:1' }));
  expect(avisar).toHaveBeenCalledTimes(1);
});

it('funciona aunque el navegador bloquee el almacenamiento', async () => {
  const bloqueado = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('bloqueado', 'SecurityError');
  });
  try {
    const repo = new RepositorioDemo();
    await repo.entrar('julia');
    await repo.borrarReserva('r1');
    expect((await repo.reservas()).some((r) => r.id === 'r1')).toBe(false);
  } finally {
    bloqueado.mockRestore();
  }
});
