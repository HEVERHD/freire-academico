import { formatearNota, type Escala, type Nivel, type PeriodoPeso } from '@/lib/calculos.ts';
import { tonoNota } from '@/lib/formato.ts';

/**
 * Evolución del promedio por periodo (SVG del servidor, sin librerías).
 * Línea del promedio general + línea punteada de la nota aprobatoria. Se adapta al ancho (viewBox).
 */
export function GraficaEvolucion({
  periodos,
  valores,
  materias,
  escala,
  niveles,
}: {
  periodos: PeriodoPeso[];
  valores: Record<string, number | null>;
  materias: { materia: string; periodos: Record<string, number | null> }[];
  escala: Escala;
  niveles: Nivel[];
}) {
  const W = 600, H = 240, izq = 36, der = 16, arr = 16, aba = 34;
  const x = (i: number) => izq + (periodos.length <= 1 ? (W - izq - der) / 2 : (i * (W - izq - der)) / (periodos.length - 1));
  const y = (v: number) => arr + (1 - (v - escala.minima) / (escala.maxima - escala.minima)) * (H - arr - aba);
  const linea = (vals: (number | null)[]) =>
    vals
      .map((v, i) => (v === null ? null : `${x(i)},${y(v)}`))
      .filter(Boolean)
      .join(' ');
  const generales = periodos.map((p) => valores[p.id] ?? null);
  const marcas = Array.from({ length: 5 }, (_, i) => escala.minima + ((escala.maxima - escala.minima) * i) / 4);
  const conDatos = generales.filter((v) => v !== null).length;

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Promedio por periodo: ${periodos.map((p, i) => `${p.nombre} ${formatearNota(generales[i], escala)}`).join(', ')}`}>
        {marcas.map((m) => (
          <g key={m}>
            <line x1={izq} x2={W - der} y1={y(m)} y2={y(m)} className="stroke-carbon-100" strokeWidth="1" />
            <text x={izq - 8} y={y(m) + 4} textAnchor="end" className="fill-carbon-500 text-[11px]">{formatearNota(m, { decimales: escala.decimales })}</text>
          </g>
        ))}
        <line x1={izq} x2={W - der} y1={y(escala.aprobatoria)} y2={y(escala.aprobatoria)} className="stroke-marca-400" strokeWidth="1.5" strokeDasharray="5 5" />
        <text x={W - der} y={y(escala.aprobatoria) - 6} textAnchor="end" className="fill-marca-700 text-[11px] font-semibold">Aprueba {formatearNota(escala.aprobatoria, escala)}</text>

        {materias.map((m) => (
          <polyline key={m.materia} points={linea(periodos.map((p) => m.periodos[p.id] ?? null))} fill="none" className="stroke-carbon-200" strokeWidth="1.5">
            <title>{m.materia}</title>
          </polyline>
        ))}
        {conDatos > 1 ? <polyline points={linea(generales)} fill="none" className="stroke-carbon-900" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {generales.map((v, i) =>
          v === null ? null : (
            <g key={periodos[i].id}>
              <circle cx={x(i)} cy={y(v)} r="7" className={`${tonoNota(v, escala, niveles).trazo} fill-white`} strokeWidth="3.5" />
              <text x={x(i)} y={y(v) - 14} textAnchor="middle" className="fill-carbon-950 text-[13px] font-bold">{formatearNota(v, escala)}</text>
            </g>
          ),
        )}
        {periodos.map((p, i) => (
          <text key={p.id} x={x(i)} y={H - 10} textAnchor="middle" className="fill-carbon-600 text-[12px] font-semibold">{p.nombre.replace('Periodo', 'P')}</text>
        ))}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-carbon-600">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5 bg-carbon-900" /> Promedio general</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5 bg-carbon-200" /> Cada materia</span>
      </figcaption>
    </figure>
  );
}
