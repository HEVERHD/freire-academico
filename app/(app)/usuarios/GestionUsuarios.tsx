'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import {
  accionCambiarCurso,
  accionCrearEstudiante,
  accionCrearUsuario,
  accionCuentaEstudiante,
  accionDesvincular,
  accionRestablecerClave,
  accionUsuarioActivo,
  accionVincular,
} from '@/app/acciones.ts';
import { DESCRIPCION_ROL, NOMBRE_ROL, ROLES, type Rol } from '@/lib/permisos.ts';
import type { Resultado } from '@/lib/servidor/acciones-core.ts';
import type { listarUsuarios } from '@/lib/servidor/usuarios.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';
import { coincide } from '@/lib/buscar.ts';

type Datos = Awaited<ReturnType<typeof listarUsuarios>>;
const campo = 'w-full rounded-lg border border-carbon-300 bg-white px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20';
const primario = 'rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700 disabled:opacity-60';
const secundario = 'rounded-lg border border-carbon-300 bg-white px-3 py-1.5 text-xs font-semibold text-carbon-800 hover:bg-carbon-100 disabled:opacity-60';

function useAccion() {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  useCarga(pendiente, 'Guardando…');
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const ejecutar = <T,>(fn: () => Promise<Resultado<T>>, exito: (d: T) => string | null = () => 'Listo.') =>
    iniciar(async () => {
      const r = await fn();
      if (r.ok) { setMensaje({ ok: true, texto: exito(r.datos) ?? 'Listo.' }); router.refresh(); }
      else setMensaje({ ok: false, texto: r.campos ? Object.values(r.campos)[0] : r.error });
    });
  return { pendiente, mensaje, setMensaje, ejecutar };
}

function Aviso({ m }: { m: { ok: boolean; texto: string } | null }) {
  if (!m) return null;
  return <p role={m.ok ? 'status' : 'alert'} className={`mt-3 rounded-lg px-3 py-2 text-sm ${m.ok ? 'bg-laurel-50 text-laurel-800' : 'bg-marca-50 text-marca-800'}`}>{m.ok ? '✓' : '⚠'} {m.texto}</p>;
}

/** Muestra la contraseña temporal UNA vez, para copiarla y entregarla. No se guarda en ningún lado. */
function ClaveTemporal({ email, clave, onCerrar }: { email: string; clave: string; onCerrar: () => void }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="titulo-clave" className="fixed inset-0 z-50 grid place-items-center bg-carbon-950/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 id="titulo-clave" className="text-lg font-bold text-carbon-950">Contraseña temporal</h2>
        <p className="mt-1 text-sm text-carbon-600">Entrégala a la persona por un medio privado. <strong>Solo se muestra esta vez</strong>; al ingresar, la app le pedirá crear una nueva.</p>
        <dl className="mt-4 space-y-2 rounded-xl bg-carbon-50 p-4 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-carbon-600">Correo</dt><dd className="font-semibold break-all text-carbon-950">{email}</dd></div>
          <div className="flex items-center justify-between gap-3"><dt className="text-carbon-600">Contraseña</dt><dd><code className="rounded bg-white px-2 py-1 text-base font-bold tracking-wide text-carbon-950 ring-1 ring-carbon-200">{clave}</code></dd></div>
        </dl>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={secundario} onClick={async () => { try { await navigator.clipboard.writeText(clave); setCopiado(true); } catch { setCopiado(false); } }}>
            {copiado ? '✓ Copiada' : 'Copiar'}
          </button>
          <button type="button" className={primario} onClick={onCerrar}>Ya la entregué</button>
        </div>
      </div>
    </div>
  );
}

