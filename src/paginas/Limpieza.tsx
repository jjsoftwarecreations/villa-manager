import { ArrowLeft, Camera, CircleCheck, LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Avance, Aviso, Boton, Campo, Espera, Pagina } from '../componentes/ui';
import { useAccion, useConsulta, usePerfil, useRepositorio } from '../datos/contexto';
import { cuando, momento } from '../datos/formatos';
import { hoy } from '../datos/reglas';
import type { LimpiezaConPasos, Momento, PasoLimpieza } from '../datos/tipos';
import { EstadoDeLimpieza } from './Limpiezas';

export function Limpieza() {
  const { id = '' } = useParams();
  const { datos, error } = useConsulta('limpieza', id);
  return (
    <Pagina
      titulo={datos?.propiedad ?? 'Limpieza'}
      accion={datos && <EstadoDeLimpieza estado={datos.estado} />}
    >
      <Link
        to="/limpiezas"
        className="text-tenue -mt-3 mb-4 inline-flex min-h-11 items-center gap-1.5 hover:underline"
      >
        <ArrowLeft size={18} /> Todas las limpiezas
      </Link>
      {datos ? (
        <Detalle limpieza={datos} />
      ) : datos === null ? (
        <Aviso tono="aviso">Esta limpieza no existe o no está asignada a tu cuenta.</Aviso>
      ) : (
        <Espera error={error} />
      )}
    </Pagina>
  );
}

function Detalle({ limpieza: l }: { limpieza: LimpiezaConPasos }) {
  const repo = useRepositorio();
  const esAdmin = usePerfil().rol === 'admin';
  const { ejecutar, enCurso, error } = useAccion();
  const cerrada = l.estado === 'cerrada';
  const bloqueada = cerrada || !l.evidencia_inicial;
  const completa = l.hechos === l.pasos;
  const zonas = [...new Set(l.lista.map((p) => p.zona))];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="grid gap-4">
        <p className="text-tenue">
          {l.direccion}
          {l.proxima_llegada && !cerrada && (
            <span className="text-tinta block font-medium">
              Llega gente {cuando(l.proxima_llegada, hoy())}.
            </span>
          )}
        </p>
        <Avance hechos={l.hechos} total={l.pasos} />
        {!cerrada && !l.evidencia_inicial && (
          <>
            <p className="bg-aviso-suave text-aviso flex gap-3 rounded-xl px-4 py-3 font-medium">
              <LockKeyhole size={20} className="mt-0.5 shrink-0" />
              La lista se abre cuando subas una foto o un video de cómo estaba la casa al llegar.
            </p>
            <Evidencia limpieza={l} momento="inicial" titulo="Al llegar" />
          </>
        )}
        <Aviso>{error}</Aviso>
        {zonas.map((zona) => {
          const pasos = l.lista.filter((p) => p.zona === zona);
          return (
            <fieldset
              key={zona}
              disabled={bloqueada}
              className="tarjeta px-2 pt-3 pb-2 disabled:opacity-60"
            >
              <legend className="contents">
                <span className="flex justify-between px-2 font-semibold">
                  {zona}
                  <span className="text-tenue text-sm font-normal tabular-nums">
                    {pasos.filter((p) => p.hecho).length} de {pasos.length}
                  </span>
                </span>
              </legend>
              {pasos.map((paso) => (
                <Paso
                  key={`${paso.id}${paso.hecho}`}
                  paso={paso}
                  alMarcar={(hecho) => ejecutar(() => repo.marcarPaso(paso.id, hecho))}
                />
              ))}
            </fieldset>
          );
        })}
      </div>

      <aside className="grid gap-4 lg:sticky lg:top-6">
        {l.evidencia_inicial && <Evidencia limpieza={l} momento="inicial" titulo="Al llegar" />}
        <Evidencia limpieza={l} momento="final" titulo="Al terminar" />
        <Novedad key={l.novedad} limpieza={l} />
        {cerrada ? (
          <>
            <p className="text-bien flex items-center gap-2 font-medium">
              <CircleCheck size={20} /> Cerrada el {momento(l.cerrada_at!)}
            </p>
            {esAdmin && (
              <Boton
                disabled={enCurso}
                onClick={() => ejecutar(() => repo.cambiarLimpieza(l.id, { estado: 'en_curso' }))}
              >
                Reabrir
              </Boton>
            )}
          </>
        ) : (
          (completa || esAdmin) && (
            <Boton
              tipo={completa ? 'principal' : 'normal'}
              disabled={enCurso}
              onClick={() => ejecutar(() => repo.cambiarLimpieza(l.id, { estado: 'cerrada' }))}
            >
              {completa ? 'Cerrar limpieza' : 'Cerrar aunque falten pasos'}
            </Boton>
          )
        )}
      </aside>
    </div>
  );
}

