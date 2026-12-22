import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { App } from '../src/App';
import { RepositorioDemo } from '../src/datos/demo';
import { hoy, masDias } from '../src/datos/reglas';

let repo: RepositorioDemo;
const persona = userEvent.setup();

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  location.hash = '';
  repo = new RepositorioDemo();
});
afterEach(cleanup);

async function entrarComo(nombre: string) {
  render(<App repo={repo} />);
  await persona.click(await screen.findByRole('button', { name: new RegExp(nombre) }));
}

const irA = async (seccion: string) =>
  persona.click((await screen.findAllByRole('link', { name: seccion }))[0]!);

it('quien limpia entra directo a sus limpiezas y no tiene menú de administración', async () => {
  await entrarComo('Elías');
  expect(await screen.findByRole('heading', { name: 'Mis limpiezas' })).toBeDefined();
  expect(await screen.findByText('Casa Mirador')).toBeDefined();
  expect(screen.queryByText('Loft del Centro')).toBeNull();
  expect(screen.queryByRole('link', { name: 'Reservas' })).toBeNull();
  location.hash = '#/gastos';
  expect(await screen.findByRole('heading', { name: 'Mis limpiezas' })).toBeDefined();
});

it('propone los montos, avisa del cruce y guarda con un huésped nuevo', async () => {
  await entrarComo('Julia');
  await irA('Reservas');
  await persona.click(await screen.findByRole('button', { name: 'Nueva reserva' }));
  const hoja = within(screen.getByRole('dialog', { name: 'Nueva reserva' }));

  await persona.selectOptions(hoja.getByLabelText('Propiedad'), 'Loft del Centro');
  await persona.selectOptions(hoja.getByLabelText('Huésped'), 'Es alguien nuevo');
  await persona.type(hoja.getByLabelText('Nombre del huésped'), 'Nora Paz');
  await persona.type(hoja.getByLabelText('Llega'), masDias(hoy(), 2));
  await persona.type(hoja.getByLabelText(/^Sale/), masDias(hoy(), 4));

  // 60 USD por noche, 15 % de comisión sobre lo que paga el huésped.
  expect(hoja.getByLabelText('Recibes (USD)')).toHaveProperty('value', '120');
  expect(hoja.getByLabelText(/^Paga el huésped/)).toHaveProperty('value', '141.18');
  expect(hoja.getByText(/Se cruza con la reserva de Clara Méndez/)).toBeDefined();
  await persona.click(hoja.getByRole('button', { name: 'Guardar' }));
  expect((await hoja.findByRole('alert')).textContent).toContain('se cruzan con otra reserva');

  await persona.clear(hoja.getByLabelText('Llega'));
  await persona.type(hoja.getByLabelText('Llega'), masDias(hoy(), 40));
  await persona.clear(hoja.getByLabelText(/^Sale/));
  await persona.type(hoja.getByLabelText(/^Sale/), masDias(hoy(), 43));
  await persona.click(hoja.getByRole('button', { name: 'Guardar' }));
  await expect.poll(() => screen.queryByRole('dialog')).toBeNull();

  await repo.entrar('julia');
  const guardadas = (await repo.reservas()).filter((r) => r.huesped === 'Nora Paz');
  expect(guardadas).toMatchObject([{ ganancia: 180, precio_cliente: 211.76 }]);
  // El primer intento fallido no dejó un huésped repetido.
  expect((await repo.huespedes()).filter((h) => h.nombre === 'Nora Paz')).toHaveLength(1);
});

it('la lista se abre con la evidencia y la limpieza se cierra al completarla', async () => {
  await entrarComo('Rocío');
  await persona.click(await screen.findByRole('link', { name: /Loft del Centro/ }));
  const pasos = () => screen.getAllByRole('checkbox');
  await screen.findByText(/La lista se abre cuando subas/);
  expect(pasos()[0]).toHaveProperty('disabled', false);
  expect(pasos()[0]!.closest('fieldset')).toHaveProperty('disabled', true);
  expect(screen.queryByRole('button', { name: 'Cerrar limpieza' })).toBeNull();

  const foto = new File(['x'], 'sala.jpg', { type: 'image/jpeg' });
  await persona.upload(screen.getByLabelText(/Subir foto o video/), foto);
  await screen.findByText('inicial-sala.jpg');
  for (let i = 0; i < pasos().length; i++) {
    await persona.click(pasos()[i]!);
    await screen.findByText(`${i + 1} de 11`);
  }
  await persona.click(await screen.findByRole('button', { name: 'Cerrar limpieza' }));
  expect(await screen.findByText(/^Cerrada el/)).toBeDefined();
});

it('borrar pide una segunda confirmación', async () => {
  await entrarComo('Julia');
  await irA('Gastos');
  const antes = (await repo.gastos()).length;
  await persona.click((await screen.findAllByRole('button', { name: /Insumos/ }))[0]!);
  await persona.click(screen.getByRole('button', { name: 'Borrar' }));
  expect(await repo.gastos()).toHaveLength(antes);
  await persona.click(screen.getByRole('button', { name: '¿Borrar definitivamente?' }));
  await expect.poll(async () => (await repo.gastos()).length).toBe(antes - 1);
});
