'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, useTransition } from 'react';
import { accionBorrarActividad, accionCrearActividad, accionEditarActividad, accionGuardarNota } from '@/app/acciones.ts';
import { formatearNota, notaPeriodo, promedioPonderado, redondear, validarNota, type Escala, type Nivel, type PeriodoPeso } from '@/lib/calculos.ts';
import { nombreNivel, tonoNota } from '@/lib/formato.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';

interface Props {
  cursoId: string;
  materiaId: string;
  periodo: PeriodoPeso;
  escala: Escala;
  niveles: Nivel[];
  estudiantes: { id: string; codigo: string; nombres: string; apellidos: string }[];
  actividades: { id: string; nombre: string; peso: number; fecha: string }[];
  notas: { actividadId: string; estudianteId: string; valor: number }[];
  editable: boolean;
}

type EstadoCelda = { texto: string; guardado: number | null; estado: 'ok' | 'guardando' | 'error'; error?: string };
const clave = (a: string, e: string) => `${a}|${e}`;
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

export function Planilla(p: Props) {
  const router = useRouter();
  const { escala, niveles } = p;
  const [celdas, setCeldas] = useState<Record<string, EstadoCelda>>(() => {
    const ini: Record<string, EstadoCelda> = {};
    for (const n of p.notas) ini[clave(n.actividadId, n.estudianteId)] = { texto: formatearNota(n.valor, escala), guardado: n.valor, estado: 'ok' };
    return ini;
  });
  const [aviso, setAviso] = useState<string | null>(null);
  const refs = useRef(new Map<string, HTMLInputElement>());

  const valorDe = (a: string, e: string) => celdas[clave(a, e)]?.guardado ?? null;

  const notaEst = (estId: string) =>
    notaPeriodo(p.actividades, new Map(p.actividades.flatMap((a) => (valorDe(a.id, estId) === null ? [] : [[a.id, valorDe(a.id, estId)!] as const]))));

  const promedios = useMemo(() => p.estudiantes.map((e) => notaEst(e.id)), [celdas, p.estudiantes, p.actividades]); // eslint-disable-line react-hooks/exhaustive-deps
  const promCurso = promedioPonderado(promedios.map((valor) => ({ valor, peso: 1 })));
  const conNota = promedios.filter((x): x is number => x !== null);
  const reprobando = conNota.filter((x) => redondear(x, escala.decimales) < escala.aprobatoria).length;
  const sumaPesos = redondear(p.actividades.reduce((s, a) => s + a.peso, 0), 2);

  async function guardar(actividadId: string, estudianteId: string) {
    const k = clave(actividadId, estudianteId);
    const c = celdas[k] ?? { texto: '', guardado: null, estado: 'ok' as const };
    const texto = c.texto.trim().replace(',', '.');
    const valor = texto === '' ? null : Number(texto);
    if (valor === c.guardado && c.estado !== 'error') return;
    if (valor !== null) {
      const error = validarNota(valor, escala);
      if (error) {
        setCeldas((s) => ({ ...s, [k]: { ...c, estado: 'error', error } }));
        return;
      }
    }
    setCeldas((s) => ({ ...s, [k]: { ...c, estado: 'guardando' } }));
    const r = await accionGuardarNota({ actividadId, estudianteId, valor });
    setCeldas((s) => ({
      ...s,
      [k]: r.ok
        ? { texto: valor === null ? '' : formatearNota(valor, escala), guardado: valor, estado: 'ok' }
        : { ...s[k], estado: 'error', error: r.error },
    }));
    if (!r.ok) setAviso(r.error);
  }

  function mover(fila: number, col: number) {
    const e = p.estudiantes[fila];
    const a = p.actividades[col];
    if (e && a) refs.current.get(clave(a.id, e.id))?.focus();
  }

  return (
    <div className="space-y-4">
      {!p.editable ? (
        <p className="rounded-xl bg-carbon-100 px-4 py-3 text-sm text-carbon-800">
          🔒 Este periodo está cerrado. Las notas se pueden consultar pero no modificar.
        </p>
      ) : null}
      {aviso ? (
        <p role="alert" className="flex items-center justify-between rounded-xl bg-marca-50 px-4 py-3 text-sm text-marca-800">
          <span>⚠ {aviso}</span>
          <button type="button" onClick={() => setAviso(null)} className="font-semibold hover:underline">Cerrar</button>
        </p>
      ) : null}

      <div data-tour="nts-resumen" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Dato etiqueta="Promedio del curso" valor={<span className={tonoNota(promCurso, escala, niveles).texto}>{formatearNota(promCurso, escala)}</span>} />
        <Dato etiqueta="Aprobando" valor={`${conNota.length - reprobando} / ${p.estudiantes.length}`} />
        <Dato etiqueta="Por debajo" valor={<span className={reprobando ? 'text-marca-700' : ''}>{reprobando}</span>} />
        <Dato
          etiqueta="Pesos del periodo"
          valor={<span className={sumaPesos === 100 ? 'text-laurel-700' : 'text-dorado-700'}>{sumaPesos} %</span>}
          detalle={sumaPesos === 100 ? 'Completo' : 'Se calcula con lo registrado'}
        />
      </div>

      <div data-tour="nts-tabla" className="overflow-x-auto rounded-2xl border border-carbon-200 bg-white shadow-sm">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-carbon-50 text-left">
              <th className="sticky left-0 z-10 min-w-36 bg-carbon-50 px-3 py-3 sm:min-w-56 sm:px-4 font-semibold text-carbon-700">Estudiante</th>
              {p.actividades.map((a, i) => (
                <th key={a.id} data-tour={i === 0 ? 'nts-actividad' : undefined} className="min-w-24 border-l border-carbon-200 px-2 py-2 align-top">
                  <EncabezadoActividad actividad={a} editable={p.editable} onAviso={setAviso} />
                </th>
              ))}
              <th data-tour="nts-promedio" className="min-w-32 border-l border-carbon-200 bg-carbon-100 px-3 py-3 text-center font-semibold text-carbon-800">
                Nota {p.periodo.nombre.toLowerCase()}
              </th>
            </tr>
          </thead>
          <tbody>
            {p.estudiantes.map((e, fila) => {
              const nota = promedios[fila];
              const t = tonoNota(nota, escala, niveles);
              return (
                <tr key={e.id} className="border-t border-carbon-100 hover:bg-carbon-50/60">
                  <td className="sticky left-0 z-10 bg-white px-3 py-2 sm:px-4">
                    <p className="text-sm font-medium text-carbon-950 sm:text-base">{e.apellidos}, {e.nombres}</p>
                    <p className="text-xs text-carbon-500">{e.codigo}</p>
                  </td>
                  {p.actividades.map((a, col) => {
                    const k = clave(a.id, e.id);
                    const c = celdas[k];
                    const tc = tonoNota(c?.guardado ?? null, escala, niveles);
                    return (
                      <td key={a.id} className="border-l border-carbon-100 px-2 py-1.5 text-center">
                        <input
                          data-tour={fila === 0 && col === 0 ? 'nts-celda' : undefined}
                          ref={(el) => { if (el) refs.current.set(k, el); else refs.current.delete(k); }}
                          aria-label={`Nota de ${e.nombres} ${e.apellidos} en ${a.nombre}`}
                          title={c?.error}
                          inputMode="decimal"
                          disabled={!p.editable}
                          value={c?.texto ?? ''}
                          onChange={(ev) => setCeldas((s) => ({ ...s, [k]: { ...(s[k] ?? { guardado: null }), texto: ev.target.value, estado: s[k]?.estado === 'error' ? 'error' : 'ok' } }))}
                          onBlur={() => guardar(a.id, e.id)}
                          onKeyDown={(ev) => {
                            if (ev.key === 'Enter' || ev.key === 'ArrowDown') { ev.preventDefault(); mover(fila + 1, col); }
                            if (ev.key === 'ArrowUp') { ev.preventDefault(); mover(fila - 1, col); }
                          }}
                          className={`w-14 rounded-lg border px-1 py-2 sm:w-16 sm:px-2 sm:py-1.5 text-center font-semibold tabular-nums outline-none transition focus:ring-2 disabled:bg-transparent disabled:text-carbon-800 ${
                            c?.estado === 'error'
                              ? 'border-marca-500 bg-marca-50 text-marca-800 focus:ring-marca-600/30'
                              : c?.estado === 'guardando'
                                ? 'border-dorado-300 bg-dorado-50'
                                : `border-carbon-200 focus:border-marca-600 focus:ring-marca-600/20 ${c?.guardado != null ? tc.texto : ''}`
                          }`}
                        />
                      </td>
                    );
                  })}
                  <td className="border-l border-carbon-200 bg-carbon-50 px-3 py-2 text-center">
                    <span className={`inline-block min-w-12 rounded-lg px-2 py-1 font-bold tabular-nums ${t.pastilla}`}>{formatearNota(nota, escala)}</span>
                    <p className="mt-0.5 text-[11px] font-semibold text-carbon-600">{nota === null ? '' : nombreNivel(nota, escala, niveles)}</p>
                  </td>
                </tr>
              );
            })}
          </tbody>
          {p.actividades.length ? (
            <tfoot>
              <tr className="border-t-2 border-carbon-200 bg-carbon-50 text-xs font-semibold text-carbon-700">
                <td className="sticky left-0 bg-carbon-50 px-4 py-2">Promedio por actividad</td>
                {p.actividades.map((a) => {
                  const prom = promedioPonderado(p.estudiantes.map((e) => ({ valor: valorDe(a.id, e.id), peso: 1 })));
                  return <td key={a.id} className="border-l border-carbon-200 px-2 py-2 text-center tabular-nums">{formatearNota(prom, escala)}</td>;
                })}
                <td className="border-l border-carbon-200 px-3 py-2 text-center tabular-nums">{formatearNota(promCurso, escala)}</td>
              </tr>
            </tfoot>
          ) : null}
        </table>
        {p.actividades.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-carbon-600">Aún no hay actividades en este periodo. Crea la primera abajo.</p>
        ) : null}
      </div>

      {p.editable ? (
        <NuevaActividad
          onCrear={async (datos) => {
            const r = await accionCrearActividad({ cursoId: p.cursoId, materiaId: p.materiaId, periodoId: p.periodo.id, ...datos });
            if (!r.ok) return r.campos ? Object.values(r.campos)[0] : r.error;
            router.refresh();
            return null;
          }}
          pesoSugerido={Math.max(1, Math.min(100, 100 - sumaPesos)) || 20}
        />
      ) : null}
      <p className="text-xs text-carbon-600">
        Las notas se guardan solas al salir de cada casilla. Usa <kbd className="rounded border border-carbon-300 px-1">Enter</kbd> para bajar al siguiente estudiante. Deja la casilla vacía para borrar una nota.
      </p>
    </div>
  );
}

