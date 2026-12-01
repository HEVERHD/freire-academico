import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NOMBRE_ROL, puede, type Usuario } from '@/lib/permisos.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BotonSalir } from './_ui/BotonSalir.tsx';
import { Navegacion, type ItemNav } from './_ui/Navegacion.tsx';

function itemsPara(u: Usuario): ItemNav[] {
  const items: ItemNav[] = [{ href: '/panel', texto: 'Inicio' }];
  if (puede(u.rol, 'notas:editar')) items.push({ href: '/notas', texto: 'Notas' });
  if (puede(u.rol, 'asistencia:tomar')) items.push({ href: '/asistencia', texto: 'Asistencia' });
  if (u.rol === 'DIRECTIVO' || u.rol === 'DOCENTE') items.push({ href: '/estudiantes', texto: 'Estudiantes' });
  items.push({ href: '/boletines', texto: 'Boletines' });
  if (puede(u.rol, 'usuarios:gestionar')) items.push({ href: '/usuarios', texto: 'Usuarios' });
  if (puede(u.rol, 'configuracion:editar')) items.push({ href: '/configuracion', texto: 'Configuración' });
  return items;
}

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (u.debeCambiarClave) redirect('/cambiar-clave'); // contraseña temporal: no se usa la app hasta cambiarla
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-carbon-200 bg-white/95 backdrop-blur">
        <div className="h-1 bg-marca-600" />
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex items-center justify-between gap-4 py-3">
            <div className="flex items-center gap-3">
              <img src="/marca/logo-freire-512.png" alt="" width={44} height={44} className="h-10 w-10 sm:h-11 sm:w-11" />
              <div className="leading-tight">
                <p className="text-sm font-bold text-carbon-950">Centro de Enseñanza Freire</p>
                <p className="text-xs text-carbon-600">Plataforma académica</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/cambiar-clave" title="Cambiar contraseña" className="hidden text-right leading-tight hover:opacity-80 sm:block">
                <p className="text-sm font-semibold text-carbon-900">{u.nombre}</p>
                <p className="text-xs font-semibold tracking-wide text-marca-700 uppercase">{NOMBRE_ROL[u.rol]}</p>
              </Link>
              <span className="rounded-full bg-marca-50 px-2 py-0.5 text-[11px] font-bold tracking-wide text-marca-700 uppercase sm:hidden">{NOMBRE_ROL[u.rol]}</span>
              <BotonSalir />
            </div>
          </div>
          <Navegacion items={itemsPara(u)} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
