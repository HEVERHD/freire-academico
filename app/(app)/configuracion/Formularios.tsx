'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  accionAsignar,
  accionCierrePeriodo,
  accionCrearCurso,
  accionCrearMateria,
  accionGuardarColegio,
  accionGuardarNiveles,
  accionGuardarPeriodos,
  accionMateriaActiva,
  accionQuitarAsignacion,
} from '@/app/acciones.ts';
import { redondear, type Escala, type Nivel, type PeriodoPeso } from '@/lib/calculos.ts';
import type { Config } from '@/lib/servidor/academico.ts';
import type { Resultado } from '@/lib/servidor/acciones-core.ts';

/* ---------- piezas comunes ---------- */

const campo = 'mt-1 w-full rounded-lg border border-carbon-300 px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20';
const etiqueta = 'text-xs font-semibold text-carbon-700';
const botonPrimario = 'rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700 disabled:opacity-60';
const botonSecundario = 'rounded-lg border border-carbon-300 px-3 py-1.5 text-sm font-semibold text-carbon-800 hover:bg-carbon-100 disabled:opacity-60';

function useGuardar() {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const guardar = (fn: () => Promise<Resultado<unknown>>, exito = 'Guardado.') =>
    iniciar(async () => {
      const r = await fn();
      if (r.ok) { setMensaje({ ok: true, texto: exito }); router.refresh(); }
      else setMensaje({ ok: false, texto: r.campos ? `${r.error} ${Object.entries(r.campos).map(([k, v]) => `${k}: ${v}`).join(' · ')}` : r.error });
    });
  return { pendiente, mensaje, guardar };
}

function Seccion({ titulo, descripcion, tour, children }: { titulo: string; descripcion: string; tour?: string; children: React.ReactNode }) {
  return (
    <section data-tour={tour} className="rounded-2xl border border-carbon-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-carbon-950">{titulo}</h2>
      <p className="mb-4 text-sm text-carbon-600">{descripcion}</p>
      {children}
    </section>
  );
}

function Mensaje({ m }: { m: { ok: boolean; texto: string } | null }) {
  if (!m) return null;
  return (
    <p role={m.ok ? 'status' : 'alert'} className={`mt-3 rounded-lg px-3 py-2 text-sm ${m.ok ? 'bg-laurel-50 text-laurel-800' : 'bg-marca-50 text-marca-800'}`}>
      {m.ok ? '✓' : '⚠'} {m.texto}
    </p>
  );
}

/* ---------- Colegio y escala ---------- */

export function FormColegio({ cfg }: { cfg: Config }) {
  const { pendiente, mensaje, guardar } = useGuardar();
  return (
    <Seccion tour="cfg-colegio" titulo="Colegio y escala de notas" descripcion="Nombre, año lectivo, escala (por ejemplo 1.0–5.0 o 0–10) y nota para aprobar.">
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          const f = Object.fromEntries(new FormData(ev.currentTarget));
          guardar(() => accionGuardarColegio(f));
        }}
        className="grid grid-cols-2 gap-3"
      >
        <label className="col-span-2"><span className={etiqueta}>Nombre del colegio</span><input name="nombreColegio" defaultValue={cfg.nombreColegio} className={campo} /></label>
        <label className="col-span-2"><span className={etiqueta}>Lema</span><input name="lema" defaultValue={cfg.lema ?? ''} className={campo} /></label>
        <label><span className={etiqueta}>Año lectivo</span><input name="anioLectivo" defaultValue={cfg.anioLectivo} inputMode="numeric" className={campo} /></label>
        <label><span className={etiqueta}>Prefijo del código</span><input name="prefijoCodigo" defaultValue={cfg.prefijoCodigo} className={campo} /></label>
        <label><span className={etiqueta}>Nota mínima</span><input name="notaMinima" defaultValue={cfg.escala.minima} inputMode="decimal" className={campo} /></label>
        <label><span className={etiqueta}>Nota máxima</span><input name="notaMaxima" defaultValue={cfg.escala.maxima} inputMode="decimal" className={campo} /></label>
        <label><span className={etiqueta}>Nota para aprobar</span><input name="notaAprobatoria" defaultValue={cfg.escala.aprobatoria} inputMode="decimal" className={campo} /></label>
        <label>
          <span className={etiqueta}>Decimales</span>
          <select name="decimales" defaultValue={cfg.escala.decimales} className={campo}>
            <option value="0">0 (ej. 4)</option>
            <option value="1">1 (ej. 4.5)</option>
            <option value="2">2 (ej. 4.55)</option>
          </select>
        </label>
        <div className="col-span-2"><button disabled={pendiente} className={botonPrimario}>{pendiente ? 'Guardando…' : 'Guardar'}</button></div>
      </form>
      <Mensaje m={mensaje} />
    </Seccion>
  );
}

/* ---------- Periodos ---------- */

