import { ArrowDownLeft, ArrowUpRight, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { CambiarMes, Espera, Pagina, Vacio } from '../componentes/ui';
import { useConsulta, usePerfil } from '../datos/contexto';
import { contar, cuando, dinero, fechaLarga, porcentaje } from '../datos/formatos';
import { diasEntre, hoy, limpiezasUrgentes, masDias, mesDe, resumenDelMes } from '../datos/reglas';
import type { Limpieza, Reserva } from '../datos/tipos';

export function Inicio() {
  const perfil = usePerfil();
  const dia = hoy();
  const [mes, setMes] = useState(mesDe(dia));
  const reservas = useConsulta('reservas');
  const gastos = useConsulta('gastos');
  const propiedades = useConsulta('propiedades');
  const limpiezas = useConsulta('limpiezas');
  const error = reservas.error ?? gastos.error ?? propiedades.error ?? limpiezas.error;

  return (
    <Pagina titulo={`Hola, ${perfil.nombre.split(' ')[0]}`}>
      <p className="text-tenue -mt-5 mb-5">{fechaLarga(dia)}</p>
      {!reservas.datos || !gastos.datos || !propiedades.datos || !limpiezas.datos ? (
        <Espera error={error} />
      ) : (
        <div className="grid gap-6">
          <Urgentes limpiezas={limpiezasUrgentes(limpiezas.datos, dia)} dia={dia} />
          <section>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Cuentas del mes</h2>
              <CambiarMes mes={mes} alCambiar={setMes} />
            </div>
            <Cuentas
              {...resumenDelMes(
                mes,
                reservas.datos,
                gastos.datos,
                propiedades.datos.filter((p) => p.activa).map((p) => p.id),
              )}
            />
          </section>
          <Movimientos reservas={reservas.datos} dia={dia} />
        </div>
      )}
    </Pagina>
  );
}

function Urgentes({ limpiezas, dia }: { limpiezas: Limpieza[]; dia: string }) {
  if (limpiezas.length === 0) return null;
  return (
    <ul className="grid gap-2">
      {limpiezas.map((l) => (
        <li key={l.id}>
          <Link
            to={`/limpiezas/${l.id}`}
            className="bg-aviso-suave text-aviso flex items-start gap-3 rounded-xl px-4 py-3 font-medium hover:underline"
          >
            <TriangleAlert size={20} className="mt-0.5 shrink-0" />
            <span>
              {l.propiedad} recibe huéspedes {cuando(l.proxima_llegada!, dia)} y la limpieza{' '}
              {l.estado === 'abierta' ? 'no ha empezado' : `va en ${l.hechos} de ${l.pasos} pasos`}.
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Cuentas(resumen: ReturnType<typeof resumenDelMes>) {
  const cifras = [
    ['Ganancia de reservas', dinero(resumen.ganancia)],
    ['Limpieza y gastos', dinero(resumen.limpieza + resumen.gastos)],
    ['Resultado', dinero(resumen.resultado)],
    ['Ocupación', porcentaje(resumen.ocupacion)],
  ];
  return (
    <dl className="tarjeta grid grid-cols-2 lg:grid-cols-4">
      {cifras.map(([nombre, valor], i) => (
        <div
          key={nombre}
          className={`border-borde px-4 py-3 lg:border-t-0 lg:border-l lg:first:border-l-0 ${i > 1 ? 'border-t' : ''} ${i % 2 ? 'border-l' : ''}`}
        >
          <dt className="text-tenue text-sm">{nombre}</dt>
          <dd className="mt-0.5 text-xl font-bold tabular-nums lg:text-2xl">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Movimientos({ reservas, dia }: { reservas: Reserva[]; dia: string }) {
  const limite = masDias(dia, 7);
  const movimientos = reservas
    .filter((r) => r.estado !== 'cancelada')
    .flatMap((r) => [
      { llega: false, fecha: r.salida, r },
      { llega: true, fecha: r.llegada, r },
    ])
    .filter(({ fecha }) => fecha >= dia && fecha <= limite)
    .toSorted((a, b) => a.fecha.localeCompare(b.fecha) || Number(a.llega) - Number(b.llega));

  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">Próximos siete días</h2>
      {movimientos.length === 0 ? (
        <Vacio>Nadie llega ni sale en los próximos siete días.</Vacio>
      ) : (
        <ul className="tarjeta divide-borde divide-y">
          {movimientos.map(({ llega, fecha, r }) => (
            <li key={`${r.id}${llega}`} className="flex items-center gap-3 px-4 py-3">
              {llega ? (
                <ArrowDownLeft size={20} className="text-bien shrink-0" />
              ) : (
                <ArrowUpRight size={20} className="text-tenue shrink-0" />
              )}
              <p className="min-w-0 flex-1">
                <span className="font-medium">
                  {llega ? 'Llega' : 'Sale'} {r.huesped}
                </span>
                <span className="text-tenue block text-sm">
                  {r.propiedad}
                  {llega &&
                    `, ${contar(r.personas, 'persona')}, ${contar(diasEntre(r.llegada, r.salida), 'noche')}`}
                </span>
              </p>
              <span className="text-sm font-medium">{cuando(fecha, dia)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
