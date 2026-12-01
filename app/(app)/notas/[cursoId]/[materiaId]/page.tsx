import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { IdSchema } from '@/lib/esquemas.ts';
import { puede } from '@/lib/permisos.ts';
import { planilla } from '@/lib/servidor/academico.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina } from '../../../_ui/ui.tsx';
import { Planilla } from './Planilla.tsx';

export default async function PaginaPlanilla({
  params,
  searchParams,
}: {
  params: Promise<{ cursoId: string; materiaId: string }>;
  searchParams: Promise<{ periodo?: string }>;
}) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'notas:editar')) notFound();
  const { cursoId, materiaId } = await params;
  const { periodo } = await searchParams;
  if (!IdSchema.safeParse(cursoId).success || !IdSchema.safeParse(materiaId).success) notFound();
  const datos = await planilla(u, cursoId, materiaId, periodo && IdSchema.safeParse(periodo).success ? periodo : undefined);
  if (!datos) notFound(); // no existe o no la dicta: no revelamos cuál

  return (
    <>
      <EncabezadoPagina
        volver={{ href: '/notas', texto: 'Planillas' }}
        titulo={
          <>
            {datos.materia.nombre} <span className="text-carbon-500">· {datos.curso.nombre}</span>
          </>
        }
        subtitulo={`Escala ${datos.cfg.escala.minima} – ${datos.cfg.escala.maxima} · aprueba con ${datos.cfg.escala.aprobatoria}`}
        acciones={
          <a
            data-tour="nts-excel"
            href={`/api/exportar/planilla?curso=${cursoId}&materia=${materiaId}&periodo=${datos.periodo.id}`}
            className="inline-flex items-center gap-2 rounded-lg border border-carbon-300 bg-white px-4 py-2 text-sm font-semibold text-carbon-800 hover:bg-carbon-100"
          >
            ⤓ Descargar Excel
          </a>
        }
      />
      <nav data-tour="nts-periodos" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Periodos">
        {datos.cfg.periodos.map((p) => {
          const activo = p.id === datos.periodo.id;
          return (
            <Link
              key={p.id}
              href={`/notas/${cursoId}/${materiaId}?periodo=${p.id}`}
              aria-current={activo ? 'page' : undefined}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ring-1 transition ${
                activo ? 'bg-carbon-900 text-white ring-carbon-900' : 'bg-white text-carbon-700 ring-carbon-200 hover:ring-carbon-400'
              }`}
            >
              {p.nombre}
              {p.cerrado ? ' 🔒' : ''}
            </Link>
          );
        })}
      </nav>
      <Planilla
        key={datos.periodo.id}
        cursoId={cursoId}
        materiaId={materiaId}
        periodo={datos.periodo}
        escala={datos.cfg.escala}
        niveles={datos.cfg.niveles}
        estudiantes={datos.estudiantes}
        actividades={datos.actividades}
        notas={datos.notas}
        editable={datos.editable}
      />
    </>
  );
}
