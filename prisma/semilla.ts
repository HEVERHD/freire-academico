/**
 * Datos de DEMO, 100 % FICTICIOS, para desarrollo local (nunca datos reales de estudiantes).
 *
 *   npm run db:semilla
 *
 * BORRA y vuelve a crear los datos académicos de la base local (los usuarios de prueba se conservan): configuración, periodos, niveles,
 * materias, 3 cursos, 24 estudiantes, docentes, acudientes, actividades, notas y observaciones.
 * Solo corre contra localhost, salvo que se pida a propósito para una base de DEMO remota:
 *   npm run db:semilla -- --permitir-remoto-demo
 * y aun así se niega si la base tiene cuentas que no son de demo (@freire.test): nunca borra datos reales.
 * Todos los usuarios usan la contraseña SEMILLA_CLAVE de .env (no se imprime).
 * Usa el rol dueño; como el RLS está forzado también para él, fija al directivo como usuario.
 */
import crypto from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generated/prisma/client.ts';
import { hashClave } from '../lib/servidor/clave.ts';
import { conDescuentoHermanos, fechaLimite, MESES, mesesCobrables, totalDelDia, type ReglasPago } from '../lib/pagos.ts';

process.loadEnvFile('.env');
const url = process.env.MIGRACIONES_DATABASE_URL;
const clave = process.env.SEMILLA_CLAVE;
if (!url || !clave || clave.length < 10) {
  console.error('Faltan MIGRACIONES_DATABASE_URL o SEMILLA_CLAVE (mín. 10 caracteres) en .env.');
  process.exit(1);
}
const esLocal = ['localhost', '127.0.0.1'].includes(new URL(url).hostname);
const remotoDemo = process.argv.includes('--permitir-remoto-demo');
if (process.env.NODE_ENV === 'production' || (!esLocal && !remotoDemo)) {
  console.error('La semilla borra datos: solo se permite contra la base local (o con --permitir-remoto-demo en una base de demo).');
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

if (!esLocal) {
  // Base remota: solo si TODAS las cuentas existentes son de demo. Así nunca se borra un colegio real.
  const [{ n }] = await db.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM "user" WHERE "email" NOT LIKE '%@freire.test'`;
  if (Number(n) > 0) {
    console.error(`La base tiene ${n} cuenta(s) que no son de demo. La semilla no corre aquí para no borrar datos reales.`);
    await db.$disconnect();
    process.exit(1);
  }
  console.log(`Cargando la DEMO en la base remota ${new URL(url).hostname} (solo datos ficticios)…`);
}
const ANIO = 2026;

/* ---------- generador pseudoaleatorio con semilla fija (la demo siempre sale igual) ---------- */
let s = 20261201;
const azar = () => ((s = (s * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const entre = (a: number, b: number) => a + azar() * (b - a);
const notaDe = (base: number) => Math.min(5, Math.max(1, Math.round(entre(base - 0.7, base + 0.6) * 10) / 10));

/* ---------- borrar los datos académicos (TRUNCATE no pasa por RLS; solo lo puede hacer el dueño) ---------- */
// Los usuarios de prueba se conservan (y sus sesiones abiertas); solo se recrean si no existen.
await db.$executeRawUnsafe(`TRUNCATE "pago", "cobro", "tarifa_grado", "config_pagos", "notificacion", "comunicado_lectura", "comunicado", "asistencia", "nota", "actividad", "observacion", "acudiente_estudiante", "docente_curso",
  "estudiante", "curso", "materia", "periodo", "nivel_desempeno", "configuracion" CASCADE`);
await db.$executeRawUnsafe(`ALTER SEQUENCE estudiante_codigo_seq RESTART WITH 1`);
await db.$executeRawUnsafe(`ALTER SEQUENCE pago_recibo_seq RESTART WITH 1`);

/* ---------- usuarios ---------- */
const hash = await hashClave(clave);
const USUARIOS = {
  directivo: { email: 'directivo@freire.test', name: 'Dirección (prueba)', rol: 'DIRECTIVO' },
  docente1: { email: 'docente1@freire.test', name: 'Prof. Andrés Mejía (prueba)', rol: 'DOCENTE' },
  docente2: { email: 'docente2@freire.test', name: 'Prof. Lucía Herrera (prueba)', rol: 'DOCENTE' },
  docente3: { email: 'docente3@freire.test', name: 'Prof. Marta Salgado (prueba)', rol: 'DOCENTE' },
  acudiente1: { email: 'acudiente1@freire.test', name: 'Carolina Ríos (prueba)', rol: 'ACUDIENTE' },
  acudiente2: { email: 'acudiente2@freire.test', name: 'Jorge Torres (prueba)', rol: 'ACUDIENTE' },
  acudiente3: { email: 'wendy.gelis@freire.test', name: 'Wendy Gelis (prueba)', rol: 'ACUDIENTE' },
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
    for (const [nombre, grado] of [['1° A', 1], ['3° A', 3], ['4° A', 4], ['5° A', 5], ['8° A', 8]] as const) {
      cursos[nombre] = (await tx.curso.create({ data: { nombre, grado, anio: ANIO } })).id;
    }

    // Quién dicta qué
    const asignaciones: { docenteId: string; cursoId: string; materiaId: string }[] = [];
    const asignar = (d: ClaveUsuario, curso: string, ms: string[]) => ms.forEach((m) => asignaciones.push({ docenteId: uid[d], cursoId: cursos[curso], materiaId: materias[m] }));
    asignar('docente3', '3° A', NOMBRES_MATERIAS.map(([n]) => n)); // titular de 3°
    asignar('docente3', '1° A', NOMBRES_MATERIAS.map(([n]) => n)); // y de 1°
    for (const c of ['4° A', '5° A', '8° A']) {
      asignar('docente1', c, ['Matemáticas', 'Ciencias Naturales']);
      asignar('docente2', c, ['Lengua Castellana', 'Ciencias Sociales', 'Inglés']);
      asignar('docente3', c, ['Educación Artística']);
    }
    await tx.docenteCurso.createMany({ data: asignaciones });

    // Estudiantes (nombres ficticios)
    const LISTAS: Record<string, [string, string][]> = {
      '3° A': [['Samuel', 'Ríos Pardo'], ['Isabella', 'Castro Luna'], ['Matías', 'Ortega Vidal'], ['Sofía', 'Navarro Gil'], ['Emmanuel', 'Rojas Paz'], ['Antonella', 'Díaz Mora'], ['Thiago', 'Vargas Rey'], ['Mariana', 'Pineda Sol']],
      '4° A': [['Camila', 'Torres Ruiz'], ['Santiago', 'Cárdenas Gómez'], ['Luciana', 'Mendoza Arias'], ['Jerónimo', 'Peña Silva'], ['Salomé', 'Quintero Lara'], ['Daniel', 'Pérez Ochoa'], ['Gabriela', 'Fuentes Cano'], ['Juan José', 'Molina Rueda']],
      '1° A': [['Adellyn', 'Galvis Gelis'], ['Emma', 'Castaño Ruiz'], ['Joaquín', 'Lozada Paz'], ['Victoria', 'Ospina Mar'], ['Santino', 'Rangel Oto'], ['Abril', 'Durán Sol']],
      '8° A': [['Thiago', 'Galvis Gelis'], ['Daniela', 'Marín Cruz'], ['Felipe', 'Cortés Ayala'], ['Paula', 'Gaitán Ríos'], ['Andrés', 'Bernal Toro'], ['Laura', 'Vega Montes']],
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
        const enRiesgo = ['Brayan Gómez Díaz', 'Jerónimo Peña Silva', 'Thiago Vargas Rey'].includes(`${nombres} ${apellidos}`);
        const base = enRiesgo ? entre(2.5, 2.9) : nombres === 'Thiago' ? entre(3.6, 4.2) : entre(3.4, 4.7);
        estudiantes.push({ id: e.id, nombre: `${nombres} ${apellidos}`, cursoId: cursos[curso], base });
      }
    }
    const porNombre = (n: string) => estudiantes.find((e) => e.nombre.startsWith(n))!.id;

    await tx.acudienteEstudiante.createMany({
      data: [
        { acudienteId: uid.acudiente3, estudianteId: porNombre('Adellyn Galvis'), parentesco: 'Madre' },
        { acudienteId: uid.acudiente3, estudianteId: porNombre('Thiago Galvis'), parentesco: 'Madre' },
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

    // Una familia (acudiente ficticio) para cada estudiante que no tenga: así los comunicados muestran
    // "X de Y familias leyeron" con números realistas. Estas cuentas no se usan para entrar.
    const conAcudiente = new Set((await tx.acudienteEstudiante.findMany({ select: { estudianteId: true } })).map((v) => v.estudianteId));
    let nFamilia = 0;
    for (const e of estudiantes.filter((x) => !conAcudiente.has(x.id))) {
      nFamilia++;
      const email = `familia${String(nFamilia).padStart(2, '0')}@freire.test`;
      const apellido = e.nombre.split(' ').slice(-2, -1)[0] ?? 'Familia';
      let id = (await tx.user.findUnique({ where: { email }, select: { id: true } }))?.id;
      if (!id) {
        id = crypto.randomUUID();
        await tx.user.create({ data: { id, email, name: `Familia ${apellido} (prueba)`, rol: 'ACUDIENTE', emailVerified: true } });
        await tx.account.create({ data: { id: crypto.randomUUID(), accountId: id, providerId: 'credential', userId: id, password: hash } });
      }
      await tx.acudienteEstudiante.create({ data: { acudienteId: id, estudianteId: e.id, parentesco: azar() < 0.6 ? 'Madre' : 'Padre' } });
    }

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
    // Para la demo: Samuel llegó tarde el último día (coincide con la notificación de su mamá).
    await tx.asistencia.update({
      where: { estudianteId_fecha: { estudianteId: porNombre('Samuel'), fecha: new Date('2026-11-30') } },
      data: { estado: 'TARDE', detalle: 'Llegó 7:20 a. m.' },
    });

    // Comunicados (cada uno creado por su autor) y lecturas (cada una por su lector): así lo exige el RLS.
    const comoUsuario = (id: string) => tx.$executeRaw`SELECT set_config('app.usuario_id', ${id}, true)`;
    await comoUsuario(uid.directivo);
    const reunion = await tx.comunicado.create({
      data: {
        titulo: 'Reunión de padres de familia · entrega de boletines del periodo 3',
        cuerpo: 'Los esperamos el viernes 5 de diciembre a las 7:00 a. m. en el salón de actos.\nSe entregarán los boletines del tercer periodo y se socializará el plan de cierre de año.\nLa asistencia es obligatoria para el acudiente principal.',
        alcance: 'COLEGIO', autorId: uid.directivo, requiereConfirmacion: true, createdAt: new Date('2026-11-28T14:00:00Z'),
      },
    });
    await tx.comunicado.create({
      data: {
        titulo: 'Jornada de vacunación',
        cuerpo: 'El martes 9 de diciembre la Secretaría de Salud realizará jornada de vacunación en el colegio. Envíen el carné de vacunas.',
        alcance: 'COLEGIO', autorId: uid.directivo, requiereConfirmacion: false, createdAt: new Date('2026-11-20T15:00:00Z'),
      },
    });
    await comoUsuario(uid.docente1);
    const salida = await tx.comunicado.create({
      data: {
        titulo: 'Salida pedagógica al Museo de Ciencias',
        cuerpo: 'El jueves 11 de diciembre 5° A visitará el museo. Salida 7:30 a. m., regreso 12:00 m. Deben traer refrigerio y el uniforme de diario.',
        alcance: 'CURSO', cursoId: cursos['5° A'], autorId: uid.docente1, requiereConfirmacion: true, createdAt: new Date('2026-11-29T13:00:00Z'),
      },
    });
    const familiasDemo = await tx.acudienteEstudiante.findMany({ select: { acudienteId: true, estudiante: { select: { cursoId: true } } } });
    const lectores = new Map<string, Set<string>>([[reunion.id, new Set()], [salida.id, new Set()]]);
    for (const f of familiasDemo) {
      if (f.acudienteId === uid.acudiente1) continue; // Carolina aún no los ha leído: lo hace en vivo en la demo
      if (azar() < 0.68) lectores.get(reunion.id)!.add(f.acudienteId);
      if (f.estudiante.cursoId === cursos['5° A'] && azar() < 0.55) lectores.get(salida.id)!.add(f.acudienteId);
    }
    lectores.get(reunion.id)!.add(uid.acudiente2);
    for (const [comunicadoId, ids] of lectores) {
      for (const usuarioId of ids) {
        await comoUsuario(usuarioId);
        await tx.comunicadoLectura.create({ data: { comunicadoId, usuarioId } });
      }
    }

    // ---------- Pagos: reglas, valores por grado, cobros del año e historial ----------
    await comoUsuario(uid.directivo);
    const reglas: ReglasPago = {
      diaLimite: 5, mesInicio: 2, mesFin: 11, mensualidad: 280000, matricula: 350000, mesMatricula: 1,
      recargoTipo: 'FIJO', recargoValor: 15000, descuentoHermanos: 10, descuentoProntoPago: 3, diaProntoPago: 2, diasRecordatorio: 3,
    };
    await tx.configPagos.create({ data: { id: 1, ...reglas } });
    const TARIFAS: Record<number, { mensualidad: number; matricula: number }> = { 1: { mensualidad: 240000, matricula: 320000 }, 8: { mensualidad: 310000, matricula: 390000 }, 3: { mensualidad: 260000, matricula: 330000 }, 4: { mensualidad: 270000, matricula: 340000 }, 5: { mensualidad: 280000, matricula: 350000 } };
    await tx.tarifaGrado.createMany({ data: Object.entries(TARIFAS).map(([g, t]) => ({ grado: Number(g), ...t })) });
    const gradoDe: Record<string, number> = { [cursos['1° A']]: 1, [cursos['8° A']]: 8, [cursos['3° A']]: 3, [cursos['4° A']]: 4, [cursos['5° A']]: 5 };
    const vinc = await tx.acudienteEstudiante.findMany({ select: { acudienteId: true, estudianteId: true, estudiante: { select: { codigo: true } } } });
    const hermanos = conDescuentoHermanos(vinc.map((v) => ({ acudienteId: v.acudienteId, estudianteId: v.estudianteId, codigo: v.estudiante.codigo })));
    const cobrosData = [];
    for (const e of estudiantes) {
      const t = TARIFAS[gradoDe[e.cursoId]];
      cobrosData.push({ estudianteId: e.id, concepto: 'MATRICULA' as const, anio: ANIO, mes: 0, descripcion: `Matrícula ${ANIO}`, valorBase: t.matricula, descuento: 0, fechaLimite: new Date(fechaLimite(ANIO, reglas.mesMatricula, reglas.diaLimite)) });
      for (const mes of mesesCobrables(reglas)) {
        const descuento = hermanos.has(e.id) ? Math.round((t.mensualidad * reglas.descuentoHermanos) / 100) : 0;
        cobrosData.push({
          estudianteId: e.id, concepto: 'MENSUALIDAD' as const, anio: ANIO, mes, descripcion: `Mensualidad ${MESES[mes - 1]} ${ANIO}`,
          valorBase: t.mensualidad, descuento, motivoDescuento: descuento ? `Hermanos ${reglas.descuentoHermanos} %` : null,
          fechaLimite: new Date(fechaLimite(ANIO, mes, reglas.diaLimite)),
        });
      }
    }
    await tx.cobro.createMany({ data: cobrosData });
    const cobrosDb = await tx.cobro.findMany({ select: { id: true, estudianteId: true, concepto: true, mes: true, valorBase: true, descuento: true, fechaLimite: true }, orderBy: [{ mes: 'asc' }] });
    const deudores = new Set(['Brayan Gómez', 'Jerónimo Peña', 'Thiago Vargas'].map(porNombre));
    const deCarolina = new Set([porNombre('Valentina'), porNombre('Samuel')]);
    const MEDIOS = ['EFECTIVO', 'TRANSFERENCIA', 'NEQUI', 'TRANSFERENCIA', 'DAVIPLATA'] as const;
    let pagosCreados = 0;
    for (const c of cobrosDb) {
      const fl = c.fechaLimite.toISOString().slice(0, 10);
      if (fl > '2026-11-30') continue;
      // Quién no ha pagado: Carolina debe noviembre (para registrarlo en vivo); los deudores, octubre y noviembre; algunos, noviembre.
      if (deCarolina.has(c.estudianteId) && c.mes === 11) continue;
      if (deudores.has(c.estudianteId) && c.mes >= 10) continue;
      if (!deCarolina.has(c.estudianteId) && c.mes === 11 && azar() < 0.25) continue;
      const tarde = !deCarolina.has(c.estudianteId) && (deudores.has(c.estudianteId) ? azar() < 0.5 : azar() < 0.1);
      const dia = tarde ? 8 + Math.floor(azar() * 12) : deCarolina.has(c.estudianteId) ? 2 : 1 + Math.floor(azar() * 5);
      const fecha = `${fl.slice(0, 8)}${String(dia).padStart(2, '0')}`;
      const total = totalDelDia({ concepto: c.concepto, valorBase: c.valorBase, descuento: c.descuento, fechaLimite: fl }, reglas, fecha).total;
      await tx.pago.create({
        data: { cobroId: c.id, fecha: new Date(fecha), valor: total, totalDelDia: total, medio: MEDIOS[Math.floor(azar() * MEDIOS.length)], registradoPor: uid.directivo },
      });
      pagosCreados++;
    }

    // Notificaciones de ejemplo para la mamá de la demo (las demás se generan solas al usar la app).
    await comoUsuario(uid.directivo);
    const n = (titulo: string, cuerpo: string, tipo: 'ASISTENCIA' | 'NOTA' | 'OBSERVACION' | 'COMUNICADO' | 'BOLETIN', enlace: string, fecha: string, leida = false) =>
      ({ usuarioId: uid.acudiente1, titulo, cuerpo, tipo, enlace, leida, createdAt: new Date(fecha) });
    await tx.notificacion.createMany({
      data: [
        n('Samuel llegó tarde', 'Registro del lunes, 30 de noviembre · Llegó 7:20 a. m.', 'ASISTENCIA', `/estudiantes/${porNombre('Samuel')}`, '2026-11-30T12:30:00Z'),
        n('Nuevo comunicado · 5° A', 'Salida pedagógica al Museo de Ciencias', 'COMUNICADO', `/comunicados#${salida.id}`, '2026-11-29T13:00:00Z'),
        n('Nuevo comunicado', 'Reunión de padres de familia · entrega de boletines del periodo 3', 'COMUNICADO', `/comunicados#${reunion.id}`, '2026-11-28T14:00:00Z'),
        n('Felicitación para Valentina', 'Excelente participación en clase y muy buena exposición sobre los ecosistemas.', 'OBSERVACION', `/estudiantes/${porNombre('Valentina')}`, '2026-11-26T16:00:00Z', true),
        n('Boletín del periodo 2 disponible', 'Ya puedes consultar e imprimir el boletín.', 'BOLETIN', '/boletines', '2026-06-20T15:00:00Z', true),
      ],
    });

    return { estudiantes: estudiantes.length, asignaciones: asignaciones.length, totalNotas, asistencias: asistencias.length, pagos: pagosCreados };
  },
  { timeout: 120_000 },
);

await db.$disconnect();
console.log(`Semilla aplicada: ${resumen.estudiantes} estudiantes, ${resumen.asignaciones} asignaciones docente-materia, ${resumen.totalNotas} notas, ${resumen.asistencias} registros de asistencia, ${resumen.pagos} pagos.`);
console.log('Usuarios de prueba (contraseña = SEMILLA_CLAVE de .env):');
for (const u of Object.values(USUARIOS)) console.log(`  ${u.rol.padEnd(10)} ${u.email}`);
