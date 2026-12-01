import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { iniciales } from '@/lib/formato.ts';
import { listarEstudiantes } from '@/lib/servidor/repositorio.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina, Tarjeta, Vacio } from '../_ui/ui.tsx';

export default async function Estudiantes() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (u.rol !== 'DIRECTIVO' && u.rol !== 'DOCENTE') notFound();
  const lista = await listarEstudiantes(u);
  const porCurso = Map.groupBy(lista, (e) => e.curso ?? 'Sin curso');
  const cursos = [...porCurso.keys()].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  return (
    <>
      <EncabezadoPagina
        titulo="Estudiantes"
        subtitulo={u.rol === 'DIRECTIVO' ? `${lista.length} estudiantes en el colegio.` : `${lista.length} estudiantes en tus cursos.`}
      />
      {lista.length === 0 ? <Vacio>No hay estudiantes para mostrar.</Vacio> : null}
      <div className="grid gap-6 lg:grid-cols-2">
        {cursos.map((curso) => (
          <Tarjeta key={curso} className="overflow-hidden" tour={curso === cursos[0] ? 'est-curso' : undefined}>
            <div className="flex items-center justify-between border-b border-carbon-100 px-5 py-3">
              <h2 className="font-bold text-carbon-950">{curso}</h2>
              <span className="text-sm text-carbon-600">{porCurso.get(curso)!.length} estudiantes</span>
            </div>
            <ul className="divide-y divide-carbon-100">
              {porCurso.get(curso)!.map((e) => (
                <li key={e.id}>
                  <Link href={`/estudiantes/${e.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-carbon-50">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-marca-100 text-xs font-bold text-marca-800">{iniciales(e.nombres, e.apellidos)}</span>
                      <span className="font-medium text-carbon-900">{e.apellidos}, {e.nombres}</span>
                    </div>
                    <code className="rounded-md bg-carbon-100 px-2 py-0.5 text-xs text-carbon-700">{e.codigo}</code>
                  </Link>
                </li>
              ))}
            </ul>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
