import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NOMBRE_ROL, puede, type Usuario } from '@/lib/permisos.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BotonSalir } from './_ui/BotonSalir.tsx';
import { Navegacion, type ItemNav } from './_ui/Navegacion.tsx';

function itemsPara(u: Usuario): ItemNav[] {
  const items: ItemNav[] = [{ href: '/panel', texto: 'Inicio' }];
  if (puede(u.rol, 'notas:editar')) items.push({ href: '/notas', texto: 'Notas' });
  if (u.rol === 'DIRECTIVO' || u.rol === 'DOCENTE') items.push({ href: '/estudiantes', texto: 'Estudiantes' });
  items.push({ href: '/boletines', texto: 'Boletines' });
  if (puede(u.rol, 'configuracion:editar')) items.push({ href: '/configuracion', texto: 'Configuración' });
  return items;
}

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-carbon-200 bg-white/95 backdrop-blur">
        <div className="h-1 bg-marca-600" />
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex items-center justify-between gap-4 py-3">
            <div className="flex items-center gap-3">
              <img src="/marca/logo-freire-512.png" alt="" width={44} height={44} className="h-11 w-11" />
              <div className="leading-tight">
                <p className="text-sm font-bold text-carbon-950">Centro de Enseñanza Freire</p>
                <p className="text-xs text-carbon-600">Plataforma académica</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden text-right leading-tight sm:block">
                <p className="text-sm font-semibold text-carbon-900">{u.nombre}</p>
                <p className="text-xs font-semibold tracking-wide text-marca-700 uppercase">{NOMBRE_ROL[u.rol]}</p>
              </div>
              <BotonSalir />
            </div>
          </div>
          <Navegacion items={itemsPara(u)} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