export function FormPeriodos({ periodos }: { periodos: PeriodoPeso[] }) {
  const { pendiente, mensaje, guardar } = useGuardar();
  const [filas, setFilas] = useState(periodos.map((p) => ({ numero: p.numero, nombre: p.nombre, peso: String(p.peso) })));
  const suma = redondear(filas.reduce((s, f) => s + (Number(f.peso) || 0), 0), 2);
  const cambiar = (i: number, k: 'nombre' | 'peso', v: string) => setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, [k]: v } : f)));
  return (
    <Seccion tour="cfg-periodos" titulo="Periodos" descripcion="Cuántos periodos tiene el año y cuánto pesa cada uno en la nota final. Al cerrar un periodo, los docentes ya no pueden cambiar sus notas.">
      <ul className="space-y-2">
        {filas.map((f, i) => {
          const guardado = periodos.find((p) => p.numero === f.numero);
          return (
            <li key={f.numero} className="flex flex-wrap items-center gap-2">
              <input value={f.nombre} onChange={(e) => cambiar(i, 'nombre', e.target.value)} aria-label={`Nombre del periodo ${f.numero}`} className={`${campo} mt-0 min-w-40 flex-1`} />
              <div className="flex items-center gap-1">
                <input value={f.peso} onChange={(e) => cambiar(i, 'peso', e.target.value)} inputMode="decimal" aria-label={`Peso del periodo ${f.numero}`} className={`${campo} mt-0 w-20 text-right`} />
                <span className="text-sm text-carbon-600">%</span>
              </div>
              {guardado ? (
                <button
                  type="button"
                  data-tour={i === 0 ? 'cfg-cerrar' : undefined}
                  disabled={pendiente}
                  onClick={() => guardar(() => accionCierrePeriodo({ id: guardado.id, cerrado: !guardado.cerrado }), guardado.cerrado ? 'Periodo abierto.' : 'Periodo cerrado.')}
                  className={`w-28 rounded-lg px-2 py-2 text-xs font-semibold ${guardado.cerrado ? 'bg-carbon-900 text-white' : 'border border-carbon-300 text-carbon-800 hover:bg-carbon-100'}`}
                >
                  {guardado.cerrado ? '🔒 Cerrado' : 'Abierto · cerrar'}
                </button>
              ) : (
                <button type="button" onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))} className="w-28 text-xs font-semibold text-marca-700">Quitar</button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => setFilas((fs) => [...fs, { numero: Math.max(0, ...fs.map((x) => x.numero)) + 1, nombre: `Periodo ${fs.length + 1}`, peso: '0' }])} className={botonSecundario}>
          + Periodo
        </button>
        <span className={`text-sm font-semibold ${suma === 100 ? 'text-laurel-700' : 'text-marca-700'}`}>Suma: {suma} %</span>
        <button
          type="button"
          disabled={pendiente}
          onClick={() => guardar(() => accionGuardarPeriodos({ periodos: filas.map((f) => ({ ...f, peso: f.peso })) }))}
          className={botonPrimario}
        >
          Guardar periodos
        </button>
      </div>
      <Mensaje m={mensaje} />
    </Seccion>
  );
}

/* ---------- Niveles de desempeño ---------- */

export function FormNiveles({ niveles, escala }: { niveles: Nivel[]; escala: Escala }) {
  const { pendiente, mensaje, guardar } = useGuardar();
  const [filas, setFilas] = useState(niveles.map((n) => ({ nombre: n.nombre, desde: String(n.desde), hasta: String(n.hasta) })));
  const cambiar = (i: number, k: 'nombre' | 'desde' | 'hasta', v: string) => setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, [k]: v } : f)));
  return (
    <Seccion tour="cfg-niveles" titulo="Niveles de desempeño" descripcion={`Rangos que deben cubrir toda la escala (${escala.minima} – ${escala.maxima}) sin huecos.`}>
      <ul className="space-y-2">
        {filas.map((f, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">
            <input value={f.nombre} onChange={(e) => cambiar(i, 'nombre', e.target.value)} aria-label="Nombre del nivel" className={`${campo} mt-0 flex-1`} />
            <input value={f.desde} onChange={(e) => cambiar(i, 'desde', e.target.value)} aria-label="Desde" inputMode="decimal" className={`${campo} mt-0 w-20 text-right`} />
            <span className="text-carbon-500">–</span>
            <input value={f.hasta} onChange={(e) => cambiar(i, 'hasta', e.target.value)} aria-label="Hasta" inputMode="decimal" className={`${campo} mt-0 w-20 text-right`} />
            <button type="button" onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))} aria-label="Quitar nivel" className="px-2 text-carbon-500 hover:text-marca-700">✕</button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex justify-between gap-3">
        <button type="button" onClick={() => setFilas((fs) => [...fs, { nombre: '', desde: '', hasta: '' }])} className={botonSecundario}>+ Nivel</button>
        <button type="button" disabled={pendiente} onClick={() => guardar(() => accionGuardarNiveles({ niveles: filas }))} className={botonPrimario}>Guardar niveles</button>
      </div>
      <Mensaje m={mensaje} />
    </Seccion>
  );
}

/* ---------- Materias ---------- */

