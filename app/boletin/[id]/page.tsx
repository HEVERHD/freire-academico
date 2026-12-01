import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { IdSchema } from '@/lib/esquemas.ts';
import { puede } from '@/lib/permisos.ts';
import { fichaEstudiante, periodoActual } from '@/lib/servidor/academico.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BarraImpresion } from '../BarraImpresion.tsx';
import { Boletin } from '../Boletin.tsx';

export default async function BoletinEstudiante({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ periodo?: string }> }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (u.debeCambiarClave) redirect('/cambiar-clave');
  if (!puede(u.rol, 'boletines:ver')) notFound();
  const { id } = await params;
  const { periodo: pid } = await searchParams;
  if (!IdSchema.safeParse(id).success) notFound();
  const f = await fichaEstudiante(u, id);
  if (!f) notFound();
  const periodo = f.cfg.periodos.find((p) => p.id === pid) ?? periodoActual(f.cfg);
  if (!periodo) notFound();
  return (
    <div className="min-h-dvh bg-carbon-100 print:bg-white">
      <BarraImpresion volver={`/estudiantes/${id}`} titulo={`Boletín · ${f.estudiante.nombres} ${f.estudiante.apellidos}`} />
      <div className="px-4 py-8 print:p-0">
        <Boletin ficha={f} periodo={periodo} />
      </div>
    </div>
  );
}
