import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { puede } from '@/lib/permisos.ts';
import { listarUsuarios } from '@/lib/servidor/usuarios.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina } from '../_ui/ui.tsx';
import { GestionUsuarios } from './GestionUsuarios.tsx';

export default async function Usuarios() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'usuarios:gestionar')) notFound();
  const d = await listarUsuarios(u);
  return (
    <>
      <EncabezadoPagina titulo="Usuarios y estudiantes" subtitulo="Crea cuentas, vincula acudientes con sus estudiantes y administra el acceso." />
      <GestionUsuarios yo={u.id} {...d} />
    </>
  );
}
