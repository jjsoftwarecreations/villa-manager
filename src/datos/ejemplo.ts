import { comisionEntre, masDias } from './reglas';
import type { Canal, EstadoReserva, Fecha, PasoPlantilla, Perfil } from './tipos';

/*
 * Datos inventados para la demostración. Las fechas se calculan a partir de hoy para que
 * siempre haya algo que mirar. Personas, casas, correos y precios no son reales.
 */

export const PLANTILLA_SUGERIDA: PasoPlantilla[] = [
  ['Cocina', 'Lavar platos, vasos y utensilios'],
  ['Cocina', 'Limpiar mesón, estufa y refrigeradora'],
  ['Cocina', 'Sacar la basura y poner una funda nueva'],
  ['Dormitorios', 'Cambiar sábanas y fundas'],
  ['Dormitorios', 'Revisar cajones y clóset por objetos olvidados'],
  ['Baño', 'Desinfectar inodoro, lavamanos y ducha'],
  ['Baño', 'Cambiar toallas y reponer papel y jabón'],
  ['Sala', 'Sacudir muebles y ordenar cojines'],
  ['Sala', 'Barrer y trapear toda la casa'],
  ['Al salir', 'Apagar luces y aire acondicionado'],
  ['Al salir', 'Cerrar ventanas y dejar las llaves en la caja'],
].map(([zona = '', descripcion = '']) => ({ zona, descripcion }));

