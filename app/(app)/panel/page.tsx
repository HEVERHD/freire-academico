import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { formatearNota, redondear } from '@/lib/calculos.ts';
import { fechaCorta, iniciales, tonoNota, TIPO_OBSERVACION } from '@/lib/formato.ts';
import type { Usuario } from '@/lib/permisos.ts';
import { panelDirectivo, panelDocente, panelFamilia } from '@/lib/servidor/academico.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BotonEnlace, EncabezadoPagina, Metrica, PastillaNota, Tarjeta, Vacio } from '../_ui/ui.tsx';

export default async function Panel() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (u.rol === 'DIRECTIVO') return <Directivo u={u} />;
  if (u.rol === 'DOCENTE') return <Docente u={u} />;
  return <Familia u={u} />;
}

const saludo = (nombre: string) => `Hola, ${nombre.split(' ')[0].replace(/^Prof\.$/, nombre.split(' ')[1] ?? '')}`;

/* ═════════════ Directivo ═════════════ */

async function Directivo({ u }: { u: Usuario }) {
  const d = await panelDirectivo(u);
  const { escala, niveles } = d.cfg;
  const maxDist = Math.max(1, ...d.distribucion.map((x) => x.cantidad));
  return (
    <>
      <EncabezadoPagina
        titulo="Resumen académico"
        subtitulo={`Año lectivo ${d.cfg.anioLectivo}${d.periodo ? ` · ${d.periodo.nombre} en curso` : ''}`}
        acciones={<BotonEnlace href="/boletines">Generar boletines</BotonEnlace>}
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Metrica etiqueta="Estudiantes" valor={d.totales.estudiantes} detalle={`${d.totales.cursos} cursos`} acento="carbon" />
        <Metrica etiqueta="Docentes" valor={d.totales.docentes} detalle="activos" acento="dorado" />
        <Metrica etiqueta="Promedio general" valor={formatearNota(d.totales.promedio, escala)} detalle={`Escala ${escala.minima} – ${escala.maxima}`} acento="laurel" />
        <Metrica etiqueta="En riesgo" valor={d.estudiantesEnRiesgo} detalle={`con alguna materia bajo ${escala.aprobatoria}`} acento="marca" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Tarjeta className="p-5 lg:col-span-3">
          <h2 className="font-semibold text-carbon-950">Promedio por curso</h2>
          <p className="text-sm text-carbon-600">Acumulado del año, todas las materias.</p>
          <ul className="mt-5 space-y-4">
            {d.porCurso.map((c) => {
              const t = tonoNota(c.promedio, escala, niveles);
              const ancho = c.promedio === null ? 0 : ((c.promedio - escala.minima) / (escala.maxima - escala.minima)) * 100;
              return (
                <li key={c.id}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-semibold text-carbon-900">{c.nombre}</span>
                    <span className="text-carbon-600">
                      {c.estudiantes} estudiantes
                      {c.enRiesgo ? <span className="ml-2 font-semibold text-marca-700">· {c.enRiesgo} en riesgo</span> : null}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-carbon-100">
                      <div className={`h-full rounded-full ${t.barra}`} style={{ width: `${ancho}%` }} />
                    </div>
                    <span className={`w-10 text-right font-bold tabular-nums ${t.texto}`}>{formatearNota(c.promedio, escala)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </Tarjeta>

        <Tarjeta className="p-5 lg:col-span-2">
          <h2 className="font-semibold text-carbon-950">Desempeño de los estudiantes</h2>
          <p className="text-sm text-carbon-600">Según su promedio general.</p>
          <div className="mt-5 flex h-40 items-end gap-3">
            {d.distribucion.map((x) => {
              const nivel = niveles.find((n) => n.nombre === x.nivel)!;
              const t = tonoNota((nivel.desde + nivel.hasta) / 2, escala, niveles);
              return (
                <div key={x.nivel} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-sm font-bold text-carbon-900 tabular-nums">{x.cantidad}</span>
                  <div className={`w-full rounded-t-lg ${t.barra}`} style={{ height: `${Math.max(4, (x.cantidad / maxDist) * 100)}px` }} />
                  <span className="text-xs font-semibold text-carbon-600">{x.nivel}</span>
                </div>
              );
            })}
          </div>
        </Tarjeta>
      </div>

      <Tarjeta className="mt-6">
        <div className="flex items-center justify-between border-b border-carbon-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-carbon-950">Alerta temprana</h2>
            <p className="text-sm text-carbon-600">Materias con acumulado por debajo de {formatearNota(escala.aprobatoria, escala)}.</p>
          </div>
          <span className="rounded-full bg-marca-50 px-3 py-1 text-sm font-bold text-marca-700">{d.riesgo.length}</span>
        </div>
        {d.riesgo.length === 0 ? (
          <div className="p-5"><Vacio>No hay estudiantes en riesgo. 🎉</Vacio></div>
        ) : (
          <ul className="divide-y divide-carbon-100">
            {d.riesgo.slice(0, 8).map((r) => (
              <li key={`${r.estudianteId}-${r.materia}`}>
                <Link href={`/estudiantes/${r.estudianteId}`} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-carbon-50">
                  <div>
                    <p className="font-medium text-carbon-950">{r.estudiante}</p>
                    <p className="text-sm text-carbon-600">{r.curso} · {r.materia}</p>
                  </div>
                  <PastillaNota nota={r.nota} escala={escala} niveles={niveles} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  );
}

/* ═════════════ Docente ═════════════ */

async function Docente({ u }: { u: Usuario }) {
  const d = await panelDocente(u);
  const { escala, niveles } = d.cfg;
  return (
    <>
      <EncabezadoPagina titulo={saludo(u.nombre)} subtitulo={d.periodo ? `${d.periodo.nombre}${d.periodo.cerrado ? ' (cerrado)' : ' en curso'} · tus cursos y materias` : 'Tus cursos y materias'} />
      {d.asignaciones.length === 0 ? (
        <Vacio>Todavía no tienes materias asignadas. La coordinación las asigna en Configuración.</Vacio>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {d.asignaciones.map((a) => (
            <Link key={`${a.cursoId}-${a.materiaId}`} href={`/notas/${a.cursoId}/${a.materiaId}`} className="group">
              <Tarjeta className="h-full p-5 transition group-hover:border-marca-300 group-hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-marca-700 uppercase">{a.curso}</p>
                    <h2 className="mt-1 text-lg font-bold text-carbon-950">{a.materia}</h2>
                  </div>
                  <PastillaNota nota={a.promedioPeriodo} escala={escala} niveles={niveles} grande />
                </div>
                <dl className="mt-5 grid grid-cols-3 gap-2 text-center text-xs text-carbon-600">
                  <div className="rounded-lg bg-carbon-50 py-2"><dt>Estudiantes</dt><dd className="text-base font-bold text-carbon-900">{a.estudiantes}</dd></div>
                  <div className="rounded-lg bg-carbon-50 py-2"><dt>Actividades</dt><dd className="text-base font-bold text-carbon-900">{a.actividades}</dd></div>
                  <div className={`rounded-lg py-2 ${a.enRiesgo ? 'bg-marca-50' : 'bg-carbon-50'}`}><dt>En riesgo</dt><dd className={`text-base font-bold ${a.enRiesgo ? 'text-marca-700' : 'text-carbon-900'}`}>{a.enRiesgo}</dd></div>
                </dl>
                <p className="mt-4 text-sm font-semibold text-marca-700 group-hover:underline">Abrir planilla →</p>
              </Tarjeta>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

/* ═════════════ Acudiente / Estudiante ═════════════ */

async function Familia({ u }: { u: Usuario }) {
  const d = await panelFamilia(u);
  const { escala, niveles } = d.cfg;
  const periodo = d.periodo;
  return (
    <>
      <EncabezadoPagina
        titulo={saludo(u.nombre)}
        subtitulo={u.rol === 'ACUDIENTE' ? 'Así van tus estudiantes este año.' : 'Así vas este año.'}
      />
      {d.hijos.length === 0 ? <Vacio>No hay estudiantes vinculados a tu cuenta. Comunícate con el colegio.</Vacio> : null}
      <div className="space-y-6">
        {d.hijos.map((h) => (
          <Tarjeta key={h.id} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-carbon-100 bg-gradient-to-r from-marca-50 to-white px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-marca-600 text-lg font-bold text-white">{iniciales(h.nombres, h.apellidos)}</span>
                <div>
                  <p className="text-lg font-bold text-carbon-950">{h.nombres} {h.apellidos}</p>
                  <p className="text-sm text-carbon-600">{h.curso} · <code className="text-xs">{h.codigo}</code></p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-xs font-semibold tracking-wider text-carbon-600 uppercase">Promedio</p>
                  <PastillaNota nota={h.calificaciones.general} escala={escala} niveles={niveles} conNivel grande />
                </div>
                <BotonEnlace href={`/estudiantes/${h.id}`} variante="secundario">Ver detalle</BotonEnlace>
              </div>
            </div>
            <ul className="grid gap-px bg-carbon-100 sm:grid-cols-2 lg:grid-cols-3">
              {h.calificaciones.materias.map((m) => {
                const actual = periodo ? m.periodos[periodo.id] : null;
                const bajo = m.final !== null && redondear(m.final, escala.decimales) < escala.aprobatoria;
                return (
                  <li key={m.materiaId} className="flex items-center justify-between gap-3 bg-white px-5 py-3">
                    <div>
                      <p className="font-medium text-carbon-900">{m.materia}</p>
                      <p className={`text-xs ${bajo ? 'font-semibold text-marca-700' : 'text-carbon-600'}`}>
                        {bajo ? '⚠ Necesita refuerzo · ' : ''}Acumulado {formatearNota(m.final, escala)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold tracking-wider text-carbon-500 uppercase">{periodo?.nombre}</p>
                      <PastillaNota nota={actual} escala={escala} niveles={niveles} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Tarjeta>
        ))}
      </div>

      {d.observaciones.length ? (
        <Tarjeta className="mt-6 p-5">
          <h2 className="font-semibold text-carbon-950">Observaciones recientes</h2>
          <ul className="mt-4 space-y-3">
            {d.observaciones.map((o) => {
              const t = TIPO_OBSERVACION[o.tipo];
              return (
                <li key={o.id} className="rounded-xl border border-carbon-100 p-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ring-1 ${t.clase}`}>{t.icono} {t.nombre}</span>
                    {d.hijos.length > 1 ? <span className="font-semibold text-carbon-800">{o.estudiante}</span> : null}
                    <span className="text-carbon-600">{o.autor} · {fechaCorta(o.fecha)}</span>
                  </div>
                  <p className="mt-2 text-sm text-carbon-900">{o.texto}</p>
                </li>
              );
            })}
          </ul>
        </Tarjeta>
      ) : null}
    </>
  );
}
