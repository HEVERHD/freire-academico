import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { MESES, mesesCobrables, pesos } from '@/lib/pagos.ts';
import { puede } from '@/lib/permisos.ts';
import { leerConfig } from '@/lib/servidor/academico.ts';
import { cartera, estadoDeCuenta, tableroAnio } from '@/lib/servidor/pagos.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { BotonEnlace, EncabezadoPagina, Metrica, Tarjeta, Vacio } from '../_ui/ui.tsx';
import { AccionesCartera, TablaCartera } from './Cartera.tsx';
import { ChipEstado } from './ChipEstado.tsx';
import { TableroAnio } from './Tablero.tsx';

export default async function Pagos({ searchParams }: { searchParams: Promise<{ mes?: string; vista?: string }> }) {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'pagos:ver')) notFound();
  if (u.rol === 'ACUDIENTE') return <EstadoCuenta />;

  const cfg = await leerConfig(u);
  const anio = cfg.anioLectivo;
  const { mes: m, vista } = await searchParams;
  const primero = await cartera(u, anio, 0);
  if (!primero.reglas) {
    return (
      <>
        <EncabezadoPagina titulo="Pagos" />
        <Vacio>Primero configura los pagos: día límite, valores, recargo y descuentos.</Vacio>
        <div className="mt-4 text-center"><BotonEnlace href="/configuracion#pagos">Ir a Configuración → Pagos</BotonEnlace></div>
      </>
    );
  }
  const meses = [0, ...mesesCobrables(primero.reglas)];
  const vistas = (
    <div data-tour="pag-vistas" role="tablist" aria-label="Vista" className="mb-4 inline-flex rounded-xl bg-carbon-100 p-1">
      {([['mes', 'Por mes'], ['anio', 'Año completo']] as const).map(([v, t]) => (
        <Link key={v} role="tab" aria-selected={(vista === 'anio') === (v === 'anio')} href={v === 'anio' ? '/pagos?vista=anio' : '/pagos'}
          className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${(vista === 'anio') === (v === 'anio') ? 'bg-white text-carbon-950 shadow-sm' : 'text-carbon-600 hover:text-carbon-900'}`}>
          {t}
        </Link>
      ))}
    </div>
  );
  if (vista === 'anio') {
    const t = await tableroAnio(u, anio);
    return (
      <>
        <EncabezadoPagina
          titulo="Pagos y cartera"
          subtitulo={`Todo el ${anio} de un vistazo. Toca una casilla para marcarla como pagada o ver su recibo.`}
          acciones={<AccionesCartera anio={anio} sinCobros={primero.resumen!.cobrosGenerados === 0} mes={0} />}
        />
        {vistas}
        {primero.resumen!.cobrosGenerados === 0 ? (
          <Vacio>Aún no hay cobros del {anio}. Usa «Generar cobros del año» para crearlos con la configuración actual.</Vacio>
        ) : (
          <TableroAnio filas={t.filas} meses={t.meses} hoy={t.hoy} anio={anio} />
        )}
      </>
    );
  }
  const mesActual = Number(primero.hoy.slice(5, 7));
  const porDefecto = meses.includes(mesActual) ? mesActual : meses.filter((x) => x > 0 && x <= mesActual).at(-1) ?? meses[0];
  const mes = m !== undefined && meses.includes(Number(m)) ? Number(m) : porDefecto;
  const d = mes === 0 ? primero : await cartera(u, anio, mes);
  const r = d.resumen!;
  const etiqueta = mes === 0 ? `Matrícula ${anio}` : `${MESES[mes - 1][0].toUpperCase()}${MESES[mes - 1].slice(1)} ${anio}`;

  return (
    <>
      <EncabezadoPagina
        titulo="Pagos y cartera"
        subtitulo={`Se paga hasta el día ${d.reglas!.diaLimite} de cada mes. La mora no bloquea boletines ni el acceso.`}
        acciones={<AccionesCartera anio={anio} sinCobros={r.cobrosGenerados === 0} mes={mes} />}
      />
      {vistas}
      <nav data-tour="pag-meses" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Meses">
        {meses.map((x) => (
          <Link
            key={x}
            href={`/pagos?mes=${x}`}
            aria-current={x === mes ? 'page' : undefined}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition ${x === mes ? 'bg-carbon-900 text-white ring-carbon-900' : 'bg-white text-carbon-700 ring-carbon-200 hover:ring-carbon-400'}`}
          >
            {x === 0 ? 'Matrícula' : MESES[x - 1].slice(0, 3).replace(/^./, (c) => c.toUpperCase())}
          </Link>
        ))}
      </nav>
      <div data-tour="pag-metricas" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Metrica etiqueta={`Recaudado · ${etiqueta}`} valor={pesos(r.recaudadoMes)} acento="laurel" />
        <Metrica etiqueta="Por cobrar del mes" valor={pesos(r.porCobrarMes)} acento="dorado" />
        <Metrica etiqueta="Al día" valor={`${r.alDia} / ${r.total}`} detalle={r.total ? `${Math.round((r.alDia / r.total) * 100)} % de las familias` : undefined} acento="carbon" />
        <Metrica etiqueta={`Cartera vencida ${anio}`} valor={pesos(r.vencidoAnio)} detalle={`Recaudado en el año: ${pesos(r.recaudadoAnio)}`} acento="marca" />
      </div>
      {r.cobrosGenerados === 0 ? (
        <div className="mt-6"><Vacio>Aún no hay cobros del {anio}. Usa «Generar cobros del año» para crearlos con la configuración actual.</Vacio></div>
      ) : (
        <TablaCartera filas={d.filas} hoy={d.hoy} etiqueta={etiqueta} />
      )}
    </>
  );
}

