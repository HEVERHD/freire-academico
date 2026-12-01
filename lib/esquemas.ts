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

/* ---------- Asistencia ---------- */
export const AsistenciaSchema = z
  .object({
    cursoId: z.uuid(),
    fecha: z.iso.date('Fecha inválida'),
    registros: z
      .array(
        z.object({
          estudianteId: z.uuid(),
          estado: z.enum(['PRESENTE', 'TARDE', 'AUSENTE', 'EXCUSA']),
          detalle: z.string().trim().max(120).optional().default(''),
        }).strict(),
      )
      .min(1)
      .max(80),
  })
  .strict();

/* ---------- Usuarios ---------- */
export const UsuarioNuevoSchema = z
  .object({
    nombre: z.string().trim().min(3, 'Mínimo 3 caracteres').max(80),
    email: z.string().trim().max(160).email('Correo inválido'),
    rol: z.enum(['DIRECTIVO', 'DOCENTE', 'ACUDIENTE', 'ESTUDIANTE']),
  })
  .strict();

export const UsuarioIdSchema = z.object({ id: z.string().min(1).max(64) }).strict();
export const UsuarioActivoSchema = z.object({ id: z.string().min(1).max(64), activo: z.boolean() }).strict();

export const VinculoSchema = z
  .object({ acudienteId: z.string().min(1).max(64), estudianteId: z.uuid(), parentesco: z.string().trim().min(2).max(30) })
  .strict();
export const DesvinculoSchema = z.object({ acudienteId: z.string().min(1).max(64), estudianteId: z.uuid() }).strict();

export const CuentaEstudianteSchema = z
  .object({ estudianteId: z.uuid(), usuarioId: z.string().min(1).max(64).nullable() })
  .strict();

export const CambioCursoSchema = z.object({ estudianteId: z.uuid(), cursoId: z.uuid().nullable() }).strict();

export const CambioClaveSchema = z
  .object({
    actual: z.string().min(1, 'Escribe tu contraseña actual').max(128),
    nueva: z.string().min(10, 'Mínimo 10 caracteres').max(128, 'Máximo 128 caracteres'),
    confirmacion: z.string().max(128),
  })
  .strict()
  .refine((d) => d.nueva === d.confirmacion, { message: 'Las contraseñas no coinciden', path: ['confirmacion'] })
  .refine((d) => d.nueva !== d.actual, { message: 'La nueva debe ser distinta de la actual', path: ['nueva'] });

/* ---------- Comunicados y notificaciones ---------- */
export const ComunicadoSchema = z
  .object({
    titulo: z.string().trim().min(3, 'Mínimo 3 caracteres').max(120, 'Máximo 120 caracteres'),
    cuerpo: z.string().trim().min(1, 'Escribe el mensaje').max(4000, 'Máximo 4000 caracteres'),
    alcance: z.enum(['COLEGIO', 'CURSO']),
    cursoId: z.uuid().optional(),
    requiereConfirmacion: z.boolean(),
  })
  .strict()
  .refine((d) => d.alcance === 'COLEGIO' || !!d.cursoId, { message: 'Elige el curso', path: ['cursoId'] });

export const IdUuidSchema = z.object({ id: z.uuid() }).strict();
export const EntrarDemoSchema = z.object({ rol: z.enum(['DIRECTIVO', 'DOCENTE', 'ACUDIENTE', 'ESTUDIANTE']) }).strict();

/* ---------- Pagos ---------- */
const pesosZ = z.coerce.number({ error: 'Debe ser un número' }).int('Sin decimales').min(0).max(100_000_000);
export const ReglasPagoSchema = z
  .object({
    diaLimite: z.coerce.number().int().min(1).max(28),
    mesInicio: z.coerce.number().int().min(1).max(12),
    mesFin: z.coerce.number().int().min(1).max(12),
    mensualidad: pesosZ,
    matricula: pesosZ,
    mesMatricula: z.coerce.number().int().min(1).max(12),
    recargoTipo: z.enum(['NINGUNO', 'FIJO', 'PORCENTAJE']),
    recargoValor: z.coerce.number().min(0).max(100_000_000),
    descuentoHermanos: z.coerce.number().min(0).max(100),
    descuentoProntoPago: z.coerce.number().min(0).max(100),
    diaProntoPago: z.coerce.number().int().min(0).max(28),
    diasRecordatorio: z.coerce.number().int().min(0).max(15),
  })
  .strict();

export const TarifasSchema = z
  .object({ tarifas: z.array(z.object({ grado: z.coerce.number().int().min(0).max(13), mensualidad: pesosZ, matricula: pesosZ.nullable() }).strict()).max(14) })
  .strict();

export const PagoSchema = z
  .object({
    cobroId: z.uuid(),
    valor: pesosZ.refine((v) => v > 0, 'Debe ser mayor que 0'),
    fecha: z.iso.date('Fecha inválida'),
    medio: z.enum(['EFECTIVO', 'TRANSFERENCIA', 'NEQUI', 'DAVIPLATA', 'OTRO']),
    referencia: z.string().trim().max(60).optional().default(''),
  })
  .strict();

export const GenerarCobrosSchema = z.object({ anio: z.coerce.number().int().min(2020).max(2100) }).strict();
