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
  | 'boletines:ver'
  | 'boletines:curso'
  | 'configuracion:editar'
  | 'usuarios:gestionar';

const MATRIZ: Record<Rol, readonly Accion[]> = {
  DIRECTIVO: [
    'estudiantes:ver', 'estudiantes:crear', 'cursos:ver', 'notas:ver', 'notas:editar', 'observaciones:crear',
    'boletines:ver', 'boletines:curso', 'configuracion:editar', 'usuarios:gestionar',
  ],
  DOCENTE: ['estudiantes:ver', 'cursos:ver', 'notas:ver', 'notas:editar', 'observaciones:crear', 'boletines:ver'],
  ACUDIENTE: ['estudiantes:ver', 'cursos:ver', 'notas:ver', 'boletines:ver'],
  ESTUDIANTE: ['estudiantes:ver', 'cursos:ver', 'notas:ver', 'boletines:ver'],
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
