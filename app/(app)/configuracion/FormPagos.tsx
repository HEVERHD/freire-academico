'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { accionGuardarReglasPago, accionGuardarTarifas } from '@/app/acciones.ts';
import { MESES, pesos, type ReglasPago } from '@/lib/pagos.ts';
import { nombreGrado } from '@/lib/grados.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';

const campo = 'mt-1 w-full rounded-lg border border-carbon-300 px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20';
const etiqueta = 'text-xs font-semibold text-carbon-700';

const PREDETERMINADO: ReglasPago = {
  diaLimite: 5, mesInicio: 2, mesFin: 11, mensualidad: 0, matricula: 0, mesMatricula: 1,
  recargoTipo: 'NINGUNO', recargoValor: 0, descuentoHermanos: 0, descuentoProntoPago: 0, diaProntoPago: 0, diasRecordatorio: 3,
};

export function FormPagos({ reglas, tarifas, grados }: { reglas: ReglasPago | null; tarifas: { grado: number; mensualidad: number; matricula: number | null }[]; grados: number[] }) {
  const router = useRouter();
  const r = reglas ?? PREDETERMINADO;
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Guardando reglas de pago…');
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [recargo, setRecargo] = useState(r.recargoTipo);
  const [filas, setFilas] = useState(() => grados.map((g) => {
    const t = tarifas.find((x) => x.grado === g);
    return { grado: g, mensualidad: t ? String(t.mensualidad) : '', matricula: t?.matricula != null ? String(t.matricula) : '' };
  }));

  return (
    <section id="pagos" data-tour="cfg-pagos" className="scroll-mt-36 rounded-2xl border border-carbon-200 bg-white p-5 shadow-sm lg:col-span-2">
      <h2 className="font-semibold text-carbon-950">Pagos y mensualidades</h2>
      <p className="mb-4 text-sm text-carbon-600">Día límite, valores, recargo por mora y descuentos. Los cambios aplican a los cobros que se generen después.</p>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          const f = Object.fromEntries(new FormData(ev.currentTarget));
          iniciar(async () => {
            const a = await accionGuardarReglasPago(f);
            if (!a.ok) { setMensaje({ ok: false, texto: a.campos ? Object.values(a.campos)[0] : a.error }); return; }
            const b = await accionGuardarTarifas({
              tarifas: filas.filter((x) => x.mensualidad.trim() !== '').map((x) => ({ grado: x.grado, mensualidad: x.mensualidad, matricula: x.matricula.trim() === '' ? null : x.matricula })),
            });
            setMensaje(b.ok ? { ok: true, texto: 'Configuración de pagos guardada.' } : { ok: false, texto: b.campos ? Object.values(b.campos)[0] : b.error });
            if (b.ok) router.refresh();
          });
        }}
        className="grid gap-5 lg:grid-cols-2"
      >
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="col-span-2 mb-1 text-sm font-semibold text-carbon-900">Calendario de pago</legend>
          <label><span className={etiqueta}>Día límite de pago</span><input name="diaLimite" type="number" min={1} max={28} defaultValue={r.diaLimite} className={campo} /></label>
          <label><span className={etiqueta}>Recordar (días antes)</span><input name="diasRecordatorio" type="number" min={0} max={15} defaultValue={r.diasRecordatorio} className={campo} /></label>
          <label>
            <span className={etiqueta}>Se cobra desde</span>
            <select name="mesInicio" defaultValue={r.mesInicio} className={campo}>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
          </label>
          <label>
            <span className={etiqueta}>Hasta</span>
            <select name="mesFin" defaultValue={r.mesFin} className={campo}>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
          </label>
          <label>
            <span className={etiqueta}>Matrícula vence en</span>
            <select name="mesMatricula" defaultValue={r.mesMatricula} className={campo}>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
          </label>
        </fieldset>

        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="col-span-2 mb-1 text-sm font-semibold text-carbon-900">Valores generales (pesos)</legend>
          <label><span className={etiqueta}>Mensualidad</span><input name="mensualidad" inputMode="numeric" defaultValue={r.mensualidad} className={campo} /></label>
          <label><span className={etiqueta}>Matrícula</span><input name="matricula" inputMode="numeric" defaultValue={r.matricula} className={campo} /></label>
          <label>
            <span className={etiqueta}>Recargo por mora</span>
            <select name="recargoTipo" value={recargo} onChange={(e) => setRecargo(e.target.value as ReglasPago['recargoTipo'])} className={campo}>
              <option value="NINGUNO">Sin recargo</option>
              <option value="FIJO">Valor fijo</option>
              <option value="PORCENTAJE">Porcentaje</option>
            </select>
          </label>
          <label><span className={etiqueta}>{recargo === 'PORCENTAJE' ? 'Recargo (%)' : 'Recargo ($)'}</span><input name="recargoValor" inputMode="decimal" disabled={recargo === 'NINGUNO'} defaultValue={r.recargoValor} className={campo} /></label>
          <label><span className={etiqueta}>Descuento hermanos (%)</span><input name="descuentoHermanos" inputMode="decimal" defaultValue={r.descuentoHermanos} className={campo} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label><span className={etiqueta}>Pronto pago (%)</span><input name="descuentoProntoPago" inputMode="decimal" defaultValue={r.descuentoProntoPago} className={campo} /></label>
            <label><span className={etiqueta}>Hasta el día</span><input name="diaProntoPago" type="number" min={0} max={28} defaultValue={r.diaProntoPago} className={campo} /></label>
          </div>
          {recargo === 'NINGUNO' ? <input type="hidden" name="recargoValor" value="0" /> : null}
        </fieldset>

        <fieldset className="lg:col-span-2">
          <legend className="mb-1 text-sm font-semibold text-carbon-900">Valor por grado (opcional)</legend>
          <p className="mb-2 text-xs text-carbon-600">Deja vacío para usar el valor general ({pesos(r.mensualidad)} de mensualidad).</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filas.map((f, i) => (
              <div key={f.grado} className="flex items-center gap-2 rounded-xl border border-carbon-200 p-2">
                <span className="w-24 text-sm font-semibold text-carbon-800">{nombreGrado(f.grado)}</span>
                <input aria-label={`Mensualidad ${nombreGrado(f.grado)}`} placeholder="Mensualidad" inputMode="numeric" value={f.mensualidad}
                  onChange={(e) => setFilas((xs) => xs.map((x, j) => (j === i ? { ...x, mensualidad: e.target.value } : x)))} className={`${campo} mt-0 min-w-0`} />
                <input aria-label={`Matrícula ${nombreGrado(f.grado)}`} placeholder="Matrícula" inputMode="numeric" value={f.matricula}
                  onChange={(e) => setFilas((xs) => xs.map((x, j) => (j === i ? { ...x, matricula: e.target.value } : x)))} className={`${campo} mt-0 min-w-0`} />
              </div>
            ))}
          </div>
        </fieldset>

        <div className="lg:col-span-2">
          <button disabled={pendiente} className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700 disabled:opacity-60">{pendiente ? 'Guardando…' : 'Guardar pagos'}</button>
          {mensaje ? <p role={mensaje.ok ? 'status' : 'alert'} className={`mt-3 rounded-lg px-3 py-2 text-sm ${mensaje.ok ? 'bg-laurel-50 text-laurel-800' : 'bg-marca-50 text-marca-800'}`}>{mensaje.ok ? '✓' : '⚠'} {mensaje.texto}</p> : null}
        </div>
      </form>
    </section>
  );
}
