import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';

export default async function Inicio() {
  const u = await usuarioDeHeaders(await headers());
  redirect(u ? '/panel' : '/ingresar');
}
