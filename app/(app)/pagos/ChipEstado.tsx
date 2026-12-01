import type { EstadoCobro } from '@/lib/pagos.ts';

const ESTILO: Record<EstadoCobro, { texto: string; clase: string }> = {
  PAGADO: { texto: 'Pagado', clase: 'bg-laurel-50 text-laurel-800 ring-laurel-200' },
  ABONADO: { texto: 'Abonado', clase: 'bg-dorado-50 text-dorado-800 ring-dorado-200' },
  PENDIENTE: { texto: 'Pendiente', clase: 'bg-carbon-100 text-carbon-800 ring-carbon-200' },
  VENCIDO: { texto: 'Vencido', clase: 'bg-marca-50 text-marca-800 ring-marca-200' },
};

export function ChipEstado({ estado }: { estado: EstadoCobro }) {
  const e = ESTILO[estado];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${e.clase}`}>{e.texto}</span>;
}
