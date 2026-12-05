'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import * as esq from '@/lib/esquemas.ts';
import type { Accion } from '@/lib/permisos.ts';
import * as acad from '@/lib/servidor/academico.ts';
import * as asis from '@/lib/servidor/asistencia.ts';
import * as comu from '@/lib/servidor/comunicados.ts';
import * as notif from '@/lib/servidor/notificaciones.ts';
import * as pagos from '@/lib/servidor/pagos.ts';
import * as tareas from '@/lib/servidor/tareas.ts';
import { auth } from '@/lib/servidor/auth.ts';
import * as cuentas from '@/lib/servidor/usuarios.ts';
import * as imp from '@/lib/servidor/importar.ts';
import { ejecutar, type DepsAccion } from '@/lib/servidor/acciones-core.ts';
import { crearLimitador } from '@/lib/servidor/api.ts';
import { crearEstudiante } from '@/lib/servidor/repositorio.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';

/**
 * Acciones del servidor. Cada una pasa por ejecutar(): sesión, límite, permiso por acción y esquema Zod.
 * El permiso por objeto (qué curso/materia/estudiante) lo revisa academico.ts y lo vuelve a exigir el RLS.
 * Next.js además rechaza server actions cuyo Origin no coincide con el host (CSRF).
 */
const limite = crearLimitador(300, 60_000);
const deps: DepsAccion = {
  usuario: async () => usuarioDeHeaders(await headers()),
  limite,
  // Solo el nombre de la acción y el tipo de error: sin datos personales ni valores.
  registrar: (accion, e) => console.error(`[accion:${accion}]`, e instanceof Error ? e.name : 'error'),
};

const correr = async <S extends z.ZodType, T>(accion: Accion, esquema: S, entrada: unknown, fn: Parameters<typeof ejecutar<S, T>>[4]) => {
  const r = await ejecutar(deps, accion, esquema, entrada, fn);
  if (r.ok) revalidatePath('/', 'layout');
  return r;
};

/* Notas y actividades */
export const accionGuardarNota = async (entrada: unknown) => correr('notas:editar', esq.NotaSchema, entrada, acad.guardarNota);
export const accionCrearActividad = async (entrada: unknown) => correr('notas:editar', esq.ActividadSchema, entrada, acad.crearActividad);
export const accionEditarActividad = async (entrada: unknown) => correr('notas:editar', esq.ActividadEdicionSchema, entrada, acad.editarActividad);
export const accionBorrarActividad = async (entrada: unknown) =>
  correr('notas:editar', esq.IdObjetoSchema, entrada, (u, d) => acad.borrarActividad(u, d.id));
export const accionCrearObservacion = async (entrada: unknown) => correr('observaciones:crear', esq.ObservacionSchema, entrada, acad.crearObservacion);

/* Configuración (solo directivo) */
export const accionGuardarColegio = async (entrada: unknown) => correr('configuracion:editar', esq.ColegioSchema, entrada, acad.guardarColegio);
export const accionGuardarPeriodos = async (entrada: unknown) => correr('configuracion:editar', esq.PeriodosSchema, entrada, acad.guardarPeriodos);
export const accionCierrePeriodo = async (entrada: unknown) =>
  correr('configuracion:editar', esq.CierrePeriodoSchema, entrada, (u, d) => acad.cambiarCierrePeriodo(u, d.id, d.cerrado));
export const accionGuardarNiveles = async (entrada: unknown) => correr('configuracion:editar', esq.NivelesSchema, entrada, acad.guardarNiveles);
export const accionCrearMateria = async (entrada: unknown) => correr('configuracion:editar', esq.MateriaSchema, entrada, acad.crearMateria);
export const accionMateriaActiva = async (entrada: unknown) =>
  correr('configuracion:editar', esq.MateriaActivaSchema, entrada, (u, d) => acad.cambiarMateriaActiva(u, d.id, d.activa));
export const accionCrearCurso = async (entrada: unknown) => correr('configuracion:editar', esq.CursoSchema, entrada, acad.crearCurso);
export const accionAsignar = async (entrada: unknown) => correr('configuracion:editar', esq.AsignacionSchema, entrada, acad.asignarDocente);
export const accionQuitarAsignacion = async (entrada: unknown) => correr('configuracion:editar', esq.AsignacionSchema, entrada, acad.quitarAsignacion);

/* Asistencia */
export const accionGuardarAsistencia = async (entrada: unknown) => correr('asistencia:tomar', esq.AsistenciaSchema, entrada, asis.guardarAsistencia);

/* Usuarios y vínculos (solo directivo). La contraseña temporal se devuelve una sola vez para entregarla. */
export const accionCrearUsuario = async (entrada: unknown) => correr('usuarios:gestionar', esq.UsuarioNuevoSchema, entrada, cuentas.crearUsuario);
export const accionRestablecerClave = async (entrada: unknown) =>
  correr('usuarios:gestionar', esq.UsuarioIdSchema, entrada, (u, d) => cuentas.restablecerClave(u, d.id));
