import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Boton, Campo, Espera, Etiqueta, Hoja, Pagina, Vacio } from '../componentes/ui';
import { useConsulta, useRepositorio } from '../datos/contexto';
import type { Huesped } from '../datos/tipos';

const ORIGENES = { airbnb: 'Airbnb', directa: 'Directa', referido: 'Referido', otro: 'Otro' };
const nombreOrigen = (origen: string) => ORIGENES[origen as keyof typeof ORIGENES] ?? origen;

export function Huespedes() {
  const { datos, error } = useConsulta('huespedes');
  const [abierto, setAbierto] = useState<Huesped | 'nuevo' | null>(null);

  return (
    <Pagina
      titulo="Huéspedes"
      accion={
        <Boton tipo="principal" onClick={() => setAbierto('nuevo')}>
          <Plus size={18} /> Nuevo huésped
        </Boton>
      }
    >
      {!datos ? (
        <Espera error={error} />
      ) : datos.length === 0 ? (
        <Vacio>Todavía no hay huéspedes. También se crean al anotar una reserva.</Vacio>
      ) : (
        <ul className="tarjeta divide-borde divide-y overflow-hidden">
          {datos.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => setAbierto(h)}
                className="hover:bg-acento-suave flex w-full items-start justify-between gap-4 px-4 py-3 text-left"
              >
                <span className="min-w-0">
                  <span className="font-medium">{h.nombre}</span>
                  <span className="text-tenue block text-sm break-words">
                    {[h.correo, h.telefono].filter(Boolean).join(', ') || 'Sin contacto guardado'}
                  </span>
                  {h.nota && <span className="block text-sm">{h.nota}</span>}
                </span>
                <Etiqueta>{nombreOrigen(h.origen)}</Etiqueta>
              </button>
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <FormularioHuesped
          huesped={abierto === 'nuevo' ? null : abierto}
          alCerrar={() => setAbierto(null)}
        />
      )}
    </Pagina>
  );
}

function FormularioHuesped({
  huesped,
  alCerrar,
}: {
  huesped: Huesped | null;
  alCerrar: () => void;
}) {
  const repo = useRepositorio();
  const [f, setF] = useState({
    nombre: huesped?.nombre ?? '',
    origen: huesped?.origen ?? 'airbnb',
    correo: huesped?.correo ?? '',
    telefono: huesped?.telefono ?? '',
    consentimiento: huesped?.consentimiento ?? false,
    nota: huesped?.nota ?? '',
  });
  const cambiar = (cambios: Partial<typeof f>) => setF((antes) => ({ ...antes, ...cambios }));

  return (
    <Hoja
      titulo={huesped ? 'Editar huésped' : 'Nuevo huésped'}
      alCerrar={alCerrar}
      alGuardar={() =>
        repo.guardarHuesped(
          {
            ...f,
            nombre: f.nombre.trim(),
            nota: f.nota.trim(),
            correo: (f.consentimiento && f.correo.trim()) || null,
            telefono: (f.consentimiento && f.telefono.trim()) || null,
          },
          huesped?.id,
        )
      }
      alBorrar={huesped ? () => repo.borrarHuesped(huesped.id) : undefined}
    >
      <Campo nombre="Nombre">
        <input
          className="control"
          required
          pattern=".*\S.*"
          value={f.nombre}
          onChange={(e) => cambiar({ nombre: e.target.value })}
        />
      </Campo>
      <Campo nombre="Cómo llegó">
        <select
          className="control"
          value={f.origen}
          onChange={(e) => cambiar({ origen: e.target.value })}
        >
          {Object.entries(ORIGENES).map(([valor, nombre]) => (
            <option key={valor} value={valor}>
              {nombre}
            </option>
          ))}
        </select>
      </Campo>
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          className="accent-acento mt-0.5 size-5 shrink-0"
          checked={f.consentimiento}
          onChange={(e) => cambiar({ consentimiento: e.target.checked })}
        />
        <span>
          Dio permiso para guardar su contacto
          <span className="text-tenue block text-sm">
            Si lo retira, su correo y teléfono se borran.
          </span>
        </span>
      </label>
      {f.consentimiento && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo nombre="Correo">
            <input
              type="email"
              className="control"
              value={f.correo}
              onChange={(e) => cambiar({ correo: e.target.value })}
            />
          </Campo>
          <Campo nombre="Teléfono">
            <input
              type="tel"
              className="control"
              value={f.telefono}
              onChange={(e) => cambiar({ telefono: e.target.value })}
            />
          </Campo>
        </div>
      )}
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
