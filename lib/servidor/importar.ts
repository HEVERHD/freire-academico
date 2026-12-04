import crypto from 'node:crypto';
import type { z } from 'zod';
import { normalizarCorreo } from '../correo.ts';
import type { ImportacionSchema } from '../esquemas.ts';
import { claveNombre } from '../importar.ts';
import { puede, type Usuario } from '../permisos.ts';
import { ErrorUsuario } from './acciones-core.ts';
import { hashClave } from './clave.ts';
import { esDuplicado } from './academico.ts';
import { conUsuario } from './db.ts';
import { claveTemporal } from './usuarios.ts';

/**
 * Importación masiva de estudiantes (y, si vienen, sus acudientes). Solo directivo: lo exige la acción y el RLS.
 *
 * Todo o nada: se guarda en una sola transacción. Antes, fuera de ella, se calculan los hashes de las
 * contraseñas nuevas (Argon2id es lento a propósito y no debe alargar la transacción).
 * Los estudiantes que ya existen en el mismo curso con el mismo nombre se omiten, así importar dos veces
 * el mismo listado no duplica a nadie. Las contraseñas temporales se devuelven UNA vez y nunca se registran.
 */
export type DatosImportacion = z.infer<typeof ImportacionSchema>;

export interface ResultadoImportacion {
  creados: number;
  omitidos: { nombre: string; motivo: string }[];
  vinculos: number;
  /** Cursos creados en esta importación */
  cursosCreados: string[];
  /** Cuentas nuevas de acudientes con su contraseña temporal (se muestra una sola vez) */
  cuentas: { nombre: string; email: string; claveTemporal: string }[];
}

