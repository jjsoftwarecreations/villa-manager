import { Aviso, Espera, Pagina } from '../componentes/ui';
import { useAccion, useConsulta, usePerfil, useRepositorio } from '../datos/contexto';
import type { Rol } from '../datos/tipos';

const QUE_VE: Record<Rol, string> = {
  admin: 'Ve y cambia todo.',
  limpieza: 'Solo ve las limpiezas que tiene asignadas, sin precios ni huéspedes.',
};

export function Equipo() {
  const yo = usePerfil();
  const repo = useRepositorio();
  const { datos, error: errorLeer } = useConsulta('equipo');
  const { ejecutar, enCurso, error } = useAccion();

  return (
    <Pagina titulo="Equipo">
      {!datos ? (
        <Espera error={errorLeer} />
      ) : (
        <div className="grid gap-4">
          <ul className="tarjeta divide-borde divide-y">
            {datos.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="font-medium">
                    {p.nombre}
                    {p.id === yo.id && <span className="text-tenue"> (tú)</span>}
                  </p>
                  <p className="text-tenue text-sm">{QUE_VE[p.rol]}</p>
                </div>
                <select
                  className="control w-auto"
                  aria-label={`Papel de ${p.nombre}`}
                  value={p.rol}
                  // Quitarse el permiso a uno mismo dejaría a la persona fuera a mitad de camino.
                  disabled={enCurso || p.id === yo.id}
                  onChange={(e) => {
                    const rol = e.target.value as Rol;
                    void ejecutar(() => repo.guardarPerfil({ ...p, rol }));
                  }}
                >
                  <option value="admin">Administración</option>
                  <option value="limpieza">Limpieza</option>
                </select>
              </li>
            ))}
          </ul>
          <Aviso>{error}</Aviso>
          {!repo.demo && (
            <p className="text-tenue text-sm">
              Las cuentas nuevas se crean en Supabase, en Authentication, y aparecen aquí como
              limpieza.
            </p>
          )}
        </div>
      )}
    </Pagina>
  );
}
