import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NOMBRE_ROL, type Rol } from '@/lib/permisos.ts';
import { listarEstudiantes } from '@/lib/servidor/repositorio.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BotonSalir } from './BotonSalir.tsx';

const QUE_VE: Record<Rol, string> = {
  DIRECTIVO: 'Todos los estudiantes del colegio.',
  DOCENTE: 'Los estudiantes de los cursos que dictas.',
  ACUDIENTE: 'Los estudiantes a tu cargo.',
  ESTUDIANTE: 'Tu propia información.',
};

export default async function Panel() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  const estudiantes = await listarEstudiantes(u);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-carbon-200 bg-white">
        <div className="h-1.5 bg-marca-600" />
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <img src="/marca/logo-freire-512.png" alt="" width={44} height={44} className="h-11 w-11" />
            <div className="leading-tight">
              <p className="text-sm font-bold text-carbon-950">Centro de Enseñanza Freire</p>
              <p className="text-xs text-carbon-600">Plataforma académica</p>
            </div>
          </div>
          <BotonSalir />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-carbon-950">Hola, {u.nombre}</h1>
          <span className="rounded-full bg-dorado-300 px-3 py-1 text-xs font-bold tracking-wide text-carbon-950 uppercase">
            {NOMBRE_ROL[u.rol]}
          </span>
        </div>

        <section className="mt-6 overflow-hidden rounded-2xl border border-carbon-200 bg-white shadow-sm">
          <div className="flex items-end justify-between gap-4 border-b border-carbon-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-carbon-950">Estudiantes</h2>
              <p className="text-sm text-carbon-600">{QUE_VE[u.rol]}</p>
            </div>
            <span className="rounded-full bg-marca-50 px-2.5 py-0.5 text-sm font-semibold text-marca-700">{estudiantes.length}</span>
          </div>
          {estudiantes.length === 0 ? (
            <p className="px-5 py-6 text-sm text-carbon-600">No hay estudiantes para mostrar.</p>
          ) : (
            <ul className="divide-y divide-carbon-100">
              {estudiantes.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-marca-100 text-sm font-bold text-marca-800">
                      {e.nombres[0]}
                      {e.apellidos[0]}
                    </span>
                    <div>
                      <p className="font-medium text-carbon-950">
                        {e.apellidos}, {e.nombres}
                      </p>
                      <p className="text-sm text-carbon-600">{e.curso ?? 'Sin curso'}</p>
                    </div>
                  </div>
                  <code className="rounded-md bg-carbon-100 px-2 py-1 text-xs font-semibold text-carbon-800">{e.codigo}</code>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
