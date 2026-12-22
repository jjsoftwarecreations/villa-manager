import type { DatosHuesped, DatosReserva, Fecha, Gasto, Limpieza, Reserva } from './tipos';

/** Mensajes que se repiten en la pantalla, en la demostración y al traducir errores de la base. */
export const MENSAJES = {
  sinPermiso: 'Tu cuenta no tiene permiso para esto.',
  fechas: 'La salida debe ser después de la llegada.',
  cruce: 'Esas fechas se cruzan con otra reserva de la misma propiedad.',
  comision: 'Lo que recibes no puede ser mayor que lo que paga el huésped.',
  contacto: 'Para guardar el contacto hace falta el permiso del huésped.',
  sinPlantilla: 'Esta propiedad no tiene lista de limpieza. Créala primero.',
  sinEvidencia: 'Sube primero la evidencia inicial.',
  faltanPasos: 'Faltan pasos por marcar.',
  cerrada: 'La limpieza ya está cerrada.',
  ultimoAdmin: 'Debe quedar al menos una persona en administración.',
  huespedConReservas: 'No se puede borrar: tiene reservas registradas.',
} as const;

const DIA = 86_400_000;

/** Redondea a centavos sin el error de 1.005 × 100 = 100.49999. */
export function redondear(monto: number): number {
  return Math.round((monto + Number.EPSILON) * 100) / 100;
}

export function sumar(montos: number[]): number {
  return redondear(montos.reduce((total, monto) => total + monto, 0));
}

/** La comisión es la diferencia entre los dos montos que se conocen de verdad. */
export function comisionEntre(precioCliente: number, ganancia: number): number {
  return redondear(precioCliente - ganancia);
}

export function fechaDe(momento: Date): Fecha {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${momento.getFullYear()}-${dos(momento.getMonth() + 1)}-${dos(momento.getDate())}`;
}

export const hoy = (): Fecha => fechaDe(new Date());

// En UTC para que un cambio de hora no sume ni reste un día.
export function masDias(fecha: Fecha, dias: number): Fecha {
  return new Date(Date.parse(fecha) + dias * DIA).toISOString().slice(0, 10);
}

export function diasEntre(desde: Fecha, hasta: Fecha): number {
  return Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA);
}

export const mesDe = (fecha: Fecha): string => fecha.slice(0, 7);

export function masMeses(mes: string, cuantos: number): string {
  const [anio = 0, numero = 1] = mes.split('-').map(Number);
  return new Date(Date.UTC(anio, numero - 1 + cuantos, 1)).toISOString().slice(0, 7);
}

type Estancia = Pick<Reserva, 'propiedad_id' | 'llegada' | 'salida' | 'estado'>;

/** El día de salida queda libre: otra persona puede llegar esa misma tarde. */
export function seCruzan(a: Estancia, b: Estancia): boolean {
  return (
    a.propiedad_id === b.propiedad_id &&
    a.estado !== 'cancelada' &&
    b.estado !== 'cancelada' &&
    a.llegada < b.salida &&
    b.llegada < a.salida
  );
}

export function errorDeReserva(datos: DatosReserva, otras: Reserva[], id?: string): string | null {
  if (datos.salida <= datos.llegada) return MENSAJES.fechas;
  if (datos.comision < 0 || datos.comision > datos.precio_cliente) return MENSAJES.comision;
  if (otras.some((otra) => otra.id !== id && seCruzan(datos, otra))) return MENSAJES.cruce;
  return null;
}

export function errorDeHuesped(datos: DatosHuesped): string | null {
  return !datos.consentimiento && (datos.correo || datos.telefono) ? MENSAJES.contacto : null;
}

/** Noches de una estancia que caen dentro de un mes. */
export function nochesEnMes(estancia: Estancia, mes: string): number {
  const inicio = `${mes}-01`;
  const fin = `${masMeses(mes, 1)}-01`;
  const desde = estancia.llegada > inicio ? estancia.llegada : inicio;
  const hasta = estancia.salida < fin ? estancia.salida : fin;
  return Math.max(0, diasEntre(desde, hasta));
}

export interface Resumen {
  ganancia: number;
  limpieza: number;
  gastos: number;
  resultado: number;
  /** De 0 a 1. */
  ocupacion: number;
}

/**
 * El dinero de una reserva cuenta en el mes de llegada, que es cuando paga la plataforma.
 * La ocupación reparte las noches en el mes al que pertenece cada una.
 */
export function resumenDelMes(
  mes: string,
  reservas: Reserva[],
  gastos: Gasto[],
  propiedadesActivas: string[],
): Resumen {
  const vigentes = reservas.filter((r) => r.estado !== 'cancelada');
  const delMes = vigentes.filter((r) => mesDe(r.llegada) === mes);
  const ganancia = sumar(delMes.map((r) => r.ganancia));
  const limpieza = sumar(delMes.map((r) => r.costo_limpieza));
  const totalGastos = sumar(gastos.filter((g) => mesDe(g.fecha) === mes).map((g) => g.monto));
  const nochesPosibles =
    diasEntre(`${mes}-01`, `${masMeses(mes, 1)}-01`) * propiedadesActivas.length;
  const nochesOcupadas = vigentes
    .filter((r) => propiedadesActivas.includes(r.propiedad_id))
    .reduce((total, r) => total + nochesEnMes(r, mes), 0);
  return {
    ganancia,
    limpieza,
    gastos: totalGastos,
    resultado: redondear(ganancia - limpieza - totalGastos),
    ocupacion: nochesPosibles ? nochesOcupadas / nochesPosibles : 0,
  };
}

/** Limpiezas sin cerrar de casas que reciben gente en los próximos días. */
export function limpiezasUrgentes(limpiezas: Limpieza[], dia: Fecha, plazo = 2): Limpieza[] {
  return limpiezas.filter(
    (l) =>
      l.estado !== 'cerrada' &&
      l.proxima_llegada !== null &&
      l.proxima_llegada >= dia &&
      diasEntre(dia, l.proxima_llegada) <= plazo,
  );
}

export const TAMANO_MAXIMO = 50 * 1024 * 1024;

export function errorDeArchivo(archivo: File): string | null {
  if (!/^(image|video)\//.test(archivo.type)) return 'La evidencia debe ser una foto o un video.';
  if (archivo.size > TAMANO_MAXIMO) {
    const megas = Math.round(archivo.size / 1024 / 1024);
    return `El archivo pesa ${megas} MB y el máximo es 50 MB.`;
  }
  return null;
}
