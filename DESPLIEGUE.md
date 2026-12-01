# Despliegue: Vercel + Neon

La aplicación usa Next.js 16, PostgreSQL y Prisma 7. Vercel construye Next.js como funciones; no se debe configurar un directorio de salida estático ni usar el servidor del Dockerfile.

> Este repositorio se documentó inicialmente con Vercel excluido por el tratamiento de datos de menores. Antes de cargar datos reales, confirma que el colegio aprueba Vercel y tiene cubiertos el contrato de encargado, las autorizaciones y la política de tratamiento. Usa datos ficticios mientras tanto.

## 1. Preparar Neon

1. Crea una base PostgreSQL en Neon, preferiblemente en la región más cercana a la región de funciones elegida en Vercel.
2. Prepara el esquema y las políticas RLS con las migraciones del proyecto. Las migraciones se ejecutan con el usuario dueño, usando una conexión directa (sin `-pooler`).
3. Configura el usuario de ejecución `freire_app` con permisos mínimos y RLS, y usa su URL con pooling para `DATABASE_URL`.
4. Inicializa la configuración y la cuenta directiva una sola vez con `npm run db:inicializar -- --nombre "Nombre Apellido" --correo "correo@dominio.com"` desde un entorno confiable. No uses cuentas demo con datos reales.

No pongas la URL del usuario dueño en Vercel. `MIGRACIONES_DATABASE_URL` solo se usa al ejecutar migraciones desde una terminal o un pipeline protegido.

## 2. Configurar el proyecto de Vercel

Importa el repositorio como proyecto Next.js y deja que Vercel detecte el framework. Configura **Node.js 24.x** en *Settings → Build and Deployment → Node.js Version*. El `package.json` fija `24.x` y el build existente ejecuta `prisma generate && next build`.

En *Settings → Environment Variables*, agrega estas variables para **Production**:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | URL de Neon del usuario `freire_app`, con pooling |
| `BETTER_AUTH_SECRET` | Secreto aleatorio de al menos 32 caracteres |
| `BETTER_AUTH_URL` | URL pública exacta, por ejemplo `https://freire-academico.vercel.app` |

No agregues `MIGRACIONES_DATABASE_URL`, `TEST_DATABASE_URL`, `TEST_MIGRACIONES_DATABASE_URL`, `LOCAL_PG_SUPER_CLAVE` ni `SEMILLA_CLAVE` a Production. No copies el `.env` local al repositorio ni al despliegue.

Para Preview, usa una base de datos separada con datos ficticios, un secreto distinto y una URL estable de Preview. No conectes previews a la base de producción.

Deja el comando de build como `npm run build` y el output directory en automático. `next.config.ts` omite `output: 'standalone'` cuando Vercel construye el proyecto; los demás despliegues en contenedor aún lo utilizan.

## 3. Ejecutar migraciones y desplegar

Antes del primer despliegue y de cada cambio que agregue una migración, ejecuta `npm run db:migrar` desde un entorno confiable con `MIGRACIONES_DATABASE_URL` apuntando a la base correcta. En local, el proyecto carga `.env` automáticamente; para otro archivo puedes definir `ARCHIVO_ENV` antes del comando. Nunca ejecutes migraciones desde el build de cada instancia serverless.

Después de guardar las variables, crea un nuevo despliegue de Production. Los cambios en variables solo se aplican a nuevos despliegues. Al abrir la URL, debe aparecer el inicio de sesión; ingresa con la cuenta directiva inicial y cambia su contraseña temporal.

## 4. Errores de ejecución

- **500 en `/` o #441 de React:** revisa *Vercel → Project → Logs* para el error de la función. Comprueba que `DATABASE_URL`, `BETTER_AUTH_SECRET` y `BETTER_AUTH_URL` estén definidas para Production, que la URL use el rol `freire_app` y que las migraciones estén aplicadas.
- **Error de CSP por estilos:** `proxy.ts` genera un nonce por solicitud y permite atributos de estilo para navegadores que no implementan `style-src-attr`.
- **Error al conectar a Neon:** confirma el endpoint con pooling para la app y la disponibilidad de la base desde la región de funciones.

Al cambiar una variable en Vercel, vuelve a desplegar para que el nuevo valor entre en vigor.
