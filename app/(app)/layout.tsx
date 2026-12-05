import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NOMBRE_ROL, puede, type Usuario } from '@/lib/permisos.ts';
import { contarNoLeidas } from '@/lib/servidor/notificaciones.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BotonSalir } from './_ui/BotonSalir.tsx';
import { BotonAyuda, Recorrido } from './_ui/Recorrido.tsx';
import { Navegacion, type ItemNav } from './_ui/Navegacion.tsx';

function itemsPara(u: Usuario): ItemNav[] {
  const items: ItemNav[] = [{ href: '/panel', texto: 'Inicio' }];
  if (puede(u.rol, 'notas:editar')) items.push({ href: '/notas', texto: 'Notas' });
  if (puede(u.rol, 'asistencia:tomar')) items.push({ href: '/asistencia', texto: 'Asistencia' });
  if (u.rol === 'DIRECTIVO' || u.rol === 'DOCENTE') items.push({ href: '/estudiantes', texto: 'Estudiantes' });
  if (puede(u.rol, 'tareas:ver')) items.push({ href: '/tareas', texto: 'Tareas' });
  items.push({ href: '/comunicados', texto: 'Comunicados' });
  items.push({ href: '/boletines', texto: 'Boletines' });
  if (puede(u.rol, 'pagos:ver')) items.push({ href: '/pagos', texto: 'Pagos' });
  if (puede(u.rol, 'usuarios:gestionar')) items.push({ href: '/usuarios', texto: 'Usuarios' });
  if (puede(u.rol, 'configuracion:editar')) items.push({ href: '/configuracion', texto: 'Configuración' });
  return items;
}

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (u.debeCambiarClave) redirect('/cambiar-clave'); // contraseña temporal: no se usa la app hasta cambiarla
  const sinLeer = await contarNoLeidas(u);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-carbon-200 bg-white/95 backdrop-blur">
        <div className="h-1 bg-marca-600" />
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex items-center justify-between gap-4 py-3">
            <div className="flex items-center gap-3">
              <img src="/marca/logo-freire-512.png" alt="" width={44} height={44} className="h-10 w-10 sm:h-11 sm:w-11" />
              <div className="leading-tight">
                <p className="text-sm font-bold text-carbon-950"><span className="sm:hidden">C. E. Freire</span><span className="hidden sm:inline">Centro de Enseñanza Freire</span></p>
                <p className="hidden text-xs text-carbon-600 sm:block">Plataforma académica</p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <Link href="/cambiar-clave" title="Cambiar contraseña" className="hidden text-right leading-tight hover:opacity-80 sm:block">
                <p className="text-sm font-semibold text-carbon-900">{u.nombre}</p>
                <p className="text-xs font-semibold tracking-wide text-marca-700 uppercase">{NOMBRE_ROL[u.rol]}</p>
              </Link>
              <span className="rounded-full bg-marca-50 px-2 py-0.5 text-[11px] font-bold tracking-wide text-marca-700 uppercase sm:hidden">{NOMBRE_ROL[u.rol]}</span>
              <Link
                href="/notificaciones"
                data-tour="campana"
                aria-label={sinLeer ? `Notificaciones: ${sinLeer} sin leer` : 'Notificaciones'}
                className="relative grid h-9 w-9 place-items-center rounded-lg border border-carbon-300 text-carbon-700 hover:bg-carbon-100"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" />
                  <path d="M10 20.5a2 2 0 0 0 4 0" />
                </svg>
                {sinLeer ? (
                  <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-marca-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
                    {sinLeer > 9 ? '9+' : sinLeer}
                  </span>
                ) : null}
              </Link>
              <BotonAyuda />
              <BotonSalir nombre={u.nombre} />
            </div>
          </div>
          <Navegacion items={itemsPara(u)} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
      <Recorrido rol={u.rol} nombre={u.nombre} usuarioId={u.id} />
    </div>
  );
}
