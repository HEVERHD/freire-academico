import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { IdSchema } from '@/lib/esquemas.ts';
import { puede } from '@/lib/permisos.ts';
import { boletinesCurso, periodoActual } from '@/lib/servidor/academico.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BarraImpresion } from '../../BarraImpresion.tsx';
import { Boletin } from '../../Boletin.tsx';

/** Todos los boletines de un curso, uno por página: "Imprimir / Guardar PDF" genera el PDF del curso completo. */
export default async function BoletinesCurso({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ periodo?: string }> }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (u.debeCambiarClave) redirect('/cambiar-clave');
  if (!puede(u.rol, 'boletines:curso')) notFound();
  const { id } = await params;
  const { periodo: pid } = await searchParams;
  if (!IdSchema.safeParse(id).success) notFound();
  const datos = await boletinesCurso(u, id);
  if (!datos) notFound();
  const periodo = datos.cfg.periodos.find((p) => p.id === pid) ?? periodoActual(datos.cfg);
  if (!periodo) notFound();
  return (
    <div className="min-h-dvh bg-carbon-100 print:bg-white">
      <BarraImpresion volver="/boletines" titulo={`${datos.curso.nombre} · ${periodo.nombre} · ${datos.fichas.length} boletines`} />
      <div className="space-y-8 px-4 py-8 print:space-y-0 print:p-0">
        {datos.fichas.map((f) => (
          <div key={f.estudiante.id} className="salto-pagina">
            <Boletin ficha={f} periodo={periodo} />
          </div>
        ))}
      </div>
    </div>
  );
}
