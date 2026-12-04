import crypto from 'node:crypto';
import type { z } from 'zod';
import { normalizarCorreo } from '../correo.ts';
import type {
  CambioClaveSchema,
  CambioCursoSchema,
  CuentaEstudianteSchema,
  DesvinculoSchema,
  UsuarioNuevoSchema,
  VinculoSchema,
} from '../esquemas.ts';
import type { Rol, Usuario } from '../permisos.ts';
import { ErrorUsuario } from './acciones-core.ts';
import { hashClave, verificarClave } from './clave.ts';
import { conUsuario, db } from './db.ts';

/**
 * Gestión de cuentas (solo directivo, lo exige la acción) y cambio de contraseña propio.
 * Las contraseñas temporales se devuelven UNA sola vez al directivo para entregarlas; nunca se registran.
 * Al restablecer o desactivar una cuenta se cierran todas sus sesiones.
 */

/** Contraseña temporal legible (sin 0/O, 1/l): "Freire-7KQ4-M9TX". */
export function claveTemporal(): string {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bloque = () => Array.from(crypto.randomBytes(4), (b) => alfabeto[b % alfabeto.length]).join('');
  return `Freire-${bloque()}-${bloque()}`;
}

export const listarUsuarios = (u: Usuario) =>
  conUsuario(u.id, async (tx) => {
    const usuarios = await tx.user.findMany({
      orderBy: [{ rol: 'asc' }, { name: 'asc' }],
      select: {
        id: true, name: true, email: true, rol: true, activo: true, debeCambiarClave: true,
        acudidos: { select: { parentesco: true, estudiante: { select: { id: true, nombres: true, apellidos: true, curso: { select: { nombre: true } } } } } },
        estudiante: { select: { id: true, nombres: true, apellidos: true } },
        asignaciones: { select: { curso: { select: { nombre: true } }, materia: { select: { nombre: true } } } },
      },
    });
    const estudiantes = await tx.estudiante.findMany({
      where: { activo: true },
      orderBy: [{ apellidos: 'asc' }, { nombres: 'asc' }],
      select: { id: true, nombres: true, apellidos: true, codigo: true, cursoId: true, usuarioId: true, curso: { select: { nombre: true } }, _count: { select: { acudientes: true } } },
    });
    const cfg = await tx.configuracion.findUnique({ where: { id: 1 }, select: { anioLectivo: true } });
    const cursos = await tx.curso.findMany({ where: { anio: cfg?.anioLectivo }, orderBy: [{ grado: 'asc' }, { nombre: 'asc' }], select: { id: true, nombre: true, grado: true } });
    return {
      usuarios: usuarios.map((x) => ({
        id: x.id, nombre: x.name, email: x.email, rol: x.rol as Rol, activo: x.activo, debeCambiarClave: x.debeCambiarClave,
        acudidos: x.acudidos.map((a) => ({ id: a.estudiante.id, nombre: `${a.estudiante.nombres} ${a.estudiante.apellidos}`, curso: a.estudiante.curso?.nombre ?? null, parentesco: a.parentesco })),
        estudiante: x.estudiante ? { id: x.estudiante.id, nombre: `${x.estudiante.nombres} ${x.estudiante.apellidos}` } : null,
        asignaciones: x.asignaciones.map((a) => `${a.materia.nombre} · ${a.curso.nombre}`),
      })),
      estudiantes: estudiantes.map((e) => ({
        id: e.id, nombre: `${e.apellidos}, ${e.nombres}`, codigo: e.codigo, cursoId: e.cursoId, curso: e.curso?.nombre ?? null, usuarioId: e.usuarioId, acudientes: e._count.acudientes,
      })),
      cursos,
    };
  });

export const crearUsuario = (u: Usuario, d: z.infer<typeof UsuarioNuevoSchema>) =>
  conUsuario(u.id, async (tx) => {
    const email = normalizarCorreo(d.email);
    if (!email) throw new ErrorUsuario('Correo inválido.');
    if (await tx.user.findUnique({ where: { email }, select: { id: true } })) throw new ErrorUsuario('Ya existe una cuenta con ese correo.', 409);
    const clave = claveTemporal();
    const id = crypto.randomUUID();
    await tx.user.create({ data: { id, email, name: d.nombre, rol: d.rol, emailVerified: false, debeCambiarClave: true } });
    await tx.account.create({ data: { id: crypto.randomUUID(), accountId: id, providerId: 'credential', userId: id, password: await hashClave(clave) } });
    return { id, email, claveTemporal: clave };
  });

