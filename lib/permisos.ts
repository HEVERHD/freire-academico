/**
 * Qué puede hacer cada rol (nivel acción). El nivel objeto (QUÉ estudiante, QUÉ curso/materia) lo deciden
 * el repositorio (filtro por relación) y, debajo, el RLS de Postgres: dos capas.
 */
export const ROLES = ['DIRECTIVO', 'DOCENTE', 'ACUDIENTE', 'ESTUDIANTE'] as const;
export type Rol = (typeof ROLES)[number];

export type Accion =
  | 'estudiantes:ver'
  | 'estudiantes:crear'
  | 'cursos:ver'
  | 'notas:ver'
  | 'notas:editar'
  | 'observaciones:crear'
  | 'asistencia:tomar'
  | 'boletines:ver'
  | 'boletines:curso'
  | 'exportar'
  | 'configuracion:editar'
  | 'usuarios:gestionar'
  | 'comunicados:publicar'
  | 'pagos:gestionar'
  | 'pagos:ver'
  | 'tareas:ver'
  | 'tareas:asignar'
  | 'tareas:entregar'
  | 'cuenta:propia';

const TODOS: readonly Accion[] = ['estudiantes:ver', 'cursos:ver', 'notas:ver', 'boletines:ver', 'tareas:ver', 'cuenta:propia'];

const MATRIZ: Record<Rol, readonly Accion[]> = {
  DIRECTIVO: [
    ...TODOS, 'estudiantes:crear', 'notas:editar', 'observaciones:crear', 'asistencia:tomar',
    'boletines:curso', 'exportar', 'configuracion:editar', 'usuarios:gestionar', 'comunicados:publicar',
    'pagos:gestionar', 'pagos:ver', 'tareas:asignar',
  ],
  DOCENTE: [...TODOS, 'notas:editar', 'observaciones:crear', 'asistencia:tomar', 'exportar', 'comunicados:publicar', 'tareas:asignar'],
  ACUDIENTE: [...TODOS, 'pagos:ver', 'tareas:entregar'],
  ESTUDIANTE: [...TODOS, 'tareas:entregar'],
};

export const puede = (rol: Rol, accion: Accion): boolean => MATRIZ[rol].includes(accion);

export const NOMBRE_ROL: Record<Rol, string> = {
  DIRECTIVO: 'Directivo',
  DOCENTE: 'Docente',
  ACUDIENTE: 'Acudiente',
  ESTUDIANTE: 'Estudiante',
};

export const DESCRIPCION_ROL: Record<Rol, string> = {
  DIRECTIVO: 'Dirección o coordinación: ve y administra todo.',
  DOCENTE: 'Profesor: califica y toma asistencia en lo que tiene asignado.',
  ACUDIENTE: 'Madre, padre o responsable: ve a sus estudiantes.',
  ESTUDIANTE: 'Ve sus propias notas.',
};

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  /** Cuenta con contraseña temporal: debe cambiarla antes de usar la app. */
  debeCambiarClave?: boolean;
}
