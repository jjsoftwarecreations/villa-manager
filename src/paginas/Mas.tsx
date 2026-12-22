import { ChevronRight, LogOut } from 'lucide-react';
import { Link } from 'react-router';
import { OTRAS } from '../componentes/Marco';
import { Boton, Pagina } from '../componentes/ui';

/** Solo en pantallas pequeñas: lo que no cabe en la barra de abajo. */
export function Mas({ alSalir }: { alSalir: () => void }) {
  return (
    <Pagina titulo="Más">
      <ul className="tarjeta divide-borde mb-4 divide-y">
        {OTRAS.map(({ a, nombre, icono: Icono }) => (
          <li key={a}>
            <Link to={a} className="flex min-h-14 items-center gap-3 px-4 font-medium">
              <Icono size={20} className="text-acento" />
              <span className="flex-1">{nombre}</span>
              <ChevronRight size={18} className="text-tenue" />
            </Link>
          </li>
        ))}
      </ul>
      <Boton onClick={alSalir}>
        <LogOut size={18} /> Salir
      </Boton>
    </Pagina>
  );
}
