import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { puede } from '@/lib/permisos.ts';
import { cursosAsistencia } from '@/lib/servidor/asistencia.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina, Tarjeta, Vacio } from '../_ui/ui.tsx';

export default async function Asistencia() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'asistencia:tomar')) notFound();
  const cursos = await cursosAsistencia(u);
  const hoy = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Bogota' });
  return (
    <>
      <EncabezadoPagina titulo="Asistencia" subtitulo={`Hoy es ${hoy}. Elige el curso para pasar lista.`} />
      {cursos.length === 0 ? <Vacio>No tienes cursos asignados.</Vacio> : null}
      <div data-tour="ast-cursos" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cursos.map((c) => (
          <Link key={c.id} href={`/asistencia/${c.id}`} className="group">
            <Tarjeta className="flex items-center justify-between gap-3 p-5 transition group-hover:border-marca-300 group-hover:shadow-md">
              <div>
                <p className="text-lg font-bold text-carbon-950">{c.nombre}</p>
                <p className="text-sm text-carbon-600">{c.estudiantes} estudiantes</p>
              </div>
              {c.tomadaHoy ? (
                <span className="rounded-full bg-laurel-50 px-3 py-1 text-xs font-semibold text-laurel-800 ring-1 ring-laurel-200">✓ Tomada hoy</span>
              ) : (
                <span className="rounded-full bg-dorado-50 px-3 py-1 text-xs font-semibold text-dorado-800 ring-1 ring-dorado-200">Pendiente</span>
              )}
            </Tarjeta>
          </Link>
        ))}
      </div>
    </>
  );
}
