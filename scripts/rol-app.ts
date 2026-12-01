/**
 * Crea el rol de la app (freire_app) por SQL y le da SOLO permisos de datos (DML).
 * Úsalo en Neon en lugar de crear el rol desde la consola: allí los roles nacen como
 * miembros de neon_superuser, con BYPASSRLS, y eso anularía toda la seguridad por filas.
 *
 *   $env:ARCHIVO_ENV = ".env.produccion"; npm run db:rol-app
 *   $env:ARCHIVO_ENV = ".env.produccion"; npm run db:rol-app -- --solo-permisos   (re-aplicar permisos)
 *
 * - Usa MIGRACIONES_DATABASE_URL (rol dueño) del archivo indicado en ARCHIVO_ENV (por defecto .env).
 * - Genera una contraseña aleatoria y la escribe SOLO en ese archivo como DATABASE_URL
 *   (en Neon, con el endpoint "-pooler"). No la imprime.
 * - Verifica que el rol no pueda saltarse el RLS ni crear objetos.
 * Correr DESPUÉS de las migraciones (los permisos se dan sobre tablas que ya existen): si faltan, no hace nada.
 * Todo va en UNA transacción: si algo falla, no queda un rol a medias.
 * Si una corrida anterior dejó el rol creado sin guardar su contraseña, usa --recrear (lo borra y lo crea de nuevo).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import pg from 'pg';

const ARCHIVO = process.env.ARCHIVO_ENV ?? '.env';
process.loadEnvFile(ARCHIVO);
const ROL = process.env.ROL_APP ?? 'freire_app';
if (!/^[a-z_][a-z0-9_]{2,40}$/.test(ROL)) throw new Error('ROL_APP inválido');
const soloPermisos = process.argv.includes('--solo-permisos');
const recrear = process.argv.includes('--recrear');

const crudo = (process.env.MIGRACIONES_DATABASE_URL ?? '').replace(/^"|"$/g, '');
if (!crudo) {
  console.error(`Falta MIGRACIONES_DATABASE_URL en ${ARCHIVO}.`);
  process.exit(1);
}
const urlDueno = new URL(crudo);
const esLocal = ['localhost', '127.0.0.1'].includes(urlDueno.hostname);
if (!esLocal) {
  urlDueno.searchParams.delete('channel_binding');
  urlDueno.searchParams.set('sslmode', 'verify-full');
}
const baseDatos = decodeURIComponent(urlDueno.pathname.slice(1));
if (!/^[A-Za-z0-9_]+$/.test(baseDatos)) throw new Error('Nombre de base de datos inválido');

const c = new pg.Client({ connectionString: urlDueno.toString(), connectionTimeoutMillis: 20_000 });
process.on('uncaughtException', async (e) => { try { await c.query('ROLLBACK'); await c.end(); } catch {} console.error(`No se hizo ningún cambio: ${e instanceof Error ? e.message : e}`); process.exit(1); });
await c.connect();

// Las migraciones deben estar aplicadas (los permisos son sobre sus tablas).
const { rows: [m] } = await c.query(`SELECT to_regclass('public."user"') IS NOT NULL AND to_regclass('public."pago"') IS NOT NULL AS ok`);
if (!m.ok) {
  console.error('La base no tiene las tablas todavía. Corre primero: npm run db:migrar');
  await c.end();
  process.exit(1);
}

let existe = (await c.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [ROL])).rowCount;
await c.query('BEGIN');
if (existe && recrear) {
  // Quita los permisos que haya alcanzado a recibir y borra el rol (sin tocar datos).
  for (const s of [
    `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ${ROL}`,
    `REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM ${ROL}`,
    `REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM ${ROL}`,
    `REVOKE ALL ON SCHEMA public FROM ${ROL}`,
    `REVOKE ALL ON DATABASE "${baseDatos}" FROM ${ROL}`,
    `DROP ROLE ${ROL}`,
  ]) await c.query(s);
  existe = 0;
  console.log(`Rol ${ROL} anterior eliminado.`);
}
let clave: string | null = null;
if (!soloPermisos) {
  if (existe) {
    await c.query('ROLLBACK');
    console.error(`El rol ${ROL} ya existe. Si una corrida anterior falló (o lo creaste desde la consola de Neon), vuelve a correr con --recrear; si solo quieres re-aplicar permisos, usa --solo-permisos.`);
    await c.end();
    process.exit(1);
  }
  clave = crypto.randomBytes(24).toString('base64url');
  // El nombre del rol está validado arriba; la contraseña va como literal escapado por el servidor (format %L).
  const { rows } = await c.query('SELECT format($1::text, $2::text) AS sql', [
    `CREATE ROLE ${ROL} LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS INHERIT`,
    clave,
  ]);
  await c.query(rows[0].sql);
} else if (!existe) {
  await c.query('ROLLBACK');
  console.error(`El rol ${ROL} no existe todavía: corre el script sin --solo-permisos.`);
  await c.end();
  process.exit(1);
}

const TABLAS_DATOS = [
  'user', 'session', 'account', 'verification',
  'curso', 'estudiante', 'acudiente_estudiante', 'docente_curso',
  'periodo', 'nivel_desempeno', 'materia', 'actividad', 'nota', 'observacion', 'asistencia',
];
for (const s of [
  `REVOKE ALL ON SCHEMA public FROM ${ROL}`,
  `GRANT USAGE ON SCHEMA public TO ${ROL}`,
  `GRANT SELECT, INSERT, UPDATE, DELETE ON ${TABLAS_DATOS.map((t) => `"${t}"`).join(', ')} TO ${ROL}`,
  `GRANT SELECT, UPDATE ON "configuracion" TO ${ROL}`,
  `GRANT SELECT, INSERT, DELETE ON "comunicado" TO ${ROL}`,
  `GRANT SELECT, INSERT ON "comunicado_lectura" TO ${ROL}`,
  `GRANT SELECT, INSERT, UPDATE ON "notificacion" TO ${ROL}`,
  `GRANT SELECT, INSERT, UPDATE ON "config_pagos" TO ${ROL}`,
  `GRANT SELECT, INSERT, UPDATE, DELETE ON "tarifa_grado", "cobro" TO ${ROL}`,
  `GRANT SELECT, INSERT ON "pago" TO ${ROL}`,
  `GRANT UPDATE ("anulado") ON "pago" TO ${ROL}`,
  `GRANT USAGE ON SEQUENCE "pago_recibo_seq" TO ${ROL}`,
  `GRANT USAGE ON SEQUENCE estudiante_codigo_seq TO ${ROL}`,
  `GRANT EXECUTE ON FUNCTION app_usuario(), app_rol(), docente_dicta(uuid, uuid), periodo_cerrado(uuid), docente_ve_estudiante(uuid) TO ${ROL}`,
  `REVOKE CREATE ON DATABASE "${baseDatos}" FROM ${ROL}`,
  `GRANT CONNECT ON DATABASE "${baseDatos}" TO ${ROL}`,
]) await c.query(s);

const v = await c.query(
  `SELECT rolsuper, rolcreatedb, rolcreaterole, rolbypassrls, rolreplication,
     (SELECT count(*) FROM pg_auth_members m WHERE m.member = r.oid)::int AS membresias,
     has_schema_privilege($1, 'public', 'CREATE') AS crea_en_public
   FROM pg_roles r WHERE rolname = $1`,
  [ROL],
);
const r = v.rows[0];
const bien = !r.rolsuper && !r.rolcreatedb && !r.rolcreaterole && !r.rolbypassrls && !r.rolreplication && r.membresias === 0 && !r.crea_en_public;
console.table(v.rows);
if (!bien) {
  await c.query('ROLLBACK');
  await c.end();
  console.error('El rol quedaba con privilegios de más: no se guardó nada. Revisa antes de continuar.');
  process.exit(1);
}
await c.query('COMMIT');
await c.end();

if (clave) {
  const urlApp = new URL(urlDueno.toString());
  urlApp.username = ROL;
  urlApp.password = clave;
  // Neon: la app usa el endpoint con pooling ("ep-xxx-pooler"); las migraciones, el directo.
  if (!esLocal) urlApp.hostname = urlApp.hostname.replace(/^(ep-[^.]+?)(-pooler)?\./, '$1-pooler.');
  const lineas = fs.existsSync(ARCHIVO) ? fs.readFileSync(ARCHIVO, 'utf8').split(/\r?\n/) : [];
  const i = lineas.findIndex((l) => l.startsWith('DATABASE_URL='));
  const nueva = `DATABASE_URL="${urlApp.toString()}"`;
  if (i >= 0) lineas[i] = nueva; else lineas.unshift(nueva);
  fs.writeFileSync(ARCHIVO, lineas.join('\n'));
  console.log(`Rol ${ROL} creado con permisos mínimos. DATABASE_URL guardada en ${ARCHIVO} (no se muestra).`);
} else {
  console.log(`Permisos de ${ROL} re-aplicados.`);
}