export function GestionUsuarios({ yo, usuarios, estudiantes, cursos }: Datos & { yo: string }) {
  const [pestana, setPestana] = useState<'cuentas' | 'estudiantes'>('cuentas');
  return (
    <div>
      <div data-tour="usr-pestanas" className="mb-5 inline-flex rounded-xl bg-carbon-100 p-1">
        {(['cuentas', 'estudiantes'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPestana(p)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${pestana === p ? 'bg-white text-carbon-950 shadow-sm' : 'text-carbon-600 hover:text-carbon-900'}`}
          >
            {p === 'cuentas' ? `Cuentas (${usuarios.length})` : `Estudiantes (${estudiantes.length})`}
          </button>
        ))}
      </div>
      {pestana === 'cuentas' ? <Cuentas yo={yo} usuarios={usuarios} estudiantes={estudiantes} /> : <Estudiantes usuarios={usuarios} estudiantes={estudiantes} cursos={cursos} />}
    </div>
  );
}

/* ═════════════ Cuentas ═════════════ */

function Cuentas({ yo, usuarios, estudiantes }: { yo: string; usuarios: Datos['usuarios']; estudiantes: Datos['estudiantes'] }) {
  const { pendiente, mensaje, ejecutar } = useAccion();
  const [clave, setClave] = useState<{ email: string; clave: string } | null>(null);
  const [filtro, setFiltro] = useState<Rol | 'TODOS'>('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const visibles = useMemo(
    () =>
      usuarios.filter(
        (x) =>
          (filtro === 'TODOS' || x.rol === filtro) &&
          coincide(`${x.nombre} ${x.email}`, busqueda),
      ),
    [usuarios, filtro, busqueda],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form
        data-tour="usr-nueva"
        className="h-fit space-y-3 rounded-2xl border border-carbon-200 bg-white p-5 shadow-sm"
        onSubmit={(ev) => {
          ev.preventDefault();
          const form = ev.currentTarget;
          const f = Object.fromEntries(new FormData(form));
          ejecutar(
            () => accionCrearUsuario(f),
            (d) => { setClave({ email: d.email, clave: d.claveTemporal }); form.reset(); return `Cuenta creada para ${d.email}.`; },
          );
        }}
      >
        <h2 className="font-semibold text-carbon-950">Nueva cuenta</h2>
        <label className="block text-sm"><span className="text-xs font-semibold text-carbon-700">Nombre completo</span><input name="nombre" required className={`${campo} mt-1`} /></label>
        <label className="block text-sm"><span className="text-xs font-semibold text-carbon-700">Correo</span><input name="email" type="email" required className={`${campo} mt-1`} /></label>
        <fieldset>
          <legend className="text-xs font-semibold text-carbon-700">Rol</legend>
          <div className="mt-1 space-y-1.5">
            {ROLES.map((r) => (
              <label key={r} className="flex cursor-pointer items-start gap-2 rounded-lg border border-carbon-200 p-2.5 text-sm has-[:checked]:border-marca-600 has-[:checked]:bg-marca-50">
                <input type="radio" name="rol" value={r} defaultChecked={r === 'ACUDIENTE'} className="mt-0.5 accent-marca-600" />
                <span><span className="font-semibold text-carbon-950">{NOMBRE_ROL[r]}</span><span className="block text-xs text-carbon-600">{DESCRIPCION_ROL[r]}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <button disabled={pendiente} className={`${primario} w-full`}>{pendiente ? 'Creando…' : 'Crear y generar contraseña'}</button>
        <Aviso m={mensaje} />
      </form>

      <div className="lg:col-span-2">
        <div data-tour="usr-buscar" className="mb-3 flex flex-wrap gap-2">
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre o correo" aria-label="Buscar" className={`${campo} max-w-xs flex-1`} />
          <select value={filtro} onChange={(e) => setFiltro(e.target.value as Rol | 'TODOS')} aria-label="Filtrar por rol" className={`${campo} w-auto`}>
            <option value="TODOS">Todos los roles</option>
            {ROLES.map((r) => <option key={r} value={r}>{NOMBRE_ROL[r]}</option>)}
          </select>
        </div>
        <ul className="space-y-3">
          {visibles.map((x) => (
            <li key={x.id} className={`rounded-2xl border bg-white p-4 shadow-sm ${x.activo ? 'border-carbon-200' : 'border-dashed border-carbon-300 opacity-70'}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-carbon-950">{x.nombre} {x.id === yo ? <span className="text-xs font-normal text-carbon-600">(tú)</span> : null}</p>
                  <p className="truncate text-sm text-carbon-600">{x.email}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs font-semibold">
                    <span className="rounded-full bg-carbon-100 px-2 py-0.5 text-carbon-800">{NOMBRE_ROL[x.rol]}</span>
                    {!x.activo ? <span className="rounded-full bg-carbon-800 px-2 py-0.5 text-white">Desactivada</span> : null}
                    {x.debeCambiarClave ? <span className="rounded-full bg-dorado-50 px-2 py-0.5 text-dorado-800 ring-1 ring-dorado-200">Contraseña temporal</span> : null}
                  </div>
                </div>
                {x.id !== yo ? (
                  <div data-tour="usr-acciones" className="flex gap-2">
                    <button type="button" disabled={pendiente} className={secundario}
                      onClick={() => { if (confirm(`¿Generar una contraseña temporal nueva para ${x.nombre}? Se cerrarán sus sesiones.`)) ejecutar(() => accionRestablecerClave({ id: x.id }), (d) => { setClave({ email: x.email, clave: d.claveTemporal }); return 'Contraseña restablecida.'; }); }}>
                      Restablecer contraseña
                    </button>
                    <button type="button" disabled={pendiente} className={secundario}
                      onClick={() => ejecutar(() => accionUsuarioActivo({ id: x.id, activo: !x.activo }), () => (x.activo ? 'Cuenta desactivada.' : 'Cuenta activada.'))}>
                      {x.activo ? 'Desactivar' : 'Activar'}
                    </button>
                  </div>
                ) : null}
              </div>
              {x.rol === 'ACUDIENTE' ? <VinculosAcudiente acudienteId={x.id} acudidos={x.acudidos} estudiantes={estudiantes} /> : null}
              {x.rol === 'DOCENTE' ? (
                <p className="mt-2 text-xs text-carbon-600">{x.asignaciones.length ? x.asignaciones.join(' · ') : 'Sin materias asignadas (se asignan en Configuración).'}</p>
              ) : null}
              {x.rol === 'ESTUDIANTE' ? (
                <p className="mt-2 text-xs text-carbon-600">{x.estudiante ? `Vinculada a ${x.estudiante.nombre}` : 'Sin vincular: hazlo en la pestaña Estudiantes.'}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
      {clave ? <ClaveTemporal {...clave} onCerrar={() => setClave(null)} /> : null}
    </div>
  );
}

function VinculosAcudiente({ acudienteId, acudidos, estudiantes }: { acudienteId: string; acudidos: Datos['usuarios'][number]['acudidos']; estudiantes: Datos['estudiantes'] }) {
  const { pendiente, mensaje, ejecutar } = useAccion();
  const libres = estudiantes.filter((e) => !acudidos.some((a) => a.id === e.id));
  return (
    <div data-tour="usr-vincular" className="mt-3 rounded-xl bg-carbon-50 p-3">
      <p className="text-xs font-semibold text-carbon-700">Estudiantes a cargo</p>
      {acudidos.length === 0 ? <p className="mt-1 text-xs text-carbon-600">Ninguno todavía.</p> : null}
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {acudidos.map((a) => (
          <li key={a.id} className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs ring-1 ring-carbon-200">
            <span className="font-semibold text-carbon-900">{a.nombre}</span>
            <span className="text-carbon-600">{a.curso} · {a.parentesco}</span>
            <button type="button" disabled={pendiente} aria-label={`Desvincular a ${a.nombre}`} className="text-carbon-400 hover:text-marca-700"
              onClick={() => { if (confirm(`¿Desvincular a ${a.nombre}?`)) ejecutar(() => accionDesvincular({ acudienteId, estudianteId: a.id }), () => 'Desvinculado.'); }}>✕</button>
          </li>
        ))}
      </ul>
      <form
        className="mt-2 flex flex-wrap gap-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          const f = new FormData(ev.currentTarget);
          ejecutar(() => accionVincular({ acudienteId, estudianteId: f.get('estudianteId'), parentesco: f.get('parentesco') }), () => 'Estudiante vinculado.');
        }}
      >
        <select name="estudianteId" required aria-label="Estudiante" className={`${campo} min-w-0 flex-1 py-1.5 text-xs`}>
          {libres.map((e) => <option key={e.id} value={e.id}>{e.nombre} · {e.curso ?? 'sin curso'}</option>)}
        </select>
        <select name="parentesco" aria-label="Parentesco" className={`${campo} w-auto py-1.5 text-xs`}>
          {['Madre', 'Padre', 'Abuela', 'Abuelo', 'Tía', 'Tío', 'Otro'].map((p) => <option key={p}>{p}</option>)}
        </select>
        <button disabled={pendiente || libres.length === 0} className={secundario}>+ Vincular</button>
      </form>
      <Aviso m={mensaje} />
    </div>
  );
}

/* ═════════════ Estudiantes ═════════════ */

function Estudiantes({ usuarios, estudiantes, cursos }: { usuarios: Datos['usuarios']; estudiantes: Datos['estudiantes']; cursos: Datos['cursos'] }) {
  const { pendiente, mensaje, ejecutar } = useAccion();
  const cuentasLibres = usuarios.filter((u) => u.rol === 'ESTUDIANTE' && !u.estudiante);
  const nombreCuenta = new Map(usuarios.map((u) => [u.id, u.email]));
  const [busqueda, setBusqueda] = useState('');
  const [curso, setCurso] = useState<string>('TODOS');
  const [sinAcudiente, setSinAcudiente] = useState(false);
  const [sinCuenta, setSinCuenta] = useState(false);
  const visibles = useMemo(
    () =>
      estudiantes.filter(
        (e) =>
          (curso === 'TODOS' || (curso === 'NINGUNO' ? !e.cursoId : e.cursoId === curso)) &&
          (!sinAcudiente || !e.acudientes) &&
          (!sinCuenta || !e.usuarioId) &&
          coincide(`${e.nombre} ${e.codigo}`, busqueda),
      ),
    [estudiantes, curso, sinAcudiente, sinCuenta, busqueda],
  );
  const hayFiltros = busqueda.trim() !== '' || curso !== 'TODOS' || sinAcudiente || sinCuenta;
  const chip = (activo: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${activo ? 'bg-marca-600 text-white ring-marca-600' : 'bg-white text-carbon-700 ring-carbon-300 hover:bg-carbon-50'}`;
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form
        data-tour="usr-matricular"
        className="h-fit space-y-3 rounded-2xl border border-carbon-200 bg-white p-5 shadow-sm"
        onSubmit={(ev) => {
          ev.preventDefault();
          const form = ev.currentTarget;
          const f = Object.fromEntries(new FormData(form));
          ejecutar(() => accionCrearEstudiante({ nombres: f.nombres, apellidos: f.apellidos, ...(f.cursoId ? { cursoId: f.cursoId } : {}) }), (d) => { form.reset(); return `Matriculado con el código ${d.codigo}.`; });
        }}
      >
        <h2 className="font-semibold text-carbon-950">Matricular estudiante</h2>
        <p className="text-xs text-carbon-600">El código se genera automáticamente.</p>
        <label className="block"><span className="text-xs font-semibold text-carbon-700">Nombres</span><input name="nombres" required className={`${campo} mt-1`} /></label>
        <label className="block"><span className="text-xs font-semibold text-carbon-700">Apellidos</span><input name="apellidos" required className={`${campo} mt-1`} /></label>
        <label className="block">
          <span className="text-xs font-semibold text-carbon-700">Curso</span>
          <select name="cursoId" className={`${campo} mt-1`}>{cursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        </label>
        <button disabled={pendiente} className={`${primario} w-full`}>Matricular</button>
        <Aviso m={mensaje} />
      </form>

      <div className="h-fit overflow-hidden rounded-2xl border border-carbon-200 bg-white shadow-sm lg:col-span-2">
        <div data-tour="usr-buscar-est" className="sticky top-0 z-10 space-y-2 border-b border-carbon-100 bg-white p-3">
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={busqueda}
              onChange={(ev) => setBusqueda(ev.target.value)}
              placeholder="Buscar por nombre, apellido o código…"
              aria-label="Buscar estudiante"
              className={`${campo} min-w-48 flex-1`}
            />
            <select value={curso} onChange={(ev) => setCurso(ev.target.value)} aria-label="Filtrar por curso" className={`${campo} w-auto`}>
              <option value="TODOS">Todos los cursos</option>
              {cursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              <option value="NINGUNO">Sin curso</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={sinAcudiente} onClick={() => setSinAcudiente((v) => !v)} className={chip(sinAcudiente)}>Sin acudiente</button>
            <button type="button" aria-pressed={sinCuenta} onClick={() => setSinCuenta((v) => !v)} className={chip(sinCuenta)}>Sin cuenta propia</button>
            <span className="ml-auto text-xs text-carbon-600" aria-live="polite">
              {hayFiltros ? `${visibles.length} de ${estudiantes.length}` : `${estudiantes.length} estudiantes`}
            </span>
            {hayFiltros ? (
              <button type="button" onClick={() => { setBusqueda(''); setCurso('TODOS'); setSinAcudiente(false); setSinCuenta(false); }} className="text-xs font-semibold text-marca-700 hover:underline">Limpiar</button>
            ) : null}
          </div>
        </div>
        {visibles.length === 0 ? <p className="px-4 py-8 text-center text-sm text-carbon-600">Ningún estudiante coincide con la búsqueda.</p> : null}
        <ul className="divide-y divide-carbon-100">
          {visibles.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-carbon-950">{e.nombre}</p>
                <p className="text-xs text-carbon-600">
                  <code>{e.codigo}</code> · {e.acudientes ? `${e.acudientes} acudiente${e.acudientes > 1 ? 's' : ''}` : <span className="font-semibold text-dorado-700">sin acudiente</span>}
                  {e.usuarioId ? ` · cuenta ${nombreCuenta.get(e.usuarioId) ?? ''}` : ''}
                </p>
              </div>
              <select
                defaultValue={e.cursoId ?? ''}
                aria-label={`Curso de ${e.nombre}`}
                disabled={pendiente}
                onChange={(ev) => ejecutar(() => accionCambiarCurso({ estudianteId: e.id, cursoId: ev.target.value || null }), () => 'Curso actualizado.')}
                className={`${campo} w-auto py-1.5 text-xs`}
              >
                <option value="">Sin curso</option>
                {cursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
              {!e.usuarioId && cuentasLibres.length ? (
                <select
                  defaultValue=""
                  aria-label={`Cuenta de ${e.nombre}`}
                  disabled={pendiente}
                  onChange={(ev) => ev.target.value && ejecutar(() => accionCuentaEstudiante({ estudianteId: e.id, usuarioId: ev.target.value }), () => 'Cuenta vinculada.')}
                  className={`${campo} w-auto py-1.5 text-xs`}
                >
                  <option value="">Vincular cuenta…</option>
                  {cuentasLibres.map((c) => <option key={c.id} value={c.id}>{c.email}</option>)}
                </select>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
