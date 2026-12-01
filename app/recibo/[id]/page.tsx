import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { IdSchema } from '@/lib/esquemas.ts';
import { fechaCorta } from '@/lib/formato.ts';
import { pesos } from '@/lib/pagos.ts';
import { puede } from '@/lib/permisos.ts';
import { reciboDePago } from '@/lib/servidor/pagos.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BarraImpresion } from '../../boletin/BarraImpresion.tsx';

const MEDIO: Record<string, string> = { EFECTIVO: 'Efectivo', TRANSFERENCIA: 'Transferencia', NEQUI: 'Nequi', DAVIPLATA: 'Daviplata', OTRO: 'Otro' };

/** Recibo de pago imprimible. Lo ven el directivo y el acudiente del estudiante (RLS); a nadie más existe. */
export default async function Recibo({ params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (u.debeCambiarClave) redirect('/cambiar-clave');
  if (!puede(u.rol, 'pagos:ver')) notFound();
  const { id } = await params;
  if (!IdSchema.safeParse(id).success) notFound();
  const d = await reciboDePago(u, id);
  if (!d) notFound();
  const { pago: p, colegio, estado } = d;
  const e = p.cobro.estudiante;
  return (
    <div className="min-h-dvh bg-carbon-100 print:bg-white">
      <BarraImpresion volver="/pagos" titulo={`Recibo N.º ${p.recibo}`} />
      <div className="px-4 py-8 print:p-0">
        <article className="relative mx-auto w-full max-w-[160mm] overflow-hidden bg-white p-6 text-carbon-950 shadow-lg sm:p-[12mm] print:shadow-none">
          {p.anulado ? (
            <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="-rotate-12 rounded-xl border-8 border-marca-600/40 px-8 py-2 text-6xl font-black tracking-widest text-marca-600/40">ANULADO</span>
            </div>
          ) : null}
          <header className="flex items-center gap-4 border-b-4 border-marca-600 pb-4">
            <img src="/marca/logo-freire-512.png" alt="" width={72} height={72} className="h-16 w-16 sm:h-18 sm:w-18" />
            <div className="flex-1">
              <h1 className="text-lg font-bold sm:text-xl">{colegio?.nombreColegio}</h1>
              {colegio?.lema ? <p className="text-xs text-carbon-600 italic">«{colegio.lema}»</p> : null}
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold tracking-wider text-carbon-600 uppercase">Recibo de pago</p>
              <p className="text-2xl font-bold text-marca-700 tabular-nums">N.º {String(p.recibo).padStart(5, '0')}</p>
            </div>
          </header>

          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div><dt className="text-[10px] font-semibold tracking-wider text-carbon-600 uppercase">Estudiante</dt><dd className="font-bold">{e.apellidos}, {e.nombres}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wider text-carbon-600 uppercase">Código · Curso</dt><dd className="font-bold">{e.codigo} · {e.curso?.nombre ?? '—'}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wider text-carbon-600 uppercase">Fecha de pago</dt><dd className="font-bold">{fechaCorta(`${p.fecha}T12:00:00Z`)}</dd></div>
            <div><dt className="text-[10px] font-semibold tracking-wider text-carbon-600 uppercase">Medio</dt><dd className="font-bold">{MEDIO[p.medio]}{p.referencia ? ` · ${p.referencia}` : ''}</dd></div>
          </dl>

          <table className="mt-6 w-full text-sm">
            <tbody>
              <tr className="border-b border-carbon-200"><td className="py-2 pr-3">{p.cobro.descripcion}</td><td className="py-2 text-right whitespace-nowrap tabular-nums">{pesos(p.cobro.valorBase)}</td></tr>
              {p.cobro.descuento ? <tr className="border-b border-carbon-200"><td className="py-2 pr-3">{p.cobro.motivoDescuento ?? 'Descuento'}</td><td className="py-2 text-right whitespace-nowrap tabular-nums">− {pesos(p.cobro.descuento)}</td></tr> : null}
              {p.totalDelDia !== p.cobro.valorBase - p.cobro.descuento ? (
                <tr className="border-b border-carbon-200">
                  <td className="py-2 pr-3">{p.totalDelDia > p.cobro.valorBase - p.cobro.descuento ? 'Recargo por pago después del día límite' : 'Descuento por pronto pago'}</td>
                  <td className="py-2 text-right whitespace-nowrap tabular-nums">{p.totalDelDia > p.cobro.valorBase - p.cobro.descuento ? '+ ' : '− '}{pesos(Math.abs(p.totalDelDia - (p.cobro.valorBase - p.cobro.descuento)))}</td>
                </tr>
              ) : null}
              <tr><td className="py-2 text-carbon-600">Total a pagar ese día</td><td className="py-2 text-right whitespace-nowrap tabular-nums text-carbon-600">{pesos(p.totalDelDia)}</td></tr>
            </tbody>
          </table>
          <div className="mt-2 flex items-center justify-between rounded-xl bg-carbon-900 px-4 py-3 text-white">
            <span className="text-sm font-semibold tracking-wide uppercase">Valor recibido</span>
            <span className="text-2xl font-bold tabular-nums">{pesos(p.valor)}</span>
          </div>
          <p className="mt-3 text-sm">
            Estado de {p.cobro.descripcion.toLowerCase()}:{' '}
            <b className={estado.estado === 'PAGADO' ? 'text-laurel-700' : 'text-marca-700'}>
              {estado.estado === 'PAGADO' ? 'pagado' : `saldo pendiente ${pesos(estado.saldo)}`}
            </b>
          </p>
          <footer className="mt-14 grid grid-cols-2 gap-10 text-center text-xs">
            <div className="border-t border-carbon-900 pt-1.5">Recibí · Tesorería</div>
            <div className="border-t border-carbon-900 pt-1.5">Acudiente</div>
          </footer>
          <p className="mt-6 text-center text-[10px] text-carbon-500">Documento generado por la plataforma académica · {new Date(p.createdAt).toLocaleString('es-CO', { timeZone: 'America/Bogota' })}</p>
        </article>
      </div>
    </div>
  );
}
