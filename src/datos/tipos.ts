export type Rol = 'admin' | 'limpieza';
export type Canal = 'airbnb' | 'directa';
export type EstadoReserva = 'confirmada' | 'completada' | 'cancelada';
export type EstadoLimpieza = 'abierta' | 'en_curso' | 'cerrada';
export type Momento = 'inicial' | 'final';

/** Fecha sin hora, como la entrega la base: AAAA-MM-DD. */
export type Fecha = string;

export interface Perfil {
  id: string;
  nombre: string;
  rol: Rol;
}

export interface Propiedad {
  id: string;
  nombre: string;
  direccion: string;
  activa: boolean;
  /** Porcentaje que retiene la plataforma; sirve para proponer la ganancia. */
  comision_pct: number;
  precio_noche: number | null;
}

export interface Huesped {
  id: string;
  nombre: string;
  origen: string;
  correo: string | null;
  telefono: string | null;
  consentimiento: boolean;
  nota: string;
}

export interface Reserva {
  id: string;
  propiedad_id: string;
  huesped_id: string;
  propiedad: string;
  huesped: string;
  llegada: Fecha;
  salida: Fecha;
  personas: number;
  canal: Canal;
  precio_cliente: number;
  comision: number;
  /** Lo que recibe la casa: precio_cliente menos comision. Lo calcula la base. */
  ganancia: number;
  costo_limpieza: number;
  estado: EstadoReserva;
  nota: string;
}

export interface Gasto {
  id: string;
  propiedad_id: string;
  propiedad: string;
  categoria: string;
  monto: number;
  fecha: Fecha;
  nota: string;
}

export interface PasoPlantilla {
  zona: string;
  descripcion: string;
}

export interface Limpieza {
  id: string;
  propiedad: string;
  direccion: string;
  asignada_a: string;
  asignada: string;
  estado: EstadoLimpieza;
  evidencia_inicial: string | null;
  evidencia_final: string | null;
  novedad: string;
  creada_at: string;
  cerrada_at: string | null;
  proxima_llegada: Fecha | null;
  pasos: number;
  hechos: number;
}

export interface PasoLimpieza {
  id: string;
  zona: string;
  descripcion: string;
  hecho: boolean;
}

export type LimpiezaConPasos = Limpieza & { lista: PasoLimpieza[] };

/** Lo que se escribe: sin los campos que calcula la base o que vienen de otra tabla. */
export type DatosPropiedad = Omit<Propiedad, 'id'>;
export type DatosHuesped = Omit<Huesped, 'id'>;
export type DatosReserva = Omit<Reserva, 'id' | 'propiedad' | 'huesped' | 'ganancia'>;
export type DatosGasto = Omit<Gasto, 'id' | 'propiedad'>;
export type CambiosLimpieza = Partial<Pick<Limpieza, 'estado' | 'novedad' | 'asignada_a'>>;
