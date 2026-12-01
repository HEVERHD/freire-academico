import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { puede } from '@/lib/permisos.ts';
import { listaPlanillas } from '@/lib/servidor/academico.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina, Tarjeta, Vacio } from '../_ui/ui.tsx';

export default async function Notas() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'notas:editar')) notFound();
  const filas = await listaPlanillas(u);
  const porCurso = Map.groupBy(filas, (f) => f.curso);
  return (
    <>
      <EncabezadoPagina
        titulo="Planillas de notas"
        subtitulo={u.rol === 'DIRECTIVO' ? 'Todas las materias de todos los cursos.' : 'Elige el curso y la materia para registrar notas.'}
      />
      {filas.length === 0 ? <Vacio>No hay materias asignadas todavía.</Vacio> : null}
      <div className="space-y-6">
        {[...porCurso.entries()].map(([curso, materias], i) => (
          <Tarjeta key={curso} className="p-5" tour={i === 0 ? 'nts-curso' : undefined}>
            <h2 className="text-lg font-bold text-carbon-950">{curso}</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {materias.map((m) => (
                <Link
                  key={m.materiaId}
                  href={`/notas/${m.cursoId}/${m.materiaId}`}
                  className="group flex items-center justify-between rounded-xl border border-carbon-200 px-4 py-3 transition hover:border-marca-300 hover:bg-marca-50"
                >
                  <div>
                    <p className="font-semibold text-carbon-900">{m.materia}</p>
                    {u.rol === 'DIRECTIVO' ? <p className="text-xs text-carbon-600">{m.docente}</p> : null}
                  </div>
                  <span className="text-marca-700 transition group-hover:translate-x-0.5">→</span>
                </Link>
              ))}
            </div>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
