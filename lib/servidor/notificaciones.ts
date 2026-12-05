import type { Usuario } from '../permisos.ts';
import { conUsuario, type Tx } from './db.ts';

/**
 * Notificaciones dentro de la app. RLS: cada usuario solo ve y marca las suyas;
 * solo directivos y docentes las crean (al registrar asistencia, notas, observaciones o comunicados).
 * Los enlaces son siempre rutas internas (la base rechaza enlaces externos).
 */
export type TipoNotificacion = 'ASISTENCIA' | 'NOTA' | 'OBSERVACION' | 'COMUNICADO' | 'BOLETIN' | 'PAGO' | 'TAREA';

export interface Aviso {
  tipo: TipoNotificacion;
  titulo: string;
  cuerpo: string;
  enlace?: string;
}

/** Quién debe enterarse de algo sobre cada estudiante: sus acudientes y su propia cuenta. */
export async function familiasDe(tx: Tx, estudianteIds: string[]): Promise<Map<string, string[]>> {
  const vinculos = await tx.acudienteEstudiante.findMany({
    where: { estudianteId: { in: estudianteIds }, acudiente: { activo: true } },
    select: { estudianteId: true, acudienteId: true },
  });
  const cuentas = await tx.estudiante.findMany({ where: { id: { in: estudianteIds }, usuarioId: { not: null } }, select: { id: true, usuarioId: true } });
  const m = new Map<string, string[]>(estudianteIds.map((id) => [id, []]));
  for (const v of vinculos) m.get(v.estudianteId)?.push(v.acudienteId);
  for (const c of cuentas) if (c.usuarioId) m.get(c.id)?.push(c.usuarioId);
  return m;
}

export async function avisar(tx: Tx, destinatarios: Iterable<string>, a: Aviso) {
  const ids = [...new Set(destinatarios)];
  if (ids.length === 0) return 0;
  await tx.notificacion.createMany({
    data: ids.map((usuarioId) => ({ usuarioId, tipo: a.tipo, titulo: a.titulo.slice(0, 140), cuerpo: a.cuerpo.slice(0, 400), enlace: a.enlace ?? null })),
  });
  return ids.length;
}

export const contarNoLeidas = (u: Usuario) => conUsuario(u.id, (tx) => tx.notificacion.count({ where: { usuarioId: u.id, leida: false } }));

export const listarNotificaciones = (u: Usuario) =>
  conUsuario(u.id, (tx) =>
    tx.notificacion.findMany({
      where: { usuarioId: u.id },
      orderBy: { createdAt: 'desc' },
      take: 60,
      select: { id: true, tipo: true, titulo: true, cuerpo: true, enlace: true, leida: true, createdAt: true },
    }),
  );

export const marcarLeidas = (u: Usuario, id?: string) =>
  conUsuario(u.id, async (tx) => {
    const r = await tx.notificacion.updateMany({ where: { usuarioId: u.id, leida: false, ...(id ? { id } : {}) }, data: { leida: true } });
    return { marcadas: r.count };
  });