function Dato({ etiqueta, valor, detalle }: { etiqueta: string; valor: React.ReactNode; detalle?: string }) {
  return (
    <div className="rounded-xl border border-carbon-200 bg-white px-4 py-3">
      <p className="text-xs font-semibold tracking-wider text-carbon-600 uppercase">{etiqueta}</p>
      <p className="mt-1 text-xl font-bold text-carbon-950 tabular-nums">{valor}</p>
      {detalle ? <p className="text-xs text-carbon-600">{detalle}</p> : null}
    </div>
  );
}

function EncabezadoActividad({ actividad: a, editable, onAviso }: { actividad: Props['actividades'][number]; editable: boolean; onAviso: (m: string) => void }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Guardando actividad…');
  if (editando) {
    return (
      <form
        className="space-y-1"
        onSubmit={(ev) => {
          ev.preventDefault();
          const f = new FormData(ev.currentTarget);
          iniciar(async () => {
            const r = await accionEditarActividad({ id: a.id, nombre: f.get('nombre'), peso: f.get('peso') });
            if (!r.ok) onAviso(r.campos ? Object.values(r.campos)[0] : r.error);
            else { setEditando(false); router.refresh(); }
          });
        }}
      >
        <input name="nombre" defaultValue={a.nombre} aria-label="Nombre de la actividad" className="w-full rounded border border-carbon-300 px-1.5 py-1 text-xs" />
        <div className="flex items-center gap-1">
          <input name="peso" defaultValue={a.peso} inputMode="decimal" aria-label="Peso (%)" className="w-12 rounded border border-carbon-300 px-1.5 py-1 text-xs" />
          <span className="text-xs">%</span>
        </div>
        <div className="flex gap-1">
          <button disabled={pendiente} className="rounded bg-marca-600 px-2 py-0.5 text-xs font-semibold text-white">Guardar</button>
          <button type="button" onClick={() => setEditando(false)} className="rounded px-2 py-0.5 text-xs text-carbon-700">Cancelar</button>
        </div>
      </form>
    );
  }
  return (
    <div className="text-center">
      <p className="font-semibold text-carbon-900">{a.nombre}</p>
      <p className="text-xs font-normal text-carbon-600">{a.peso} % · {new Date(`${a.fecha}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</p>
      {editable ? (
        <div className="mt-1 flex justify-center gap-2 text-xs font-medium">
          <button type="button" onClick={() => setEditando(true)} className="text-carbon-600 hover:text-marca-700">Editar</button>
          <button
            type="button"
            disabled={pendiente}
            onClick={() => {
              if (!confirm(`¿Borrar "${a.nombre}" y todas sus notas?`)) return;
              iniciar(async () => {
                const r = await accionBorrarActividad({ id: a.id });
                if (!r.ok) onAviso(r.error);
                else router.refresh();
              });
            }}
            className="text-carbon-600 hover:text-marca-700"
          >
            Borrar
          </button>
        </div>
      ) : null}
    </div>
  );
}

function NuevaActividad({ onCrear, pesoSugerido }: { onCrear: (d: { nombre: string; peso: string; fecha: string }) => Promise<string | null>; pesoSugerido: number }) {
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Creando actividad…');
  return (
    <form
      data-tour="nts-nueva"
      className="flex flex-wrap items-end gap-3 rounded-2xl border border-dashed border-carbon-300 bg-white p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        const f = new FormData(form);
        iniciar(async () => {
          const e = await onCrear({ nombre: String(f.get('nombre')), peso: String(f.get('peso')), fecha: String(f.get('fecha')) });
          setError(e);
          if (!e) form.reset();
        });
      }}
    >
      <label className="flex-1 min-w-48">
        <span className="text-xs font-semibold text-carbon-700">Nueva actividad</span>
        <input name="nombre" required maxLength={60} placeholder="Ej.: Quiz de fracciones" className="mt-1 w-full rounded-lg border border-carbon-300 px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20" />
      </label>
      <label>
        <span className="text-xs font-semibold text-carbon-700">Peso (%)</span>
        <input name="peso" required defaultValue={pesoSugerido} inputMode="decimal" className="mt-1 w-24 rounded-lg border border-carbon-300 px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20" />
      </label>
      <label>
        <span className="text-xs font-semibold text-carbon-700">Fecha</span>
        <input name="fecha" type="date" required defaultValue={hoy()} className="mt-1 rounded-lg border border-carbon-300 px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20" />
      </label>
      <button disabled={pendiente} className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700 disabled:opacity-60">
        {pendiente ? 'Creando…' : '+ Agregar'}
      </button>
      {error ? <p role="alert" className="w-full text-sm text-marca-800">⚠ {error}</p> : null}
    </form>
  );
}
