import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { IdSchema } from '@/lib/esquemas.ts';
import { puede } from '@/lib/permisos.ts';
import { listarTareas } from '@/lib/servidor/tareas.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina, Vacio } from '../_ui/ui.tsx';
import { GrupoTareas } from './ListaTareas.tsx';

export default async function Tareas({ searchParams }: { searchParams: Promise<{ estudiante?: string; ver?: string }> }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'tareas:ver')) notFound();
  const { estudiante, ver } = await searchParams;
  const estudianteId = estudiante && IdSchema.safeParse(estudiante).success ? estudiante : undefined;
  const staff = puede(u.rol, 'tareas:asignar');
  const todas = await listarTareas(u, { estudianteId });
  // Docente: por defecto ve las que asignó él; puede ver las de todo el curso.
  const soloMias = u.rol === 'DOCENTE' && ver !== 'todas' && !estudianteId;
  const tareas = soloMias ? todas.filter((t) => t.esAutor) : todas;
  const por = (...e: string[]) => tareas.filter((t) => e.includes(t.estado));
  const filtrada = estudianteId ? todas[0]?.estudiante.nombre : null;

  return (
    <>
      <EncabezadoPagina
        volver={estudianteId ? { href: '/tareas', texto: 'Todas las tareas' } : undefined}
        titulo={filtrada ? `Tareas · ${filtrada}` : 'Tareas'}
        subtitulo={
          staff
            ? 'Tareas para ponerse al día. Asígnalas desde Asistencia (junto a los ausentes) o desde la ficha del estudiante.'
            : 'Tareas que dejaron los profesores. Haz el trabajo en casa, toma fotos claras o un PDF y entrégalo aquí.'
        }
      />

      {u.rol === 'DOCENTE' && !estudianteId ? (
        <div role="tablist" aria-label="Qué tareas ver" data-tour="tar-filtro" className="mb-5 inline-flex rounded-xl bg-carbon-100 p-1 text-sm font-semibold">
          <Link role="tab" aria-selected={soloMias} href="/tareas" className={`rounded-lg px-3 py-1.5 ${soloMias ? 'bg-white text-carbon-950 shadow-sm' : 'text-carbon-600'}`}>Las que asigné</Link>
          <Link role="tab" aria-selected={!soloMias} href="/tareas?ver=todas" className={`rounded-lg px-3 py-1.5 ${!soloMias ? 'bg-white text-carbon-950 shadow-sm' : 'text-carbon-600'}`}>Todas de mis cursos</Link>
        </div>
      ) : null}

      {tareas.length === 0 ? (
        <Vacio>
          {staff
            ? 'Aún no hay tareas. Cuando un estudiante falte, en la lista de asistencia aparecerá el botón “Asignar tarea”.'
            : '🎉 No tienes tareas pendientes.'}
        </Vacio>
      ) : staff ? (
        <>
          <GrupoTareas tour="tar-revisar" titulo="Por revisar" tareas={por('ENTREGADA')} staff vacio="Nada por revisar. Te avisaremos cuando una familia entregue." />
          <GrupoTareas titulo="Esperando a la familia" tareas={por('ASIGNADA', 'DEVUELTA')} staff />
          <GrupoTareas titulo="Aprobadas" tareas={por('APROBADA')} staff />
        </>
      ) : (
        <>
          <GrupoTareas tour="tar-pendientes" titulo="Por hacer" tareas={por('DEVUELTA', 'ASIGNADA')} staff={false} vacio="🎉 Todo al día." conEstudiante={u.rol === 'ACUDIENTE'} />
          <GrupoTareas titulo="En revisión" tareas={por('ENTREGADA')} staff={false} conEstudiante={u.rol === 'ACUDIENTE'} />
          <GrupoTareas titulo="Aprobadas" tareas={por('APROBADA')} staff={false} conEstudiante={u.rol === 'ACUDIENTE'} />
        </>
      )}
    </>
  );
}
