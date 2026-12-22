import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MENSAJES, hoy, masDias } from '../src/datos/reglas';
import type { Repositorio } from '../src/datos/repositorio';
import type { DatosHuesped, DatosReserva } from '../src/datos/tipos';

type Quien = 'admin' | 'limpieza' | 'otra';

export interface Escenario {
  /** Los datos vistos por esa persona: una administra, las otras dos limpian. */
  como(quien: Quien): Promise<Repositorio>;
  ids: Record<Quien, string>;
}

const FOTO = () => new File(['imagen'], 'sala antes.jpg', { type: 'image/jpeg' });

/**
 * Lo que promete `Repositorio`. Se ejecuta igual contra la demostración del navegador y
 * contra Supabase, así ninguna de las dos versiones se queda atrás.
 */
export function contrato(nombre: string, montar: () => Promise<Escenario>) {
  describe(nombre, () => {
    let repo: Repositorio;
    let como: Escenario['como'];
    let ids: Escenario['ids'];
    let casa: string;
    let huesped: string;

    beforeAll(async () => {
      ({ como, ids } = await montar());
    });

    beforeEach(async () => {
      repo = await como('admin');
      const nombreCasa = `Casa ${crypto.randomUUID()}`;
      await repo.guardarPropiedad({
        nombre: nombreCasa,
        direccion: 'Calle Falsa 123',
        activa: true,
        comision_pct: 15,
        precio_noche: 80,
      });
      casa = (await repo.propiedades()).find((p) => p.nombre === nombreCasa)!.id;
      huesped = await repo.guardarHuesped(unHuesped());
    });

    const unHuesped = (cambios: Partial<DatosHuesped> = {}): DatosHuesped => ({
      nombre: 'Persona de Prueba',
      origen: 'airbnb',
      correo: null,
      telefono: null,
      consentimiento: false,
      nota: '',
      ...cambios,
    });

    const unaReserva = (desde: number, hasta: number, cambios: Partial<DatosReserva> = {}) => ({
      propiedad_id: casa,
      huesped_id: huesped,
      llegada: masDias(hoy(), desde),
      salida: masDias(hoy(), hasta),
      personas: 2,
      canal: 'airbnb' as const,
      precio_cliente: 230,
      comision: 30.5,
      costo_limpieza: 20,
      estado: 'confirmada' as const,
      nota: '',
      ...cambios,
    });

    const reservasDeCasa = async () =>
      (await repo.reservas()).filter((r) => r.propiedad_id === casa);

    async function unaLimpieza(quien: string) {
      await repo.guardarPlantilla(casa, [
        { zona: 'Cocina', descripcion: 'Lavar platos' },
        { zona: 'Baño', descripcion: 'Cambiar toallas' },
      ]);
      return repo.crearLimpieza(casa, quien);
    }

    describe('reservas', () => {
      it('calcula la ganancia y trae los nombres', async () => {
        await repo.guardarReserva(unaReserva(1, 3));
        expect(await reservasDeCasa()).toMatchObject([
          { ganancia: 199.5, huesped: 'Persona de Prueba', llegada: masDias(hoy(), 1) },
        ]);
      });

      it('no permite dos reservas cruzadas en la misma casa', async () => {
        await repo.guardarReserva(unaReserva(1, 5));
        await expect(repo.guardarReserva(unaReserva(4, 6))).rejects.toThrow(MENSAJES.cruce);
        await expect(repo.guardarReserva(unaReserva(0, 9))).rejects.toThrow(MENSAJES.cruce);
        expect(await reservasDeCasa()).toHaveLength(1);
      });

      it('deja llegar a otra persona el mismo día de salida', async () => {
        await repo.guardarReserva(unaReserva(1, 5));
        await repo.guardarReserva(unaReserva(5, 7));
        expect(await reservasDeCasa()).toHaveLength(2);
      });

      it('una cancelada no ocupa, y reactivarla sobre otra da error', async () => {
        await repo.guardarReserva(unaReserva(1, 5, { estado: 'cancelada' }));
        const cancelada = (await reservasDeCasa())[0]!;
        await repo.guardarReserva(unaReserva(2, 4));
        await expect(repo.guardarReserva(unaReserva(1, 5), cancelada.id)).rejects.toThrow(
          MENSAJES.cruce,
        );
      });

      it('mover una reserva no choca consigo misma', async () => {
        await repo.guardarReserva(unaReserva(1, 5));
        const { id } = (await reservasDeCasa())[0]!;
        await repo.guardarReserva(unaReserva(2, 6), id);
        expect((await reservasDeCasa())[0]).toMatchObject({ id, llegada: masDias(hoy(), 2) });
      });

      it('rechaza fechas al revés y comisiones imposibles', async () => {
        await expect(repo.guardarReserva(unaReserva(3, 3))).rejects.toThrow(MENSAJES.fechas);
        await expect(repo.guardarReserva(unaReserva(1, 2, { comision: 500 }))).rejects.toThrow(
          MENSAJES.comision,
        );
      });

      it('se puede borrar', async () => {
        await repo.guardarReserva(unaReserva(1, 5));
        await repo.borrarReserva((await reservasDeCasa())[0]!.id);
        expect(await reservasDeCasa()).toEqual([]);
      });
    });

    describe('huéspedes', () => {
      const buscar = async () => (await repo.huespedes()).find((h) => h.id === huesped);

      it('sin permiso no guarda el contacto', async () => {
        const datos = unHuesped({ correo: 'persona@example.com' });
        await expect(repo.guardarHuesped(datos, huesped)).rejects.toThrow(MENSAJES.contacto);
      });

      it('retirar el permiso borra el contacto', async () => {
        const contacto = { correo: 'persona@example.com', telefono: '555-0100' };
        await repo.guardarHuesped(unHuesped({ ...contacto, consentimiento: true }), huesped);
        expect(await buscar()).toMatchObject({ ...contacto, consentimiento: true });
        await repo.guardarHuesped(unHuesped(), huesped);
        expect(await buscar()).toMatchObject({ correo: null, telefono: null });
      });

      it('no se borra a quien tiene reservas', async () => {
        await repo.guardarReserva(unaReserva(1, 3));
        await expect(repo.borrarHuesped(huesped)).rejects.toThrow(MENSAJES.huespedConReservas);
        await repo.borrarReserva((await reservasDeCasa())[0]!.id);
        await repo.borrarHuesped(huesped);
        expect(await buscar()).toBeUndefined();
      });
    });

    it('guarda, corrige y borra gastos', async () => {
      const gasto = {
        propiedad_id: casa,
        categoria: 'Insumos',
        monto: 12.35,
        fecha: hoy(),
        nota: '',
      };
      const deCasa = async () => (await repo.gastos()).filter((g) => g.propiedad_id === casa);
      await repo.guardarGasto(gasto);
      const { id } = (await deCasa())[0]!;
      await repo.guardarGasto({ ...gasto, monto: 13 }, id);
      expect(await deCasa()).toMatchObject([{ id, monto: 13 }]);
      await repo.borrarGasto(id);
      expect(await deCasa()).toEqual([]);
    });

    describe('limpiezas', () => {
      it('sin lista de limpieza no se crea', async () => {
        await expect(repo.crearLimpieza(casa, ids.limpieza)).rejects.toThrow(MENSAJES.sinPlantilla);
      });

      it('copia la lista: cambiarla después no toca las anteriores', async () => {
        const id = await unaLimpieza(ids.limpieza);
        await repo.guardarPlantilla(casa, [{ zona: 'Patio', descripcion: 'Barrer' }]);
        expect((await repo.limpieza(id))!.lista.map((p) => p.descripcion)).toEqual([
          'Lavar platos',
          'Cambiar toallas',
        ]);
        expect(await repo.plantilla(casa)).toEqual([{ zona: 'Patio', descripcion: 'Barrer' }]);
      });

      it('sin evidencia inicial no se marca ningún paso', async () => {
        const id = await unaLimpieza(ids.limpieza);
        repo = await como('limpieza');
        const { lista } = (await repo.limpieza(id))!;
        await expect(repo.marcarPaso(lista[0]!.id, true)).rejects.toThrow(MENSAJES.sinEvidencia);
      });

      it('recorre abierta, en curso y cerrada', async () => {
        const id = await unaLimpieza(ids.limpieza);
        await repo.guardarReserva(unaReserva(2, 4));
        repo = await como('limpieza');
        expect(await repo.limpieza(id)).toMatchObject({
          estado: 'abierta',
          direccion: 'Calle Falsa 123',
          proxima_llegada: masDias(hoy(), 2),
          pasos: 2,
          hechos: 0,
        });

        await repo.subirEvidencia(id, 'inicial', FOTO());
        expect((await repo.limpieza(id))!.estado).toBe('en_curso');

        const { lista } = (await repo.limpieza(id))!;
        await repo.marcarPaso(lista[0]!.id, true);
        await expect(repo.cambiarLimpieza(id, { estado: 'cerrada' })).rejects.toThrow(
          MENSAJES.faltanPasos,
        );
        await repo.marcarPaso(lista[1]!.id, true);
        await repo.cambiarLimpieza(id, { novedad: 'Falta una taza' });
        await repo.cambiarLimpieza(id, { estado: 'cerrada' });

        const cerrada = (await repo.limpieza(id))!;
        expect(cerrada).toMatchObject({ estado: 'cerrada', hechos: 2, novedad: 'Falta una taza' });
        expect(cerrada.cerrada_at).not.toBeNull();
        await expect(repo.marcarPaso(lista[0]!.id, false)).rejects.toThrow(MENSAJES.cerrada);
        await expect(repo.cambiarLimpieza(id, { estado: 'en_curso' })).rejects.toThrow(
          MENSAJES.cerrada,
        );

        repo = await como('admin');
        await repo.cambiarLimpieza(id, { estado: 'en_curso' });
        expect(await repo.limpieza(id)).toMatchObject({ estado: 'en_curso', cerrada_at: null });
      });

      it('solo acepta fotos o videos', async () => {
        const id = await unaLimpieza(ids.admin);
        const texto = new File(['hola'], 'nota.txt', { type: 'text/plain' });
        await expect(repo.subirEvidencia(id, 'inicial', texto)).rejects.toThrow('foto o un video');
      });

      it('avisa en vivo a las otras pantallas', async () => {
        const id = await unaLimpieza(ids.limpieza);
        let avisos = 0;
        const dejar = repo.alCambiar(() => avisos++);
        repo = await como('limpieza');
        // La conexión tarda un momento en abrirse: se repite el cambio hasta que llegue uno.
        await expect
          .poll(
            async () => {
              await repo.cambiarLimpieza(id, { novedad: `Aviso ${Math.random()}` });
              return avisos;
            },
            { timeout: 20_000, interval: 1000 },
          )
          .toBeGreaterThan(0);
        dejar();
      });
    });

    describe('quien limpia', () => {
      it('no ve precios, huéspedes, reservas ni gastos', async () => {
        await repo.guardarReserva(unaReserva(1, 3));
        repo = await como('limpieza');
        expect(await repo.propiedades()).toEqual([]);
        expect(await repo.huespedes()).toEqual([]);
        expect(await repo.reservas()).toEqual([]);
        expect(await repo.gastos()).toEqual([]);
        expect(await repo.plantilla(casa)).toEqual([]);
        expect(await repo.equipo()).toMatchObject([{ id: ids.limpieza }]);
      });

      it('no escribe nada de eso', async () => {
        repo = await como('limpieza');
        const intentos = [
          () => repo.guardarReserva(unaReserva(1, 3)),
          () => repo.guardarHuesped(unHuesped()),
          () => repo.borrarHuesped(huesped),
          () =>
            repo.guardarGasto({
              propiedad_id: casa,
              categoria: 'Otros',
              monto: 1,
              fecha: hoy(),
              nota: '',
            }),
          () => repo.crearLimpieza(casa, ids.limpieza),
          () => repo.guardarPerfil({ id: ids.limpieza, nombre: 'Yo', rol: 'admin' }),
        ];
        for (const intento of intentos) {
          await expect(intento()).rejects.toThrow(MENSAJES.sinPermiso);
        }
      });

      it('solo ve y toca sus propias limpiezas', async () => {
        const id = await unaLimpieza(ids.limpieza);
        repo = await como('otra');
        expect(await repo.limpieza(id)).toBeNull();
        expect((await repo.limpiezas()).some((l) => l.id === id)).toBe(false);
        await expect(repo.cambiarLimpieza(id, { novedad: 'x' })).rejects.toThrow(
          MENSAJES.sinPermiso,
        );
        repo = await como('limpieza');
        await expect(repo.cambiarLimpieza(id, { asignada_a: ids.otra })).rejects.toThrow(
          MENSAJES.sinPermiso,
        );
      });
    });

    it('siempre queda alguien en administración', async () => {
      const yo = (await repo.equipo()).find((p) => p.id === ids.admin)!;
      await expect(repo.guardarPerfil({ ...yo, rol: 'limpieza' })).rejects.toThrow(
        MENSAJES.ultimoAdmin,
      );
    });
  });
}
