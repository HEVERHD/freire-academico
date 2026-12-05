'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import { accionAnularPago, accionEnviarRecordatorios, accionGenerarCobros, accionRegistrarPago } from '@/app/acciones.ts';
import { pesos, type EstadoCobro } from '@/lib/pagos.ts';
import type { CobroVista } from '@/lib/servidor/pagos.ts';
import { ChipEstado } from './ChipEstado.tsx';
import { useCarga } from '@/app/_ui/Carga.tsx';

interface Fila {
  estudianteId: string;
  codigo: string;
  nombre: string;
  curso: string;
  acudiente: string;
  cobro: CobroVista | null;
  deudaAnio: number;
}

const boton = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60';

export function AccionesCartera({ anio, sinCobros, mes }: { anio: number; sinCobros: boolean; mes: number }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Generando cobros…', 'Calculando mensualidades y descuentos.');
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          data-tour="pag-generar"
          disabled={pendiente}
          onClick={() => iniciar(async () => {
            const r = await accionGenerarCobros({ anio });
            setMensaje(r.ok ? { ok: true, texto: r.datos.creados ? `${r.datos.creados} cobros creados.` : 'Todos los cobros del año ya existían.' } : { ok: false, texto: r.error });
            if (r.ok) router.refresh();
          })}
          className={`${boton} ${sinCobros ? 'bg-marca-600 text-white hover:bg-marca-700' : 'border border-carbon-300 bg-white text-carbon-800 hover:bg-carbon-100'}`}
        >
          Generar cobros del año
        </button>
        <button
          type="button"
          data-tour="pag-recordatorios"
          disabled={pendiente || sinCobros}
          onClick={() => {
            if (!confirm('¿Enviar recordatorio a las familias con pagos vencidos o por vencer?')) return;
            iniciar(async () => {
              const r = await accionEnviarRecordatorios({});
              setMensaje(r.ok ? { ok: true, texto: `${r.datos.avisos} recordatorios enviados (${r.datos.cobros} cobros).` } : { ok: false, texto: r.error });
            });
          }}
          className={`${boton} border border-carbon-300 bg-white text-carbon-800 hover:bg-carbon-100`}
        >
          🔔 Enviar recordatorios
        </button>
        <a data-tour="pag-excel" href={`/api/exportar/cartera?anio=${anio}&mes=${mes}`} className={`${boton} border border-carbon-300 bg-white text-carbon-800 hover:bg-carbon-100`}>⤓ Excel</a>
      </div>
      {mensaje ? <p role={mensaje.ok ? 'status' : 'alert'} className={`text-sm ${mensaje.ok ? 'text-laurel-800' : 'text-marca-800'}`}>{mensaje.ok ? '✓' : '⚠'} {mensaje.texto}</p> : null}
    </div>
  );
}

/* ═════════════ Pago rápido ═════════════ */

type Medio = 'EFECTIVO' | 'TRANSFERENCIA' | 'NEQUI' | 'DAVIPLATA' | 'OTRO';
export const MEDIOS: { valor: Medio; texto: string }[] = [
  { valor: 'EFECTIVO', texto: 'Efectivo' },
  { valor: 'TRANSFERENCIA', texto: 'Transferencia' },
  { valor: 'NEQUI', texto: 'Nequi' },
  { valor: 'DAVIPLATA', texto: 'Daviplata' },
  { valor: 'OTRO', texto: 'Otro' },
];
const CLAVE_MEDIO = 'freire.medioRapido';
const oyentesMedio = new Set<() => void>();
const leerMedio = (): Medio => {
  const v = typeof localStorage === 'undefined' ? null : localStorage.getItem(CLAVE_MEDIO);
  return MEDIOS.some((m) => m.valor === v) ? (v as Medio) : 'EFECTIVO';
};

/** Medio con el que se registran los pagos rápidos (se recuerda en este navegador). */
export function useMedioRapido(): [Medio, (m: Medio) => void] {
  const medio = useSyncExternalStore((o) => { oyentesMedio.add(o); return () => oyentesMedio.delete(o); }, leerMedio, () => 'EFECTIVO' as Medio);
  const fijar = (m: Medio) => { localStorage.setItem(CLAVE_MEDIO, m); oyentesMedio.forEach((o) => o()); };
  return [medio, fijar];
}

