/**
 * Sube los secretos de producción a Google Secret Manager SIN mostrarlos ni escribirlos en disco,
 * y le da a la cuenta de servicio de Cloud Run permiso de leer solo esos secretos.
 *
 *   $env:ARCHIVO_ENV = ".env.produccion"
 *   npm run gcp:secretos -- --proyecto mi-proyecto --cuenta freire-app@mi-proyecto.iam.gserviceaccount.com
 *
 * Secretos:
 *   freire-database-url        ← DATABASE_URL del archivo (rol freire_app, con pooling)   → lo lee Cloud Run
 *   freire-better-auth-secret  ← se genera aquí, aleatorio, solo si no existe              → lo lee Cloud Run
 *   freire-migraciones-url     ← MIGRACIONES_DATABASE_URL (rol dueño)                      → NO lo lee Cloud Run
 * Si un secreto ya existe, se agrega una versión nueva (salvo el de Better Auth: cambiarlo cierra
 * todas las sesiones; para rotarlo a propósito usa --rotar-auth).
 */
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const ARCHIVO = process.env.ARCHIVO_ENV ?? '.env';
process.loadEnvFile(ARCHIVO);
const { values } = parseArgs({ options: { proyecto: { type: 'string' }, cuenta: { type: 'string' }, 'rotar-auth': { type: 'boolean' } } });
const proyecto = values.proyecto ?? '';
const cuenta = values.cuenta ?? '';
if (!/^[a-z][a-z0-9-]{4,29}$/.test(proyecto) || !/^[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/.test(cuenta)) {
  console.error('Uso: npm run gcp:secretos -- --proyecto <id-del-proyecto> --cuenta <cuenta>@<proyecto>.iam.gserviceaccount.com');
  process.exit(1);
}
const limpio = (k: string) => (process.env[k] ?? '').replace(/^"|"$/g, '').trim();
const databaseUrl = limpio('DATABASE_URL');
const migracionesUrl = limpio('MIGRACIONES_DATABASE_URL');
if (!databaseUrl.startsWith('postgresql://') || !migracionesUrl.startsWith('postgresql://')) {
  console.error(`Faltan DATABASE_URL o MIGRACIONES_DATABASE_URL en ${ARCHIVO} (corre antes db:migrar y db:rol-app).`);
  process.exit(1);
}
if (databaseUrl.includes('localhost') || migracionesUrl.includes('localhost')) {
  console.error(`${ARCHIVO} apunta a la base local. Usa el archivo de producción.`);
  process.exit(1);
}

/** gcloud con el valor por stdin (nunca como argumento ni en pantalla). */
const gcloud = (args: string[], entrada?: string) =>
  spawnSync('gcloud', [...args, `--project=${proyecto}`, '--quiet'], {
    input: entrada,
    encoding: 'utf8',
    shell: process.platform === 'win32', // en Windows gcloud es gcloud.cmd
    stdio: [entrada === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
  });
const existe = (nombre: string) => gcloud(['secrets', 'describe', nombre]).status === 0;

function guardar(nombre: string, valor: string, reemplazar: boolean) {
  if (!existe(nombre)) {
    const r = gcloud(['secrets', 'create', nombre, '--replication-policy=automatic', '--data-file=-'], valor);
    if (r.status !== 0) throw new Error(`No se pudo crear ${nombre}: ${r.stderr.split('\n')[0]}`);
    console.log(`✓ ${nombre} creado`);
  } else if (reemplazar) {
    const r = gcloud(['secrets', 'versions', 'add', nombre, '--data-file=-'], valor);
    if (r.status !== 0) throw new Error(`No se pudo actualizar ${nombre}: ${r.stderr.split('\n')[0]}`);
    console.log(`✓ ${nombre}: versión nueva`);
  } else {
    console.log(`• ${nombre} ya existe (sin cambios)`);
  }
}

function permitirLectura(nombre: string) {
  const r = gcloud(['secrets', 'add-iam-policy-binding', nombre, `--member=serviceAccount:${cuenta}`, '--role=roles/secretmanager.secretAccessor']);
  if (r.status !== 0) throw new Error(`No se pudo dar acceso a ${nombre}: ${r.stderr.split('\n')[0]}`);
  console.log(`✓ ${cuenta.split('@')[0]} puede leer ${nombre}`);
}

guardar('freire-database-url', databaseUrl, true);
guardar('freire-better-auth-secret', crypto.randomBytes(32).toString('base64url'), Boolean(values['rotar-auth']));
guardar('freire-migraciones-url', migracionesUrl, true);
permitirLectura('freire-database-url');
permitirLectura('freire-better-auth-secret');
console.log('\nListo. freire-migraciones-url queda guardado para el pipeline de migraciones; Cloud Run no tiene acceso a él.');
