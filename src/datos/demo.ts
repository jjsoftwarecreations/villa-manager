import { datosDeEjemplo } from './ejemplo';
import {
  MENSAJES,
  errorDeArchivo,
  errorDeHuesped,
  errorDeReserva,
  fechaDe,
  hoy,
  redondear,
} from './reglas';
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
  PasoLimpieza,
  PasoPlantilla,
  Perfil,
  Propiedad,
  Reserva,
} from './tipos';

type LimpiezaGuardada = Omit<
  Limpieza,
  'propiedad' | 'direccion' | 'asignada' | 'proxima_llegada' | 'pasos' | 'hechos'
> & { propiedad_id: string; lista: PasoLimpieza[] };

interface Estado {
  equipo: Perfil[];
  propiedades: Propiedad[];
  huespedes: Huesped[];
  reservas: (DatosReserva & { id: string })[];
  gastos: (DatosGasto & { id: string })[];
  plantillas: (PasoPlantilla & { propiedad_id: string })[];
  limpiezas: LimpiezaGuardada[];
}

type Almacen = 'localStorage' | 'sessionStorage';

const CLAVE = 'villa-manager:demo:1';
const CLAVE_SESION = 'villa-manager:persona';

/**
 * Funciona sin servidor: los datos quedan en este navegador y aplican los mismos permisos
 * y reglas que la base. Con dos pestañas abiertas, una ve en vivo lo que hace la otra.
 */
export class RepositorioDemo implements Repositorio {
  readonly demo = true;
  private oyentes = new Set<() => void>();
  private enMemoria = new Map<string, string>();
  private readonly alCambiarOtraPestana = (evento: StorageEvent) => {
    if (evento.key === CLAVE) this.avisar();
  };

  // --- sesión: por pestaña, para poder abrir una como administración y otra como limpieza

  async perfil() {
    const id = this.leer('sessionStorage', CLAVE_SESION);
    return this.estado().equipo.find((p) => p.id === id) ?? null;
  }

  async entrar(id: string) {
    const persona = this.estado().equipo.find((p) => p.id === id);
    if (!persona) throw new ErrorDeDatos('Esa persona no existe en la demostración.');
    this.escribir('sessionStorage', CLAVE_SESION, id);
    return persona;
  }

  async salir() {
    this.escribir('sessionStorage', CLAVE_SESION, '');
  }

  alSalir() {
    return () => {};
  }

  reiniciar() {
    this.guardar(datosDeEjemplo(hoy()) as Estado);
  }

  alCambiar(avisar: () => void) {
    if (this.oyentes.size === 0) addEventListener('storage', this.alCambiarOtraPestana);
    this.oyentes.add(avisar);
    return () => {
      this.oyentes.delete(avisar);
      if (this.oyentes.size === 0) removeEventListener('storage', this.alCambiarOtraPestana);
    };
  }

  // --- propiedades

  async propiedades() {
    if (!(await this.esAdmin())) return [];
    return this.estado().propiedades.toSorted(porNombre);
  }

  async guardarPropiedad(datos: DatosPropiedad, id?: string) {
    await this.exigirAdmin();
    this.cambiar((e) => reemplazar(e.propiedades, { ...datos, id: id ?? nuevoId() }));
  }

  // --- huéspedes

  async huespedes() {
    if (!(await this.esAdmin())) return [];
    return this.estado().huespedes.toSorted(porNombre);
  }

  async guardarHuesped(datos: DatosHuesped, id: string = nuevoId()) {
    await this.exigirAdmin();
    this.exigir(errorDeHuesped(datos));
    this.cambiar((e) =>
      reemplazar(e.huespedes, {
        ...datos,
        id,
        correo: datos.correo || null,
        telefono: datos.telefono || null,
      }),
    );
    return id;
  }

  async borrarHuesped(id: string) {
    await this.exigirAdmin();
    this.cambiar((e) => {
      if (e.reservas.some((r) => r.huesped_id === id)) {
        throw new ErrorDeDatos(MENSAJES.huespedConReservas);
      }
      quitar(e.huespedes, id);
    });
  }

  // --- reservas

  async reservas(): Promise<Reserva[]> {
    if (!(await this.esAdmin())) return [];
    const e = this.estado();
    return e.reservas
      .map((r) => ({
        ...r,
        propiedad: nombreDe(e.propiedades, r.propiedad_id),
        huesped: nombreDe(e.huespedes, r.huesped_id),
        ganancia: redondear(r.precio_cliente - r.comision),
      }))
      .toSorted((a, b) => b.llegada.localeCompare(a.llegada));
  }

  async guardarReserva(datos: DatosReserva, id?: string) {
    await this.exigirAdmin();
    this.exigir(errorDeReserva(datos, await this.reservas(), id));
    this.cambiar((e) => reemplazar(e.reservas, { ...datos, id: id ?? nuevoId() }));
  }

