import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { puede } from '@/lib/permisos.ts';
import { listarUsuarios } from '@/lib/servidor/usuarios.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BotonEnlace, EncabezadoPagina } from '../_ui/ui.tsx';
import { GestionUsuarios } from './GestionUsuarios.tsx';

export default async function Usuarios() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'usuarios:gestionar')) notFound();
  const d = await listarUsuarios(u);
  return (
    <>
      <EncabezadoPagina
        titulo="Usuarios y estudiantes"
        subtitulo="Crea cuentas, vincula acudientes con sus estudiantes y administra el acceso."
        acciones={<span data-tour="usr-importar"><BotonEnlace href="/usuarios/importar">⤒ Importar desde Excel</BotonEnlace></span>}
      />
      <GestionUsuarios yo={u.id} {...d} />
    </>
  );
}
