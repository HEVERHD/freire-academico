/**
 * Datos de DEMO, 100 % FICTICIOS, para desarrollo local (nunca datos reales de estudiantes).
 *
 *   npm run db:semilla
 *
 * BORRA y vuelve a crear los datos académicos de la base local (los usuarios de prueba se conservan): configuración, periodos, niveles,
 * materias, 3 cursos, 24 estudiantes, docentes, acudientes, actividades, notas y observaciones.
 * Solo corre contra localhost y fuera de producción.
 * Todos los usuarios usan la contraseña SEMILLA_CLAVE de .env (no se imprime).
 * Usa el rol dueño; como el RLS está forzado también para él, fija al directivo como usuario.
 */
import crypto from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generated/prisma/client.ts';
import { hashClave } from '../lib/servidor/clave.ts';

process.loadEnvFile('.env');
const url = process.env.MIGRACIONES_DATABASE_URL;
const clave = process.env.SEMILLA_CLAVE;
if (!url || !clave || clave.length < 10) {
  console.error('Faltan MIGRACIONES_DATABASE_URL o SEMILLA_CLAVE (mín. 10 caracteres) en .env.');
  process.exit(1);
}
if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
  console.error('La semilla borra datos: solo se permite contra la base local.');
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const ANIO = 2026;