export function SelectorMedio() {
  const [medio, setMedio] = useMedioRapido();
  return (
    <label className="flex items-center gap-2 text-xs font-semibold text-carbon-600">
      <span className="whitespace-nowrap">Pago rápido en</span>
      <select value={medio} onChange={(e) => setMedio(e.target.value as Medio)} aria-label="Medio de los pagos rápidos"
        className="rounded-lg border border-carbon-300 bg-white px-2 py-1.5 text-sm font-semibold text-carbon-900">
        {MEDIOS.map((m) => <option key={m.valor} value={m.valor}>{m.texto}</option>)}
      </select>
    </label>
  );
}

interface Hecho { pagoId: string; recibo: number; nombre: string; descripcion: string; valor: number }

/**
 * "✓ Pagó" en un toque: registra el saldo completo con fecha de hoy y el medio preferido, genera el recibo
 * y muestra un aviso con «Deshacer» (anula ese recibo; queda registrado como anulado, nunca se borra).
 */
export function usePagoRapido(hoy: string) {
  const router = useRouter();
  const [medio] = useMedioRapido();
  const [pendiente, iniciar] = useTransition();
  const [hecho, setHecho] = useState<Hecho | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enCurso, setEnCurso] = useState<string | null>(null);
  useCarga(pendiente, enCurso ?? 'Registrando pago…');
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(reloj.current), []);
  const mostrar = (h: Hecho | null) => {
    clearTimeout(reloj.current);
    setHecho(h);
    if (h) reloj.current = setTimeout(() => setHecho(null), 8000);
  };

  const pagar = useCallback((cobro: CobroVista, nombre: string) => {
    setError(null);
    setEnCurso('Registrando pago…');
    iniciar(async () => {
      const r = await accionRegistrarPago({ cobroId: cobro.id, valor: cobro.saldo, fecha: hoy, medio, referencia: '' });
      if (!r.ok) { setError(r.campos ? Object.values(r.campos)[0] : r.error); return; }
      mostrar({ pagoId: r.datos.id, recibo: r.datos.recibo, nombre, descripcion: cobro.descripcion, valor: cobro.saldo });
      router.refresh();
    });
  }, [hoy, medio, router]);

  const deshacer = () => {
    if (!hecho) return;
    const h = hecho;
    mostrar(null);
    setEnCurso('Deshaciendo…');
    iniciar(async () => {
      const r = await accionAnularPago({ id: h.pagoId });
      if (!r.ok) setError(r.error);
      router.refresh();
    });
  };

  const aviso = hecho || error ? (
    <div role="status" aria-live="polite" className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {error ? (
        <div className="flex max-w-md items-center gap-3 rounded-2xl bg-marca-700 px-4 py-3 text-sm text-white shadow-xl">
          <span>⚠ {error}</span>
          <button type="button" onClick={() => setError(null)} className="rounded-lg px-2 py-1 font-semibold hover:bg-white/15">Cerrar</button>
        </div>
      ) : hecho ? (
        <div className="flex max-w-lg items-center gap-3 rounded-2xl bg-carbon-950 px-4 py-3 text-sm text-white shadow-xl">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-laurel-600 font-bold">✓</span>
          <span className="min-w-0">
            <b className="block truncate">{hecho.nombre}</b>
            <span className="text-carbon-300">{hecho.descripcion} · {pesos(hecho.valor)} · Recibo N.º {hecho.recibo}</span>
          </span>
          <button type="button" onClick={deshacer} className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20">Deshacer</button>
        </div>
      ) : null}
    </div>
  ) : null;

  return { pagar, pendiente, aviso };
}

const FILTROS: { clave: 'TODOS' | EstadoCobro; texto: string }[] = [
  { clave: 'TODOS', texto: 'Todos' },
  { clave: 'VENCIDO', texto: 'Vencidos' },
  { clave: 'PENDIENTE', texto: 'Pendientes' },
  { clave: 'ABONADO', texto: 'Abonados' },
  { clave: 'PAGADO', texto: 'Pagados' },
];

