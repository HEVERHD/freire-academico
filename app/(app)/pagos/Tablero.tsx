'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { MESES, pesos, type EstadoCobro } from '@/lib/pagos.ts';
import type { CobroVista } from '@/lib/servidor/pagos.ts';
import { AnularUltimo, RegistrarPago, SelectorMedio, usePagoRapido } from './Cartera.tsx';
import { ChipEstado } from './ChipEstado.tsx';

interface FilaTablero {
  estudianteId: string;
  codigo: string;
  nombre: string;
  curso: string;
  acudiente: string;
  cobros: CobroVista[];
  vencido: number;
}

const corto = (mes: number) => (mes === 0 ? 'Mat.' : MESES[mes - 1].slice(0, 3).replace(/^./, (c) => c.toUpperCase()));
const largo = (mes: number, anio: number) => (mes === 0 ? `Matrícula ${anio}` : `${MESES[mes - 1].replace(/^./, (c) => c.toUpperCase())} ${anio}`);

/** Estilo de cada casilla: color + símbolo (nunca solo color, por accesibilidad). */
const CASILLA: Record<EstadoCobro, { clase: string; simbolo: string; texto: string }> = {
  PAGADO: { clase: 'bg-laurel-600 text-white hover:bg-laurel-700', simbolo: '✓', texto: 'Pagado' },
  ABONADO: { clase: 'bg-dorado-300 text-carbon-950 hover:bg-dorado-400', simbolo: '½', texto: 'Abonado' },
  VENCIDO: { clase: 'bg-marca-600 text-white hover:bg-marca-700', simbolo: '!', texto: 'Vencido' },
  PENDIENTE: { clase: 'bg-carbon-100 text-carbon-500 ring-1 ring-inset ring-carbon-200 hover:bg-carbon-200', simbolo: '', texto: 'Pendiente' },
};

/**
 * Tablero del año: una fila por estudiante y una casilla por cobro, como la planilla de papel.
 * Tocar una casilla abre abajo sus acciones: marcar pagado en un toque, más opciones, recibo o anular.
 */
