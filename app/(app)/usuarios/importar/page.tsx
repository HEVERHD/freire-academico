import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { puede } from '@/lib/permisos.ts';
import { listarUsuarios } from '@/lib/servidor/usuarios.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina } from '../../_ui/ui.tsx';
import { Importador } from './Importador.tsx';

export default async function ImportarEstudiantes() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'usuarios:gestionar')) notFound();
  const { cursos } = await listarUsuarios(u);
  return (
    <>
      <EncabezadoPagina
        volver={{ href: '/usuarios', texto: 'Usuarios' }}
        titulo="Importar estudiantes"
        subtitulo="Pega el listado de un curso o la plantilla completa. Revisas todo antes de guardar."
      />
      <Importador cursos={cursos} />
    </>
  );
}