  async borrarReserva(id: string) {
    await this.exigirAdmin();
    this.cambiar((e) => quitar(e.reservas, id));
  }

  // --- gastos

  async gastos(): Promise<Gasto[]> {
    if (!(await this.esAdmin())) return [];
    const e = this.estado();
    return e.gastos
      .map((g) => ({ ...g, propiedad: nombreDe(e.propiedades, g.propiedad_id) }))
      .toSorted((a, b) => b.fecha.localeCompare(a.fecha));
  }

  async guardarGasto(datos: DatosGasto, id?: string) {
    await this.exigirAdmin();
    this.cambiar((e) => reemplazar(e.gastos, { ...datos, id: id ?? nuevoId() }));
  }

  async borrarGasto(id: string) {
    await this.exigirAdmin();
    this.cambiar((e) => quitar(e.gastos, id));
  }

  // --- lista de limpieza de cada propiedad

  async plantilla(propiedadId: string) {
    if (!(await this.esAdmin())) return [];
    return this.estado()
      .plantillas.filter((p) => p.propiedad_id === propiedadId)
      .map(({ zona, descripcion }) => ({ zona, descripcion }));
  }

  async guardarPlantilla(propiedadId: string, pasos: PasoPlantilla[]) {
    await this.exigirAdmin();
    this.cambiar((e) => {
      e.plantillas = [
        ...e.plantillas.filter((p) => p.propiedad_id !== propiedadId),
        ...pasos.map((paso) => ({ ...paso, propiedad_id: propiedadId })),
      ];
    });
  }

  // --- limpiezas

  async limpiezas(): Promise<Limpieza[]> {
    return (await this.limpiezasVisibles()).map(({ lista, ...limpieza }) => limpieza);
  }

  async limpieza(id: string) {
    return (await this.limpiezasVisibles()).find((l) => l.id === id) ?? null;
  }

  async crearLimpieza(propiedadId: string, asignadaA: string) {
    await this.exigirAdmin();
    const pasos = await this.plantilla(propiedadId);
    if (pasos.length === 0) throw new ErrorDeDatos(MENSAJES.sinPlantilla);
    const id = nuevoId();
    this.cambiar((e) => {
      e.limpiezas.push({
        id,
        propiedad_id: propiedadId,
        asignada_a: asignadaA,
        estado: 'abierta',
        evidencia_inicial: null,
        evidencia_final: null,
        novedad: '',
        creada_at: new Date().toISOString(),
        cerrada_at: null,
        lista: pasos.map((paso) => ({ id: nuevoId(), ...paso, hecho: false })),
      });
    });
    return id;
  }

  async cambiarLimpieza(id: string, cambios: CambiosLimpieza) {
    const admin = await this.esAdmin();
    const actual = await this.limpiezaAbierta(id, admin);
    if (cambios.asignada_a && cambios.asignada_a !== actual.asignada_a && !admin) {
      throw new ErrorDeDatos(MENSAJES.sinPermiso);
    }
    if (cambios.estado === 'cerrada' && !admin && actual.hechos < actual.pasos) {
      throw new ErrorDeDatos(MENSAJES.faltanPasos);
    }
    this.cambiar((e) => {
      const limpieza = e.limpiezas.find((l) => l.id === id)!;
      const estabaCerrada = limpieza.estado === 'cerrada';
      Object.assign(limpieza, cambios);
      ordenarEstado(limpieza, estabaCerrada);
    });
  }

  async marcarPaso(pasoId: string, hecho: boolean) {
    const limpieza = (await this.limpiezasVisibles()).find((l) =>
      l.lista.some((p) => p.id === pasoId),
    );
    if (!limpieza) throw new ErrorDeDatos(MENSAJES.sinPermiso);
    if (limpieza.estado === 'cerrada') throw new ErrorDeDatos(MENSAJES.cerrada);
    if (!limpieza.evidencia_inicial) throw new ErrorDeDatos(MENSAJES.sinEvidencia);
    this.cambiar((e) => {
      e.limpiezas.flatMap((l) => l.lista).find((p) => p.id === pasoId)!.hecho = hecho;
    });
  }

  async subirEvidencia(id: string, momento: 'inicial' | 'final', archivo: File) {
    this.exigir(errorDeArchivo(archivo));
    await this.limpiezaAbierta(id, false);
    this.cambiar((e) => {
      const limpieza = e.limpiezas.find((l) => l.id === id)!;
      limpieza[`evidencia_${momento}`] = `${id}/${momento}-${archivo.name}`;
      ordenarEstado(limpieza, false);
    });
  }

  async verEvidencia() {
    return null;
  }

  // --- equipo

