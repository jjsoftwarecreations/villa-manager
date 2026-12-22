import { Plus } from 'lucide-react';
import { useState } from 'react';
import { NOMBRE_CANAL, Ocupacion, describirReserva } from '../componentes/Ocupacion';
import {
  Aviso,
  Boton,
  CambiarMes,
  Campo,
  Espera,
  Etiqueta,
  Hoja,
  Pagina,
  Vacio,
} from '../componentes/ui';
import { useConsulta, useRepositorio } from '../datos/contexto';
import { contar, dinero, rango } from '../datos/formatos';
import {
  comisionEntre,
  diasEntre,
  hoy,
  mesDe,
  nochesEnMes,
  redondear,
  seCruzan,
} from '../datos/reglas';
import type { Canal, EstadoReserva, Huesped, Propiedad, Reserva } from '../datos/tipos';

const NOMBRE_ESTADO: Record<EstadoReserva, string> = {
  confirmada: 'Confirmada',
  completada: 'Completada',
  cancelada: 'Cancelada',
};
const TONO_ESTADO = { confirmada: 'bien', completada: 'neutro', cancelada: 'mal' } as const;

export function Reservas() {
  const [mes, setMes] = useState(mesDe(hoy()));
  const [abierta, setAbierta] = useState<Reserva | 'nueva' | null>(null);
  const reservas = useConsulta('reservas');
  const propiedades = useConsulta('propiedades');
  const huespedes = useConsulta('huespedes');

  if (!reservas.datos || !propiedades.datos || !huespedes.datos) {
    return (
      <Pagina titulo="Reservas">
        <Espera error={reservas.error ?? propiedades.error ?? huespedes.error} />
      </Pagina>
    );
  }

  const activas = propiedades.datos.filter((p) => p.activa);
  const delMes = reservas.datos
    .filter((r) => nochesEnMes(r, mes) > 0)
    .toSorted((a, b) => a.llegada.localeCompare(b.llegada));

  return (
    <Pagina
      titulo="Reservas"
      accion={
        <Boton tipo="principal" onClick={() => setAbierta('nueva')} disabled={activas.length === 0}>
          <Plus size={18} /> Nueva reserva
        </Boton>
      }
    >
      <div className="mb-3 flex justify-center sm:justify-start">
        <CambiarMes mes={mes} alCambiar={setMes} />
      </div>
      {activas.length === 0 ? (
        <Vacio>Primero crea una propiedad. Después podrás anotar sus reservas.</Vacio>
      ) : (
        <Ocupacion mes={mes} propiedades={activas} reservas={delMes} alElegir={setAbierta} />
      )}

      <ul className="mt-5 grid gap-3">
        {delMes.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => setAbierta(r)}
              className="tarjeta hover:border-acento flex w-full items-start justify-between gap-4 px-4 py-3 text-left"
            >
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  {r.huesped}
                  <Etiqueta tono={TONO_ESTADO[r.estado]}>{NOMBRE_ESTADO[r.estado]}</Etiqueta>
                </span>
                <span className="text-tenue block text-sm">
                  {r.propiedad}, {describirReserva(r)}, {contar(r.personas, 'persona')}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span
                  className={`block font-semibold tabular-nums ${r.estado === 'cancelada' ? 'line-through' : ''}`}
                >
                  {dinero(r.ganancia)}
                </span>
                <span className="text-tenue block text-sm">{NOMBRE_CANAL[r.canal]}</span>
              </span>
            </button>
          </li>
        ))}
        {delMes.length === 0 && activas.length > 0 && <Vacio>Sin reservas este mes.</Vacio>}
      </ul>

      {abierta && (
        <FormularioReserva
          reserva={abierta === 'nueva' ? null : abierta}
          reservas={reservas.datos}
          propiedades={propiedades.datos}
          huespedes={huespedes.datos}
          alCerrar={() => setAbierta(null)}
        />
      )}
    </Pagina>
  );
}

const NUEVO = 'nuevo';