export function datosDeEjemplo(hoy: Fecha) {
  const equipo: Perfil[] = [
    { id: 'julia', nombre: 'Julia Torres', rol: 'admin' },
    { id: 'elias', nombre: 'Elías Ponce', rol: 'limpieza' },
    { id: 'rocio', nombre: 'Rocío Vera', rol: 'limpieza' },
  ];

  const propiedades = [
    ['mirador', 'Casa Mirador', 'Calle Los Ceibos 120', 95],
    ['loft', 'Loft del Centro', 'Av. Primavera 45, piso 3', 60],
    ['nogal', 'Cabaña El Nogal', 'Camino al Río, km 2', 80],
  ].map(([id, nombre, direccion, precio]) => ({
    id: String(id),
    nombre: String(nombre),
    direccion: String(direccion),
    activa: true,
    comision_pct: 15,
    precio_noche: Number(precio),
  }));

  const huespedes = [
    ['h1', 'Daniela Prado', 'airbnb', true, 'Pregunta siempre por el parqueo.'],
    ['h2', 'Hugo Benítez', 'directa', true, 'Vuelve cada diciembre.'],
    ['h3', 'Clara Méndez', 'airbnb', false, ''],
    ['h4', 'Andrés Lira', 'airbnb', false, ''],
    ['h5', 'Paula Iturri', 'directa', true, 'Viaja con un perro pequeño.'],
    ['h6', 'Samuel Rey', 'airbnb', false, ''],
    ['h7', 'Lorena Castro', 'referido', true, 'La recomendó Hugo Benítez.'],
    ['h8', 'Iván Solano', 'airbnb', false, ''],
  ].map(([id, nombre, origen, consentimiento, nota], i) => ({
    id: String(id),
    nombre: String(nombre),
    origen: String(origen),
    correo: consentimiento ? `huesped${i + 1}@example.com` : null,
    telefono: consentimiento ? `555-01${String(i + 10)}` : null,
    consentimiento: Boolean(consentimiento),
    nota: String(nota),
  }));

  type Fila = [
    string,
    string,
    number,
    number,
    number,
    Canal,
    number,
    number,
    number,
    EstadoReserva,
  ];
  const filas: Fila[] = [
    // propiedad, huésped, llega (días desde hoy), noches, personas, canal, paga, recibe, limpieza
    ['mirador', 'h3', -23, 4, 4, 'airbnb', 437, 380, 25, 'completada'],
    ['loft', 'h4', -20, 3, 2, 'airbnb', 207, 180, 15, 'completada'],
    ['nogal', 'h5', -16, 5, 2, 'directa', 400, 400, 20, 'completada'],
    ['mirador', 'h6', -12, 5, 5, 'airbnb', 546, 475, 25, 'completada'],
    ['loft', 'h8', -9, 6, 1, 'airbnb', 414, 360, 15, 'completada'],
    ['mirador', 'h1', -4, 4, 4, 'airbnb', 437, 380, 25, 'confirmada'],
    ['nogal', 'h7', -2, 5, 3, 'directa', 400, 400, 20, 'confirmada'],
    ['loft', 'h3', 1, 4, 2, 'airbnb', 276, 240, 15, 'confirmada'],
    ['mirador', 'h2', 2, 7, 6, 'directa', 665, 665, 25, 'confirmada'],
    ['nogal', 'h4', 5, 3, 2, 'airbnb', 276, 240, 20, 'cancelada'],
    ['loft', 'h6', 8, 5, 2, 'airbnb', 345, 300, 15, 'confirmada'],
    ['nogal', 'h8', 9, 4, 4, 'airbnb', 368, 320, 20, 'confirmada'],
    ['mirador', 'h5', 12, 3, 2, 'directa', 285, 285, 25, 'confirmada'],
  ];
  const reservas = filas.map(
    ([casa, huesped, llega, noches, personas, canal, paga, recibe, limpieza, estado], i) => ({
      id: `r${i + 1}`,
      propiedad_id: casa,
      huesped_id: huesped,
      llegada: masDias(hoy, llega),
      salida: masDias(hoy, llega + noches),
      personas,
      canal,
      precio_cliente: paga,
      comision: comisionEntre(paga, recibe),
      costo_limpieza: limpieza,
      estado,
      nota: '',
    }),
  );

  const gastos = (
    [
      ['mirador', 'Servicios', 48.2, -18, 'Luz y agua'],
      ['loft', 'Servicios', 31.75, -17, 'Luz y agua'],
      ['nogal', 'Insumos', 26.4, -15, 'Jabón, papel y café'],
      ['mirador', 'Mantenimiento', 65, -10, 'Cambio de la llave de la ducha'],
      ['loft', 'Internet', 28, -8, ''],
      ['nogal', 'Mantenimiento', 40, -6, 'Poda del jardín'],
      ['mirador', 'Internet', 28, -5, ''],
      ['loft', 'Insumos', 18.9, -1, 'Sábanas de repuesto'],
    ] as const
  ).map(([casa, categoria, monto, dia, nota], i) => ({
    id: `g${i + 1}`,
    propiedad_id: casa,
    categoria,
    monto,
    fecha: masDias(hoy, dia),
    nota,
  }));

  const plantillas = propiedades.flatMap(({ id }) =>
    PLANTILLA_SUGERIDA.map((paso) => ({ propiedad_id: id, ...paso })),
  );

  const limpiezas = (
    [
      // casa, quién, día, evidencia, pasos hechos, novedad
      ['mirador', 'elias', 0, true, 4, 'Falta una taza en la cocina.'],
      ['loft', 'rocio', 0, false, 0, ''],
      ['nogal', 'elias', -11, true, 11, ''],
      ['mirador', 'rocio', -7, true, 11, 'La llave de la ducha gotea.'],
    ] as const
  ).map(([casa, asignada, dia, evidencia, hechos, novedad], i) => {
    const id = `l${i + 1}`;
    const cerrada = hechos === PLANTILLA_SUGERIDA.length;
    return {
      id,
      propiedad_id: casa,
      asignada_a: asignada,
      estado: cerrada ? 'cerrada' : evidencia ? 'en_curso' : 'abierta',
      evidencia_inicial: evidencia ? `${id}/inicial-recorrido.mp4` : null,
      evidencia_final: cerrada ? `${id}/final-recorrido.mp4` : null,
      novedad,
      creada_at: `${masDias(hoy, dia)}T11:00:00`,
      cerrada_at: cerrada ? `${masDias(hoy, dia)}T13:30:00` : null,
      lista: PLANTILLA_SUGERIDA.map((paso, n) => ({
        id: `${id}-${n}`,
        ...paso,
        hecho: n < hechos,
      })),
    };
  });

  return { equipo, propiedades, huespedes, reservas, gastos, plantillas, limpiezas };
}
