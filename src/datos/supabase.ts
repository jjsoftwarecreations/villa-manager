import type { PostgrestError, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { MENSAJES, errorDeArchivo, errorDeHuesped } from './reglas';
import { ErrorDeDatos, type Repositorio } from './repositorio';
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

const CARPETA = 'evidencias';

/** Lee y escribe en Supabase. Quién puede qué lo decide la base, no este archivo. */
export class RepositorioSupabase implements Repositorio {
  readonly demo = false;

  constructor(private readonly nube: SupabaseClient) {}

  async perfil() {
    const { data } = await this.nube.auth.getSession();
    const usuario = data.session?.user.id;
    if (!usuario) return null;
    return pedir<Perfil | null>(
      this.nube.from('perfiles').select('id, nombre, rol').eq('id', usuario).maybeSingle(),
    );
  }

  async entrar(correo: string, clave: string) {
    const { error } = await this.nube.auth.signInWithPassword({ email: correo, password: clave });
    if (error) throw new ErrorDeDatos(errorAlEntrar(error.code));
    const perfil = await this.perfil();
    if (!perfil) throw new ErrorDeDatos('Tu cuenta todavía no tiene un perfil en este sistema.');
    return perfil;
  }

  async salir() {
    // Solo este equipo: la sesión en el celular, por ejemplo, sigue abierta.
    this.canal = null;
    await this.nube.removeAllChannels();
    await this.nube.auth.signOut({ scope: 'local' });
  }

  alSalir(avisar: () => void) {
    const { data } = this.nube.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') avisar();
    });
    return () => data.subscription.unsubscribe();
  }

  alCambiar(avisar: () => void) {
    this.oyentes.add(avisar);
    this.canal ??= this.escuchar();
    return () => void this.oyentes.delete(avisar);
  }

  // --- propiedades

  propiedades() {
    return pedir<Propiedad[]>(this.nube.from('propiedades').select().order('nombre'));
  }

  guardarPropiedad(datos: DatosPropiedad, id?: string) {
    return this.guardar('propiedades', datos, id);
  }

  // --- huéspedes: siempre por función, porque el contacto va cifrado

  huespedes() {
    return pedir<Huesped[]>(this.nube.rpc('listar_huespedes').order('nombre'));
  }

  async guardarHuesped(datos: DatosHuesped, id?: string) {
    const error = errorDeHuesped(datos);
    if (error) throw new ErrorDeDatos(error);
    return this.escribir<string>(
      this.nube.rpc('guardar_huesped', {
        p_id: id ?? null,
        p_nombre: datos.nombre,
        p_origen: datos.origen,
        p_correo: datos.correo,
        p_telefono: datos.telefono,
        p_consentimiento: datos.consentimiento,
        p_nota: datos.nota,
      }),
    );
  }

  borrarHuesped(id: string) {
    return this.borrar('huespedes', id);
  }

  // --- reservas

  async reservas() {
    type Fila = Omit<Reserva, 'propiedad' | 'huesped'> & {
      propiedades: { nombre: string };
      huespedes: { nombre: string };
    };
    const filas = await pedir<Fila[]>(
      this.nube
        .from('reservas')
        .select('*, propiedades(nombre), huespedes(nombre)')
        .order('llegada', { ascending: false }),
    );
    return filas.map(({ propiedades, huespedes, ...reserva }) => ({
      ...reserva,
      propiedad: propiedades.nombre,
      huesped: huespedes.nombre,
    }));
  }

  guardarReserva(datos: DatosReserva, id?: string) {
    return this.guardar('reservas', datos, id);
  }

  borrarReserva(id: string) {
    return this.borrar('reservas', id);
  }

  // --- gastos

  async gastos() {
    type Fila = Omit<Gasto, 'propiedad'> & { propiedades: { nombre: string } };
    const filas = await pedir<Fila[]>(
      this.nube
        .from('gastos')
        .select('*, propiedades(nombre)')
        .order('fecha', { ascending: false }),
    );
    return filas.map(({ propiedades, ...gasto }) => ({ ...gasto, propiedad: propiedades.nombre }));
  }

  guardarGasto(datos: DatosGasto, id?: string) {
    return this.guardar('gastos', datos, id);
  }

  borrarGasto(id: string) {
    return this.borrar('gastos', id);
  }

  // --- lista de limpieza de cada propiedad

  plantilla(propiedadId: string) {
    return pedir<PasoPlantilla[]>(
      this.nube
        .from('plantilla_pasos')
        .select('zona, descripcion')
        .eq('propiedad_id', propiedadId)
        .order('orden'),
    );
  }

  async guardarPlantilla(propiedadId: string, pasos: PasoPlantilla[]) {
    await this.escribir(
      this.nube.rpc('guardar_plantilla', { p_propiedad: propiedadId, p_pasos: pasos }),
    );
  }

  // --- limpiezas

  limpiezas() {
    return pedir<Limpieza[]>(
      this.nube.rpc('listar_limpiezas').order('creada_at', { ascending: false }),
    );
  }

  async limpieza(id: string): Promise<LimpiezaConPasos | null> {
    const [limpieza, lista] = await Promise.all([
      pedir<Limpieza | null>(this.nube.rpc('listar_limpiezas').eq('id', id).maybeSingle()),
      pedir<LimpiezaConPasos['lista']>(
        this.nube
          .from('limpieza_pasos')
          .select('id, zona, descripcion, hecho')
          .eq('limpieza_id', id)
          .order('orden'),
      ),
    ]);
    return limpieza && { ...limpieza, lista };
  }

  crearLimpieza(propiedadId: string, asignadaA: string) {
    return this.escribir<string>(
      this.nube.rpc('crear_limpieza', { p_propiedad: propiedadId, p_asignada: asignadaA }),
    );
  }

  cambiarLimpieza(id: string, cambios: CambiosLimpieza) {
    return this.actualizar('limpiezas', cambios, id);
  }

  marcarPaso(pasoId: string, hecho: boolean) {
    return this.actualizar('limpieza_pasos', { hecho }, pasoId);
  }

  async subirEvidencia(limpiezaId: string, momento: Momento, archivo: File) {
    const errorPrevio = errorDeArchivo(archivo);
    if (errorPrevio) throw new ErrorDeDatos(errorPrevio);
    // El nombre original no se usa: puede traer tildes o espacios que el almacén rechaza.
    const extension = /\.\w{1,5}$/.exec(archivo.name)?.[0].toLowerCase() ?? '';
    const ruta = `${limpiezaId}/${momento}-${Date.now()}${extension}`;
    const { error } = await this.nube.storage
      .from(CARPETA)
      .upload(ruta, archivo, { contentType: archivo.type });
    if (error) throw new ErrorDeDatos(`No se pudo subir el archivo. ${error.message}`);
    await this.actualizar('limpiezas', { [`evidencia_${momento}`]: ruta }, limpiezaId);
  }

  async verEvidencia(ruta: string) {
    const { data } = await this.nube.storage.from(CARPETA).createSignedUrl(ruta, 300);
    return data?.signedUrl ?? null;
  }

  // --- equipo

  equipo() {
    return pedir<Perfil[]>(this.nube.from('perfiles').select('id, nombre, rol').order('nombre'));
  }

  guardarPerfil({ id, nombre, rol }: Perfil) {
    return this.actualizar('perfiles', { nombre, rol }, id);
  }

  // --- interior

  private readonly oyentes = new Set<() => void>();
  private canal: RealtimeChannel | null = null;

  private avisar() {
    this.oyentes.forEach((oyente) => oyente());
  }

  /** Una sola conexión en vivo para toda la app. Llega solo lo que la cuenta puede ver. */
  private escuchar() {
    const canal = this.nube.channel('cambios');
    for (const table of ['limpiezas', 'limpieza_pasos']) {
      canal.on('postgres_changes', { event: '*', schema: 'public', table }, () => this.avisar());
    }
    return canal.subscribe();
  }

  private async escribir<T>(consulta: Consulta) {
    const resultado = await pedir<T>(consulta);
    this.avisar();
    return resultado;
  }

  private async guardar(tabla: string, datos: object, id?: string) {
    if (id) await this.actualizar(tabla, datos, id);
    else await this.escribir(this.nube.from(tabla).insert(datos));
  }

  private async actualizar(tabla: string, datos: object, id: string) {
    await this.exigirUna(this.nube.from(tabla).update(datos).eq('id', id).select('id'));
  }

  private async borrar(tabla: string, id: string) {
    await this.exigirUna(this.nube.from(tabla).delete().eq('id', id).select('id'));
  }

  /** Cuando un permiso impide cambiar una fila, la base no da error: cambia cero filas. */
  private async exigirUna(consulta: Consulta) {
    const filas = await this.escribir<unknown[]>(consulta);
    if (filas.length === 0) throw new ErrorDeDatos(MENSAJES.sinPermiso);
  }
}

