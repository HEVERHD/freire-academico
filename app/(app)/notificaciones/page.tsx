import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { fechaCorta } from '@/lib/formato.ts';
import { listarNotificaciones } from '@/lib/servidor/notificaciones.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina, Vacio } from '../_ui/ui.tsx';
import { MarcarTodas, AbrirNotificacion } from './Marcar.tsx';

const ICONO = {
  ASISTENCIA: { icono: '🕒', clase: 'bg-dorado-50 text-dorado-800' },
  NOTA: { icono: '📉', clase: 'bg-marca-50 text-marca-800' },
  OBSERVACION: { icono: '💬', clase: 'bg-laurel-50 text-laurel-800' },
  COMUNICADO: { icono: '📢', clase: 'bg-carbon-100 text-carbon-800' },
  BOLETIN: { icono: '📄', clase: 'bg-laurel-50 text-laurel-800' },
  PAGO: { icono: '💳', clase: 'bg-dorado-50 text-dorado-800' },
  TAREA: { icono: '📝', clase: 'bg-marca-50 text-marca-800' },
} as const;

export default async function Notificaciones() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  const lista = await listarNotificaciones(u);
  const sinLeer = lista.filter((n) => !n.leida).length;
  return (
    <div className="mx-auto max-w-3xl">
      <EncabezadoPagina titulo="Notificaciones" subtitulo={sinLeer ? `${sinLeer} sin leer` : 'Estás al día.'} acciones={sinLeer ? <span data-tour="ntf-marcar"><MarcarTodas /></span> : null} />
      {lista.length === 0 ? <Vacio>No tienes notificaciones.</Vacio> : null}
      <ul data-tour="ntf-lista" className="space-y-2">
        {lista.map((n) => {
          const t = ICONO[n.tipo];
          const contenido = (
            <div className={`flex gap-3 rounded-2xl border p-4 transition ${n.leida ? 'border-carbon-200 bg-white' : 'border-marca-200 bg-marca-50/40 shadow-sm'}`}>
              <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg ${t.clase}`}>{t.icono}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className={`text-sm ${n.leida ? 'font-medium text-carbon-800' : 'font-bold text-carbon-950'}`}>{n.titulo}</p>
                  {!n.leida ? <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-marca-600" aria-label="Sin leer" /> : null}
                </div>
                <p className="mt-0.5 text-sm text-carbon-700">{n.cuerpo}</p>
                <p className="mt-1 text-xs text-carbon-500">{fechaCorta(n.createdAt.toISOString())}</p>
              </div>
            </div>
          );
          return (
            <li key={n.id}>
              {n.enlace ? (
                <AbrirNotificacion id={n.id} leida={n.leida}>
                  <Link href={n.enlace} className="block">{contenido}</Link>
                </AbrirNotificacion>
              ) : contenido}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