function FormularioReserva({
  reserva,
  reservas,
  propiedades,
  huespedes,
  alCerrar,
}: {
  reserva: Reserva | null;
  reservas: Reserva[];
  propiedades: Propiedad[];
  huespedes: Huesped[];
  alCerrar: () => void;
}) {
  const repo = useRepositorio();
  const elegibles = propiedades.filter((p) => p.activa || p.id === reserva?.propiedad_id);
  const [f, setF] = useState({
    propiedad_id: reserva?.propiedad_id ?? (elegibles.length === 1 ? elegibles[0]!.id : ''),
    huesped_id: reserva?.huesped_id ?? '',
    huesped_nuevo: '',
    llegada: reserva?.llegada ?? '',
    salida: reserva?.salida ?? '',
    personas: String(reserva?.personas ?? 2),
    canal: (reserva?.canal ?? 'airbnb') as Canal,
    recibes: reserva ? String(reserva.ganancia) : '',
    paga: reserva ? String(reserva.precio_cliente) : '',
    costo_limpieza: reserva ? String(reserva.costo_limpieza) : '',
    estado: (reserva?.estado ?? 'confirmada') as EstadoReserva,
    nota: reserva?.nota ?? '',
  });
  // Los montos se proponen solos hasta que la persona escribe los suyos.
  const [montosPropios, setMontosPropios] = useState(reserva !== null);
  const conFechas = f.llegada !== '' && f.salida > f.llegada;

  function cambiar(cambios: Partial<typeof f>) {
    const siguiente = { ...f, ...cambios };
    const casa = propiedades.find((p) => p.id === siguiente.propiedad_id);
    if ('recibes' in cambios || 'paga' in cambios) setMontosPropios(true);
    else if (
      !montosPropios &&
      casa?.precio_noche &&
      siguiente.salida > siguiente.llegada &&
      siguiente.llegada
    ) {
      const recibes = redondear(casa.precio_noche * diasEntre(siguiente.llegada, siguiente.salida));
      siguiente.recibes = String(recibes);
      siguiente.paga = String(redondear(recibes / (1 - Math.min(casa.comision_pct, 99) / 100)));
    }
    setF(siguiente);
  }

  const recibes = Number(f.recibes) || 0;
  const paga = f.canal === 'airbnb' ? Number(f.paga) || 0 : recibes;
  const cruce = conFechas && reservas.find((r) => r.id !== reserva?.id && seCruzan(f, r));

  async function guardar() {
    const huesped_id =
      f.huesped_id === NUEVO
        ? await repo.guardarHuesped({
            nombre: f.huesped_nuevo.trim(),
            origen: f.canal,
            correo: null,
            telefono: null,
            consentimiento: false,
            nota: '',
          })
        : f.huesped_id;
    // Si la reserva falla después, el siguiente intento usa el huésped que ya se creó.
    setF((antes) => ({ ...antes, huesped_id }));
    await repo.guardarReserva(
      {
        propiedad_id: f.propiedad_id,
        huesped_id,
        llegada: f.llegada,
        salida: f.salida,
        personas: Number(f.personas),
        canal: f.canal,
        precio_cliente: paga,
        comision: comisionEntre(paga, recibes),
        costo_limpieza: Number(f.costo_limpieza) || 0,
        estado: f.estado,
        nota: f.nota.trim(),
      },
      reserva?.id,
    );
  }

  return (
    <Hoja
      titulo={reserva ? 'Editar reserva' : 'Nueva reserva'}
      alGuardar={guardar}
      alBorrar={reserva ? () => repo.borrarReserva(reserva.id) : undefined}
      alCerrar={alCerrar}
    >
      <Campo nombre="Propiedad">
        <select
          className="control"
          required
          value={f.propiedad_id}
          onChange={(e) => cambiar({ propiedad_id: e.target.value })}
        >
          <option value="">Elige una</option>
          {elegibles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </Campo>

      <Campo nombre="Huésped">
        <select
          className="control"
          required
          value={f.huesped_id}
          onChange={(e) => cambiar({ huesped_id: e.target.value })}
        >
          <option value="">Elige a alguien</option>
          <option value={NUEVO}>Es alguien nuevo</option>
          {f.huesped_id &&
            f.huesped_id !== NUEVO &&
            !huespedes.some((h) => h.id === f.huesped_id) && (
              <option value={f.huesped_id}>{f.huesped_nuevo}</option>
            )}
          {huespedes.map((h) => (
            <option key={h.id} value={h.id}>
              {h.nombre}
            </option>
          ))}
        </select>
      </Campo>
      {f.huesped_id === NUEVO && (
        <Campo nombre="Nombre del huésped">
          <input
            className="control"
            required
            pattern=".*\S.*"
            value={f.huesped_nuevo}
            onChange={(e) => cambiar({ huesped_nuevo: e.target.value })}
          />
        </Campo>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Campo nombre="Llega">
          <input
            type="date"
            className="control"
            required
            value={f.llegada}
            onChange={(e) => cambiar({ llegada: e.target.value })}
          />
        </Campo>
        <Campo
          nombre="Sale"
          ayuda={conFechas ? contar(diasEntre(f.llegada, f.salida), 'noche') : undefined}
        >
          <input
            type="date"
            className="control"
            required
            value={f.salida}
            onChange={(e) => cambiar({ salida: e.target.value })}
          />
        </Campo>
      </div>
      {cruce && (
        <Aviso tono="aviso">
          Se cruza con la reserva de {cruce.huesped}, {rango(cruce.llegada, cruce.salida)}.
        </Aviso>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Campo nombre="Personas">
          <input
            type="number"
            min="1"
            className="control"
            required
            value={f.personas}
            onChange={(e) => cambiar({ personas: e.target.value })}
          />
        </Campo>
        <Campo nombre="Canal">
          <select
            className="control"
            value={f.canal}
            onChange={(e) => cambiar({ canal: e.target.value as Canal })}
          >
            {Object.entries(NOMBRE_CANAL).map(([valor, nombre]) => (
              <option key={valor} value={valor}>
                {nombre}
              </option>
            ))}
          </select>
        </Campo>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Campo nombre="Recibes (USD)">
          <input
            type="number"
            min="0"
            step="0.01"
            className="control"
            required
            value={f.recibes}
            onChange={(e) => cambiar({ recibes: e.target.value })}
          />
        </Campo>
        {f.canal === 'airbnb' ? (
          <Campo
            nombre="Paga el huésped (USD)"
            ayuda={
              paga > 0 && paga >= recibes
                ? `Comisión: ${dinero(comisionEntre(paga, recibes))}`
                : undefined
            }
          >
            <input
              type="number"
              min="0"
              step="0.01"
              className="control"
              required
              value={f.paga}
              onChange={(e) => cambiar({ paga: e.target.value })}
            />
          </Campo>
        ) : (
          <p className="text-tenue self-end pb-2.5 text-sm">Directa: sin comisión.</p>
        )}
        <Campo nombre="Pago por limpieza (USD)">
          <input
            type="number"
            min="0"
            step="0.01"
            className="control"
            placeholder="0"
            value={f.costo_limpieza}
            onChange={(e) => cambiar({ costo_limpieza: e.target.value })}
          />
        </Campo>
        {reserva && (
          <Campo nombre="Estado">
            <select
              className="control"
              value={f.estado}
              onChange={(e) => cambiar({ estado: e.target.value as EstadoReserva })}
            >
              {Object.entries(NOMBRE_ESTADO).map(([valor, nombre]) => (
                <option key={valor} value={valor}>
                  {nombre}
                </option>
              ))}
            </select>
          </Campo>
        )}
      </div>

      <Campo nombre="Nota">
        <textarea
          rows={2}
          className="control"
          value={f.nota}
          onChange={(e) => cambiar({ nota: e.target.value })}
        />
      </Campo>
    </Hoja>
  );
}
