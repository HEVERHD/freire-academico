import Link from 'next/link';
import { formatearNota, type Escala, type Nivel } from '@/lib/calculos.ts';
import { nombreNivel, tonoNota } from '@/lib/formato.ts';

/* Piezas visuales compartidas (componentes de servidor). */

export function Tarjeta({ className = '', tour, children }: { className?: string; tour?: string; children: React.ReactNode }) {
  return <section data-tour={tour} className={`rounded-2xl border border-carbon-200 bg-white shadow-sm ${className}`}>{children}</section>;
}

export function EncabezadoPagina({ titulo, subtitulo, acciones, volver }: { titulo: React.ReactNode; subtitulo?: React.ReactNode; acciones?: React.ReactNode; volver?: { href: string; texto: string } }) {
  return (
    <div className="mb-6">
      {volver ? (
        <Link href={volver.href} className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-carbon-600 hover:text-marca-700">
          ← {volver.texto}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-carbon-950">{titulo}</h1>
          {subtitulo ? <p className="mt-1 text-sm text-carbon-600">{subtitulo}</p> : null}
        </div>
        {acciones ? <div className="flex flex-wrap gap-2">{acciones}</div> : null}
      </div>
    </div>
  );
}

export function Metrica({ etiqueta, valor, detalle, acento = 'carbon' }: { etiqueta: string; valor: React.ReactNode; detalle?: React.ReactNode; acento?: 'marca' | 'dorado' | 'laurel' | 'carbon' }) {
  const barra = { marca: 'bg-marca-600', dorado: 'bg-dorado-300', laurel: 'bg-laurel-600', carbon: 'bg-carbon-900' }[acento];
  return (
    <Tarjeta className="relative overflow-hidden p-4 sm:p-5">
      <div className={`absolute inset-y-0 left-0 w-1 ${barra}`} />
      <p className="text-[11px] font-semibold tracking-wider text-carbon-600 uppercase sm:text-xs">{etiqueta}</p>
      <p className="mt-2 text-xl font-bold tracking-tight break-words text-carbon-950 tabular-nums sm:text-3xl">{valor}</p>
      {detalle ? <p className="mt-1 text-sm text-carbon-600">{detalle}</p> : null}
    </Tarjeta>
  );
}

/** Nota compacta: chip blanco, punto del color del nivel y número en color. Igual para todos los niveles. */
export function PastillaNota({ nota, escala, niveles, conNivel = false }: { nota: number | null; escala: Escala; niveles: readonly Nivel[]; conNivel?: boolean; grande?: boolean }) {
  const t = tonoNota(nota, escala, niveles);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm font-bold tabular-nums ${t.pastilla}`}>
      <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${t.punto}`} />
      {formatearNota(nota, escala)}
      {conNivel && nota !== null ? <span className="font-semibold text-carbon-600">{nombreNivel(nota, escala, niveles)}</span> : null}
    </span>
  );
}

/** Promedio destacado: anillo de progreso dentro de la escala, número al centro y el nivel debajo. */
export function AnilloNota({ nota, escala, niveles, tamano = 64, etiqueta }: { nota: number | null; escala: Escala; niveles: readonly Nivel[]; tamano?: number; etiqueta?: string }) {
  const t = tonoNota(nota, escala, niveles);
  const r = 15.5;
  const c = 2 * Math.PI * r;
  const avance = nota === null ? 0 : Math.min(1, Math.max(0, (nota - escala.minima) / (escala.maxima - escala.minima)));
  return (
    <div className="flex flex-col items-center gap-1">
      {etiqueta ? <span className="text-[10px] font-semibold tracking-wider text-carbon-600 uppercase">{etiqueta}</span> : null}
      <div className="relative" style={{ width: tamano, height: tamano }}>
        <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3.5" className="stroke-carbon-100" />
          <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3.5" strokeLinecap="round" className={t.trazo} strokeDasharray={`${avance * c} ${c}`} />
        </svg>
        <span className={`absolute inset-0 grid place-items-center font-bold tabular-nums ${t.texto}`} style={{ fontSize: tamano * 0.28 }}>
          {formatearNota(nota, escala)}
        </span>
      </div>
      <span className={`text-xs font-semibold ${t.texto}`}>{nota === null ? 'Sin notas' : nombreNivel(nota, escala, niveles)}</span>
    </div>
  );
}

export function BotonEnlace({ href, children, variante = 'primario' }: { href: string; children: React.ReactNode; variante?: 'primario' | 'secundario' }) {
  const clases =
    variante === 'primario'
      ? 'bg-marca-600 text-white hover:bg-marca-700'
      : 'border border-carbon-300 bg-white text-carbon-800 hover:bg-carbon-100';
  return (
    <Link href={href} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${clases}`}>
      {children}
    </Link>
  );
}

export function Vacio({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-carbon-300 px-4 py-8 text-center text-sm text-carbon-600">{children}</p>;
}
