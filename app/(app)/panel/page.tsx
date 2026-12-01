import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { INFO_ESTADO } from '@/lib/asistencia.ts';
import { formatearNota, redondear } from '@/lib/calculos.ts';
import { fechaCorta, iniciales, tonoNota, TIPO_OBSERVACION } from '@/lib/formato.ts';
import type { Usuario } from '@/lib/permisos.ts';
import { panelDirectivo, panelDocente, panelFamilia } from '@/lib/servidor/academico.ts';
import { pendientesDeConfirmar } from '@/lib/servidor/comunicados.ts';
import { resumenPagosFamilia } from '@/lib/servidor/pagos.ts';
import { pesos } from '@/lib/pagos.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { AnilloNota, BotonEnlace, EncabezadoPagina, Metrica, PastillaNota, Tarjeta, Vacio } from '../_ui/ui.tsx';
import { InstalarApp } from '../_ui/InstalarApp.tsx';

export default async function Panel() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  const porConfirmar = u.rol === 'ACUDIENTE' || u.rol === 'ESTUDIANTE' ? await pendientesDeConfirmar(u) : 0;
  const pagosFamilia = u.rol === 'ACUDIENTE' ? await resumenPagosFamilia(u) : null;
  return (
    <>
      <InstalarApp />
      {porConfirmar ? (
        <Link href="/comunicados" className="mb-6 flex items-center gap-3 rounded-2xl border border-dorado-300 bg-dorado-50 p-4 hover:bg-dorado-100">
          <span aria-hidden className="text-2xl">📢</span>
          <span className="flex-1 text-sm">
            <b className="text-carbon-950">{porConfirmar === 1 ? 'Tienes 1 comunicado' : `Tienes ${porConfirmar} comunicados`} por leer.</b>
            <span className="block text-carbon-700">El colegio te pide confirmar que lo leíste.</span>
          </span>
          <span className="text-sm font-semibold text-marca-700">Ver →</span>
        </Link>
      ) : null}
      {pagosFamilia && (pagosFamilia.vencido > 0 || pagosFamilia.proximo) ? (
        <Link href="/pagos" className={`mb-6 flex items-center gap-3 rounded-2xl border p-4 ${pagosFamilia.vencido > 0 ? 'border-marca-200 bg-marca-50 hover:bg-marca-100' : 'border-carbon-200 bg-white hover:bg-carbon-50'}`}>
          <span aria-hidden className="text-2xl">💳</span>
          <span className="flex-1 text-sm">
            {pagosFamilia.vencido > 0 ? (
              <><b className="text-marca-800">Tienes pagos vencidos por {pesos(pagosFamilia.vencido)}.</b><span className="block text-carbon-700">Acércate a la secretaría o paga por transferencia.</span></>
            ) : (
              <><b className="text-carbon-950">Próximo pago: {pesos(pagosFamilia.proximo!.saldo)}</b><span className="block text-carbon-700">{pagosFamilia.proximo!.descripcion} · hasta el {new Date(`${pagosFamilia.proximo!.fechaLimite}T12:00:00Z`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' })}</span></>
            )}
          </span>
          <span className="text-sm font-semibold text-marca-700">Ver →</span>
        </Link>
      ) : null}
      {u.rol === 'DIRECTIVO' ? <Directivo u={u} /> : u.rol === 'DOCENTE' ? <Docente u={u} /> : <Familia u={u} />}
    </>
  );
}

/** "Prof. Andrés Mejía (prueba)" → "Andrés"; "Carolina Ríos" → "Carolina". */
const primerNombre = (nombre: string) => nombre.replace(/^Prof\.\s*/, '').split(' ')[0];
const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x)} %`);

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
      <div data-tour="metricas" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Metrica etiqueta="Estudiantes" valor={d.totales.estudiantes} detalle={`${d.totales.cursos} cursos · ${d.totales.docentes} docentes`} acento="carbon" />
        <Metrica etiqueta="Promedio general" valor={formatearNota(d.totales.promedio, escala)} detalle={`Escala ${escala.minima} – ${escala.maxima}`} acento="laurel" />
        <Metrica etiqueta="Asistencia" valor={pct(d.asistencia.general)} detalle={`Últimos 30 días · ${d.asistencia.ausentesHoy} ausentes hoy`} acento="dorado" />
        <Metrica etiqueta="En riesgo" valor={d.estudiantesEnRiesgo} detalle={`con materias bajo ${formatearNota(escala.aprobatoria, escala)}`} acento="marca" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Tarjeta className="p-4 sm:p-5 lg:col-span-3">
          <h2 className="font-semibold text-carbon-950">Cursos</h2>
          <p className="text-sm text-carbon-600">Promedio acumulado y asistencia de los últimos 30 días.</p>
          <ul className="mt-5 space-y-5">
            {d.porCurso.map((c) => {
              const t = tonoNota(c.promedio, escala, niveles);
              const ancho = c.promedio === null ? 0 : ((c.promedio - escala.minima) / (escala.maxima - escala.minima)) * 100;
              return (
                <li key={c.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <span className="font-semibold text-carbon-900">{c.nombre}</span>
                    <span className="text-carbon-600">
                      {c.estudiantes} est. · asistencia {pct(c.asistencia)}
                      {c.enRiesgo ? <span className="ml-1 font-semibold text-marca-700">· {c.enRiesgo} en riesgo</span> : null}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-carbon-100">
                      <div className={`h-full rounded-full ${t.barra}`} style={{ width: `${ancho}%` }} />
                    </div>
                    <span className={`w-9 text-right font-bold tabular-nums ${t.texto}`}>{formatearNota(c.promedio, escala)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </Tarjeta>

        <Tarjeta className="p-4 sm:p-5 lg:col-span-2">
          <h2 className="font-semibold text-carbon-950">Desempeño</h2>
          <p className="text-sm text-carbon-600">Estudiantes según su promedio general.</p>
          <div className="mt-5 flex h-40 items-end gap-3">
            {d.distribucion.map((x) => {
              const nivel = niveles.find((n) => n.nombre === x.nivel)!;
              const t = tonoNota((nivel.desde + nivel.hasta) / 2, escala, niveles);
              return (
                <div key={x.nivel} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-sm font-bold text-carbon-900 tabular-nums">{x.cantidad}</span>
                  <div className={`w-full max-w-14 rounded-t-lg ${t.barra}`} style={{ height: `${Math.max(4, (x.cantidad / maxDist) * 100)}px` }} />
                  <span className="text-xs font-semibold text-carbon-600">{x.nivel}</span>
                </div>
              );
            })}
          </div>
        </Tarjeta>
      </div>

      <Tarjeta className="mt-6" tour="alerta">
        <div className="flex items-center justify-between gap-3 border-b border-carbon-100 px-4 py-4 sm:px-5">
          <div>
            <h2 className="font-semibold text-carbon-950">Alerta temprana</h2>
            <p className="text-sm text-carbon-600">Materias con acumulado por debajo de {formatearNota(escala.aprobatoria, escala)}.</p>
          </div>
          <span className="rounded-full bg-marca-50 px-3 py-1 text-sm font-bold text-marca-700">{d.riesgo.length}</span>
        </div>
        {d.riesgo.length === 0 ? (
          <div className="p-5"><Vacio>No hay estudiantes en riesgo.</Vacio></div>
        ) : (
          <ul className="divide-y divide-carbon-100">
            {d.riesgo.slice(0, 8).map((r) => (
              <li key={`${r.estudianteId}-${r.materia}`}>
                <Link href={`/estudiantes/${r.estudianteId}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-carbon-50 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-carbon-950">{r.estudiante}</p>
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
      <EncabezadoPagina
        titulo={`Hola, ${primerNombre(u.nombre)}`}
        subtitulo={d.periodo ? `${d.periodo.nombre}${d.periodo.cerrado ? ' (cerrado)' : ' en curso'} · tus cursos y materias` : 'Tus cursos y materias'}
        acciones={<span data-tour="tomar-asistencia"><BotonEnlace href="/asistencia">Tomar asistencia</BotonEnlace></span>}
      />
      {d.asignaciones.length === 0 ? (
        <Vacio>Todavía no tienes materias asignadas. La coordinación las asigna en Configuración.</Vacio>
      ) : (
        <div data-tour="materias" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {d.asignaciones.map((a) => (
            <Link key={`${a.cursoId}-${a.materiaId}`} href={`/notas/${a.cursoId}/${a.materiaId}`} className="group">
              <Tarjeta className="flex h-full flex-col p-5 transition group-hover:border-marca-300 group-hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-wider text-marca-700 uppercase">{a.curso}</p>
                    <h2 className="mt-1 text-lg font-bold text-carbon-950">{a.materia}</h2>
                    <p className="mt-1 text-xs text-carbon-600">Promedio de {d.periodo?.nombre.toLowerCase()}</p>
                  </div>
                  <AnilloNota nota={a.promedioPeriodo} escala={escala} niveles={niveles} tamano={56} />
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs text-carbon-600">
                  <div className="rounded-lg bg-carbon-50 py-2"><dt>Estudiantes</dt><dd className="text-base font-bold text-carbon-900">{a.estudiantes}</dd></div>
                  <div className="rounded-lg bg-carbon-50 py-2"><dt>Actividades</dt><dd className="text-base font-bold text-carbon-900">{a.actividades}</dd></div>
                  <div className={`rounded-lg py-2 ${a.enRiesgo ? 'bg-marca-50' : 'bg-carbon-50'}`}><dt>En riesgo</dt><dd className={`text-base font-bold ${a.enRiesgo ? 'text-marca-700' : 'text-carbon-900'}`}>{a.enRiesgo}</dd></div>
                </dl>
                <p className="mt-auto pt-4 text-sm font-semibold text-marca-700 group-hover:underline">Abrir planilla →</p>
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
      <EncabezadoPagina titulo={`Hola, ${primerNombre(u.nombre)}`} subtitulo={u.rol === 'ACUDIENTE' ? 'Así van tus estudiantes este año.' : 'Así vas este año.'} />
      {d.hijos.length === 0 ? <Vacio>No hay estudiantes vinculados a tu cuenta. Comunícate con el colegio.</Vacio> : null}
      <div className="space-y-6">
        {d.hijos.map((h, i) => {
          const a = h.asistencia.resumen;
          return (
            <Tarjeta key={h.id} className="overflow-hidden" tour={i === 0 ? 'hijo' : undefined}>
              <div className="border-b border-carbon-100 px-4 py-4 sm:px-5">
                <div className="flex items-center gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-marca-600 text-lg font-bold text-white">{iniciales(h.nombres, h.apellidos)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-bold text-carbon-950">{h.nombres} {h.apellidos}</p>
                    <p className="text-sm text-carbon-600">{h.curso} · <code className="text-xs">{h.codigo}</code></p>
                  </div>
                  <AnilloNota nota={h.calificaciones.general} escala={escala} niveles={niveles} tamano={60} />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-carbon-50 px-3 py-1 text-xs font-semibold text-carbon-800 ring-1 ring-carbon-200">
                    Asistencia {pct(a.porcentaje)}
                  </span>
                  {a.ausencias ? <span className="rounded-full bg-marca-50 px-3 py-1 text-xs font-semibold text-marca-800 ring-1 ring-marca-200">{a.ausencias} {a.ausencias === 1 ? 'falta' : 'faltas'}</span> : null}
                  {a.tardes ? <span className="rounded-full bg-dorado-50 px-3 py-1 text-xs font-semibold text-dorado-800 ring-1 ring-dorado-200">{a.tardes} {a.tardes === 1 ? 'llegada tarde' : 'llegadas tarde'}</span> : null}
                  <div className="ml-auto flex gap-2">
                    <BotonEnlace href={`/boletin/${h.id}${periodo ? `?periodo=${periodo.id}` : ''}`} variante="secundario">Boletín</BotonEnlace>
                    <BotonEnlace href={`/estudiantes/${h.id}`}>Ver detalle</BotonEnlace>
                  </div>
                </div>
              </div>
              <ul className="grid gap-px bg-carbon-100 sm:grid-cols-2 lg:grid-cols-3">
                {h.calificaciones.materias.map((m) => {
                  const actual = periodo ? m.periodos[periodo.id] : null;
                  const bajo = m.final !== null && redondear(m.final, escala.decimales) < escala.aprobatoria;
                  return (
                    <li key={m.materiaId} className="flex items-center justify-between gap-3 bg-white px-4 py-3 sm:px-5">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-carbon-900">{m.materia}</p>
                        <p className={`text-xs ${bajo ? 'font-semibold text-marca-700' : 'text-carbon-600'}`}>
                          {bajo ? 'Necesita refuerzo · ' : ''}Acumulado {formatearNota(m.final, escala)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-0.5">
                        <span className="text-[10px] font-semibold tracking-wider text-carbon-500 uppercase">{periodo?.nombre}</span>
                        <PastillaNota nota={actual} escala={escala} niveles={niveles} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              {h.asistencia.faltas.length ? (
                <details className="group border-t border-carbon-100 px-4 py-3 text-sm sm:px-5">
                  <summary className="cursor-pointer font-semibold text-carbon-800">Ver fallas y llegadas tarde</summary>
                  <ul className="mt-2 space-y-1">
                    {h.asistencia.faltas.map((f) => (
                      <li key={f.fecha} className="flex justify-between gap-3">
                        <span className="text-carbon-700">{fechaCorta(`${f.fecha}T12:00:00Z`)}</span>
                        <span className={`font-semibold ${INFO_ESTADO[f.estado].clase}`}>{INFO_ESTADO[f.estado].nombre}{f.detalle ? ` · ${f.detalle}` : ''}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </Tarjeta>
          );
        })}
      </div>

      {d.observaciones.length ? (
        <Tarjeta className="mt-6 p-4 sm:p-5">
          <h2 className="font-semibold text-carbon-950">Observaciones recientes</h2>
          <ul className="mt-4 space-y-3">
            {d.observaciones.map((o) => {
              const t = TIPO_OBSERVACION[o.tipo];
              return (
                <li key={o.id} className="rounded-xl border border-carbon-100 p-3 sm:p-4">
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