  async equipo() {
    const yo = await this.perfil();
    const { equipo } = this.estado();
    return yo?.rol === 'admin' ? equipo.toSorted(porNombre) : equipo.filter((p) => p.id === yo?.id);
  }

  async guardarPerfil(perfil: Perfil) {
    await this.exigirAdmin();
    this.cambiar((e) => {
      reemplazar(e.equipo, perfil);
      if (!e.equipo.some((p) => p.rol === 'admin')) throw new ErrorDeDatos(MENSAJES.ultimoAdmin);
    });
  }

  // --- interior

  private async limpiezasVisibles(): Promise<LimpiezaConPasos[]> {
    const yo = await this.perfil();
    const e = this.estado();
    return e.limpiezas
      .filter((l) => yo?.rol === 'admin' || l.asignada_a === yo?.id)
      .map(({ propiedad_id, ...limpieza }) => {
        const casa = e.propiedades.find((p) => p.id === propiedad_id);
        const llegadas = e.reservas
          .filter((r) => r.propiedad_id === propiedad_id && r.estado !== 'cancelada')
          .map((r) => r.llegada)
          .filter((dia) => dia >= fechaDe(new Date(limpieza.creada_at)))
          .toSorted();
        return {
          ...limpieza,
          propiedad: casa?.nombre ?? '',
          direccion: casa?.direccion ?? '',
          asignada: nombreDe(e.equipo, limpieza.asignada_a),
          proxima_llegada: llegadas[0] ?? null,
          pasos: limpieza.lista.length,
          hechos: limpieza.lista.filter((p) => p.hecho).length,
        };
      })
      .toSorted((a, b) => b.creada_at.localeCompare(a.creada_at));
  }

  private async limpiezaAbierta(id: string, aunqueEsteCerrada: boolean) {
    const limpieza = await this.limpieza(id);
    if (!limpieza) throw new ErrorDeDatos(MENSAJES.sinPermiso);
    if (limpieza.estado === 'cerrada' && !aunqueEsteCerrada) {
      throw new ErrorDeDatos(MENSAJES.cerrada);
    }
    return limpieza;
  }

  private async esAdmin() {
    return (await this.perfil())?.rol === 'admin';
  }

  private async exigirAdmin() {
    if (!(await this.esAdmin())) throw new ErrorDeDatos(MENSAJES.sinPermiso);
  }

  private exigir(error: string | null) {
    if (error) throw new ErrorDeDatos(error);
  }

  private estado(): Estado {
    const guardado = this.leer('localStorage', CLAVE);
    if (guardado) {
      try {
        return JSON.parse(guardado) as Estado;
      } catch {
        // Contenido dañado: se vuelve a los datos de ejemplo.
      }
    }
    const inicial = datosDeEjemplo(hoy()) as Estado;
    this.escribir('localStorage', CLAVE, JSON.stringify(inicial));
    return inicial;
  }

  /** Trabaja sobre una copia: si algo falla a mitad, no queda nada guardado. */
  private cambiar(hacer: (estado: Estado) => void) {
    const estado = this.estado();
    hacer(estado);
    this.guardar(estado);
  }

  private guardar(estado: Estado) {
    this.escribir('localStorage', CLAVE, JSON.stringify(estado));
    this.avisar();
  }

  private avisar() {
    this.oyentes.forEach((oyente) => oyente());
  }

  // Algunos navegadores bloquean el almacenamiento; ahí la demostración sigue en memoria.
  private leer(donde: Almacen, clave: string) {
    try {
      return window[donde].getItem(clave);
    } catch {
      return this.enMemoria.get(clave) ?? null;
    }
  }

  private escribir(donde: Almacen, clave: string, valor: string) {
    try {
      window[donde].setItem(clave, valor);
    } catch {
      this.enMemoria.set(clave, valor);
    }
  }
}

function ordenarEstado(limpieza: LimpiezaGuardada, estabaCerrada: boolean) {
  if (limpieza.estado === 'cerrada') {
    if (!estabaCerrada) limpieza.cerrada_at = new Date().toISOString();
  } else {
    limpieza.cerrada_at = null;
    limpieza.estado = limpieza.evidencia_inicial ? 'en_curso' : 'abierta';
  }
}

const nuevoId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const porNombre = (a: { nombre: string }, b: { nombre: string }) =>
  a.nombre.localeCompare(b.nombre, 'es');
const nombreDe = (lista: { id: string; nombre: string }[], id: string) =>
  lista.find((x) => x.id === id)?.nombre ?? '';

function reemplazar<T extends { id: string }>(lista: T[], elemento: T) {
  const donde = lista.findIndex((x) => x.id === elemento.id);
  if (donde < 0) lista.push(elemento);
  else lista[donde] = elemento;
}

function quitar(lista: { id: string }[], id: string) {
  const donde = lista.findIndex((x) => x.id === id);
  if (donde >= 0) lista.splice(donde, 1);
}