export function TableroAnio({ filas, meses, hoy, anio }: { filas: FilaTablero[]; meses: number[]; hoy: string; anio: number }) {
  const [curso, setCurso] = useState('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [soloDeudores, setSoloDeudores] = useState(false);
  const [sel, setSel] = useState<{ estudianteId: string; mes: number } | null>(null);
  const [masOpciones, setMasOpciones] = useState(false);
  const rapido = usePagoRapido(hoy);

  const cursos = useMemo(() => [...new Set(filas.map((f) => f.curso))], [filas]);
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return filas.filter((f) => (curso === 'TODOS' || f.curso === curso) && (!soloDeudores || f.vencido > 0) && `${f.nombre} ${f.acudiente} ${f.codigo}`.toLowerCase().includes(q));
  }, [filas, curso, busqueda, soloDeudores]);

  // La selección se resuelve con los datos frescos (después de router.refresh cambia el estado de la casilla).
  const filaSel = sel ? filas.find((f) => f.estudianteId === sel.estudianteId) : undefined;
  const cobroSel = filaSel?.cobros.find((c) => c.mes === sel!.mes);
  const alDia = visibles.filter((f) => f.vencido === 0).length;

  return (
    <div className="mt-2">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select value={curso} onChange={(e) => setCurso(e.target.value)} aria-label="Filtrar por curso"
          className="rounded-lg border border-carbon-300 bg-white px-3 py-2 text-sm font-semibold text-carbon-900">
          <option value="TODOS">Todos los cursos</option>
          {cursos.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-carbon-700 ring-1 ring-carbon-200">
          <input type="checkbox" checked={soloDeudores} onChange={(e) => setSoloDeudores(e.target.checked)} className="accent-marca-600" />
          Solo con deuda
        </label>
        <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
          <SelectorMedio />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar estudiante o acudiente" aria-label="Buscar"
            className="w-full rounded-lg border border-carbon-300 bg-white px-3 py-2 text-sm sm:w-56" />
        </div>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-carbon-600">
        {(['PAGADO', 'ABONADO', 'VENCIDO', 'PENDIENTE'] as const).map((e) => (
          <span key={e} className="flex items-center gap-1.5">
            <span className={`grid h-4 w-4 place-items-center rounded text-[10px] font-bold ${CASILLA[e].clase}`}>{CASILLA[e].simbolo}</span>{CASILLA[e].texto}
          </span>
        ))}
        <span className="sm:ml-auto"><b className="text-carbon-900">{alDia}</b> de {visibles.length} al día</span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-carbon-200 bg-white shadow-sm">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-xs font-semibold text-carbon-600">
              <th className="sticky left-0 z-10 border-b border-carbon-200 bg-carbon-50 px-3 py-2 text-left">Estudiante</th>
              {meses.map((m) => <th key={m} className="border-b border-carbon-200 bg-carbon-50 px-1 py-2 text-center">{corto(m)}</th>)}
              <th className="border-b border-carbon-200 bg-carbon-50 px-3 py-2 text-right">Debe</th>
            </tr>
          </thead>
          <tbody>
            {visibles.length === 0 ? (
              <tr><td colSpan={meses.length + 2} className="px-4 py-8 text-center text-carbon-600">Nada que mostrar con ese filtro.</td></tr>
            ) : null}
            {visibles.map((f) => (
              <tr key={f.estudianteId} className="group">
                <td className="sticky left-0 z-10 max-w-48 border-b border-carbon-100 bg-white px-3 py-1.5 group-hover:bg-carbon-50">
                  <p className="truncate font-medium text-carbon-950">{f.nombre}</p>
                  <p className="truncate text-xs text-carbon-500">{f.curso}</p>
                </td>
                {meses.map((m) => {
                  const c = f.cobros.find((x) => x.mes === m);
                  const activa = sel?.estudianteId === f.estudianteId && sel.mes === m;
                  return (
                    <td key={m} className="border-b border-carbon-100 px-0.5 py-1.5 text-center group-hover:bg-carbon-50">
                      {c ? (
                        <button type="button" onClick={() => { setSel({ estudianteId: f.estudianteId, mes: m }); setMasOpciones(false); }}
                          aria-label={`${f.nombre}, ${largo(m, anio)}: ${CASILLA[c.estado].texto}`} aria-pressed={activa}
                          title={`${largo(m, anio)} · ${CASILLA[c.estado].texto}${c.estado === 'PAGADO' ? '' : ` · debe ${pesos(c.saldo)}`}`}
                          className={`mx-auto grid h-8 w-8 place-items-center rounded-lg text-xs font-bold transition ${CASILLA[c.estado].clase} ${activa ? 'ring-2 ring-carbon-950 ring-offset-2' : ''}`}>
                          {CASILLA[c.estado].simbolo}
                        </button>
                      ) : <span className="text-carbon-300" title="Sin cobro">·</span>}
                    </td>
                  );
                })}
                <td className={`border-b border-carbon-100 px-3 py-1.5 text-right text-xs font-bold tabular-nums group-hover:bg-carbon-50 ${f.vencido ? 'text-marca-700' : 'text-laurel-700'}`}>
                  {f.vencido ? pesos(f.vencido) : 'Al día'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Acciones de la casilla elegida */}
      {filaSel && cobroSel ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-carbon-200 bg-white/95 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-carbon-950">{filaSel.nombre}</p>
              <p className="text-sm text-carbon-600">
                {cobroSel.descripcion} · <ChipEstado estado={cobroSel.estado} />{' '}
                {cobroSel.estado === 'PAGADO' ? pesos(cobroSel.pagado) : <>debe <b className="text-carbon-900">{pesos(cobroSel.saldo)}</b></>}
                {cobroSel.pagos.filter((p) => !p.anulado).map((p) => (
                  <Link key={p.id} href={`/recibo/${p.id}`} className="ml-2 font-semibold text-marca-700 hover:underline">Recibo N.º {p.recibo}</Link>
                ))}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {cobroSel.estado !== 'PAGADO' ? (
                <>
                  <button type="button" disabled={rapido.pendiente} onClick={() => { rapido.pagar(cobroSel, filaSel.nombre); setSel(null); }}
                    className="rounded-lg bg-laurel-600 px-4 py-2 text-sm font-bold text-white hover:bg-laurel-700 disabled:opacity-60">✓ Pagó {pesos(cobroSel.saldo)}</button>
                  <button type="button" onClick={() => setMasOpciones(true)} className="rounded-lg border border-carbon-300 px-3 py-2 text-sm font-semibold text-carbon-800 hover:bg-carbon-100">Más opciones…</button>
                </>
              ) : (
                <AnularUltimo cobro={cobroSel} />
              )}
              <button type="button" onClick={() => setSel(null)} aria-label="Cerrar" className="rounded-lg px-2 py-2 text-carbon-500 hover:bg-carbon-100">✕</button>
            </div>
          </div>
        </div>
      ) : null}
      {masOpciones && filaSel && cobroSel ? (
        <RegistrarPago fila={{ nombre: filaSel.nombre, cobro: cobroSel }} hoy={hoy} etiqueta={largo(cobroSel.mes, anio)} onCerrar={() => setMasOpciones(false)} />
      ) : null}
      {rapido.aviso}
      {/* espacio para que la barra de abajo no tape la última fila */}
      {filaSel && cobroSel ? <div className="h-20" /> : null}
    </div>
  );
}
