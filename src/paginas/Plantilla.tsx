import { ArrowLeft, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Aviso, Boton, Campo, Espera, Pagina } from '../componentes/ui';
import { useAccion, useConsulta, useRepositorio } from '../datos/contexto';
import { PLANTILLA_SUGERIDA } from '../datos/ejemplo';
import type { PasoPlantilla } from '../datos/tipos';

export function Plantilla() {
  const { id = '' } = useParams();
  const repo = useRepositorio();
  const { datos: pasos, error: errorLeer } = useConsulta('plantilla', id);
  const casa = useConsulta('propiedades').datos?.find((p) => p.id === id);
  const { ejecutar, enCurso, error } = useAccion();
  const [zona, setZona] = useState('');
  const [descripcion, setDescripcion] = useState('');

  const guardar = (nuevos: PasoPlantilla[]) => ejecutar(() => repo.guardarPlantilla(id, nuevos));
  const zonas = [...new Set(pasos?.map((p) => p.zona))];

  return (
    <Pagina titulo={casa ? `Lista de limpieza de ${casa.nombre}` : 'Lista de limpieza'}>
      <Link
        to="/propiedades"
        className="text-tenue -mt-3 mb-4 inline-flex min-h-11 items-center gap-1.5 hover:underline"
      >
        <ArrowLeft size={18} /> Propiedades
      </Link>
      {!pasos ? (
        <Espera error={errorLeer} />
      ) : (
        <div className="grid max-w-2xl gap-4">
          <p className="text-tenue">
            Cada limpieza nueva copia esta lista. Cambiarla no toca las limpiezas que ya existen.
          </p>
          {pasos.length === 0 && (
            <Boton tipo="principal" disabled={enCurso} onClick={() => guardar(PLANTILLA_SUGERIDA)}>
              Empezar con una lista sugerida
            </Boton>
          )}
          {zonas.map((nombre) => (
            <section key={nombre} className="tarjeta px-4 py-3">
              <h2 className="font-semibold">{nombre}</h2>
              <ul>
                {pasos.map(
                  (paso, i) =>
                    paso.zona === nombre && (
                      <li key={i} className="flex items-center justify-between gap-3">
                        <span className="py-2">{paso.descripcion}</span>
                        <button
                          type="button"
                          aria-label={`Quitar «${paso.descripcion}»`}
                          disabled={enCurso}
                          onClick={() => guardar(pasos.filter((_, j) => j !== i))}
                          className="text-tenue hover:text-mal -mr-2 grid size-11 shrink-0 place-items-center rounded-lg"
                        >
                          <Trash2 size={18} />
                        </button>
                      </li>
                    ),
                )}
              </ul>
            </section>
          ))}
          <form
            className="tarjeta grid items-end gap-3 px-4 py-4 sm:grid-cols-[10rem_1fr_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              const nuevo = { zona: zona.trim(), descripcion: descripcion.trim() };
              if (await guardar([...pasos, nuevo])) setDescripcion('');
            }}
          >
            <Campo nombre="Zona">
              <input
                className="control"
                required
                pattern=".*\S.*"
                list="zonas"
                value={zona}
                onChange={(e) => setZona(e.target.value)}
              />
              <datalist id="zonas">
                {zonas.map((nombre) => (
                  <option key={nombre} value={nombre} />
                ))}
              </datalist>
            </Campo>
            <Campo nombre="Paso">
              <input
                className="control"
                required
                pattern=".*\S.*"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
              />
            </Campo>
            <Boton type="submit" disabled={enCurso}>
              Agregar
            </Boton>
          </form>
          <Aviso>{error}</Aviso>
        </div>
      )}
    </Pagina>
  );
}
