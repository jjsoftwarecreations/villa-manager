import type {
  CambiosLimpieza,
  DatosGasto,
  DatosHuesped,
  DatosPropiedad,
  DatosReserva,
  Gasto,
  Huesped,
  Limpieza,
  LimpiezaConPasos,
  Momento,
  PasoPlantilla,
  Perfil,
  Propiedad,
  Reserva,
} from './tipos';

/**
 * Todo lo que las pantallas necesitan de los datos.
 *
 * Hay dos versiones: `demo.ts` guarda en el navegador y `supabase.ts` habla con la base.
 * Las dos pasan las mismas pruebas (`tests/contrato.ts`), también las de permisos.
 */
export interface Repositorio {
  readonly demo: boolean;

  perfil(): Promise<Perfil | null>;
  /** En la demostración `correo` es el id de la persona y la clave no se usa. */
  entrar(correo: string, clave: string): Promise<Perfil>;
  salir(): Promise<void>;
  /** Avisa si la sesión termina sin pasar por el botón, por ejemplo porque venció. */
  alSalir(avisar: () => void): () => void;
  /** Avisa cuando algo cambia, aquí o en otra pantalla. Devuelve cómo dejar de escuchar. */
  alCambiar(avisar: () => void): () => void;

  propiedades(): Promise<Propiedad[]>;
  guardarPropiedad(datos: DatosPropiedad, id?: string): Promise<void>;

  huespedes(): Promise<Huesped[]>;
  /** Sin permiso del huésped no se guarda su contacto. Devuelve el id. */
  guardarHuesped(datos: DatosHuesped, id?: string): Promise<string>;
  borrarHuesped(id: string): Promise<void>;

  reservas(): Promise<Reserva[]>;
  guardarReserva(datos: DatosReserva, id?: string): Promise<void>;
  borrarReserva(id: string): Promise<void>;

  gastos(): Promise<Gasto[]>;
  guardarGasto(datos: DatosGasto, id?: string): Promise<void>;
  borrarGasto(id: string): Promise<void>;

  plantilla(propiedadId: string): Promise<PasoPlantilla[]>;
  guardarPlantilla(propiedadId: string, pasos: PasoPlantilla[]): Promise<void>;

  limpiezas(): Promise<Limpieza[]>;
  limpieza(id: string): Promise<LimpiezaConPasos | null>;
  crearLimpieza(propiedadId: string, asignadaA: string): Promise<string>;
  cambiarLimpieza(id: string, cambios: CambiosLimpieza): Promise<void>;
  marcarPaso(pasoId: string, hecho: boolean): Promise<void>;
  subirEvidencia(limpiezaId: string, momento: Momento, archivo: File): Promise<void>;
  /** Dirección temporal para abrir la evidencia; null si no hay archivo que abrir. */
  verEvidencia(ruta: string): Promise<string | null>;

  equipo(): Promise<Perfil[]>;
  guardarPerfil(perfil: Perfil): Promise<void>;
}

/** Error con un mensaje que se puede mostrar tal cual a la persona. */
export class ErrorDeDatos extends Error {}
