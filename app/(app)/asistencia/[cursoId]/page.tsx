import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { hoyBogota } from '@/lib/asistencia.ts';
import { IdSchema } from '@/lib/esquemas.ts';
import { puede } from '@/lib/permisos.ts';
import { listaAsistencia } from '@/lib/servidor/asistencia.ts';
import { conTareaDelDia } from '@/lib/servidor/tareas.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina } from '../../_ui/ui.tsx';
import { TomarLista } from './TomarLista.tsx';

export default async function ListaCurso({ params, searchParams }: { params: Promise<{ cursoId: string }>; searchParams: Promise<{ fecha?: string }> }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'asistencia:tomar')) notFound();
  const { cursoId } = await params;
  const { fecha: f } = await searchParams;
  if (!IdSchema.safeParse(cursoId).success) notFound();
  const hoy = hoyBogota();
  const fecha = f && /^\d{4}-\d{2}-\d{2}$/.test(f) && f <= hoy ? f : hoy;
  const datos = await listaAsistencia(u, cursoId, fecha);
  if (!datos) notFound();
  const ausentes = datos.estudiantes.filter((e) => e.registro?.estado === 'AUSENTE').map((e) => e.id);
  const conTarea = puede(u.rol, 'tareas:asignar') ? await conTareaDelDia(u, ausentes, fecha) : [];
  return (
    <>
      <EncabezadoPagina volver={{ href: '/asistencia', texto: 'Asistencia' }} titulo={`Asistencia · ${datos.curso.nombre}`} subtitulo="Marca solo las novedades: todos empiezan como presentes." />
      <TomarLista key={fecha} cursoId={cursoId} fecha={fecha} hoy={hoy} estudiantes={datos.estudiantes} cursoNombre={datos.curso.nombre} conTarea={conTarea} puedeAsignar={puede(u.rol, 'tareas:asignar')} />
    </>
  );
}
