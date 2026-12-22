import { diasEntre, masDias } from './reglas';
import type { Fecha } from './tipos';

const crear = (opciones: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', ...opciones });

const CORTA = crear({ day: 'numeric', month: 'short' });
const LARGA = crear({ weekday: 'long', day: 'numeric', month: 'long' });
const MES = crear({ month: 'long', year: 'numeric' });
const DINERO = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' });
const PORCENTAJE = new Intl.NumberFormat('es-EC', { style: 'percent', maximumFractionDigits: 0 });

const comoDia = (fecha: Fecha) => new Date(`${fecha}T00:00:00Z`);

export const dinero = (monto: number) => DINERO.format(monto);
export const porcentaje = (parte: number) => PORCENTAJE.format(parte);
export const fechaCorta = (fecha: Fecha) => CORTA.format(comoDia(fecha));
export const fechaLarga = (fecha: Fecha) => LARGA.format(comoDia(fecha));
export const nombreMes = (mes: string) => MES.format(comoDia(`${mes}-01`));

export const contar = (n: number, uno: string, varios = `${uno}s`) =>
  `${n} ${n === 1 ? uno : varios}`;

/** «24 al 28 dic» o «30 dic al 3 ene». */
export function rango(desde: Fecha, hasta: Fecha): string {
  const inicio =
    desde.slice(0, 7) === hasta.slice(0, 7) ? Number(desde.slice(8)) : fechaCorta(desde);
  return `${inicio} al ${fechaCorta(hasta)}`;
}

export function cuando(fecha: Fecha, dia: Fecha): string {
  if (fecha === dia) return 'hoy';
  if (fecha === masDias(dia, 1)) return 'mañana';
  const faltan = diasEntre(dia, fecha);
  return faltan > 1 && faltan < 7
    ? `el ${LARGA.format(comoDia(fecha)).split(',')[0]}`
    : `el ${fechaCorta(fecha)}`;
}

export function momento(iso: string): string {
  return new Date(iso).toLocaleString('es-EC', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}
