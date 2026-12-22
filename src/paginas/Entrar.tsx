import { useState } from 'react';
import { Aviso, Boton, Campo } from '../componentes/ui';
import { useAccion } from '../datos/contexto';
import type { Repositorio } from '../datos/repositorio';
import type { Perfil } from '../datos/tipos';

const PERSONAS = [
  ['julia', 'Julia', 'Administración', 'Reservas, cuentas, huéspedes, limpiezas y equipo.'],
  ['elias', 'Elías', 'Limpieza', 'Solo sus limpiezas, sin precios ni huéspedes.'],
  ['rocio', 'Rocío', 'Limpieza', 'Tiene una limpieza por empezar.'],
] as const;

export function Entrar({
  repo,
  alEntrar,
}: {
  repo: Repositorio;
  alEntrar: (perfil: Perfil) => void;
}) {
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const { ejecutar, enCurso, error } = useAccion();
  const entrar = (quien: string, conClave = '') =>
    ejecutar(async () => alEntrar(await repo.entrar(quien, conClave)));

  return (
    <main className="bg-lateral grid min-h-dvh place-items-center p-4">
      <div className="bg-superficie w-full max-w-md rounded-2xl p-6 sm:p-8">
        <img src="./icono.svg" alt="" className="mb-4 size-12" />
        <h1 className="text-2xl font-bold tracking-tight">VillaManager</h1>
        <p className="text-tenue mb-6">Reservas, limpiezas y gastos de tus alojamientos.</p>

        {repo.demo ? (
          <>
            <p className="mb-3 font-medium">
              Es una demostración con datos inventados. ¿Como quién quieres entrar?
            </p>
            <ul className="grid gap-2">
              {PERSONAS.map(([id, nombre, papel, detalle]) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => entrar(id)}
                    className="border-borde hover:border-acento hover:bg-acento-suave w-full rounded-xl border px-4 py-3 text-left"
                  >
                    <span className="font-semibold">{nombre}</span>
                    <span className="text-acento font-medium">, {papel.toLowerCase()}</span>
                    <span className="text-tenue block text-sm">{detalle}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void entrar(correo, clave);
            }}
          >
            <Campo nombre="Correo">
              <input
                type="email"
                autoComplete="email"
                required
                className="control"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
              />
            </Campo>
            <Campo nombre="Clave">
              <input
                type="password"
                autoComplete="current-password"
                required
                className="control"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
              />
            </Campo>
            <Boton type="submit" tipo="principal" disabled={enCurso}>
              {enCurso ? 'Entrando…' : 'Entrar'}
            </Boton>
          </form>
        )}
        <Aviso className="mt-4">{error}</Aviso>
      </div>
    </main>
  );
}
