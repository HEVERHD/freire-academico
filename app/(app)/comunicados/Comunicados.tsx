'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { accionBorrarComunicado, accionConfirmarLectura, accionPublicarComunicado } from '@/app/acciones.ts';
import { fechaCorta } from '@/lib/formato.ts';
import type { ComunicadoVista } from '@/lib/servidor/comunicados.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';

const campo = 'mt-1 w-full rounded-lg border border-carbon-300 bg-white px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20';

export function NuevoComunicado({ cursos, puedeColegio }: { cursos: { id: string; nombre: string }[]; puedeColegio: boolean }) {
  const router = useRouter();
  const [alcance, setAlcance] = useState<'COLEGIO' | 'CURSO'>(puedeColegio ? 'COLEGIO' : 'CURSO');
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Publicando comunicado…', 'Las familias lo verán en sus notificaciones.');
  return (
    <form
      data-tour="com-nuevo"
      className="space-y-3 rounded-2xl border border-carbon-200 bg-white p-5 shadow-sm lg:sticky lg:top-36"
      onSubmit={(ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        const f = new FormData(form);
        iniciar(async () => {
          const r = await accionPublicarComunicado({
            titulo: f.get('titulo'),
            cuerpo: f.get('cuerpo'),
            alcance,
            ...(alcance === 'CURSO' ? { cursoId: f.get('cursoId') } : {}),
            requiereConfirmacion: f.get('confirmacion') === 'on',
          });
          if (!r.ok) { setMensaje({ ok: false, texto: r.campos ? Object.values(r.campos)[0] : r.error }); return; }
          setMensaje({ ok: true, texto: `Publicado. Se avisó a ${r.datos.notificados} ${r.datos.notificados === 1 ? 'persona' : 'personas'}.` });
          form.reset();
          router.refresh();
        });
      }}
    >
      <h2 className="font-semibold text-carbon-950">Nuevo comunicado</h2>
      {puedeColegio ? (
        <div data-tour="com-alcance" className="grid grid-cols-2 gap-1 rounded-lg bg-carbon-100 p-1 text-sm font-semibold">
          {(['COLEGIO', 'CURSO'] as const).map((a) => (
            <button key={a} type="button" onClick={() => setAlcance(a)} className={`rounded-md py-1.5 ${alcance === a ? 'bg-white text-carbon-950 shadow-sm' : 'text-carbon-600'}`}>
              {a === 'COLEGIO' ? 'Todo el colegio' : 'Un curso'}
            </button>
          ))}
        </div>
      ) : null}
      {alcance === 'CURSO' ? (
        <label className="block">
          <span className="text-xs font-semibold text-carbon-700">Curso</span>
          <select name="cursoId" required className={campo}>{cursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        </label>
      ) : null}
      <label className="block"><span className="text-xs font-semibold text-carbon-700">Título</span><input name="titulo" required maxLength={120} placeholder="Ej.: Reunión de padres" className={campo} /></label>
      <label className="block">
        <span className="text-xs font-semibold text-carbon-700">Mensaje</span>
        <textarea name="cuerpo" required maxLength={4000} rows={5} className={campo} />
      </label>
      <label data-tour="com-confirmacion" className="flex items-center gap-2 text-sm text-carbon-800">
        <input type="checkbox" name="confirmacion" defaultChecked className="h-4 w-4 accent-marca-600" />
        Pedir confirmación de lectura
      </label>
      {mensaje ? <p role={mensaje.ok ? 'status' : 'alert'} className={`rounded-lg px-3 py-2 text-sm ${mensaje.ok ? 'bg-laurel-50 text-laurel-800' : 'bg-marca-50 text-marca-800'}`}>{mensaje.ok ? '✓' : '⚠'} {mensaje.texto}</p> : null}
      <button disabled={pendiente || (alcance === 'CURSO' && cursos.length === 0)} className="w-full rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700 disabled:opacity-60">
        {pendiente ? 'Publicando…' : 'Publicar y avisar'}
      </button>
    </form>
  );
}

export function TarjetaComunicado({ c, puedeBorrar, esFamilia }: { c: ComunicadoVista; puedeBorrar: boolean; esFamilia: boolean }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Actualizando…');
  const [error, setError] = useState<string | null>(null);
  const e = c.estadisticas;
  const pct = e && e.total ? Math.round((e.leidos / e.total) * 100) : 0;
  // La confirmación de lectura es de las familias (acudientes y estudiantes), no del personal.
  const porConfirmar = esFamilia && c.requiereConfirmacion && !c.leidoPorMi;
  return (
    <article id={c.id} data-tour="com-tarjeta" className={`scroll-mt-40 rounded-2xl border bg-white p-4 shadow-sm sm:p-5 ${porConfirmar ? 'border-dorado-300 ring-2 ring-dorado-200' : 'border-carbon-200'}`}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded-full px-2.5 py-0.5 font-semibold ${c.alcance === 'COLEGIO' ? 'bg-marca-50 text-marca-800 ring-1 ring-marca-200' : 'bg-carbon-100 text-carbon-800'}`}>
          {c.alcance === 'COLEGIO' ? 'Todo el colegio' : c.curso}
        </span>
        <span className="text-carbon-600">{c.autor} · {fechaCorta(c.fecha)}</span>
      </div>
      <h2 className="mt-2 text-lg font-bold text-carbon-950">{c.titulo}</h2>
      <p className="mt-1 text-sm whitespace-pre-line text-carbon-800">{c.cuerpo}</p>

      {e ? (
        <div data-tour="com-lecturas" className="mt-4 rounded-xl bg-carbon-50 p-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-carbon-900">{e.leidos} de {e.total} familias leyeron</span>
            <span className="font-bold text-carbon-700 tabular-nums">{pct} %</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-carbon-200">
            <div className="h-full rounded-full bg-laurel-600" style={{ width: `${pct}%` }} />
          </div>
          {e.pendientes.length ? (
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer font-semibold text-carbon-700">Ver quién falta ({e.pendientes.length})</summary>
              <p className="mt-1 text-carbon-600">{e.pendientes.join(' · ')}</p>
            </details>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {porConfirmar ? (
          <button
            type="button"
            data-tour="com-confirmar"
            disabled={pendiente}
            onClick={() => iniciar(async () => { const r = await accionConfirmarLectura({ id: c.id }); if (r.ok) router.refresh(); else setError(r.error); })}
            className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700 disabled:opacity-60"
          >
            ✓ Confirmo que lo leí
          </button>
        ) : null}
        {c.leidoPorMi ? <span className="rounded-full bg-laurel-50 px-3 py-1 text-xs font-semibold text-laurel-800 ring-1 ring-laurel-200">✓ Leído</span> : null}
        {puedeBorrar ? (
          <button
            type="button"
            disabled={pendiente}
            onClick={() => { if (confirm(`¿Eliminar "${c.titulo}"?`)) iniciar(async () => { const r = await accionBorrarComunicado({ id: c.id }); if (r.ok) router.refresh(); else setError(r.error); }); }}
            className="ml-auto text-xs font-semibold text-carbon-500 hover:text-marca-700"
          >
            Eliminar
          </button>
        ) : null}
      </div>
      {error ? <p role="alert" className="mt-2 text-sm text-marca-800">⚠ {error}</p> : null}
    </article>
  );
}