export const accionUsuarioActivo = async (entrada: unknown) =>
  correr('usuarios:gestionar', esq.UsuarioActivoSchema, entrada, (u, d) => cuentas.cambiarActivo(u, d.id, d.activo));
export const accionVincular = async (entrada: unknown) => correr('usuarios:gestionar', esq.VinculoSchema, entrada, cuentas.vincularAcudiente);
export const accionDesvincular = async (entrada: unknown) => correr('usuarios:gestionar', esq.DesvinculoSchema, entrada, cuentas.desvincularAcudiente);
export const accionCuentaEstudiante = async (entrada: unknown) => correr('usuarios:gestionar', esq.CuentaEstudianteSchema, entrada, cuentas.vincularCuentaEstudiante);
/** Importa estudiantes (y acudientes) en una sola transacción. Las contraseñas temporales se devuelven una vez. */
export const accionImportarEstudiantes = async (entrada: unknown) => correr('usuarios:gestionar', esq.ImportacionSchema, entrada, imp.importarEstudiantes);
export const accionCambiarCurso = async (entrada: unknown) => correr('usuarios:gestionar', esq.CambioCursoSchema, entrada, cuentas.cambiarCurso);
export const accionCrearEstudiante = async (entrada: unknown) =>
  correr('estudiantes:crear', esq.EstudianteNuevoSchema, entrada, crearEstudiante);

/* Cuenta propia (cualquier rol, incluso con contraseña temporal pendiente) */
export const accionCambiarClave = async (entrada: unknown) =>
  correr('cuenta:propia', esq.CambioClaveSchema, entrada, async (u, d) => {
    const sesion = await auth().api.getSession({ headers: await headers() });
    return cuentas.cambiarClavePropia(u, d, sesion?.session.token);
  });

/* Comunicados */
export const accionPublicarComunicado = async (entrada: unknown) => correr('comunicados:publicar', esq.ComunicadoSchema, entrada, comu.publicarComunicado);
export const accionBorrarComunicado = async (entrada: unknown) =>
  correr('comunicados:publicar', esq.IdUuidSchema, entrada, (u, d) => comu.borrarComunicado(u, d.id));
export const accionConfirmarLectura = async (entrada: unknown) =>
  correr('cuenta:propia', esq.IdUuidSchema, entrada, (u, d) => comu.confirmarLectura(u, d.id));

/* Notificaciones propias */
export const accionMarcarNotificaciones = async (entrada: unknown) =>
  correr('cuenta:propia', z.object({ id: z.uuid().optional() }).strict(), entrada, (u, d) => notif.marcarLeidas(u, d.id));

/* Pagos (solo directivo) */
export const accionGuardarReglasPago = async (entrada: unknown) => correr('pagos:gestionar', esq.ReglasPagoSchema, entrada, pagos.guardarReglasPago);
export const accionGuardarTarifas = async (entrada: unknown) => correr('pagos:gestionar', esq.TarifasSchema, entrada, pagos.guardarTarifas);
export const accionGenerarCobros = async (entrada: unknown) => correr('pagos:gestionar', esq.GenerarCobrosSchema, entrada, pagos.generarCobros);
export const accionRegistrarPago = async (entrada: unknown) => correr('pagos:gestionar', esq.PagoSchema, entrada, pagos.registrarPago);
export const accionAnularPago = async (entrada: unknown) => correr('pagos:gestionar', esq.IdUuidSchema, entrada, (u, d) => pagos.anularPago(u, d.id));
export const accionEnviarRecordatorios = async (entrada: unknown) =>
  correr('pagos:gestionar', z.object({}).strict(), entrada, (u) => pagos.enviarRecordatorios(u));

/* Tareas de recuperación (la subida de archivos va por /api/tareas/:id/archivos) */
export const accionAsignarTarea = async (entrada: unknown) => correr('tareas:asignar', esq.TareaSchema, entrada, tareas.asignarTarea);
export const accionEditarTarea = async (entrada: unknown) => correr('tareas:asignar', esq.TareaEdicionSchema, entrada, tareas.editarTarea);
export const accionRevisarTarea = async (entrada: unknown) => correr('tareas:asignar', esq.RevisionSchema, entrada, tareas.revisarTarea);
export const accionEliminarTarea = async (entrada: unknown) =>
  correr('tareas:asignar', esq.IdUuidSchema, entrada, (u, d) => tareas.eliminarTarea(u, d.id));
export const accionEntregarTarea = async (entrada: unknown) => correr('tareas:entregar', esq.EntregaSchema, entrada, tareas.entregarTarea);
export const accionQuitarArchivo = async (entrada: unknown) =>
  correr('tareas:entregar', esq.IdUuidSchema, entrada, (u, d) => tareas.quitarArchivo(u, d.id));
export const accionMateriasTarea = async (entrada: unknown) =>
  ejecutar(deps, 'tareas:asignar', esq.MateriasTareaSchema, entrada, (u, d) => tareas.materiasParaTarea(u, d.cursoId ?? null));
