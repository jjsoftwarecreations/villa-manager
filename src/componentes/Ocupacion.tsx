import { contar, fechaCorta, rango } from '../datos/formatos';
import { diasEntre, hoy, masMeses } from '../datos/reglas';
import type { Canal, Propiedad, Reserva } from '../datos/tipos';

const COLOR: Record<Canal, string> = { airbnb: 'bg-airbnb', directa: 'bg-directa' };
export const NOMBRE_CANAL: Record<Canal, string> = { airbnb: 'Airbnb', directa: 'Directa' };

/** Un renglón por casa y una barra por reserva, de medio día a medio día. */
export function Ocupacion({
  mes,
  propiedades,
  reservas,
  alElegir,
}: {
  mes: string;
  propiedades: Propiedad[];
  reservas: Reserva[];
  alElegir: (reserva: Reserva) => void;
}) {
  const inicio = `${mes}-01`;
  const dias = diasEntre(inicio, `${masMeses(mes, 1)}-01`);
  const lugar = (dia: number) => `${(Math.min(Math.max(dia, 0), dias) / dias) * 100}%`;
  const diaDeHoy = diasEntre(inicio, hoy());
  const marcas = [1, 8, 15, 22, 29].filter((dia) => dia <= dias);

  return (
    <section className="tarjeta overflow-hidden p-4" aria-label="Ocupación del mes">
      <div className="text-tenue mb-3 flex flex-wrap justify-end gap-x-4 gap-y-1 text-sm">
        {(['airbnb', 'directa'] as const).map((canal) => (
          <span key={canal} className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-sm ${COLOR[canal]}`} />
            {NOMBRE_CANAL[canal]}
          </span>
        ))}
      </div>
      <div className="grid gap-x-4 sm:grid-cols-[9rem_1fr]">
        <span className="hidden sm:block" />
        <div className="text-tenue relative h-5 text-xs" aria-hidden="true">
          {marcas.map((dia) => (
            <span key={dia} className="absolute" style={{ left: lugar(dia - 1) }}>
              {dia}
            </span>
          ))}
        </div>
        {propiedades.map((casa) => (
          <div key={casa.id} className="contents">
            <p className="self-center truncate pt-2 text-sm font-medium sm:pt-0">{casa.nombre}</p>
            <div className="border-borde relative h-11 border-t">
              {marcas.map((dia) => (
                <span
                  key={dia}
                  className="border-borde absolute inset-y-0 border-l"
                  style={{ left: lugar(dia - 1) }}
                />
              ))}
              {reservas
                .filter((r) => r.propiedad_id === casa.id && r.estado !== 'cancelada')
                .map((r) => {
                  const desde = diasEntre(inicio, r.llegada) + 0.5;
                  const hasta = diasEntre(inicio, r.salida) + 0.5;
                  if (hasta <= 0 || desde >= dias) return null;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => alElegir(r)}
                      title={`${r.huesped}, ${rango(r.llegada, r.salida)}`}
                      aria-label={`${r.huesped} en ${casa.nombre}, ${rango(r.llegada, r.salida)}`}
                      className={`@container absolute inset-y-1.5 rounded-md text-left text-xs font-semibold text-white hover:brightness-90 ${COLOR[r.canal]}`}
                      style={{
                        left: `calc(${lugar(desde)} + 1px)`,
                        right: `calc(100% - ${lugar(hasta)} + 1px)`,
                      }}
                    >
                      <span className="hidden truncate px-1.5 @min-[2.5rem]:block">
                        {r.huesped}
                      </span>
                    </button>
                  );
                })}
              {diaDeHoy >= 0 && diaDeHoy < dias && (
                <span
                  className="bg-tinta pointer-events-none absolute inset-y-0 w-0.5"
                  style={{ left: lugar(diaDeHoy + 0.5) }}
                  title={`Hoy, ${fechaCorta(hoy())}`}
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export const describirReserva = (r: Reserva) =>
  `${rango(r.llegada, r.salida)}, ${contar(diasEntre(r.llegada, r.salida), 'noche')}`;
