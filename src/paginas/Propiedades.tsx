import { ListChecks, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Boton, Campo, Espera, Etiqueta, Hoja, Pagina, Vacio } from '../componentes/ui';
import { useConsulta, useRepositorio } from '../datos/contexto';
import { dinero } from '../datos/formatos';
import type { Propiedad } from '../datos/tipos';

export function Propiedades() {
  const { datos, error } = useConsulta('propiedades');
  const [abierta, setAbierta] = useState<Propiedad | 'nueva' | null>(null);

  return (
    <Pagina
      titulo="Propiedades"
      accion={
        <Boton tipo="principal" onClick={() => setAbierta('nueva')}>
          <Plus size={18} /> Nueva propiedad
        </Boton>
      }
    >
      {!datos ? (
        <Espera error={error} />
      ) : datos.length === 0 ? (
        <Vacio>Crea tu primera propiedad para empezar.</Vacio>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {datos.map((p) => (
            <li key={p.id} className="tarjeta grid content-start gap-3 px-4 py-3">
              <div>
                <h2 className="flex items-center justify-between gap-3 font-semibold">
                  {p.nombre}
                  {!p.activa && <Etiqueta tono="aviso">Inactiva</Etiqueta>}
                </h2>
                <p className="text-tenue text-sm">{p.direccion || 'Sin dirección'}</p>
                <p className="mt-1 text-sm">
                  {p.precio_noche ? `${dinero(p.precio_noche)} por noche` : 'Sin precio por noche'},
                  comisión del {p.comision_pct} %
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Boton onClick={() => setAbierta(p)}>Editar</Boton>
                <Link
                  to={`/propiedades/${p.id}`}
                  className="border-borde hover:bg-acento-suave inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 font-semibold"
                >
                  <ListChecks size={18} /> Lista de limpieza
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      {abierta && (
        <FormularioPropiedad
          propiedad={abierta === 'nueva' ? null : abierta}
          alCerrar={() => setAbierta(null)}
        />
      )}
    </Pagina>
  );
}

function FormularioPropiedad({
  propiedad,
  alCerrar,
}: {
  propiedad: Propiedad | null;
  alCerrar: () => void;
}) {
  const repo = useRepositorio();
  const [f, setF] = useState({
    nombre: propiedad?.nombre ?? '',
    direccion: propiedad?.direccion ?? '',
    precio_noche: propiedad?.precio_noche ? String(propiedad.precio_noche) : '',
    comision_pct: String(propiedad?.comision_pct ?? 15),
    activa: propiedad?.activa ?? true,
  });
  const cambiar = (cambios: Partial<typeof f>) => setF((antes) => ({ ...antes, ...cambios }));

  return (
    <Hoja
      titulo={propiedad ? 'Editar propiedad' : 'Nueva propiedad'}
      alCerrar={alCerrar}
      alGuardar={() =>
        repo.guardarPropiedad(
          {
            nombre: f.nombre.trim(),
            direccion: f.direccion.trim(),
            precio_noche: f.precio_noche === '' ? null : Number(f.precio_noche),
            comision_pct: Number(f.comision_pct),
            activa: f.activa,
          },
          propiedad?.id,
        )
      }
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
      <Campo nombre="Dirección">
        <input
          className="control"
          value={f.direccion}
          onChange={(e) => cambiar({ direccion: e.target.value })}
        />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo nombre="Recibes por noche (USD)">
          <input
            type="number"
            min="0"
            step="0.01"
            className="control"
            value={f.precio_noche}
            onChange={(e) => cambiar({ precio_noche: e.target.value })}
          />
        </Campo>
        <Campo nombre="Comisión de la plataforma (%)">
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            className="control"
            required
            value={f.comision_pct}
            onChange={(e) => cambiar({ comision_pct: e.target.value })}
          />
        </Campo>
      </div>
      <p className="text-tenue text-sm">
        Con estos dos datos se proponen los montos de cada reserva nueva.
      </p>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="accent-acento size-5"
          checked={f.activa}
          onChange={(e) => cambiar({ activa: e.target.checked })}
        />
        Recibe reservas
      </label>
    </Hoja>
  );
}