export function TablaCartera({ filas, hoy, etiqueta }: { filas: Fila[]; hoy: string; etiqueta: string }) {
  const [filtro, setFiltro] = useState<'TODOS' | EstadoCobro>('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [pagando, setPagando] = useState<Fila | null>(null);
  const rapido = usePagoRapido(hoy);
  const visibles = useMemo(
    () => filas.filter((f) => f.cobro && (filtro === 'TODOS' || f.cobro.estado === filtro) && `${f.nombre} ${f.acudiente} ${f.codigo}`.toLowerCase().includes(busqueda.trim().toLowerCase())),
    [filas, filtro, busqueda],
  );
  const cuenta = (e: EstadoCobro) => filas.filter((f) => f.cobro?.estado === e).length;
  return (
    <div className="mt-6">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div data-tour="pag-filtros" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {FILTROS.map((f) => (
            <button key={f.clave} type="button" onClick={() => setFiltro(f.clave)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${filtro === f.clave ? 'bg-marca-600 text-white' : 'bg-white text-carbon-700 ring-1 ring-carbon-200'}`}>
              {f.texto}{f.clave !== 'TODOS' ? ` (${cuenta(f.clave)})` : ''}
            </button>
          ))}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
          <SelectorMedio />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar estudiante o acudiente" aria-label="Buscar"
            className="w-full rounded-lg border border-carbon-300 bg-white px-3 py-2 text-sm sm:w-64" />
        </div>
      </div>
      <ul className="divide-y divide-carbon-100 overflow-hidden rounded-2xl border border-carbon-200 bg-white shadow-sm">
        {visibles.length === 0 ? <li className="px-4 py-8 text-center text-sm text-carbon-600">Nada que mostrar con ese filtro.</li> : null}
        {visibles.map((f, i) => {
          const c = f.cobro!;
          return (
            <li key={f.estudianteId} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-carbon-950">{f.nombre}</p>
                <p className="truncate text-xs text-carbon-600">{f.curso} · {f.acudiente}</p>
                <p className="text-xs text-carbon-500">
                  {c.motivoDescuento ? `${c.motivoDescuento} · ` : ''}
                  {c.detalle.recargo ? `recargo ${pesos(c.detalle.recargo)} · ` : ''}
                  {c.pagos.filter((p) => !p.anulado).map((p) => (
                    <Link key={p.id} href={`/recibo/${p.id}`} className="mr-2 font-semibold text-marca-700 hover:underline">N.º {p.recibo}</Link>
                  ))}
                  {f.deudaAnio > 0 && c.estado !== 'VENCIDO' ? <span className="font-semibold text-marca-700">debe {pesos(f.deudaAnio)} de otros meses</span> : null}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <ChipEstado estado={c.estado} />
                <span className="text-sm font-bold text-carbon-900 tabular-nums">{c.estado === 'PAGADO' ? pesos(c.pagado) : pesos(c.saldo)}</span>
              </div>
              {c.estado !== 'PAGADO' ? (
                <div data-tour={i === 0 ? 'pag-registrar' : undefined} className="flex items-center gap-1">
                  <button type="button" disabled={rapido.pendiente} onClick={() => rapido.pagar(c, f.nombre)}
                    title={`Marcar como pagado: ${pesos(c.saldo)} hoy`}
                    className="rounded-lg bg-laurel-600 px-3 py-2 text-xs font-bold text-white hover:bg-laurel-700 disabled:opacity-60">✓ Pagó</button>
                  <button type="button" onClick={() => setPagando(f)} title="Abono, otra fecha, medio o referencia"
                    className="rounded-lg border border-carbon-300 px-2.5 py-2 text-xs font-semibold text-carbon-700 hover:bg-carbon-100">Más…</button>
                </div>
              ) : (
                <AnularUltimo cobro={c} />
              )}
            </li>
          );
        })}
      </ul>
      {pagando ? <RegistrarPago fila={pagando} hoy={hoy} etiqueta={etiqueta} onCerrar={() => setPagando(null)} /> : null}
      {rapido.aviso}
    </div>
  );
}

export function AnularUltimo({ cobro }: { cobro: CobroVista }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Anulando recibo…');
  const ultimo = cobro.pagos.filter((p) => !p.anulado).at(-1);
  if (!ultimo) return null;
  return (
    <button type="button" disabled={pendiente} className="text-xs font-semibold text-carbon-500 hover:text-marca-700"
      onClick={() => { if (confirm(`¿Anular el recibo N.º ${ultimo.recibo}? Queda registrado como anulado.`)) iniciar(async () => { const r = await accionAnularPago({ id: ultimo.id }); if (r.ok) router.refresh(); else alert(r.error); }); }}>
      Anular
    </button>
  );
}

export function RegistrarPago({ fila, hoy, etiqueta, onCerrar }: { fila: { nombre: string; cobro: CobroVista | null }; hoy: string; etiqueta: string; onCerrar: () => void }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Registrando pago…');
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<{ id: string; recibo: number } | null>(null);
  const c = fila.cobro!;
  const campo = 'mt-1 w-full rounded-lg border border-carbon-300 px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20';
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="titulo-pago" className="fixed inset-0 z-50 flex items-end justify-center bg-carbon-950/50 sm:items-center sm:p-4">
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
        {hecho ? (
          <div className="text-center">
            <p className="text-4xl">✅</p>
            <h2 id="titulo-pago" className="mt-2 text-lg font-bold text-carbon-950">Pago registrado</h2>
            <p className="text-sm text-carbon-600">Recibo N.º {hecho.recibo}. La familia ya recibió el aviso.</p>
            <div className="mt-5 flex justify-center gap-2">
              <Link href={`/recibo/${hecho.id}`} className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700">Ver recibo</Link>
              <button type="button" onClick={onCerrar} className="rounded-lg border border-carbon-300 px-4 py-2 text-sm font-semibold text-carbon-800">Cerrar</button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              const f = Object.fromEntries(new FormData(ev.currentTarget));
              iniciar(async () => {
                const r = await accionRegistrarPago({ cobroId: c.id, ...f });
                if (!r.ok) { setError(r.campos ? Object.values(r.campos)[0] : r.error); return; }
                setHecho(r.datos);
                router.refresh();
              });
            }}
            className="space-y-3"
          >
            <h2 id="titulo-pago" className="text-lg font-bold text-carbon-950">Registrar pago</h2>
            <div className="rounded-xl bg-carbon-50 p-3 text-sm">
              <p className="font-semibold text-carbon-950">{fila.nombre}</p>
              <p className="text-carbon-600">{c.descripcion} · {etiqueta}</p>
              <dl className="mt-2 space-y-0.5 text-xs text-carbon-700">
                <div className="flex justify-between"><dt>Valor</dt><dd>{pesos(c.detalle.base)}</dd></div>
                {c.detalle.descuento ? <div className="flex justify-between"><dt>{c.motivoDescuento}</dt><dd>− {pesos(c.detalle.descuento)}</dd></div> : null}
                {c.detalle.prontoPago ? <div className="flex justify-between"><dt>Pronto pago</dt><dd>− {pesos(c.detalle.prontoPago)}</dd></div> : null}
                {c.detalle.recargo ? <div className="flex justify-between text-marca-700"><dt>Recargo por mora</dt><dd>+ {pesos(c.detalle.recargo)}</dd></div> : null}
                {c.pagado ? <div className="flex justify-between"><dt>Ya abonado</dt><dd>− {pesos(c.pagado)}</dd></div> : null}
                <div className="flex justify-between border-t border-carbon-200 pt-1 text-sm font-bold text-carbon-950"><dt>Saldo hoy</dt><dd>{pesos(c.saldo)}</dd></div>
              </dl>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="text-xs font-semibold text-carbon-700">Valor recibido</span><input name="valor" inputMode="numeric" required defaultValue={c.saldo} className={campo} /></label>
              <label className="block"><span className="text-xs font-semibold text-carbon-700">Fecha</span><input name="fecha" type="date" required defaultValue={hoy} max={hoy} className={campo} /></label>
              <label className="block">
                <span className="text-xs font-semibold text-carbon-700">Medio</span>
                <select name="medio" className={campo}>
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="TRANSFERENCIA">Transferencia</option>
                  <option value="NEQUI">Nequi</option>
                  <option value="DAVIPLATA">Daviplata</option>
                  <option value="OTRO">Otro</option>
                </select>
              </label>
              <label className="block"><span className="text-xs font-semibold text-carbon-700">Referencia</span><input name="referencia" maxLength={60} placeholder="Opcional" className={campo} /></label>
            </div>
            <p className="text-xs text-carbon-600">Si cambias la fecha, el recargo o el pronto pago se recalculan para ese día.</p>
            {error ? <p role="alert" className="rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800">⚠ {error}</p> : null}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onCerrar} className="rounded-lg border border-carbon-300 px-4 py-2 text-sm font-semibold text-carbon-800">Cancelar</button>
              <button disabled={pendiente} className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700 disabled:opacity-60">{pendiente ? 'Guardando…' : 'Registrar y generar recibo'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