export const restablecerClave = (u: Usuario, id: string) =>
  conUsuario(u.id, async (tx) => {
    if (id === u.id) throw new ErrorUsuario('Para tu propia cuenta usa "Cambiar contraseña".');
    const cuenta = await tx.account.findFirst({ where: { userId: id, providerId: 'credential' }, select: { id: true } });
    if (!cuenta) throw new ErrorUsuario('Cuenta no encontrada.', 404);
    const clave = claveTemporal();
    await tx.account.update({ where: { id: cuenta.id }, data: { password: await hashClave(clave) } });
    await tx.user.update({ where: { id }, data: { debeCambiarClave: true } });
    await tx.session.deleteMany({ where: { userId: id } });
    return { claveTemporal: clave };
  });

export const cambiarActivo = (u: Usuario, id: string, activo: boolean) =>
  conUsuario(u.id, async (tx) => {
    if (id === u.id) throw new ErrorUsuario('No puedes desactivar tu propia cuenta.');
    const r = await tx.user.updateMany({ where: { id }, data: { activo } });
    if (r.count === 0) throw new ErrorUsuario('Cuenta no encontrada.', 404);
    if (!activo) await tx.session.deleteMany({ where: { userId: id } });
    return { activo };
  });

export const vincularAcudiente = (u: Usuario, d: z.infer<typeof VinculoSchema>) =>
  conUsuario(u.id, async (tx) => {
    const acudiente = await tx.user.findFirst({ where: { id: d.acudienteId, rol: 'ACUDIENTE' }, select: { id: true } });
    if (!acudiente) throw new ErrorUsuario('El acudiente no existe.', 404);
    if (!(await tx.estudiante.findUnique({ where: { id: d.estudianteId }, select: { id: true } }))) throw new ErrorUsuario('El estudiante no existe.', 404);
    await tx.acudienteEstudiante.upsert({
      where: { acudienteId_estudianteId: { acudienteId: d.acudienteId, estudianteId: d.estudianteId } },
      create: d,
      update: { parentesco: d.parentesco },
    });
    return { ok: true };
  });

export const desvincularAcudiente = (u: Usuario, d: z.infer<typeof DesvinculoSchema>) =>
  conUsuario(u.id, async (tx) => {
    const r = await tx.acudienteEstudiante.deleteMany({ where: d });
    if (r.count === 0) throw new ErrorUsuario('Vínculo no encontrado.', 404);
    return { ok: true };
  });

export const vincularCuentaEstudiante = (u: Usuario, d: z.infer<typeof CuentaEstudianteSchema>) =>
  conUsuario(u.id, async (tx) => {
    if (d.usuarioId) {
      const cuenta = await tx.user.findFirst({ where: { id: d.usuarioId, rol: 'ESTUDIANTE' }, select: { id: true, estudiante: { select: { id: true } } } });
      if (!cuenta) throw new ErrorUsuario('La cuenta no existe o no es de estudiante.', 404);
      if (cuenta.estudiante && cuenta.estudiante.id !== d.estudianteId) throw new ErrorUsuario('Esa cuenta ya está vinculada a otro estudiante.', 409);
    }
    const r = await tx.estudiante.updateMany({ where: { id: d.estudianteId }, data: { usuarioId: d.usuarioId } });
    if (r.count === 0) throw new ErrorUsuario('Estudiante no encontrado.', 404);
    return { ok: true };
  });

export const cambiarCurso = (u: Usuario, d: z.infer<typeof CambioCursoSchema>) =>
  conUsuario(u.id, async (tx) => {
    if (d.cursoId && !(await tx.curso.findUnique({ where: { id: d.cursoId }, select: { id: true } }))) throw new ErrorUsuario('El curso no existe.', 404);
    const r = await tx.estudiante.updateMany({ where: { id: d.estudianteId }, data: { cursoId: d.cursoId } });
    if (r.count === 0) throw new ErrorUsuario('Estudiante no encontrado.', 404);
    return { ok: true };
  });

/** Cambio de contraseña propio (cualquier rol). Verifica la actual y cierra las demás sesiones. */
export async function cambiarClavePropia(u: Usuario, d: z.infer<typeof CambioClaveSchema>, sesionActual?: string) {
  const cuenta = await db().account.findFirst({ where: { userId: u.id, providerId: 'credential' }, select: { id: true, password: true } });
  if (!cuenta?.password || !(await verificarClave(cuenta.password, d.actual))) throw new ErrorUsuario('La contraseña actual no es correcta.');
  const local = u.email.split('@')[0].toLowerCase();
  if (local.length >= 4 && d.nueva.toLowerCase().includes(local)) throw new ErrorUsuario('La contraseña no puede contener tu correo.');
  await db().$transaction([
    db().account.update({ where: { id: cuenta.id }, data: { password: await hashClave(d.nueva) } }),
    db().user.update({ where: { id: u.id }, data: { debeCambiarClave: false } }),
    db().session.deleteMany({ where: { userId: u.id, ...(sesionActual ? { NOT: { token: sesionActual } } : {}) } }),
  ]);
  return { ok: true };
}
