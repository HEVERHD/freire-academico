/** Aplica las migraciones a la base de pruebas (freire_test) con el rol dueño. */
import { spawnSync } from 'node:child_process';

process.loadEnvFile('.env');
const url = process.env.TEST_MIGRACIONES_DATABASE_URL;
if (!url) {
  console.error('Falta TEST_MIGRACIONES_DATABASE_URL en .env (corre primero npm run db:local).');
  process.exit(1);
}
const r = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, MIGRACIONES_DATABASE_URL: url },
});
process.exit(r.status ?? 1);
