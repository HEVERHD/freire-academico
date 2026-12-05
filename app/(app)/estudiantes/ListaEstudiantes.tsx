'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { coincide } from '@/lib/buscar.ts';
import { iniciales } from '@/lib/formato.ts';

interface Est { id: string; nombres: string; apellidos: string; codigo: string; curso: string | null }

/** Lista de estudiantes por curso con búsqueda (sin tildes, por palabras) y filtro de curso. */
export function ListaEstudiantes({ estudiantes, cursos }: { estudiantes: Est[]; cursos: string[] }) {
  const [busqueda, setBusqueda] = useState('');
  const [curso, setCurso] = useState('TODOS');
  const visibles = useMemo(
    () => estudiantes.filter((e) => (curso === 'TODOS' || (e.curso ?? 'Sin curso') === curso) && coincide(`${e.nombres} ${e.apellidos} ${e.codigo}`, busqueda)),
    [estudiantes, curso, busqueda],
  );
  const porCurso = Map.groupBy(visibles, (e) => e.curso ?? 'Sin curso');
  const grupos = cursos.filter((c) => porCurso.has(c));
  const hayFiltros = busqueda.trim() !== '' || curso !== 'TODOS';
  const campo = 'rounded-lg border border-carbon-300 bg-white px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20';

  return (
    <>
      <div data-tour="est-buscar" className="sticky top-[7.5rem] z-10 -mx-1 mb-5 flex flex-wrap items-center gap-2 rounded-2xl bg-white/95 p-1 backdrop-blur sm:top-[8.5rem]">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, apellido o código…"
          aria-label="Buscar estudiante"
          autoComplete="off"
          className={`${campo} min-w-56 flex-1`}
        />
        <select value={curso} onChange={(e) => setCurso(e.target.value)} aria-label="Filtrar por curso" className={campo}>
          <option value="TODOS">Todos los cursos</option>
          {cursos.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <span className="text-xs text-carbon-600" aria-live="polite">{hayFiltros ? `${visibles.length} de ${estudiantes.length}` : null}</span>
        {hayFiltros ? <button type="button" onClick={() => { setBusqueda(''); setCurso('TODOS'); }} className="text-xs font-semibold text-marca-700 hover:underline">Limpiar</button> : null}
      </div>

      {visibles.length === 0 && estudiantes.length ? (
        <p className="rounded-xl border border-dashed border-carbon-300 px-4 py-8 text-center text-sm text-carbon-600">Ningún estudiante coincide con la búsqueda.</p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {grupos.map((c, i) => (
          <section key={c} data-tour={i === 0 ? 'est-curso' : undefined} className="overflow-hidden rounded-2xl border border-carbon-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-carbon-100 px-5 py-3">
              <h2 className="font-bold text-carbon-950">{c}</h2>
              <span className="text-sm text-carbon-600">{porCurso.get(c)!.length} estudiantes</span>
            </div>
            <ul className="divide-y divide-carbon-100">
              {porCurso.get(c)!.map((e) => (
                <li key={e.id}>
                  <Link href={`/estudiantes/${e.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-carbon-50">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-marca-100 text-xs font-bold text-marca-800">{iniciales(e.nombres, e.apellidos)}</span>
                      <span className="font-medium text-carbon-900">{e.apellidos}, {e.nombres}</span>
                    </div>
                    <code className="rounded-md bg-carbon-100 px-2 py-0.5 text-xs text-carbon-700">{e.codigo}</code>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
