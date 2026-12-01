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
    <main className="mx-auto max-w-3xl px-4 py-8">
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-marca uppercase">Centro de Enseñanza Freire</p>
          <h1 className="text-xl font-bold">Hola, {u.nombre}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-marca/10 px-3 py-1 text-sm font-semibold text-marca">{NOMBRE_ROL[u.rol]}</span>
          <BotonSalir />
        </div>
      </header>

      <section className="mt-8 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Estudiantes</h2>
        <p className="text-sm text-stone-500">{QUE_VE[u.rol]}</p>
        {estudiantes.length === 0 ? (
          <p className="mt-4 text-sm text-stone-500">No hay estudiantes para mostrar.</p>
        ) : (
          <ul className="mt-4 divide-y divide-stone-100">
            {estudiantes.map((e) => (
              <li key={e.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">
                    {e.apellidos}, {e.nombres}
                  </p>
                  <p className="text-sm text-stone-500">{e.curso ?? 'Sin curso'}</p>
                </div>
                <code className="rounded bg-stone-100 px-2 py-1 text-sm">{e.codigo}</code>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