export async function importarEstudiantes(u: Usuario, d: DatosImportacion): Promise<ResultadoImportacion> {
  const omitidos: ResultadoImportacion['omitidos'] = [];

  // Correos normalizados (minúsculas y dominio en Punycode), un nombre por correo.
  const acudientesPorCorreo = new Map<string, string>();
  const filas = d.filas.map((f) => {
    if (!f.acudiente) return { ...f, correo: null as string | null };
    const correo = normalizarCorreo(f.acudiente.email);
    if (!correo) throw new ErrorUsuario(`Correo inválido para el acudiente de ${f.nombres} ${f.apellidos}.`);
    if (!acudientesPorCorreo.has(correo)) acudientesPorCorreo.set(correo, f.acudiente.nombre);
    return { ...f, correo };
  });

  if (d.cursosNuevos.length && !puede(u.rol, 'configuracion:editar')) throw new ErrorUsuario('No tienes permiso para crear cursos.', 403);

  // 1) Lectura: cursos válidos (y si un curso "nuevo" ya existe con ese nombre), estudiantes ya existentes y cuentas.
  const previo = await conUsuario(u.id, async (tx) => {
    const cfg = await tx.configuracion.findUnique({ where: { id: 1 }, select: { prefijoCodigo: true, anioLectivo: true } });
    const anioLectivo = cfg?.anioLectivo ?? new Date().getFullYear();
    const pedidos = [...new Set(d.filas.flatMap((f) => (f.cursoId ? [f.cursoId] : [])))];
    const cursos = await tx.curso.findMany({ where: { OR: [{ id: { in: pedidos } }, { anio: anioLectivo }] }, select: { id: true, nombre: true, anio: true } });
    const cuentas = await tx.user.findMany({ where: { email: { in: [...acudientesPorCorreo.keys()] } }, select: { id: true, email: true, rol: true } });
    return { prefijo: cfg?.prefijoCodigo ?? 'EST', anioLectivo, pedidos, cursos, cuentas };
  });
  const validos = new Set(previo.cursos.map((c) => c.id));
  if (previo.pedidos.some((id) => !validos.has(id))) throw new ErrorUsuario('Uno de los cursos no existe. Recarga la página e intenta de nuevo.', 404);

  // Cursos nuevos: si ya hay uno con ese nombre este año se usa; si no, se crea con un id generado aquí.
  const delAnio = new Map(previo.cursos.filter((c) => c.anio === previo.anioLectivo).map((c) => [c.nombre.toLowerCase(), c.id]));
  const aCrearCursos: { id: string; nombre: string; grado: number; anio: number }[] = [];
  const idNuevo = new Map<string, string>();
  for (const c of d.cursosNuevos) {
    const k = c.nombre.toLowerCase();
    const existe = delAnio.get(k);
    if (existe) { idNuevo.set(k, existe); continue; }
    const id = crypto.randomUUID();
    idNuevo.set(k, id);
    aCrearCursos.push({ id, nombre: c.nombre, grado: c.grado, anio: previo.anioLectivo });
  }
  const conCurso = filas.map((f) => ({ ...f, cursoId: f.cursoId ?? idNuevo.get(f.cursoNuevo!.toLowerCase())! }));
  const cursoIds = [...new Set(conCurso.map((f) => f.cursoId))];
  const existentes = await conUsuario(u.id, (tx) =>
    tx.estudiante.findMany({ where: { cursoId: { in: cursoIds } }, select: { nombres: true, apellidos: true, cursoId: true } }));

  const yaEstan = new Set(existentes.map((e) => `${e.cursoId}|${claveNombre(e.nombres, e.apellidos)}`));
  const cuentaPorCorreo = new Map(previo.cuentas.map((c) => [c.email, c]));

  // 2) Se omiten los que ya estaban (o vienen repetidos en el mismo envío).
  const aCrear = conCurso.filter((f) => {
    const k = `${f.cursoId}|${claveNombre(f.nombres, f.apellidos)}`;
    if (yaEstan.has(k)) { omitidos.push({ nombre: `${f.nombres} ${f.apellidos}`, motivo: 'Ya estaba matriculado en ese curso' }); return false; }
    yaEstan.add(k);
    return true;
  });

  // 3) Cuentas nuevas (solo de acudientes de estudiantes que sí se crean): contraseña temporal y hash, fuera de la transacción.
  const nuevas: ResultadoImportacion['cuentas'] = [];
  const hashes = new Map<string, { id: string; hash: string }>();
  for (const f of aCrear) {
    if (!f.correo || cuentaPorCorreo.has(f.correo) || hashes.has(f.correo)) continue;
    const clave = claveTemporal();
    hashes.set(f.correo, { id: crypto.randomUUID(), hash: await hashClave(clave) });
    nuevas.push({ nombre: acudientesPorCorreo.get(f.correo)!, email: f.correo, claveTemporal: clave });
  }

  // 4) Escritura, todo o nada.
  return conUsuario(u.id, async (tx) => {
    if (aCrearCursos.length) {
      try {
        await tx.curso.createMany({ data: aCrearCursos });
      } catch (e) {
        if (esDuplicado(e)) throw new ErrorUsuario('Otro usuario creó uno de esos cursos al mismo tiempo. Intenta de nuevo.', 409);
        throw e;
      }
    }
    if (nuevas.length) {
      await tx.user.createMany({
        data: nuevas.map((c) => ({ id: hashes.get(c.email)!.id, email: c.email, name: c.nombre, rol: 'ACUDIENTE' as const, emailVerified: false, debeCambiarClave: true })),
      });
      await tx.account.createMany({
        data: nuevas.map((c) => { const h = hashes.get(c.email)!; return { id: crypto.randomUUID(), accountId: h.id, providerId: 'credential', userId: h.id, password: h.hash }; }),
      });
    }

    const anio = new Date().toLocaleString('en-US', { timeZone: 'America/Bogota', year: 'numeric' });
    const numeros = aCrear.length
      ? await tx.$queryRaw<{ n: bigint }[]>`SELECT nextval('estudiante_codigo_seq') AS n FROM generate_series(1, ${aCrear.length}::int)`
      : [];
    const estudiantes = aCrear.map((f, i) => ({
      id: crypto.randomUUID(),
      codigo: `${previo.prefijo}-${anio}-${String(numeros[i].n).padStart(4, '0')}`,
      nombres: f.nombres,
      apellidos: f.apellidos,
      cursoId: f.cursoId,
    }));
    if (estudiantes.length) await tx.estudiante.createMany({ data: estudiantes });

    // Vínculos acudiente → estudiante. Un correo que ya es de otro rol (docente, directivo) no se vincula.
    const vinculos: { acudienteId: string; estudianteId: string; parentesco: string }[] = [];
    aCrear.forEach((f, i) => {
      if (!f.correo || !f.acudiente) return;
      const existente = cuentaPorCorreo.get(f.correo);
      if (existente && existente.rol !== 'ACUDIENTE') {
        omitidos.push({ nombre: `${f.nombres} ${f.apellidos}`, motivo: `Matriculado, pero no se vinculó el acudiente: ${f.correo} es una cuenta de otro rol` });
        return;
      }
      const acudienteId = existente?.id ?? hashes.get(f.correo)!.id;
      vinculos.push({ acudienteId, estudianteId: estudiantes[i].id, parentesco: f.acudiente.parentesco });
    });
    if (vinculos.length) await tx.acudienteEstudiante.createMany({ data: vinculos, skipDuplicates: true });

    return { creados: estudiantes.length, omitidos, vinculos: vinculos.length, cursosCreados: aCrearCursos.map((c) => c.nombre), cuentas: nuevas };
  });
}
