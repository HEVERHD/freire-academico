import { formatearNota, notaFinal, promedioPonderado, type PeriodoPeso } from '@/lib/calculos.ts';
import { fechaCorta, nombreNivel, TIPO_OBSERVACION } from '@/lib/formato.ts';
import type { Ficha } from '@/lib/servidor/academico.ts';

/** Boletín de calificaciones listo para imprimir (A4). Muestra los periodos hasta el elegido y el acumulado a esa fecha. */
export function Boletin({ ficha, periodo }: { ficha: Ficha; periodo: PeriodoPeso }) {
  const { cfg, estudiante: e, calificaciones } = ficha;
  const { escala, niveles } = cfg;
  const periodos = cfg.periodos.filter((p) => p.numero <= periodo.numero);
  const filas = calificaciones.materias.map((m) => ({
    ...m,
    acumulado: notaFinal(periodos.map((p) => ({ peso: p.peso, nota: m.periodos[p.id] }))),
  }));
  const promedio = (xs: (number | null)[]) => promedioPonderado(xs.map((valor) => ({ valor, peso: 1 })));
  const general = promedio(filas.map((f) => f.acumulado));
  const observaciones = ficha.observaciones.filter((o) => o.visibleAcudiente).slice(0, 4);
  const hoy = new Date().toISOString();

  return (
    <article className="boletin mx-auto w-full max-w-[210mm] bg-white p-4 text-carbon-950 shadow-lg sm:p-[12mm] print:max-w-none print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-center gap-3 border-b-4 border-marca-600 pb-4 sm:flex-nowrap sm:gap-5">
        <img src="/marca/logo-freire-512.png" alt="" width={88} height={88} className="h-16 w-16 sm:h-22 sm:w-22" />
        <div className="flex-1">
          <p className="text-[11px] font-bold tracking-[0.2em] text-marca-700 uppercase">Informe académico</p>
          <h1 className="text-xl font-bold sm:text-2xl">{cfg.nombreColegio}</h1>
          {cfg.lema ? <p className="text-sm text-carbon-600 italic">«{cfg.lema}»</p> : null}
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold tracking-wider text-carbon-600 uppercase">Año lectivo</p>
          <p className="text-xl font-bold">{cfg.anioLectivo}</p>
          <p className="mt-1 rounded-full bg-dorado-300 px-3 py-0.5 text-xs font-bold text-carbon-950">{periodo.nombre}</p>
        </div>
      </header>

      <section className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <Dato etiqueta="Estudiante" valor={`${e.apellidos}, ${e.nombres}`} ancho />
        <Dato etiqueta="Código" valor={e.codigo} />
        <Dato etiqueta="Curso" valor={e.curso ?? '—'} />
        <Dato etiqueta="Promedio acumulado" valor={`${formatearNota(general, escala)} · ${nombreNivel(general, escala, niveles)}`} />
        <Dato etiqueta="Fecha de emisión" valor={fechaCorta(hoy)} />
      </section>

      <div className="mt-5 overflow-x-auto print:overflow-visible">
      <table className="w-full min-w-[520px] border-collapse text-sm print:min-w-0">
        <thead>
          <tr className="bg-carbon-900 text-xs tracking-wide text-white uppercase">
            <th className="px-3 py-2 text-left">Materia</th>
            {periodos.map((p) => (
              <th key={p.id} className={`px-2 py-2 text-center ${p.id === periodo.id ? 'bg-marca-600' : ''}`}>
                P{p.numero}
                <span className="block text-[9px] font-normal normal-case opacity-80">{p.peso} %</span>
              </th>
            ))}
            <th className="px-2 py-2 text-center">Acumulado</th>
            <th className="px-3 py-2 text-left">Desempeño</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((m, i) => (
            <tr key={m.materiaId} className={i % 2 ? 'bg-carbon-50' : ''}>
              <td className="border-b border-carbon-200 px-3 py-2 font-medium">{m.materia}</td>
              {periodos.map((p) => (
                <td key={p.id} className={`border-b border-carbon-200 px-2 py-2 text-center tabular-nums ${p.id === periodo.id ? 'font-bold' : ''} ${celdaBaja(m.periodos[p.id], escala.aprobatoria)}`}>
                  {formatearNota(m.periodos[p.id], escala)}
                </td>
              ))}
              <td className={`border-b border-carbon-200 px-2 py-2 text-center font-bold tabular-nums ${celdaBaja(m.acumulado, escala.aprobatoria)}`}>
                {formatearNota(m.acumulado, escala)}
              </td>
              <td className="border-b border-carbon-200 px-3 py-2">{nombreNivel(m.acumulado, escala, niveles)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-bold">
            <td className="px-3 py-2">Promedio</td>
            {periodos.map((p) => (
              <td key={p.id} className="px-2 py-2 text-center tabular-nums">{formatearNota(calificaciones.porPeriodo[p.id], escala)}</td>
            ))}
            <td className="px-2 py-2 text-center tabular-nums">{formatearNota(general, escala)}</td>
            <td className="px-3 py-2">{nombreNivel(general, escala, niveles)}</td>
          </tr>
        </tfoot>
      </table>
      </div>

      <section className="mt-5 grid gap-5 text-xs sm:grid-cols-2 print:grid-cols-2">
        <div>
          <h2 className="mb-1.5 text-[11px] font-bold tracking-wider text-carbon-700 uppercase">Escala de valoración</h2>
          <ul className="space-y-0.5">
            {niveles.map((n) => (
              <li key={n.nombre} className="flex justify-between border-b border-dotted border-carbon-300 py-0.5">
                <span className="font-semibold">{n.nombre}</span>
                <span className="tabular-nums">{formatearNota(n.desde, escala)} – {formatearNota(n.hasta, escala)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-carbon-600">Nota mínima aprobatoria: {formatearNota(escala.aprobatoria, escala)}</p>
        </div>
        <div>
          <h2 className="mb-1.5 text-[11px] font-bold tracking-wider text-carbon-700 uppercase">Observaciones</h2>
          {observaciones.length === 0 ? <p className="text-carbon-600">Sin observaciones en el periodo.</p> : null}
          <ul className="space-y-1.5">
            {observaciones.map((o) => (
              <li key={o.id}>
                <span className="font-semibold">{TIPO_OBSERVACION[o.tipo].nombre}:</span> {o.texto}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="mt-14 grid grid-cols-2 gap-6 text-center text-xs sm:gap-16">
        <div className="border-t border-carbon-900 pt-1.5">Coordinación académica</div>
        <div className="border-t border-carbon-900 pt-1.5">Director(a) de grupo</div>
      </footer>
    </article>
  );
}

const celdaBaja = (nota: number | null, aprobatoria: number) => (nota !== null && nota < aprobatoria ? 'text-marca-700' : '');

function Dato({ etiqueta, valor, ancho = false }: { etiqueta: string; valor: string; ancho?: boolean }) {
  return (
    <div className={`rounded-lg border border-carbon-200 px-3 py-2 ${ancho ? 'col-span-1' : ''}`}>
      <p className="text-[10px] font-semibold tracking-wider text-carbon-600 uppercase">{etiqueta}</p>
      <p className="font-bold">{valor}</p>
    </div>
  );
}
