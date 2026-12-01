import { z } from 'zod';

const nombre = z.string().trim().min(2, 'Mínimo 2 caracteres').max(80, 'Máximo 80 caracteres');

/** Alta de estudiante. El código lo genera el servidor; el cliente no lo envía. */
export const EstudianteNuevoSchema = z
  .object({
    nombres: nombre,
    apellidos: nombre,
    cursoId: z.uuid('Curso inválido').optional(),
  })
  .strict();
export type EstudianteNuevo = z.infer<typeof EstudianteNuevoSchema>;

export const IdSchema = z.uuid();
