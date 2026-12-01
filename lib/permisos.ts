/**
 * Qué puede hacer cada rol (nivel acción). El nivel objeto (QUÉ estudiante) lo deciden
 * el repositorio (filtro por relación) y, debajo, el RLS de Postgres: dos capas.
 */
export const ROLES = ['DIRECTIVO', 'DOCENTE', 'ACUDIENTE', 'ESTUDIANTE'] as const;
export type Rol = (typeof ROLES)[number];

export type Accion =
  | 'estudiantes:ver'
  | 'estudiantes:crear'
  | 'cursos:ver'
  | 'configuracion:editar'
  | 'usuarios:gestionar';

const MATRIZ: Record<Rol, readonly Accion[]> = {
  DIRECTIVO: ['estudiantes:ver', 'estudiantes:crear', 'cursos:ver', 'configuracion:editar', 'usuarios:gestionar'],
  DOCENTE: ['estudiantes:ver', 'cursos:ver'],
  ACUDIENTE: ['estudiantes:ver', 'cursos:ver'],
  ESTUDIANTE: ['estudiantes:ver', 'cursos:ver'],
};

export const puede = (rol: Rol, accion: Accion): boolean => MATRIZ[rol].includes(accion);

export const NOMBRE_ROL: Record<Rol, string> = {
  DIRECTIVO: 'Directivo',
  DOCENTE: 'Docente',
  ACUDIENTE: 'Acudiente',
  ESTUDIANTE: 'Estudiante',
};

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
}
