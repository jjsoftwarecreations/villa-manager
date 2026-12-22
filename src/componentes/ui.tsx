import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useAccion } from '../datos/contexto';
import { nombreMes } from '../datos/formatos';
import { masMeses } from '../datos/reglas';

const ESTILO_BOTON = {
  principal: 'bg-acento text-sobre-acento hover:bg-acento-fuerte',
  normal: 'border border-borde bg-superficie hover:bg-acento-suave',
  peligro: 'text-mal hover:bg-mal-suave',
};

export function Boton({
  tipo = 'normal',
  className = '',
  ...resto
}: ComponentProps<'button'> & { tipo?: keyof typeof ESTILO_BOTON }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 font-semibold whitespace-nowrap transition-colors disabled:opacity-55 ${ESTILO_BOTON[tipo]} ${className}`}
      {...resto}
    />
  );
}

/** Etiqueta y ayuda alrededor de un control. */
export function Campo({
  nombre,
  ayuda,
  className = '',
  children,
}: {
  nombre: string;
  ayuda?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium">{nombre}</span>
      {children}
      {ayuda && <span className="text-tenue mt-1 block text-sm">{ayuda}</span>}
    </label>
  );
}

const ESTILO_AVISO = {
  mal: 'bg-mal-suave text-mal',
  aviso: 'bg-aviso-suave text-aviso',
  bien: 'bg-bien-suave text-bien',
};

export function Aviso({
  tono = 'mal',
  className = '',
  children,
}: {
  tono?: keyof typeof ESTILO_AVISO;
  className?: string;
  children: ReactNode;
}) {
  if (!children) return null;
  return (
    <p
      role={tono === 'mal' ? 'alert' : undefined}
      className={`rounded-lg px-4 py-3 text-sm font-medium ${ESTILO_AVISO[tono]} ${className}`}
    >
      {children}
    </p>
  );
}

const ESTILO_ETIQUETA = { ...ESTILO_AVISO, neutro: 'bg-acento-suave text-acento-fuerte' };

export function Etiqueta({
  tono = 'neutro',
  children,
}: {
  tono?: keyof typeof ESTILO_ETIQUETA;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${ESTILO_ETIQUETA[tono]}`}
    >
      {children}
    </span>
  );
}

export function Pagina({
  titulo,
  accion,
  children,
}: {
  titulo: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 lg:px-8 lg:py-7">
      <header className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{titulo}</h1>
        {accion}
      </header>
      {children}
    </div>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="tarjeta text-tenue px-5 py-8 text-center">{children}</p>;
}

/** Contenido que depende de una consulta: cargando, error o los datos. */
export function Espera({ error }: { error: string | null }) {
  return error ? (
    <Aviso>{error}</Aviso>
  ) : (
    <p className="text-tenue py-8 text-center" role="status">
      Cargando…
    </p>
  );
}

export function Avance({ hechos, total }: { hechos: number; total: number }) {
  return (
    <div className="flex items-center gap-3">
      <progress
        value={hechos}
        max={total || 1}
        aria-label="Pasos hechos"
        className="[&::-moz-progress-bar]:bg-acento [&::-webkit-progress-value]:bg-acento bg-acento-suave [&::-webkit-progress-bar]:bg-acento-suave h-2 flex-1 appearance-none overflow-hidden rounded-full border-0 [&::-webkit-progress-value]:transition-[inline-size]"
      />
      <span className="text-tenue text-sm tabular-nums">
        {hechos} de {total}
      </span>
    </div>
  );
}

export function CambiarMes({ mes, alCambiar }: { mes: string; alCambiar: (mes: string) => void }) {
  const clase = 'hover:bg-acento-suave grid size-11 place-items-center rounded-lg';
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        className={clase}
        aria-label="Mes anterior"
        onClick={() => alCambiar(masMeses(mes, -1))}
      >
        <ChevronLeft size={20} />
      </button>
      <span className="min-w-36 text-center font-semibold" aria-live="polite">
        {nombreMes(mes)}
      </span>
      <button
        type="button"
        className={clase}
        aria-label="Mes siguiente"
        onClick={() => alCambiar(masMeses(mes, 1))}
      >
        <ChevronRight size={20} />
      </button>
    </div>
  );
}

/** Ventana con un formulario. Se cierra sola cuando `alGuardar` termina bien. */
export function Hoja({
  titulo,
  guardar = 'Guardar',
  alGuardar,
  alBorrar,
  alCerrar,
  children,
}: {
  titulo: string;
  guardar?: string;
  alGuardar: () => Promise<unknown>;
  alBorrar?: () => Promise<unknown>;
  alCerrar: () => void;
  children: ReactNode;
}) {
  const ventana = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const [seguro, setSeguro] = useState(false);
  const { ejecutar, enCurso, error } = useAccion();

  useEffect(() => {
    if (!ventana.current?.open) ventana.current?.showModal();
  }, []);

  async function hacer(accion: () => Promise<unknown>) {
    if (await ejecutar(accion)) alCerrar();
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    void hacer(alGuardar);
  }

  return (
    <dialog
      ref={ventana}
      onClose={alCerrar}
      aria-labelledby={idTitulo}
      className="bg-superficie text-tinta m-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl p-0 sm:mb-auto sm:max-w-lg sm:rounded-2xl"
    >
      <form onSubmit={enviar} className="grid gap-4 p-5">
        <header className="flex items-center justify-between gap-3">
          <h2 id={idTitulo} className="text-lg font-bold">
            {titulo}
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={alCerrar}
            className="hover:bg-acento-suave -mr-2 grid size-11 place-items-center rounded-lg"
          >
            <X size={20} />
          </button>
        </header>
        {children}
        <Aviso>{error}</Aviso>
        <footer className="flex flex-wrap-reverse items-center justify-between gap-2">
          {alBorrar ? (
            // Dos toques: el primero pregunta, el segundo borra.
            <Boton
              tipo="peligro"
              disabled={enCurso}
              onClick={() => (seguro ? void hacer(alBorrar) : setSeguro(true))}
            >
              {seguro ? '¿Borrar definitivamente?' : 'Borrar'}
            </Boton>
          ) : (
            <span />
          )}
          <Boton type="submit" tipo="principal" disabled={enCurso} className="flex-1 sm:flex-none">
            {enCurso ? 'Guardando…' : guardar}
          </Boton>
        </footer>
      </form>
    </dialog>
  );
}
