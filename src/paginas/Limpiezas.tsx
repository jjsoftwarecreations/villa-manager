import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Avance, Boton, Campo, Espera, Etiqueta, Hoja, Pagina, Vacio } from '../componentes/ui';
import { useConsulta, usePerfil, useRepositorio } from '../datos/contexto';
import { cuando, momento } from '../datos/formatos';
import { hoy } from '../datos/reglas';
import type { EstadoLimpieza, Limpieza } from '../datos/tipos';

export function EstadoDeLimpieza({ estado }: { estado: EstadoLimpieza }) {
  if (estado === 'abierta') return <Etiqueta tono="aviso">Por empezar</Etiqueta>;
  if (estado === 'en_curso') return <Etiqueta>En curso</Etiqueta>;
  return <Etiqueta tono="bien">Cerrada</Etiqueta>;
}

export function Limpiezas() {
  const esAdmin = usePerfil().rol === 'admin';
  const { datos, error } = useConsulta('limpiezas');
  const [creando, setCreando] = useState(false);
  const pendientes = datos?.filter((l) => l.estado !== 'cerrada') ?? [];
  const cerradas = datos?.filter((l) => l.estado === 'cerrada') ?? [];

  return (
    <Pagina
      titulo={esAdmin ? 'Limpiezas' : 'Mis limpiezas'}
      accion={
        esAdmin && (
          <Boton tipo="principal" onClick={() => setCreando(true)}>
            <Plus size={18} /> Nueva limpieza
          </Boton>
        )
      }
    >
      {!datos ? (
        <Espera error={error} />
      ) : (
        <div className="grid gap-6">
          {pendientes.length ? (
            <Lista limpiezas={pendientes} conPersona={esAdmin} />
          ) : (
            <Vacio>No hay limpiezas pendientes.</Vacio>
          )}
          {cerradas.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-bold">Cerradas</h2>
              <Lista limpiezas={cerradas} conPersona={esAdmin} />
            </section>
          )}
        </div>
      )}
      {creando && <NuevaLimpieza alCerrar={() => setCreando(false)} />}
    </Pagina>
  );
}

function Lista({ limpiezas, conPersona }: { limpiezas: Limpieza[]; conPersona: boolean }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {limpiezas.map((l) => (
        <li key={l.id}>
          <Link
            to={`/limpiezas/${l.id}`}
            className="tarjeta hover:border-acento grid h-full content-start gap-2 px-4 py-3"
          >
            <span className="flex items-center justify-between gap-3">
              <span className="truncate font-semibold">{l.propiedad}</span>
              <EstadoDeLimpieza estado={l.estado} />
            </span>
            <span className="text-tenue text-sm">
              {conPersona ? l.asignada : l.direccion}
              {l.cerrada_at
                ? `, cerrada el ${momento(l.cerrada_at)}`
                : l.proxima_llegada && `, llega gente ${cuando(l.proxima_llegada, hoy())}`}
            </span>
            {l.estado !== 'cerrada' && <Avance hechos={l.hechos} total={l.pasos} />}
            {l.novedad && <span className="text-aviso text-sm font-medium">{l.novedad}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function NuevaLimpieza({ alCerrar }: { alCerrar: () => void }) {
  const repo = useRepositorio();
  const navegar = useNavigate();
  const propiedades = useConsulta('propiedades').datos?.filter((p) => p.activa) ?? [];
  const equipo = useConsulta('equipo').datos ?? [];
  const [propiedad, setPropiedad] = useState('');
  const [persona, setPersona] = useState('');

  return (
    <Hoja
      titulo="Nueva limpieza"
      guardar="Crear"
      alCerrar={alCerrar}
      alGuardar={async () => {
        await navegar(`/limpiezas/${await repo.crearLimpieza(propiedad, persona)}`);
      }}
    >
      <Campo nombre="Propiedad" ayuda="Se copia su lista de limpieza.">
        <select
          className="control"
          required
          value={propiedad}
          onChange={(e) => setPropiedad(e.target.value)}
        >
          <option value="">Elige una</option>
          {propiedades.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </Campo>
      <Campo nombre="Quién la hace">
        <select
          className="control"
          required
          value={persona}
          onChange={(e) => setPersona(e.target.value)}
        >
          <option value="">Elige a alguien</option>
          {equipo.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </Campo>
    </Hoja>
  );
}
