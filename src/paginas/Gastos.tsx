import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Boton, CambiarMes, Campo, Espera, Hoja, Pagina, Vacio } from '../componentes/ui';
import { useConsulta, useRepositorio } from '../datos/contexto';
import { dinero, fechaCorta } from '../datos/formatos';
import { hoy, mesDe, sumar } from '../datos/reglas';
import type { Gasto } from '../datos/tipos';

const CATEGORIAS = ['Servicios', 'Internet', 'Mantenimiento', 'Insumos', 'Impuestos', 'Otros'];

export function Gastos() {
  const [mes, setMes] = useState(mesDe(hoy()));
  const [abierto, setAbierto] = useState<Gasto | 'nuevo' | null>(null);
  const { datos, error } = useConsulta('gastos');
  const delMes = datos?.filter((g) => mesDe(g.fecha) === mes) ?? [];

  return (
    <Pagina
      titulo="Gastos"
      accion={
        <Boton tipo="principal" onClick={() => setAbierto('nuevo')}>
          <Plus size={18} /> Nuevo gasto
        </Boton>
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <CambiarMes mes={mes} alCambiar={setMes} />
        <p>
          Total{' '}
          <span className="text-lg font-bold tabular-nums">
            {dinero(sumar(delMes.map((g) => g.monto)))}
          </span>
        </p>
      </div>
      {!datos ? (
        <Espera error={error} />
      ) : delMes.length === 0 ? (
        <Vacio>Sin gastos este mes. El pago de cada limpieza se anota en su reserva.</Vacio>
      ) : (
        <ul className="tarjeta divide-borde divide-y overflow-hidden">
          {delMes.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                onClick={() => setAbierto(g)}
                className="hover:bg-acento-suave flex w-full items-start justify-between gap-4 px-4 py-3 text-left"
              >
                <span className="min-w-0">
                  <span className="font-medium">{g.categoria}</span>
                  <span className="text-tenue block text-sm">
                    {g.propiedad}, {fechaCorta(g.fecha)}
                    {g.nota && `. ${g.nota}`}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{dinero(g.monto)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <FormularioGasto
          gasto={abierto === 'nuevo' ? null : abierto}
          alCerrar={() => setAbierto(null)}
        />
      )}
    </Pagina>
  );
}

function FormularioGasto({ gasto, alCerrar }: { gasto: Gasto | null; alCerrar: () => void }) {
  const repo = useRepositorio();
  const propiedades = useConsulta('propiedades').datos ?? [];
  const [f, setF] = useState({
    propiedad_id: gasto?.propiedad_id ?? '',
    categoria: gasto?.categoria ?? CATEGORIAS[0]!,
    monto: gasto ? String(gasto.monto) : '',
    fecha: gasto?.fecha ?? hoy(),
    nota: gasto?.nota ?? '',
  });
  const cambiar = (cambios: Partial<typeof f>) => setF((antes) => ({ ...antes, ...cambios }));

  return (
    <Hoja
      titulo={gasto ? 'Editar gasto' : 'Nuevo gasto'}
      alCerrar={alCerrar}
      alGuardar={() =>
        repo.guardarGasto({ ...f, monto: Number(f.monto), nota: f.nota.trim() }, gasto?.id)
      }
      alBorrar={gasto ? () => repo.borrarGasto(gasto.id) : undefined}
    >
      <Campo nombre="Propiedad">
        <select
          className="control"
          required
          value={f.propiedad_id}
          onChange={(e) => cambiar({ propiedad_id: e.target.value })}
        >
          <option value="">Elige una</option>
          {propiedades
            .filter((p) => p.activa || p.id === gasto?.propiedad_id)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
        </select>
      </Campo>
      <Campo nombre="Categoría">
        <select
          className="control"
          value={f.categoria}
          onChange={(e) => cambiar({ categoria: e.target.value })}
        >
          {[...new Set([...CATEGORIAS, f.categoria])].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo nombre="Monto (USD)">
          <input
            type="number"
            min="0.01"
            step="0.01"
            className="control"
            required
            value={f.monto}
            onChange={(e) => cambiar({ monto: e.target.value })}
          />
        </Campo>
        <Campo nombre="Fecha">
          <input
            type="date"
            className="control"
            required
            value={f.fecha}
            onChange={(e) => cambiar({ fecha: e.target.value })}
          />
        </Campo>
      </div>
      <Campo nombre="Nota">
        <input
          className="control"
          value={f.nota}
          onChange={(e) => cambiar({ nota: e.target.value })}
        />
      </Campo>
    </Hoja>
  );
}
