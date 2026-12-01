/**
 * Postgres local SIN Docker (binario real de Postgres 17 vía embedded-postgres).
 *
 *   npm run db:local        → deja Postgres corriendo en localhost:5433 (Ctrl+C para detener)
 *
 * La primera vez:
 *  - crea el cluster en .pgdata/ (ignorado por git), solo escucha en localhost;
 *  - crea los roles freire_owner (dueño, migraciones) y freire_app (app: sin DDL ni BYPASSRLS);
 *  - crea las bases freire y freire_test;
 *  - genera contraseñas y secretos aleatorios y los escribe SOLO en .env (nunca los imprime).
 *
 * En producción esto lo reemplaza Neon (o Postgres gestionado) + el gestor de secretos.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import EmbeddedPostgres from 'embedded-postgres';

const DIR = path.resolve('.pgdata');
const PUERTO = 5433;
const ENV = '.env';
const aleatorio = () => crypto.randomBytes(24).toString('base64url');

/* ---------- .env ---------- */
const leerEnv = (): Map<string, string> => {
  const m = new Map<string, string>();
  if (!fs.existsSync(ENV)) return m;
  for (const l of fs.readFileSync(ENV, 'utf8').split(/\r?\n/)) {
    const i = l.indexOf('=');
    if (i > 0 && !l.startsWith('#')) m.set(l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, ''));
  }
  return m;
};
const escribirEnv = (valores: Record<string, string>) => {
  const lineas = fs.existsSync(ENV) ? fs.readFileSync(ENV, 'utf8').split(/\r?\n/) : [];
  for (const [k, v] of Object.entries(valores)) {
    const i = lineas.findIndex((l) => l.startsWith(`${k}=`));
    const nueva = `${k}="${v}"`;
    if (i >= 0) lineas[i] = nueva; else lineas.push(nueva);
  }
  fs.writeFileSync(ENV, lineas.filter((l, i, a) => l !== '' || i < a.length - 1).join('\n') + '\n');
};

const env = leerEnv();
const nuevo = !fs.existsSync(path.join(DIR, 'PG_VERSION'));
if (nuevo && env.has('LOCAL_PG_SUPER_CLAVE')) {
  console.error('Hay credenciales locales en .env pero no existe .pgdata/. Borra las líneas *_DATABASE_URL y LOCAL_PG_SUPER_CLAVE de .env y vuelve a correr.');
  process.exit(1);
}
const superClave = env.get('LOCAL_PG_SUPER_CLAVE') ?? aleatorio();

const servidor = new EmbeddedPostgres({
  databaseDir: DIR,
  port: PUERTO,
  user: 'postgres',
  password: superClave,
  authMethod: 'scram-sha-256',
  persistent: true,
  // UTF-8 explícito (en Windows initdb toma WIN1252 del sistema) y orden alfabético en español (ICU).
  initdbFlags: ['--encoding=UTF8', '--locale=C', '--locale-provider=icu', '--icu-locale=es-CO'],
  postgresFlags: ['-c', 'listen_addresses=localhost'],
  onLog: () => {},
  onError: (e) => console.error(String(e)),
});

if (nuevo) {
  console.log('Creando la base local en .pgdata/ …');
  await servidor.initialise();
}
await servidor.start();

if (nuevo) {
  const claveOwner = aleatorio();
  const claveApp = aleatorio();
  const conectar = async (db: string) => {
    const c = new pg.Client({ host: 'localhost', port: PUERTO, user: 'postgres', password: superClave, database: db });
    await c.connect();
    return c;
  };
  const sup = await conectar('postgres');
  // Los nombres de rol son constantes; las contraseñas van como literal escapado por el servidor (format %L).
  for (const [rol, clave] of [['freire_owner', claveOwner], ['freire_app', claveApp]] as const) {
    const { rows } = await sup.query('SELECT format($1::text, $2::text) AS sql', [
      `CREATE ROLE ${rol} LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
      clave,
    ]);
    await sup.query(rows[0].sql);
  }
  for (const db of ['freire', 'freire_test']) {
    await sup.query(`CREATE DATABASE ${db} OWNER freire_owner`);
    await sup.query(`REVOKE ALL ON DATABASE ${db} FROM PUBLIC`);
    await sup.query(`GRANT CONNECT ON DATABASE ${db} TO freire_app`);
    const c = await conectar(db);
    await c.query('ALTER SCHEMA public OWNER TO freire_owner');
    await c.query('REVOKE ALL ON SCHEMA public FROM PUBLIC');
    await c.query('GRANT USAGE ON SCHEMA public TO freire_app');
    await c.end();
  }
  await sup.end();

  const url = (rol: string, clave: string, db: string) => `postgresql://${rol}:${clave}@localhost:${PUERTO}/${db}`;
  escribirEnv({
    LOCAL_PG_SUPER_CLAVE: superClave,
    DATABASE_URL: url('freire_app', claveApp, 'freire'),
    MIGRACIONES_DATABASE_URL: url('freire_owner', claveOwner, 'freire'),
    TEST_DATABASE_URL: url('freire_app', claveApp, 'freire_test'),
    TEST_MIGRACIONES_DATABASE_URL: url('freire_owner', claveOwner, 'freire_test'),
    ...(env.has('BETTER_AUTH_SECRET') ? {} : { BETTER_AUTH_SECRET: crypto.randomBytes(32).toString('base64url') }),
    ...(env.has('BETTER_AUTH_URL') ? {} : { BETTER_AUTH_URL: 'http://localhost:5260' }),
    ...(env.has('SEMILLA_CLAVE') ? {} : { SEMILLA_CLAVE: aleatorio().slice(0, 16) }),
  });
  console.log('Roles freire_owner / freire_app y bases freire / freire_test creados. Credenciales guardadas en .env.');
  console.log('Siguiente: en otra terminal → npm run db:migrar && npm run db:migrar:test && npm run db:semilla');
}

console.log(`Postgres local listo en localhost:${PUERTO}. Ctrl+C para detener.`);

let deteniendo = false;
const detener = async () => {
  if (deteniendo) return;
  deteniendo = true;
  await servidor.stop();
  process.exit(0);
};
process.on('SIGINT', detener);
process.on('SIGTERM', detener);
setInterval(() => {}, 1 << 30); // mantener vivo