/** Se marca al instante; si la base no lo acepta, vuelve a como estaba. */
function Paso({
  paso,
  alMarcar,
}: {
  paso: PasoLimpieza;
  alMarcar: (hecho: boolean) => Promise<boolean>;
}) {
  const [hecho, setHecho] = useState(paso.hecho);
  return (
    <label className="hover:bg-acento-suave flex min-h-11 items-center gap-3 rounded-lg px-2 py-2">
      <input
        type="checkbox"
        checked={hecho}
        className="accent-acento size-5 shrink-0"
        onChange={async (e) => {
          const valor = e.target.checked;
          setHecho(valor);
          if (!(await alMarcar(valor))) setHecho(!valor);
        }}
      />
      <span className={hecho ? 'text-tenue line-through' : ''}>{paso.descripcion}</span>
    </label>
  );
}

function Evidencia({
  limpieza: l,
  momento: cual,
  titulo,
}: {
  limpieza: LimpiezaConPasos;
  momento: Momento;
  titulo: string;
}) {
  const repo = useRepositorio();
  const { ejecutar, enCurso, error, setError } = useAccion();
  const ruta = l[`evidencia_${cual}`];
  const espera = cual === 'final' && !l.evidencia_inicial;
  if (l.estado === 'cerrada' && !ruta) return null;

  async function abrir() {
    const direccion = await repo.verEvidencia(ruta!);
    if (direccion) window.open(direccion, '_blank', 'noopener');
    else setError('En la demostración los archivos no se guardan: solo se anota el nombre.');
  }

  return (
    <section className="tarjeta grid gap-3 px-4 py-3">
      <h2 className="flex items-center justify-between gap-2 font-semibold">
        {titulo}
        {ruta && <CircleCheck size={20} className="text-bien" aria-label="Con evidencia" />}
      </h2>
      {ruta && (
        <button
          type="button"
          onClick={() => ejecutar(abrir)}
          className="text-acento truncate text-left text-sm underline"
        >
          {ruta.split('/').at(-1)}
        </button>
      )}
      {l.estado !== 'cerrada' && !espera && (
        <div className="flex flex-wrap gap-2">
          <label
            className={`focus-within:outline-acento inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 font-semibold whitespace-nowrap outline-offset-2 focus-within:outline-2 ${ruta ? 'border-borde hover:bg-acento-suave border' : 'bg-acento text-sobre-acento hover:bg-acento-fuerte'}`}
          >
            <Camera size={18} />
            {enCurso ? 'Subiendo…' : ruta ? 'Cambiar' : 'Subir foto o video'}
            <input
              type="file"
              accept="image/*,video/*"
              disabled={enCurso}
              className="sr-only"
              onChange={(e) => {
                const archivo = e.target.files?.[0];
                e.target.value = '';
                if (archivo) void ejecutar(() => repo.subirEvidencia(l.id, cual, archivo));
              }}
            />
          </label>
          {repo.demo && !ruta && (
            <Boton
              className="flex-1"
              onClick={() =>
                ejecutar(() =>
                  repo.subirEvidencia(
                    l.id,
                    cual,
                    new File([''], 'recorrido.mp4', { type: 'video/mp4' }),
                  ),
                )
              }
            >
              Usar uno de ejemplo
            </Boton>
          )}
        </div>
      )}
      {espera && (
        <p className="text-tenue text-sm">Se activa después de la evidencia de llegada.</p>
      )}
      <Aviso>{error}</Aviso>
    </section>
  );
}

function Novedad({ limpieza: l }: { limpieza: LimpiezaConPasos }) {
  const repo = useRepositorio();
  const [texto, setTexto] = useState(l.novedad);
  const { ejecutar, enCurso, error } = useAccion();
  if (l.estado === 'cerrada' && !l.novedad) return null;

  return (
    <form
      className="tarjeta grid gap-3 px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        void ejecutar(() => repo.cambiarLimpieza(l.id, { novedad: texto.trim() }));
      }}
    >
      <Campo nombre="Novedades">
        <textarea
          rows={2}
          className="control"
          placeholder="Algo roto, perdido o por comprar"
          value={texto}
          readOnly={l.estado === 'cerrada'}
          onChange={(e) => setTexto(e.target.value)}
        />
      </Campo>
      {texto.trim() !== l.novedad && (
        <Boton type="submit" disabled={enCurso}>
          Guardar novedad
        </Boton>
      )}
      <Aviso>{error}</Aviso>
    </form>
  );
}
