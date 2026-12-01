import { aCsv, nombreArchivo, type Celda } from '@/lib/csv.ts';
import { MESES } from '@/lib/pagos.ts';
import { puede } from '@/lib/permisos.ts';
import { problema } from '@/lib/servidor/api.ts';
import { cartera } from '@/lib/servidor/pagos.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';

/** Cartera del mes en CSV para Excel (solo directivo). */
export async function GET(req: Request) {
  const u = await usuarioDeHeaders(req.headers).catch(() => null);
  if (!u) return problema(401, 'No autenticado');
  if (!puede(u.rol, 'pagos:gestionar') || u.debeCambiarClave) return problema(403, 'Sin permiso');
  const q = new URL(req.url).searchParams;
  const anio = Number(q.get('anio'));
  const mes = Number(q.get('mes'));
  if (!Number.isInteger(anio) || anio < 2020 || anio > 2100 || !Number.isInteger(mes) || mes < 0 || mes > 12) return problema(400, 'Parámetros inválidos');
  const d = await cartera(u, anio, mes);
  const etiqueta = mes === 0 ? `Matrícula ${anio}` : `${MESES[mes - 1]} ${anio}`;
  const filas: Celda[][] = [
    [`Cartera · ${etiqueta}`],
    [],
    ['Código', 'Estudiante', 'Curso', 'Acudiente', 'Estado', 'Valor', 'Descuento', 'Recargo', 'Pagado', 'Saldo', 'Recibos', 'Deuda de otros meses'],
  ];
  for (const f of d.filas.filter((x) => x.cobro)) {
    const c = f.cobro!;
    filas.push([
      f.codigo, f.nombre, f.curso, f.acudiente, c.estado, c.detalle.base, c.detalle.descuento + c.detalle.prontoPago, c.detalle.recargo,
      c.pagado, c.saldo, c.pagos.filter((p) => !p.anulado).map((p) => p.recibo).join(' '), f.deudaAnio,
    ]);
  }
  return new Response(aCsv(filas, 0), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${nombreArchivo(['cartera', etiqueta])}"`,
      'Cache-Control': 'no-store',
    },
  });
}
