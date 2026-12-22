import { describe, expect, it } from 'vitest';
import {
  comisionEntre,
  diasEntre,
  errorDeArchivo,
  limpiezasUrgentes,
  masDias,
  masMeses,
  nochesEnMes,
  redondear,
  resumenDelMes,
  seCruzan,
  sumar,
} from '../src/datos/reglas';
import type { Gasto, Limpieza, Reserva } from '../src/datos/tipos';

const reserva = (llegada: string, salida: string, cambios: Partial<Reserva> = {}) =>
  ({
    propiedad_id: 'casa',
    llegada,
    salida,
    estado: 'confirmada',
    ganancia: 100,
    costo_limpieza: 20,
    ...cambios,
  }) as Reserva;

describe('dinero', () => {
  it('redondea a centavos', () => {
    expect(redondear(1.005)).toBe(1.01);
    expect(sumar([0.1, 0.2])).toBe(0.3);
    expect(comisionEntre(130.3, 130)).toBe(0.3);
  });
});

describe('fechas', () => {
  it('cruza meses, años y febrero bisiesto', () => {
    expect(masDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(masDias('2028-02-28', 1)).toBe('2028-02-29');
    expect(diasEntre('2026-12-30', '2027-01-02')).toBe(3);
    expect(masMeses('2026-12', 1)).toBe('2027-01');
    expect(masMeses('2026-01', -1)).toBe('2025-12');
  });

  it('reparte las noches entre los meses que toca una estancia', () => {
    const estancia = reserva('2026-11-28', '2026-12-03');
    expect(nochesEnMes(estancia, '2026-11')).toBe(3);
    expect(nochesEnMes(estancia, '2026-12')).toBe(2);
    expect(nochesEnMes(estancia, '2027-01')).toBe(0);
  });

  it('dos casas distintas nunca se cruzan', () => {
    const a = reserva('2026-12-01', '2026-12-05');
    expect(seCruzan(a, { ...a, propiedad_id: 'otra' })).toBe(false);
    expect(seCruzan(a, a)).toBe(true);
  });
});

describe('resumen del mes', () => {
  it('suma por mes de llegada y descuenta limpieza y gastos', () => {
    const resumen = resumenDelMes(
      '2026-12',
      [
        reserva('2026-12-01', '2026-12-11'),
        reserva('2026-11-29', '2026-12-01', { ganancia: 999 }),
        reserva('2026-12-20', '2026-12-25', { estado: 'cancelada' }),
      ],
      [
        { fecha: '2026-12-15', monto: 30.5 },
        { fecha: '2026-11-15', monto: 500 },
      ] as Gasto[],
      ['casa', 'otra'],
    );
    expect(resumen).toEqual({
      ganancia: 100,
      limpieza: 20,
      gastos: 30.5,
      resultado: 49.5,
      ocupacion: 10 / 62,
    });
  });

  it('sin casas activas la ocupación es cero, no un error', () => {
    expect(resumenDelMes('2026-12', [], [], []).ocupacion).toBe(0);
  });
});

it('avisa de limpiezas sin cerrar cuando ya casi llega alguien', () => {
  const casos = [
    { id: 'pronto', estado: 'en_curso', proxima_llegada: '2026-12-24' },
    { id: 'lejos', estado: 'abierta', proxima_llegada: '2026-12-30' },
    { id: 'lista', estado: 'cerrada', proxima_llegada: '2026-12-23' },
    { id: 'sin-llegada', estado: 'abierta', proxima_llegada: null },
  ] as Limpieza[];
  expect(limpiezasUrgentes(casos, '2026-12-22').map((l) => l.id)).toEqual(['pronto']);
});

it('revisa el archivo antes de subirlo', () => {
  const archivo = (tipo: string, tamano: number) => ({ type: tipo, size: tamano }) as File;
  expect(errorDeArchivo(archivo('video/mp4', 10))).toBeNull();
  expect(errorDeArchivo(archivo('application/pdf', 10))).toContain('foto o un video');
  expect(errorDeArchivo(archivo('image/png', 80 * 1024 * 1024))).toContain('80 MB');
});