export function FormMaterias({ materias }: { materias: Config['materias'] }) {
  const { pendiente, mensaje, guardar } = useGuardar();
  return (
    <Seccion tour="cfg-materias" titulo="Materias" descripcion="Las materias inactivas no se pueden asignar, pero conservan sus notas.">
      <ul className="flex flex-wrap gap-2">
        {materias.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              disabled={pendiente}
              title={m.activa ? 'Clic para desactivar' : 'Clic para activar'}
              onClick={() => guardar(() => accionMateriaActiva({ id: m.id, activa: !m.activa }))}
              className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 transition ${m.activa ? 'bg-laurel-50 text-laurel-800 ring-laurel-200' : 'bg-carbon-100 text-carbon-500 line-through ring-carbon-200'}`}
            >
              {m.nombre}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          const form = ev.currentTarget;
          const f = Object.fromEntries(new FormData(form));
          guardar(async () => { const r = await accionCrearMateria(f); if (r.ok) form.reset(); return r; }, 'Materia creada.');
        }}
      >
        <input name="nombre" required placeholder="Nueva materia" className={`${campo} mt-0 flex-1`} />
        <input name="area" placeholder="Área (opcional)" className={`${campo} mt-0 w-40`} />
        <button disabled={pendiente} className={botonPrimario}>Agregar</button>
      </form>
      <Mensaje m={mensaje} />
    </Seccion>
  );
}

/* ---------- Cursos ---------- */

export function FormCursos({ cursos }: { cursos: { id: string; nombre: string; grado: number; estudiantes: number }[] }) {
  const { pendiente, mensaje, guardar } = useGuardar();
  return (
    <Seccion tour="cfg-cursos" titulo="Cursos del año" descripcion="Grupos del año lectivo actual.">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {cursos.map((c) => (
          <li key={c.id} className="rounded-xl border border-carbon-200 px-3 py-2">
            <p className="font-bold text-carbon-950">{c.nombre}</p>
            <p className="text-xs text-carbon-600">Grado {c.grado} · {c.estudiantes} estudiantes</p>
          </li>
        ))}
      </ul>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          const form = ev.currentTarget;
          const f = Object.fromEntries(new FormData(form));
          guardar(async () => { const r = await accionCrearCurso(f); if (r.ok) form.reset(); return r; }, 'Curso creado.');
        }}
      >
        <input name="nombre" required placeholder='Nombre (ej. "5° B")' className={`${campo} mt-0 flex-1`} />
        <input name="grado" required placeholder="Grado" inputMode="numeric" className={`${campo} mt-0 w-24`} />
        <button disabled={pendiente} className={botonPrimario}>Agregar</button>
      </form>
      <Mensaje m={mensaje} />
    </Seccion>
  );
}

/* ---------- Asignaciones docente → curso → materia ---------- */

export function FormAsignaciones({
  asignaciones,
  docentes,
  cursos,
  materias,
}: {
  asignaciones: { docenteId: string; docente: string; cursoId: string; curso: string; materiaId: string; materia: string }[];
  docentes: { id: string; nombre: string }[];
  cursos: { id: string; nombre: string }[];
  materias: { id: string; nombre: string }[];
}) {
  const { pendiente, mensaje, guardar } = useGuardar();
  const porDocente = Map.groupBy(asignaciones, (a) => a.docente);
  return (
    <section data-tour="cfg-docentes" className="rounded-2xl border border-carbon-200 bg-white p-5 shadow-sm lg:col-span-2">
      <h2 className="font-semibold text-carbon-950">Asignación de docentes</h2>
      <p className="mb-4 text-sm text-carbon-600">Qué materia dicta cada docente en cada curso. Solo verá y calificará lo que tenga asignado.</p>
      <form
        className="grid gap-2 sm:grid-cols-4"
        onSubmit={(ev) => {
          ev.preventDefault();
          const f = Object.fromEntries(new FormData(ev.currentTarget));
          guardar(() => accionAsignar(f), 'Asignación creada.');
        }}
      >
        <select name="docenteId" required className={`${campo} mt-0`}>{docentes.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}</select>
        <select name="cursoId" required className={`${campo} mt-0`}>{cursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        <select name="materiaId" required className={`${campo} mt-0`}>{materias.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
        <button disabled={pendiente} className={botonPrimario}>Asignar</button>
      </form>
      <Mensaje m={mensaje} />
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {[...porDocente.entries()].map(([docente, lista]) => (
          <div key={docente} className="rounded-xl border border-carbon-200 p-3">
            <p className="font-semibold text-carbon-950">{docente}</p>
            <ul className="mt-2 space-y-1">
              {lista.map((a) => (
                <li key={`${a.cursoId}-${a.materiaId}`} className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-carbon-800"><span className="font-semibold">{a.curso}</span> · {a.materia}</span>
                  <button
                    type="button"
                    disabled={pendiente}
                    aria-label={`Quitar ${a.materia} de ${a.curso}`}
                    onClick={() => {
                      if (confirm(`¿Quitar ${a.materia} de ${a.curso} a ${docente}? Sus notas se conservan.`)) {
                        guardar(() => accionQuitarAsignacion({ docenteId: a.docenteId, cursoId: a.cursoId, materiaId: a.materiaId }), 'Asignación quitada.');
                      }
                    }}
                    className="text-carbon-400 hover:text-marca-700"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
