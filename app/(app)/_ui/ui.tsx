import Link from 'next/link';
import { formatearNota, type Escala, type Nivel } from '@/lib/calculos.ts';
import { nombreNivel, tonoNota } from '@/lib/formato.ts';

/* Piezas visuales compartidas (componentes de servidor). */

export function Tarjeta({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <section className={`rounded-2xl border border-carbon-200 bg-white shadow-sm ${className}`}>{children}</section>;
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
    <Tarjeta className="relative overflow-hidden p-5">
      <div className={`absolute inset-y-0 left-0 w-1 ${barra}`} />
      <p className="text-xs font-semibold tracking-wider text-carbon-600 uppercase">{etiqueta}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight text-carbon-950 tabular-nums">{valor}</p>
      {detalle ? <p className="mt-1 text-sm text-carbon-600">{detalle}</p> : null}
    </Tarjeta>
  );
}

export function PastillaNota({ nota, escala, niveles, conNivel = false, grande = false }: { nota: number | null; escala: Escala; niveles: readonly Nivel[]; conNivel?: boolean; grande?: boolean }) {
  const t = tonoNota(nota, escala, niveles);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg font-bold tabular-nums ${t.pastilla} ${grande ? 'px-3 py-1.5 text-lg' : 'px-2 py-0.5 text-sm'}`}>
      {formatearNota(nota, escala)}
      {conNivel && nota !== null ? <span className="font-semibold opacity-80">· {nombreNivel(nota, escala, niveles)}</span> : null}
    </span>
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
