'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { accionGuardarAsistencia } from '@/app/acciones.ts';
import { ESTADOS_ASISTENCIA, INFO_ESTADO, type EstadoAsistencia, type ResumenAsistencia } from '@/lib/asistencia.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';
import Link from 'next/link';
import { AsignarTarea } from '../../tareas/AsignarTarea.tsx';

interface Props {
  cursoId: string;
  fecha: string;
  hoy: string;
  estudiantes: {
    id: string;
    nombres: string;
    apellidos: string;
    registro: { estado: EstadoAsistencia; detalle: string | null } | null;
    resumen: ResumenAsistencia;
  }[];
  cursoNombre: string;
  /** Ausentes que ya tienen tarea por este día. */
  conTarea: string[];
  puedeAsignar: boolean;
}

export function TomarLista({ cursoId, fecha, hoy, estudiantes, conTarea, puedeAsignar }: Props) {
  const router = useRouter();
  const yaTomada = estudiantes.some((e) => e.registro);
  const [estados, setEstados] = useState<Record<string, EstadoAsistencia>>(() =>
    Object.fromEntries(estudiantes.map((e) => [e.id, e.registro?.estado ?? 'PRESENTE'])),
  );
  const [detalles, setDetalles] = useState<Record<string, string>>(() => Object.fromEntries(estudiantes.map((e) => [e.id, e.registro?.detalle ?? ''])));
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Guardando asistencia…');
  // Tareas: solo sobre faltas ya guardadas (no sobre lo que se está marcando sin guardar).
  const [dialogo, setDialogo] = useState<{ id: string; nombre: string }[] | null>(null);
  const tieneTarea = new Set(conTarea);
  const ausentesGuardados = estudiantes.filter((e) => e.registro?.estado === 'AUSENTE');
  const sinTarea = ausentesGuardados.filter((e) => !tieneTarea.has(e.id));
  const nombreCorto = (e: { nombres: string; apellidos: string }) => `${e.nombres.split(' ')[0]} ${e.apellidos.split(' ')[0]}`;

  const conteo = ESTADOS_ASISTENCIA.map((s) => ({ s, n: Object.values(estados).filter((x) => x === s).length }));

  const guardar = () =>
    iniciar(async () => {
      const r = await accionGuardarAsistencia({
        cursoId,
        fecha,
        registros: estudiantes.map((e) => ({ estudianteId: e.id, estado: estados[e.id], detalle: estados[e.id] === 'PRESENTE' ? '' : detalles[e.id] ?? '' })),
      });
      setMensaje(r.ok ? { ok: true, texto: `Asistencia guardada (${r.datos.guardados} estudiantes).` } : { ok: false, texto: r.error });
      if (r.ok) router.refresh();
    });

  return (
    <div className="pb-28">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <label data-tour="ast-fecha" className="text-sm">
          <span className="block text-xs font-semibold text-carbon-700">Fecha</span>
          <input
            type="date"
            value={fecha}
            max={hoy}
            onChange={(e) => e.target.value && router.push(`/asistencia/${cursoId}?fecha=${e.target.value}`)}
            className="mt-1 rounded-lg border border-carbon-300 bg-white px-3 py-2"
          />
        </label>
        <div data-tour="ast-conteo" className="flex flex-wrap gap-2 text-xs font-semibold">
          {conteo.map(({ s, n }) => (
            <span key={s} className={`rounded-full bg-white px-3 py-1 ring-1 ring-carbon-200 ${INFO_ESTADO[s].clase}`}>{INFO_ESTADO[s].nombre}: {n}</span>
          ))}
        </div>
      </div>
      {yaTomada ? <p className="mb-4 rounded-xl bg-laurel-50 px-4 py-2 text-sm text-laurel-800">✓ Ya hay asistencia registrada para este día. Puedes corregirla y guardar de nuevo.</p> : null}
      {puedeAsignar && ausentesGuardados.length ? (
        <div data-tour="ast-tareas" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dorado-200 bg-dorado-50 px-4 py-3">
          <p className="text-sm text-carbon-800">
            <span aria-hidden>📝 </span>
            {sinTarea.length
              ? <><strong>{sinTarea.length === 1 ? '1 estudiante faltó' : `${sinTarea.length} estudiantes faltaron`}</strong> y aún no {sinTarea.length === 1 ? 'tiene' : 'tienen'} tarea para ponerse al día.</>
              : <>Los ausentes de este día ya tienen su tarea asignada.</>}
          </p>
          {sinTarea.length ? (
            <button type="button" onClick={() => setDialogo(sinTarea.map((e) => ({ id: e.id, nombre: nombreCorto(e) })))} className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700">
              Asignar tarea{sinTarea.length > 1 ? ' a los ausentes' : ''}
            </button>
          ) : (
            <Link href="/tareas" className="text-sm font-semibold text-marca-700 hover:underline">Ver tareas →</Link>
          )}
        </div>
      ) : null}

      <ul className="divide-y divide-carbon-100 overflow-hidden rounded-2xl border border-carbon-200 bg-white shadow-sm">
        {estudiantes.map((e, i) => {
          const actual = estados[e.id];
          return (
            <li key={e.id} className="px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-carbon-950">{e.apellidos}, {e.nombres}</p>
                  <p className="text-xs text-carbon-600">
                    Último mes: {e.resumen.porcentaje === null ? 'sin registros' : `${Math.round(e.resumen.porcentaje)} %`}
                    {e.resumen.ausencias ? <span className="font-semibold text-marca-700"> · {e.resumen.ausencias} faltas</span> : null}
                  </p>
                  {puedeAsignar && e.registro?.estado === 'AUSENTE' ? (
                    tieneTarea.has(e.id)
                      ? <Link href={`/tareas?estudiante=${e.id}`} className="mt-1 inline-block text-xs font-semibold text-laurel-700 hover:underline">✓ Tarea asignada</Link>
                      : <button type="button" onClick={() => setDialogo([{ id: e.id, nombre: nombreCorto(e) }])} className="mt-1 text-xs font-semibold text-marca-700 hover:underline">📝 Asignar tarea</button>
                  ) : null}
                </div>
                <div role="radiogroup" data-tour={i === 0 ? 'ast-estados' : undefined} aria-label={`Asistencia de ${e.nombres}`} className="flex gap-1.5">
                  {ESTADOS_ASISTENCIA.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={actual === s}
                      title={INFO_ESTADO[s].nombre}
                      onClick={() => setEstados((x) => ({ ...x, [e.id]: s }))}
                      className={`h-11 w-11 rounded-xl text-sm font-bold ring-1 transition sm:h-10 sm:w-auto sm:px-3 ${
                        actual === s ? INFO_ESTADO[s].activo : 'bg-white text-carbon-600 ring-carbon-200 hover:bg-carbon-50'
                      }`}
                    >
                      <span className="sm:hidden">{INFO_ESTADO[s].corto}</span>
                      <span className="hidden sm:inline">{INFO_ESTADO[s].nombre}</span>
                    </button>
                  ))}
                </div>
              </div>
              {actual !== 'PRESENTE' ? (
                <input
                  value={detalles[e.id] ?? ''}
                  onChange={(ev) => setDetalles((x) => ({ ...x, [e.id]: ev.target.value }))}
                  maxLength={120}
                  placeholder="Motivo (opcional)"
                  aria-label={`Motivo de ${e.nombres}`}
                  className="mt-2 w-full rounded-lg border border-carbon-300 px-3 py-2 text-sm"
                />
              ) : null}
            </li>
          );
        })}
      </ul>

      {dialogo ? <AsignarTarea estudiantes={dialogo} cursoId={cursoId} fechaFalta={fecha} hoy={hoy} onCerrar={() => setDialogo(null)} /> : null}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-carbon-200 bg-white/95 px-4 py-3 backdrop-blur" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        <div data-tour="ast-guardar" className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          {mensaje ? (
            <p role={mensaje.ok ? 'status' : 'alert'} className={`text-sm font-medium ${mensaje.ok ? 'text-laurel-800' : 'text-marca-800'}`}>{mensaje.ok ? '✓' : '⚠'} {mensaje.texto}</p>
          ) : (
            <button type="button" onClick={() => setEstados(Object.fromEntries(estudiantes.map((e) => [e.id, 'PRESENTE'])))} className="text-sm font-semibold text-carbon-700 hover:text-marca-700">
              Todos presentes
            </button>
          )}
          <button type="button" disabled={pendiente} onClick={guardar} className="rounded-xl bg-marca-600 px-6 py-3 text-sm font-bold text-white hover:bg-marca-700 disabled:opacity-60">
            {pendiente ? 'Guardando…' : 'Guardar asistencia'}
          </button>
        </div>
      </div>
    </div>
  );
}