/* ═════════════ Acudiente: estado de cuenta ═════════════ */

async function EstadoCuenta() {
  const u = (await usuarioDeHeaders(await headers()))!;
  const d = await estadoDeCuenta(u);
  const r = d.reglas;
  return (
    <div className="mx-auto max-w-3xl">
      <EncabezadoPagina titulo="Pagos" subtitulo="Estado de cuenta de tus estudiantes." />
      {!r ? <Vacio>El colegio aún no ha configurado los pagos.</Vacio> : (
        <Tarjeta className="mb-6 p-4 text-sm text-carbon-800 sm:p-5" tour="pag-reglas">
          <p>📅 La mensualidad se paga hasta el <b>día {r.diaLimite}</b> de cada mes.</p>
          {r.descuentoProntoPago > 0 ? <p className="mt-1">✨ Si pagas hasta el día {r.diaProntoPago}, tienes {r.descuentoProntoPago} % de descuento.</p> : null}
          {r.recargoTipo !== 'NINGUNO' ? <p className="mt-1">⚠ Después del día {r.diaLimite} se suma un recargo de {r.recargoTipo === 'FIJO' ? pesos(r.recargoValor) : `${r.recargoValor} %`}.</p> : null}
          <p className="mt-1 text-carbon-600">Paga en la secretaría del colegio o por transferencia; el recibo te llega aquí.</p>
        </Tarjeta>
      )}
      <div className="space-y-6">
        {d.hijos.map((h, i) => (
          <Tarjeta key={h.id} className="overflow-hidden" tour={i === 0 ? 'pag-hijo' : undefined}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-carbon-100 px-4 py-4 sm:px-5">
              <div>
                <p className="text-lg font-bold text-carbon-950">{h.nombre}</p>
                <p className="text-sm text-carbon-600">{h.curso} · <code className="text-xs">{h.codigo}</code></p>
              </div>
              {h.vencido > 0 ? (
                <span className="rounded-xl bg-marca-50 px-3 py-2 text-right ring-1 ring-marca-200">
                  <span className="block text-[10px] font-semibold tracking-wider text-marca-700 uppercase">Vencido</span>
                  <span className="text-lg font-bold text-marca-700">{pesos(h.vencido)}</span>
                </span>
              ) : (
                <span className="rounded-xl bg-laurel-50 px-3 py-2 text-sm font-bold text-laurel-800 ring-1 ring-laurel-200">✓ Al día</span>
              )}
            </div>
            {h.proximo ? (
              <p className="border-b border-carbon-100 bg-dorado-50 px-4 py-2.5 text-sm text-carbon-800 sm:px-5">
                Próximo pago: <b>{h.proximo.descripcion}</b> · {pesos(h.proximo.saldo)} hasta el {new Date(`${h.proximo.fechaLimite}T12:00:00Z`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' })}
              </p>
            ) : null}
            <ul className="divide-y divide-carbon-100">
              {h.cobros.map((c) => (
                <li key={c.id} className="px-4 py-3 sm:px-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-carbon-900">{c.descripcion}</p>
                      <p className="text-xs text-carbon-600">
                        Vence {new Date(`${c.fechaLimite}T12:00:00Z`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'America/Bogota' })}
                        {c.motivoDescuento ? ` · ${c.motivoDescuento}` : ''}
                        {c.detalle.prontoPago ? ' · pronto pago' : ''}
                        {c.detalle.recargo ? ` · recargo ${pesos(c.detalle.recargo)}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <ChipEstado estado={c.estado} />
                      <span className="text-sm font-bold text-carbon-900 tabular-nums">{c.estado === 'PAGADO' ? pesos(c.pagado) : pesos(c.saldo)}</span>
                    </div>
                  </div>
                  {c.pagos.filter((p) => !p.anulado).length ? (
                    <p className="mt-1 text-xs">
                      {c.pagos.filter((p) => !p.anulado).map((p) => (
                        <Link key={p.id} href={`/recibo/${p.id}`} className="mr-3 font-semibold text-marca-700 hover:underline">Recibo N.º {p.recibo}</Link>
                      ))}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </Tarjeta>
        ))}
      </div>
    </div>
  );
}
