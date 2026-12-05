import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { hoyBogota } from '@/lib/asistencia.ts';
import { IdSchema } from '@/lib/esquemas.ts';
import { puede } from '@/lib/permisos.ts';
import { fechaHora, fechaTarea, infoEstadoTarea, pesoArchivo } from '@/lib/tareas.ts';
import { obtenerTarea, type ArchivoVista } from '@/lib/servidor/tareas.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { Tarjeta } from '../../_ui/ui.tsx';
import { Entrega } from './Entrega.tsx';
import { AccionesDocente, Revision } from './Revision.tsx';

function Archivos({ archivos }: { archivos: ArchivoVista[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {archivos.map((a) => (
        <li key={a.id} className="overflow-hidden rounded-xl border border-carbon-200 bg-white">
          <a href={`/api/tareas/archivos/${a.id}`} target="_blank" rel="noopener" className="block">
            {a.tipo.startsWith('image/') ? (
              <img src={`/api/tareas/archivos/${a.id}`} alt={`Evidencia: ${a.nombre}`} loading="lazy" className="aspect-[4/3] w-full bg-carbon-50 object-cover" />
            ) : (
              <span className="grid aspect-[4/3] w-full place-items-center bg-marca-50 text-center text-marca-800">
                <span><span className="block text-3xl" aria-hidden>📄</span><span className="text-xs font-bold">PDF</span></span>
              </span>
            )}
            <span className="block truncate px-2 pt-1.5 text-xs font-semibold text-carbon-900">{a.nombre}</span>
            <span className="block px-2 pb-1.5 text-[11px] text-carbon-600">{pesoArchivo(a.tamano)} · Abrir ↗</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default async function DetalleTarea({ params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'tareas:ver')) notFound();
  const { id } = await params;
  if (!IdSchema.safeParse(id).success) notFound();
  const t = await obtenerTarea(u, id);
  if (!t) notFound(); // no existe o no le corresponde
  const staff = puede(u.rol, 'tareas:asignar');
  const familia = puede(u.rol, 'tareas:entregar');
  const e = infoEstadoTarea(t.estado, staff);
  const actuales = t.archivos.filter((a) => a.intento === t.intento);
  const anteriores = t.archivos.filter((a) => a.intento < t.intento);
  const abierta = t.estado === 'ASIGNADA' || t.estado === 'DEVUELTA';

  return (
    <>
      <Link href="/tareas" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-carbon-600 hover:text-marca-700">← Tareas</Link>

      <Tarjeta className="mb-6 p-4 sm:p-6" tour="tar-detalle">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-marca-700 uppercase">{t.materia ?? 'Tarea general'}</p>
            <h1 className="mt-0.5 text-xl font-bold text-carbon-950 sm:text-2xl">{t.titulo}</h1>
            <p className="mt-1 text-sm text-carbon-600">
              {staff ? <Link href={`/estudiantes/${t.estudiante.id}`} className="font-semibold text-carbon-800 hover:text-marca-700">{t.estudiante.nombre}</Link> : t.estudiante.nombre}
              {t.estudiante.curso ? ` · ${t.estudiante.curso}` : ''} · Asignada por {t.autor}
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${e.clase}`}>{e.icono} {e.nombre}</span>
        </div>

        <dl className="mt-4 flex flex-wrap gap-2 text-xs">
          {t.fechaFalta ? <div className="rounded-lg bg-carbon-50 px-3 py-1.5"><dt className="inline text-carbon-600">Por la falta del </dt><dd className="inline font-semibold text-carbon-900">{fechaTarea(t.fechaFalta)}</dd></div> : null}
          <div className={`rounded-lg px-3 py-1.5 ${t.vencida ? 'bg-marca-600 text-white' : 'bg-carbon-50'}`}>
            <dt className={`inline ${t.vencida ? '' : 'text-carbon-600'}`}>{t.vencida ? 'Venció el ' : 'Entregar a más tardar el '}</dt>
            <dd className="inline font-semibold">{fechaTarea(t.fechaLimite)}</dd>
          </div>
          {t.intento > 1 ? <div className="rounded-lg bg-carbon-50 px-3 py-1.5"><dt className="inline text-carbon-600">Intento </dt><dd className="inline font-semibold text-carbon-900">{t.intento}</dd></div> : null}
        </dl>

        <h2 className="mt-5 text-sm font-bold text-carbon-800">Qué hay que hacer</h2>
        <p className="mt-1 text-sm whitespace-pre-line text-carbon-900">{t.instrucciones}</p>

        {staff ? <AccionesDocente tarea={{ id: t.id, titulo: t.titulo, instrucciones: t.instrucciones, fechaLimite: t.fechaLimite, estado: t.estado, esAutor: t.esAutor, tieneArchivos: t.archivos.length > 0 }} hoy={hoyBogota()} rol={u.rol} /> : null}
      </Tarjeta>

      {t.comentarioRevision && t.estado !== 'ENTREGADA' ? (
        <div role="note" className={`mb-6 rounded-2xl border p-4 ${t.estado === 'APROBADA' ? 'border-laurel-200 bg-laurel-50' : 'border-dorado-200 bg-dorado-50'}`}>
          <p className="text-xs font-bold tracking-wide text-carbon-700 uppercase">{t.estado === 'APROBADA' ? 'Comentario del profesor' : 'Qué corregir'}</p>
          <p className="mt-1 text-sm whitespace-pre-line text-carbon-900">{t.comentarioRevision}</p>
          {t.revisadaPor && t.revisadaEn ? <p className="mt-1 text-xs text-carbon-600">{t.revisadaPor} · {fechaHora(t.revisadaEn)}</p> : null}
        </div>
      ) : null}

      {familia && abierta ? (
        <Entrega tareaId={t.id} archivos={actuales} devuelta={t.estado === 'DEVUELTA'} />
      ) : (
        <Tarjeta className="mb-6 p-4 sm:p-6" tour="tar-evidencia">
          <h2 className="font-semibold text-carbon-950">Evidencia{t.intento > 1 ? ` (intento ${t.intento})` : ''}</h2>
          {t.entregadaEn && t.estado !== 'ASIGNADA' && t.estado !== 'DEVUELTA' ? (
            <p className="mt-0.5 text-xs text-carbon-600">Entregada por {t.entregadaPor ?? 'la familia'} · {fechaHora(t.entregadaEn)}</p>
          ) : null}
          {t.comentarioEntrega && t.estado !== 'ASIGNADA' && t.estado !== 'DEVUELTA' ? (
            <p className="mt-3 rounded-xl bg-carbon-50 px-3 py-2 text-sm text-carbon-900"><span className="font-semibold">Mensaje de la familia: </span>{t.comentarioEntrega}</p>
          ) : null}
          <div className="mt-4">
            {actuales.length ? <Archivos archivos={actuales} /> : (
              <p className="text-sm text-carbon-600">{abierta ? 'La familia aún no ha subido archivos.' : 'Sin archivos (aprobada sin evidencia digital).'}</p>
            )}
          </div>
          {staff && t.estado === 'ENTREGADA' ? <Revision tareaId={t.id} /> : null}
        </Tarjeta>
      )}

      {anteriores.length ? (
        <details className="mb-6 rounded-2xl border border-carbon-200 bg-white p-4 shadow-sm sm:p-5">
          <summary className="cursor-pointer text-sm font-semibold text-carbon-800">Entregas anteriores ({anteriores.length} archivos)</summary>
          <div className="mt-4"><Archivos archivos={anteriores} /></div>
        </details>
      ) : null}
    </>
  );
}
