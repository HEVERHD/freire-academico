import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { ListaEstudiantes } from './ListaEstudiantes.tsx';
import { listarEstudiantes } from '@/lib/servidor/repositorio.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina, Vacio } from '../_ui/ui.tsx';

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
      {lista.length === 0 ? <Vacio>No hay estudiantes para mostrar.</Vacio> : (
        <ListaEstudiantes estudiantes={lista.map((e) => ({ id: e.id, nombres: e.nombres, apellidos: e.apellidos, codigo: e.codigo, curso: e.curso }))} cursos={cursos} />
      )}
    </>
  );
}
