import { defineConfig } from 'prisma/config';

// Prisma 7 no carga .env solo. En local se lee .env (ignorado por git); en el pipeline,
// la variable viene del gestor de secretos. loadEnvFile no pisa variables ya definidas.
try { process.loadEnvFile('.env'); } catch { /* sin .env: se usan las variables del entorno */ }

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Las migraciones usan el rol dueño. La app usa DATABASE_URL (rol freire_app).
  datasource: { url: process.env.MIGRACIONES_DATABASE_URL ?? '' },
});
