import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { INFO_ESTADO } from '@/lib/asistencia.ts';
import { formatearNota } from '@/lib/calculos.ts';
import { IdSchema } from '@/lib/esquemas.ts';
import { fechaCorta, iniciales, nombreNivel, TIPO_OBSERVACION } from '@/lib/formato.ts';
import { puede } from '@/lib/permisos.ts';
import { fichaEstudiante, periodoActual } from '@/lib/servidor/academico.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { GraficaEvolucion } from '../../_ui/GraficaEvolucion.tsx';
import { AnilloNota, BotonEnlace, PastillaNota, Tarjeta, Vacio } from '../../_ui/ui.tsx';
import { NuevaObservacion } from './NuevaObservacion.tsx';
import { listarTareas } from '@/lib/servidor/tareas.ts';
import { hoyBogota } from '@/lib/asistencia.ts';
import { BotonAsignarTarea } from '../../tareas/BotonAsignarTarea.tsx';
import { FilaTarea } from '../../tareas/ListaTareas.tsx';
import Link from 'next/link';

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
  const a = f.asistencia.resumen;
  const tareas = puede(u.rol, 'tareas:ver') ? await listarTareas(u, { estudianteId: e.id }) : [];
  const staff = puede(u.rol, 'tareas:asignar');

  return (
    <>
      <Link href={familia ? '/panel' : '/estudiantes'} className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-carbon-600 hover:text-marca-700">
        ← {familia ? 'Inicio' : 'Estudiantes'}
      </Link>

      <Tarjeta className="mb-6 p-4 sm:p-5" tour="fic-resumen">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-marca-600 text-xl font-bold text-white">{iniciales(e.nombres, e.apellidos)}</span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-carbon-950 sm:text-2xl">{e.nombres} {e.apellidos}</h1>
            <p className="text-sm text-carbon-600">{e.curso ?? 'Sin curso'} · <code>{e.codigo}</code></p>
            {f.acudientes.length ? <p className="mt-0.5 text-xs text-carbon-600">Acudiente: {f.acudientes.map((x) => `${x.nombre} (${x.parentesco})`).join(', ')}</p> : null}
          </div>
          <div className="flex items-center gap-5">
            <AnilloNota nota={f.calificaciones.general} escala={escala} niveles={niveles} tamano={64} etiqueta="Promedio" />
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-semibold tracking-wider text-carbon-600 uppercase">Asistencia</span>
              <span className="grid h-16 w-16 place-items-center rounded-full bg-carbon-50 text-lg font-bold text-carbon-900 ring-1 ring-carbon-200">
                {a.porcentaje === null ? '—' : `${Math.round(a.porcentaje)}%`}
              </span>
              <span className="text-xs font-semibold text-carbon-600">{a.ausencias} faltas</span>
            </div>
          </div>
        </div>
        <div data-tour="fic-boletin" className="mt-4 flex flex-wrap gap-2">
          <BotonEnlace href={`/boletin/${e.id}${actual ? `?periodo=${actual.id}` : ''}`}>Ver boletín</BotonEnlace>
          {staff ? <BotonAsignarTarea estudiante={{ id: e.id, nombre: `${e.nombres} ${e.apellidos}` }} cursoId={e.cursoId} hoy={hoyBogota()} /> : null}
        </div>
      </Tarjeta>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Tarjeta className="p-4 sm:p-5" tour="fic-evolucion">
            <h2 className="font-semibold text-carbon-950">Evolución por periodo</h2>
            <p className="mb-3 text-sm text-carbon-600">Promedio general en cada periodo{u.rol === 'DOCENTE' ? ' (tus materias)' : ''}.</p>
            {f.calificaciones.materias.length ? (
              <GraficaEvolucion periodos={periodos} valores={f.calificaciones.porPeriodo} materias={f.calificaciones.materias} escala={escala} niveles={niveles} />
            ) : (
              <Vacio>Aún no hay calificaciones.</Vacio>
            )}
          </Tarjeta>

          <Tarjeta className="overflow-hidden" tour="fic-calificaciones">
            <div className="border-b border-carbon-100 px-4 py-4 sm:px-5">
              <h2 className="font-semibold text-carbon-950">Calificaciones {f.cfg.anioLectivo}</h2>
              {u.rol === 'DOCENTE' ? <p className="text-xs text-carbon-600">Ves solo las materias que dictas.</p> : null}
            </div>
            {f.calificaciones.materias.length === 0 ? (
              <div className="p-5"><Vacio>Aún no hay calificaciones.</Vacio></div>
            ) : (
              <>
                {/* Celular: una tarjeta por materia */}
                <ul className="divide-y divide-carbon-100 sm:hidden">
                  {f.calificaciones.materias.map((m) => (
                    <li key={m.materiaId} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-medium text-carbon-900">{m.materia}</p>
                        <PastillaNota nota={m.final} escala={escala} niveles={niveles} conNivel />
                      </div>
                      <div className="mt-2 flex gap-3 text-xs text-carbon-600">
                        {periodos.map((p) => (
                          <span key={p.id}>P{p.numero}: <b className="text-carbon-900">{formatearNota(m.periodos[p.id], escala)}</b></span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
                {/* Pantallas medianas en adelante: tabla */}
                <div className="hidden overflow-x-auto sm:block">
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
              </>
            )}
          </Tarjeta>
        </div>

        <div className="space-y-6">
          <Tarjeta className="p-4 sm:p-5" tour="fic-asistencia">
            <h2 className="font-semibold text-carbon-950">Asistencia</h2>
            <dl className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
              {([['Presente', a.presentes, 'text-laurel-800'], ['Tarde', a.tardes, 'text-dorado-800'], ['Faltas', a.ausencias, 'text-marca-700'], ['Excusas', a.excusas, 'text-carbon-800']] as const).map(([t, n, c]) => (
                <div key={t} className="rounded-lg bg-carbon-50 py-2"><dt className="text-carbon-600">{t}</dt><dd className={`text-lg font-bold ${c}`}>{n}</dd></div>
              ))}
            </dl>
            {f.asistencia.faltas.length ? (
              <ul className="mt-3 space-y-1 text-sm">
                {f.asistencia.faltas.map((x) => (
                  <li key={x.fecha} className="flex justify-between gap-3">
                    <span className="text-carbon-700">{fechaCorta(`${x.fecha}T12:00:00Z`)}</span>
                    <span className={`font-semibold ${INFO_ESTADO[x.estado].clase}`}>{INFO_ESTADO[x.estado].nombre}{x.detalle ? ` · ${x.detalle}` : ''}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-carbon-600">Sin fallas registradas.</p>}
          </Tarjeta>

          <Tarjeta className="p-4 sm:p-5" tour="fic-observaciones">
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
          {tareas.length ? (
            <Tarjeta className="overflow-hidden" tour="fic-tareas">
              <div className="flex items-center justify-between px-4 pt-4 sm:px-5">
                <h2 className="font-semibold text-carbon-950">Tareas</h2>
                <Link href={`/tareas?estudiante=${e.id}`} className="text-sm font-semibold text-marca-700 hover:underline">Ver todas</Link>
              </div>
              <ul className="mt-2 divide-y divide-carbon-100">
                {tareas.slice(0, 5).map((t) => <FilaTarea key={t.id} t={t} staff={staff} conEstudiante={false} />)}
              </ul>
            </Tarjeta>
          ) : null}
        </div>
      </div>
    </>
  );
}
