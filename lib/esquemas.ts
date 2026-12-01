import { z } from 'zod';

const nombre = z.string().trim().min(2, 'Mínimo 2 caracteres').max(80, 'Máximo 80 caracteres');
const texto = (max: number) => z.string().trim().min(1, 'Obligatorio').max(max, `Máximo ${max} caracteres`);
const numero = z.coerce.number({ error: 'Debe ser un número' }).refine(Number.isFinite, 'Debe ser un número');

export const IdSchema = z.uuid();

/** Alta de estudiante. El código lo genera el servidor; el cliente no lo envía. */
export const EstudianteNuevoSchema = z
  .object({ nombres: nombre, apellidos: nombre, cursoId: z.uuid('Curso inválido').optional() })
  .strict();
export type EstudianteNuevo = z.infer<typeof EstudianteNuevoSchema>;

/* ---------- Notas ---------- */
export const NotaSchema = z
  .object({ actividadId: z.uuid(), estudianteId: z.uuid(), valor: numero.nullable() })
  .strict();

export const ActividadSchema = z
  .object({
    cursoId: z.uuid(),
    materiaId: z.uuid(),
    periodoId: z.uuid(),
    nombre: texto(60),
    peso: numero.min(1, 'Mínimo 1 %').max(100, 'Máximo 100 %'),
    fecha: z.iso.date('Fecha inválida'),
  })
  .strict();

export const ActividadEdicionSchema = z
  .object({ id: z.uuid(), nombre: texto(60), peso: numero.min(1, 'Mínimo 1 %').max(100, 'Máximo 100 %') })
  .strict();

export const IdObjetoSchema = z.object({ id: z.uuid() }).strict();

export const ObservacionSchema = z
  .object({
    estudianteId: z.uuid(),
    tipo: z.enum(['FELICITACION', 'SEGUIMIENTO', 'COMPROMISO']),
    texto: texto(600),
    visibleAcudiente: z.boolean(),
  })
  .strict();

/* ---------- Configuración ---------- */
export const ColegioSchema = z
  .object({
    nombreColegio: texto(120),
    lema: z.string().trim().max(160).optional().default(''),
    anioLectivo: z.coerce.number().int().min(2020).max(2100),
    notaMinima: numero.min(0).max(100),
    notaMaxima: numero.min(0).max(100),
    notaAprobatoria: numero.min(0).max(100),
    decimales: z.coerce.number().int().min(0).max(2),
    prefijoCodigo: z.string().trim().regex(/^[A-Z]{2,6}$/, 'Entre 2 y 6 letras mayúsculas'),
  })
  .strict();

export const PeriodosSchema = z
  .object({
    periodos: z
      .array(z.object({ numero: z.coerce.number().int().min(1).max(12), nombre: texto(40), peso: numero.min(0).max(100) }).strict())
      .min(1)
      .max(12),
  })
  .strict();

export const CierrePeriodoSchema = z.object({ id: z.uuid(), cerrado: z.boolean() }).strict();

export const NivelesSchema = z
  .object({
    niveles: z
      .array(z.object({ nombre: texto(30), desde: numero, hasta: numero }).strict())
      .min(1)
      .max(8),
  })
  .strict();

export const MateriaSchema = z.object({ nombre: texto(60), area: z.string().trim().max(60).optional().default('') }).strict();
export const MateriaActivaSchema = z.object({ id: z.uuid(), activa: z.boolean() }).strict();

export const CursoSchema = z
  .object({ nombre: z.string().trim().min(1).max(20), grado: z.coerce.number().int().min(0).max(13) })
  .strict();

export const AsignacionSchema = z.object({ docenteId: z.string().min(1).max(64), cursoId: z.uuid(), materiaId: z.uuid() }).strict();
