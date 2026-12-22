import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Repositorio } from './repositorio';
import type { Perfil } from './tipos';

export const ContextoDatos = createContext<{ repo: Repositorio; perfil: Perfil } | null>(null);

function useContexto() {
  const contexto = useContext(ContextoDatos);
  if (!contexto) throw new Error('Falta ContextoDatos por encima de este componente.');
  return contexto;
}

export const useRepositorio = () => useContexto().repo;
export const usePerfil = () => useContexto().perfil;

type Lectura =
  | 'propiedades'
  | 'huespedes'
  | 'reservas'
  | 'gastos'
  | 'plantilla'
  | 'limpiezas'
  | 'limpieza'
  | 'equipo';

type Respuesta<L extends Lectura> = Awaited<ReturnType<Repositorio[L]>>;

export function mensajeDe(error: unknown): string {
  return error instanceof Error ? error.message : 'Algo no funcionó. Inténtalo de nuevo.';
}

/**
 * Pide datos y los vuelve a pedir cuando algo cambia, aquí o en otra pantalla.
 * Con `id` vacío no pide nada.
 */
export function useConsulta<L extends Lectura>(lectura: L, id?: string) {
  const repo = useRepositorio();
  const [respuesta, setRespuesta] = useState<{ de: string; datos: Respuesta<L> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const de = `${lectura}/${id ?? ''}`;

  useEffect(() => {
    const otraVez = () => setVuelta((n) => n + 1);
    const dejar = repo.alCambiar(otraVez);
    // Un celular corta la conexión en vivo con la pantalla apagada: al volver se pide otra vez.
    const alVolver = () => document.visibilityState === 'visible' && otraVez();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      dejar();
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [repo]);

  useEffect(() => {
    if (id === '') return;
    // Si llegan dos respuestas cruzadas, vale la del último pedido.
    let vigente = true;
    repo[lectura](id as string).then(
      (datos) => {
        if (!vigente) return;
        setRespuesta({ de, datos: datos as Respuesta<L> });
        setError(null);
      },
      (fallo) => vigente && setError(mensajeDe(fallo)),
    );
    return () => {
      vigente = false;
    };
  }, [repo, lectura, id, de, vuelta]);

  // Mientras llega la nueva respuesta no se muestra la de otro id.
  return { datos: respuesta?.de === de ? respuesta.datos : undefined, error };
}

/** Ejecuta una acción mostrando que está en curso y guardando el error, si lo hay. */
export function useAccion() {
  const [enCurso, setEnCurso] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ejecutar = useCallback(async (accion: () => Promise<unknown>) => {
    setEnCurso(true);
    setError(null);
    try {
      await accion();
      return true;
    } catch (fallo) {
      setError(mensajeDe(fallo));
      return false;
    } finally {
      setEnCurso(false);
    }
  }, []);
  return { ejecutar, enCurso, error, setError };
}
