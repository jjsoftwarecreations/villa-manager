import { useEffect, useMemo, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { Marco } from './componentes/Marco';
import { Aviso } from './componentes/ui';
import { ContextoDatos, mensajeDe } from './datos/contexto';
import type { Repositorio } from './datos/repositorio';
import type { Perfil } from './datos/tipos';
import { Entrar } from './paginas/Entrar';
import { Equipo } from './paginas/Equipo';
import { Gastos } from './paginas/Gastos';
import { Huespedes } from './paginas/Huespedes';
import { Inicio } from './paginas/Inicio';
import { Limpieza } from './paginas/Limpieza';
import { Limpiezas } from './paginas/Limpiezas';
import { Mas } from './paginas/Mas';
import { Plantilla } from './paginas/Plantilla';
import { Propiedades } from './paginas/Propiedades';
import { Reservas } from './paginas/Reservas';

export function App({ repo }: { repo: Repositorio }) {
  // undefined mientras se averigua si ya había una sesión abierta.
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    repo.perfil().then(setPerfil, (fallo) => setError(mensajeDe(fallo)));
    return repo.alSalir(() => setPerfil(null));
  }, [repo]);

  const contexto = useMemo(() => (perfil ? { repo, perfil } : null), [repo, perfil]);

  if (error) return <Aviso className="m-6">{error}</Aviso>;
  if (perfil === undefined) return null;
  if (!contexto) return <Entrar repo={repo} alEntrar={setPerfil} />;

  const salir = async () => {
    await repo.salir();
    location.hash = '';
    setPerfil(null);
  };

  return (
    <ContextoDatos value={contexto}>
      <HashRouter>
        <Routes>
          <Route element={<Marco alSalir={salir} />}>
            <Route path="limpiezas" element={<Limpiezas />} />
            <Route path="limpiezas/:id" element={<Limpieza />} />
            {contexto.perfil.rol === 'admin' ? (
              <>
                <Route index element={<Inicio />} />
                <Route path="reservas" element={<Reservas />} />
                <Route path="gastos" element={<Gastos />} />
                <Route path="huespedes" element={<Huespedes />} />
                <Route path="propiedades" element={<Propiedades />} />
                <Route path="propiedades/:id" element={<Plantilla />} />
                <Route path="equipo" element={<Equipo />} />
                <Route path="mas" element={<Mas alSalir={salir} />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </>
            ) : (
              <Route path="*" element={<Navigate to="/limpiezas" replace />} />
            )}
          </Route>
        </Routes>
      </HashRouter>
    </ContextoDatos>
  );
}