type Consulta = PromiseLike<{ data: unknown; error: PostgrestError | null }>;

async function pedir<T>(consulta: Consulta): Promise<T> {
  const { data, error } = await consulta;
  if (error) throw new ErrorDeDatos(traducir(error));
  return data as T;
}

function traducir({ code, message }: PostgrestError): string {
  if (message.includes('reservas_sin_cruces')) return MENSAJES.cruce;
  if (message.includes('reservas_fechas')) return MENSAJES.fechas;
  if (message.includes('reservas_comision')) return MENSAJES.comision;
  if (message.includes('reservas_huesped_id_fkey')) return MENSAJES.huespedConReservas;
  // P0001: mensajes que ya escriben en español las funciones de supabase/migrations.
  if (code === 'P0001') return message;
  if (code === '42501') return MENSAJES.sinPermiso;
  if (message.includes('fetch')) return 'No hay conexión con el servidor. Inténtalo de nuevo.';
  return `La base no aceptó el cambio. ${message}`;
}

function errorAlEntrar(codigo: string | undefined): string {
  switch (codigo) {
    case 'invalid_credentials':
      return 'El correo o la clave no coinciden.';
    case 'email_not_confirmed':
      return 'Falta confirmar el correo de esta cuenta.';
    case 'over_request_rate_limit':
      return 'Hubo muchos intentos seguidos. Espera un minuto.';
    default:
      return 'No se pudo entrar. Revisa tu conexión e inténtalo de nuevo.';
  }
}
