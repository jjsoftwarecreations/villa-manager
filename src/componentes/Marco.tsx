import {
  Building2,
  CalendarDays,
  Ellipsis,
  House,
  LogOut,
  Receipt,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { usePerfil, useRepositorio } from '../datos/contexto';
import { RepositorioDemo } from '../datos/demo';

const INICIO = { a: '/', nombre: 'Inicio', icono: House };
const RESERVAS = { a: '/reservas', nombre: 'Reservas', icono: CalendarDays };
const LIMPIEZAS = { a: '/limpiezas', nombre: 'Limpiezas', icono: Sparkles };
const GASTOS = { a: '/gastos', nombre: 'Gastos', icono: Receipt };
export const OTRAS = [
  { a: '/huespedes', nombre: 'Huéspedes', icono: UserRound },
  { a: '/propiedades', nombre: 'Propiedades', icono: Building2 },
  { a: '/equipo', nombre: 'Equipo', icono: Users },
];
const PRINCIPALES = [INICIO, RESERVAS, LIMPIEZAS, GASTOS];

export function Marco({ alSalir }: { alSalir: () => void }) {
  const perfil = usePerfil();
  const esAdmin = perfil.rol === 'admin';
  const salir = (
    <button
      type="button"
      onClick={alSalir}
      className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium text-white/85 hover:bg-white/10"
    >
      <LogOut size={19} /> Salir
    </button>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[14rem_1fr]">
      <div className="bg-lateral text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-3">
        <div className="flex items-center justify-between px-4 py-1 lg:px-3 lg:py-4">
          <span className="text-lg font-bold">VillaManager</span>
          <span className={esAdmin ? 'hidden' : 'lg:hidden'}>{salir}</span>
        </div>
        <nav className="hidden lg:grid lg:gap-1" aria-label="Secciones">
          {(esAdmin ? [...PRINCIPALES, ...OTRAS] : [LIMPIEZAS]).map(
            ({ a, nombre, icono: Icono }) => (
              <NavLink
                key={a}
                to={a}
                end={a === '/'}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium ${isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10'}`
                }
              >
                <Icono size={19} /> {nombre}
              </NavLink>
            ),
          )}
        </nav>
        <div className="mt-auto hidden border-t border-white/15 pt-3 lg:grid">
          <p className="px-3 pb-1 text-sm text-white/70">{perfil.nombre}</p>
          {salir}
        </div>
      </div>

      <div className={esAdmin ? 'pb-20 lg:pb-0' : ''}>
        <FranjaDemo />
        <main>
          <Outlet />
        </main>
      </div>

      {esAdmin && (
        <nav
          aria-label="Secciones"
          className="border-borde bg-superficie fixed inset-x-0 bottom-0 z-10 flex border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          {[...PRINCIPALES, { a: '/mas', nombre: 'Más', icono: Ellipsis }].map(
            ({ a, nombre, icono: Icono }) => (
              <NavLink
                key={a}
                to={a}
                end={a === '/'}
                className={({ isActive }) =>
                  `flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium ${isActive ? 'text-acento' : 'text-tenue'}`
                }
              >
                <Icono size={22} /> {nombre}
              </NavLink>
            ),
          )}
        </nav>
      )}
    </div>
  );
}

function FranjaDemo(): ReactNode {
  const repo = useRepositorio();
  if (!(repo instanceof RepositorioDemo)) return null;
  return (
    <p className="bg-acento-suave flex flex-wrap items-center justify-center gap-x-3 px-4 text-sm">
      Demostración con datos inventados
      <button
        type="button"
        onClick={() => repo.reiniciar()}
        className="text-acento min-h-10 font-semibold underline"
      >
        Reiniciar
      </button>
    </p>
  );
}
