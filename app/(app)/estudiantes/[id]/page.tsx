import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { formatearNota } from '@/lib/calculos.ts';
import { IdSchema } from '@/lib/esquemas.ts';
import { fechaCorta, iniciales, nombreNivel, TIPO_OBSERVACION } from '@/lib/formato.ts';
import { puede } from '@/lib/permisos.ts';
import { fichaEstudiante, periodoActual } from '@/lib/servidor/academico.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BotonEnlace, EncabezadoPagina, PastillaNota, Tarjeta, Vacio } from '../../_ui/ui.tsx';
import { NuevaObservacion } from './NuevaObservacion.tsx';

export default async function FichaEstudiante({ params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  const { id } = await params;
  if (!IdSchema.safeParse(id).success) notFound();
  const f = await fichaEstudiante(u, id);
  if (!f) notFound(); // no existe o no le corresponde
  const { escala, niveles, periodos } = f.cfg;
  const e = f.estudiante;
  const actual = periodoActual(f.cfg);
  const familia = u.rol === 'ACUDIENTE' || u.rol === 'ESTUDIANTE';

  return (
    <>
      <EncabezadoPagina
        volver={familia ? { href: '/panel', texto: 'Inicio' } : { href: '/estudiantes', texto: 'Estudiantes' }}
        titulo={
          <span className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-marca-600 text-lg font-bold text-white">{iniciales(e.nombres, e.apellidos)}</span>
            {e.nombres} {e.apellidos}
          </span>
        }
        subtitulo={
          <>
            {e.curso ?? 'Sin curso'} · <code>{e.codigo}</code>
            {f.acudientes.length ? <> · Acudiente: {f.acudientes.map((a) => `${a.nombre} (${a.parentesco})`).join(', ')}</> : null}
          </>
        }
        acciones={<BotonEnlace href={`/boletin/${e.id}${actual ? `?periodo=${actual.id}` : ''}`}>Ver boletín</BotonEnlace>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Tarjeta className="overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between border-b border-carbon-100 px-5 py-4">
            <h2 className="font-semibold text-carbon-950">Calificaciones {f.cfg.anioLectivo}</h2>
            <PastillaNota nota={f.calificaciones.general} escala={escala} niveles={niveles} conNivel />
          </div>
          {f.calificaciones.materias.length === 0 ? (
            <div className="p-5"><Vacio>Aún no hay calificaciones.</Vacio></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-carbon-50 text-xs font-semibold tracking-wide text-carbon-600 uppercase">
                    <th className="px-5 py-2.5 text-left">Materia</th>
                    {periodos.map((p) => (
                      <th key={p.id} className="px-2 py-2.5 text-center">P{p.numero}<span className="block text-[10px] font-normal normal-case">{p.peso} %</span></th>
                    ))}
                    <th className="bg-carbon-100 px-3 py-2.5 text-center">Acumulado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-carbon-100">
                  {f.calificaciones.materias.map((m) => (
                    <tr key={m.materiaId}>
                      <td className="px-5 py-2.5 font-medium text-carbon-900">{m.materia}</td>
                      {periodos.map((p) => (
                        <td key={p.id} className="px-2 py-2.5 text-center">
                          {m.periodos[p.id] === null ? <span className="text-carbon-400">—</span> : <PastillaNota nota={m.periodos[p.id]} escala={escala} niveles={niveles} />}
                        </td>
                      ))}
                      <td className="bg-carbon-50 px-3 py-2.5 text-center">
                        <PastillaNota nota={m.final} escala={escala} niveles={niveles} />
                        <p className="mt-0.5 text-[11px] font-semibold text-carbon-600">{nombreNivel(m.final, escala, niveles)}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-carbon-200 bg-carbon-50 font-semibold text-carbon-800">
                    <td className="px-5 py-2.5">Promedio</td>
                    {periodos.map((p) => (
                      <td key={p.id} className="px-2 py-2.5 text-center tabular-nums">{formatearNota(f.calificaciones.porPeriodo[p.id], escala)}</td>
                    ))}
                    <td className="bg-carbon-100 px-3 py-2.5 text-center tabular-nums">{formatearNota(f.calificaciones.general, escala)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          {u.rol === 'DOCENTE' ? <p className="border-t border-carbon-100 px-5 py-3 text-xs text-carbon-600">Ves solo las materias que dictas.</p> : null}
        </Tarjeta>

        <div className="space-y-6">
          <Tarjeta className="p-5">
            <h2 className="font-semibold text-carbon-950">Observaciones</h2>
            {f.observaciones.length === 0 ? <p className="mt-3 text-sm text-carbon-600">Sin observaciones.</p> : null}
            <ul className="mt-3 space-y-3">
              {f.observaciones.map((o) => {
                const t = TIPO_OBSERVACION[o.tipo];
                return (
                  <li key={o.id} className="rounded-xl border border-carbon-100 p-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`rounded-full px-2 py-0.5 font-semibold ring-1 ${t.clase}`}>{t.icono} {t.nombre}</span>
                      {!o.visibleAcudiente ? <span className="rounded-full bg-carbon-100 px-2 py-0.5 font-semibold text-carbon-700">Interna</span> : null}
                    </div>
                    <p className="mt-2 text-sm text-carbon-900">{o.texto}</p>
                    <p className="mt-1 text-xs text-carbon-600">{o.autor} · {fechaCorta(o.fecha)}</p>
                  </li>
                );
              })}
            </ul>
          </Tarjeta>
          {puede(u.rol, 'observaciones:crear') ? <NuevaObservacion estudianteId={e.id} /> : null}
        </div>
      </div>
    </>
  );
}