/* ---------- generador pseudoaleatorio con semilla fija (la demo siempre sale igual) ---------- */
let s = 20261201;
const azar = () => ((s = (s * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const entre = (a: number, b: number) => a + azar() * (b - a);
const notaDe = (base: number) => Math.min(5, Math.max(1, Math.round(entre(base - 0.7, base + 0.6) * 10) / 10));

/* ---------- borrar los datos académicos (TRUNCATE no pasa por RLS; solo lo puede hacer el dueño) ---------- */
// Los usuarios de prueba se conservan (y sus sesiones abiertas); solo se recrean si no existen.
await db.$executeRawUnsafe(`TRUNCATE "asistencia", "nota", "actividad", "observacion", "acudiente_estudiante", "docente_curso",
  "estudiante", "curso", "materia", "periodo", "nivel_desempeno", "configuracion" CASCADE`);
await db.$executeRawUnsafe(`ALTER SEQUENCE estudiante_codigo_seq RESTART WITH 1`);

/* ---------- usuarios ---------- */
const hash = await hashClave(clave);
const USUARIOS = {
  directivo: { email: 'directivo@freire.test', name: 'Dirección (prueba)', rol: 'DIRECTIVO' },
  docente1: { email: 'docente1@freire.test', name: 'Prof. Andrés Mejía (prueba)', rol: 'DOCENTE' },
  docente2: { email: 'docente2@freire.test', name: 'Prof. Lucía Herrera (prueba)', rol: 'DOCENTE' },
  docente3: { email: 'docente3@freire.test', name: 'Prof. Marta Salgado (prueba)', rol: 'DOCENTE' },
  acudiente1: { email: 'acudiente1@freire.test', name: 'Carolina Ríos (prueba)', rol: 'ACUDIENTE' },
  acudiente2: { email: 'acudiente2@freire.test', name: 'Jorge Torres (prueba)', rol: 'ACUDIENTE' },
  estudiante1: { email: 'estudiante1@freire.test', name: 'Valentina Ríos (prueba)', rol: 'ESTUDIANTE' },
} as const;
type ClaveUsuario = keyof typeof USUARIOS;
const uid = {} as Record<ClaveUsuario, string>;
for (const [k, u] of Object.entries(USUARIOS) as [ClaveUsuario, (typeof USUARIOS)[ClaveUsuario]][]) {
  const existente = await db.user.findUnique({ where: { email: u.email }, select: { id: true } });
  if (existente) {
    uid[k] = existente.id;
    await db.user.update({ where: { id: existente.id }, data: { name: u.name, rol: u.rol, activo: true, debeCambiarClave: false } });
    continue;
  }
  uid[k] = crypto.randomUUID();
  await db.user.create({ data: { id: uid[k], email: u.email, name: u.name, rol: u.rol, emailVerified: true } });
  await db.account.create({ data: { id: crypto.randomUUID(), accountId: uid[k], providerId: 'credential', userId: uid[k], password: hash } });
}

/* ---------- datos académicos (como directivo, para pasar el RLS) ---------- */
const resumen = await db.$transaction(
  async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.usuario_id', ${uid.directivo}, true)`;

    await tx.configuracion.create({
      data: {
        id: 1,
        nombreColegio: 'Centro de Enseñanza Freire',
        lema: 'Enseñamos con pedagogía, calidad y profesionalismo',
        anioLectivo: ANIO,
        notaMinima: 1,
        notaMaxima: 5,
        notaAprobatoria: 3,
        decimales: 1,
        prefijoCodigo: 'EST',
      },
    });

    const periodos = [];
    for (const n of [1, 2, 3, 4]) {
      periodos.push(await tx.periodo.create({ data: { numero: n, nombre: `Periodo ${n}`, peso: 25, cerrado: n <= 2 } }));
    }
    await tx.nivelDesempeno.createMany({
      data: [
        { nombre: 'Bajo', desde: 1, hasta: 2.9, orden: 1 },
        { nombre: 'Básico', desde: 3, hasta: 3.9, orden: 2 },
        { nombre: 'Alto', desde: 4, hasta: 4.5, orden: 3 },
        { nombre: 'Superior', desde: 4.6, hasta: 5, orden: 4 },
      ],
    });

    const NOMBRES_MATERIAS = [
      ['Matemáticas', 'Matemáticas'],
      ['Lengua Castellana', 'Humanidades'],
      ['Ciencias Naturales', 'Ciencias'],
      ['Ciencias Sociales', 'Ciencias'],
      ['Inglés', 'Humanidades'],
      ['Educación Artística', 'Artes'],
    ] as const;
    const materias: Record<string, string> = {};
    for (const [nombre, area] of NOMBRES_MATERIAS) materias[nombre] = (await tx.materia.create({ data: { nombre, area } })).id;

    const cursos: Record<string, string> = {};
    for (const [nombre, grado] of [['3° A', 3], ['4° A', 4], ['5° A', 5]] as const) {
      cursos[nombre] = (await tx.curso.create({ data: { nombre, grado, anio: ANIO } })).id;
    }

    // Quién dicta qué
    const asignaciones: { docenteId: string; cursoId: string; materiaId: string }[] = [];
    const asignar = (d: ClaveUsuario, curso: string, ms: string[]) => ms.forEach((m) => asignaciones.push({ docenteId: uid[d], cursoId: cursos[curso], materiaId: materias[m] }));
    asignar('docente3', '3° A', NOMBRES_MATERIAS.map(([n]) => n)); // titular de 3°
    for (const c of ['4° A', '5° A']) {
      asignar('docente1', c, ['Matemáticas', 'Ciencias Naturales']);
      asignar('docente2', c, ['Lengua Castellana', 'Ciencias Sociales', 'Inglés']);
      asignar('docente3', c, ['Educación Artística']);
    }
    await tx.docenteCurso.createMany({ data: asignaciones });

    // Estudiantes (nombres ficticios)
    const LISTAS: Record<string, [string, string][]> = {
      '3° A': [['Samuel', 'Ríos Pardo'], ['Isabella', 'Castro Luna'], ['Matías', 'Ortega Vidal'], ['Sofía', 'Navarro Gil'], ['Emmanuel', 'Rojas Paz'], ['Antonella', 'Díaz Mora'], ['Thiago', 'Vargas Rey'], ['Mariana', 'Pineda Sol']],
      '4° A': [['Camila', 'Torres Ruiz'], ['Santiago', 'Cárdenas Gómez'], ['Luciana', 'Mendoza Arias'], ['Jerónimo', 'Peña Silva'], ['Salomé', 'Quintero Lara'], ['Daniel', 'Pérez Ochoa'], ['Gabriela', 'Fuentes Cano'], ['Juan José', 'Molina Rueda']],
      '5° A': [['Valentina', 'Ríos Pardo'], ['Brayan', 'Gómez Díaz'], ['María José', 'Herrera Lozano'], ['Sebastián', 'Acosta Mejía'], ['Valeria', 'Romero Prieto'], ['Nicolás', 'Suárez León'], ['Ana Sofía', 'Cabrera Duque'], ['Martín', 'Guzmán Rivas']],
    };
    const estudiantes: { id: string; nombre: string; cursoId: string; base: number }[] = [];
    for (const [curso, lista] of Object.entries(LISTAS)) {
      for (const [nombres, apellidos] of lista) {
        const [{ n }] = await tx.$queryRaw<{ n: bigint }[]>`SELECT nextval('estudiante_codigo_seq') AS n`;
        const e = await tx.estudiante.create({
          data: {
            codigo: `EST-${ANIO}-${String(n).padStart(4, '0')}`,
            nombres,
            apellidos,
            cursoId: cursos[curso],
            usuarioId: nombres === 'Valentina' ? uid.estudiante1 : null,
          },
        });
        // "Habilidad" base de cada estudiante: algunos quedan en riesgo para que la demo lo muestre.
        const base = nombres === 'Brayan' || nombres === 'Jerónimo' || nombres === 'Thiago' ? entre(2.5, 2.9) : entre(3.4, 4.7);
        estudiantes.push({ id: e.id, nombre: `${nombres} ${apellidos}`, cursoId: cursos[curso], base });
      }
    }
    const porNombre = (n: string) => estudiantes.find((e) => e.nombre.startsWith(n))!.id;

    await tx.acudienteEstudiante.createMany({
      data: [
        { acudienteId: uid.acudiente1, estudianteId: porNombre('Valentina'), parentesco: 'Madre' },
        { acudienteId: uid.acudiente1, estudianteId: porNombre('Samuel'), parentesco: 'Madre' },
        { acudienteId: uid.acudiente2, estudianteId: porNombre('Camila'), parentesco: 'Padre' },
      ],
    });

    // Actividades y notas: periodos 1 y 2 completos, periodo 3 en curso (2 de 3 actividades calificadas), periodo 4 vacío.
    const PLAN = [
      { nombre: 'Taller', peso: 30 },
      { nombre: 'Evaluación', peso: 40 },
      { nombre: 'Participación', peso: 30 },
    ];
    const fechas: Record<number, string[]> = { 1: ['2026-02-20', '2026-03-13', '2026-03-27'], 2: ['2026-05-08', '2026-05-29', '2026-06-12'], 3: ['2026-08-21', '2026-09-11', '2026-09-25'] };
    let totalNotas = 0;
    for (const a of asignaciones) {
      for (const p of periodos.filter((x) => x.numero <= 3)) {
        for (const [i, act] of PLAN.entries()) {
          const actividad = await tx.actividad.create({
            data: { cursoId: a.cursoId, materiaId: a.materiaId, periodoId: p.id, nombre: act.nombre, peso: act.peso, fecha: new Date(fechas[p.numero][i]) },
          });
          if (p.numero === 3 && i === 2) continue; // última actividad del periodo 3 aún sin calificar
          const notas = estudiantes
            .filter((e) => e.cursoId === a.cursoId)
            .map((e) => ({ actividadId: actividad.id, estudianteId: e.id, valor: notaDe(e.base + (a.materiaId === materias['Educación Artística'] ? 0.4 : 0)) }));
          await tx.nota.createMany({ data: notas });
          totalNotas += notas.length;
        }
      }
    }

    // Cada observación se crea "como" su autor: el RLS exige autorId = usuario de la sesión.
    const OBSERVACIONES: [ClaveUsuario, string, 'FELICITACION' | 'SEGUIMIENTO' | 'COMPROMISO', string][] = [
      ['docente2', 'Valentina', 'FELICITACION', 'Excelente participación en clase y muy buena exposición sobre los ecosistemas.'],
      ['docente1', 'Brayan', 'SEGUIMIENTO', 'Le cuesta la división con decimales. Se recomienda practicar en casa 15 minutos diarios.'],
      ['docente1', 'Brayan', 'COMPROMISO', 'Se acordó con el acudiente entregar las tareas pendientes antes del cierre del periodo.'],
      ['docente2', 'Camila', 'FELICITACION', 'Primer puesto en el concurso de lectura del grado.'],
      ['docente3', 'Samuel', 'SEGUIMIENTO', 'Muy buena actitud. Debe mejorar la letra en los cuadernos.'],
    ];
    for (const [autor, estudiante, tipo, texto] of OBSERVACIONES) {
      await tx.$executeRaw`SELECT set_config('app.usuario_id', ${uid[autor]}, true)`;
      await tx.observacion.create({ data: { estudianteId: porNombre(estudiante), autorId: uid[autor], tipo, texto } });
    }
    await tx.$executeRaw`SELECT set_config('app.usuario_id', ${uid.directivo}, true)`;

    // Asistencia de noviembre (días hábiles). Los estudiantes en riesgo faltan más.
    const dias: string[] = [];
    for (let d = new Date('2026-11-03T12:00:00Z'); d <= new Date('2026-11-30T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) {
      if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) dias.push(d.toISOString().slice(0, 10));
    }
    const asistencias = [];
    for (const e of estudiantes) {
      const faltón = e.base < 3;
      for (const dia of dias) {
        const r = azar();
        const estado = r < (faltón ? 0.1 : 0.025) ? 'AUSENTE' : r < (faltón ? 0.16 : 0.05) ? 'TARDE' : r < (faltón ? 0.18 : 0.06) ? 'EXCUSA' : 'PRESENTE';
        asistencias.push({ estudianteId: e.id, fecha: new Date(dia), estado, detalle: estado === 'EXCUSA' ? 'Cita médica' : null, registradoPor: uid.directivo } as const);
      }
    }
    await tx.asistencia.createMany({ data: asistencias });

    return { estudiantes: estudiantes.length, asignaciones: asignaciones.length, totalNotas, asistencias: asistencias.length };
  },
  { timeout: 120_000 },
);

await db.$disconnect();
console.log(`Semilla aplicada: ${resumen.estudiantes} estudiantes, ${resumen.asignaciones} asignaciones docente-materia, ${resumen.totalNotas} notas, ${resumen.asistencias} registros de asistencia.`);
console.log('Usuarios de prueba (contraseña = SEMILLA_CLAVE de .env):');
for (const u of Object.values(USUARIOS)) console.log(`  ${u.rol.padEnd(10)} ${u.email}`);
