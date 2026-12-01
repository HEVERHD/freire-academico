# Plataforma académica · Centro de Enseñanza Freire

Aplicación web para que el **Centro de Enseñanza Freire** maneje en un solo lugar su vida académica: estudiantes con código único, cursos, docentes, notas, boletines y comunicación con las familias. Reemplaza las planillas en papel, los Excel sueltos y los boletines que se transcriben a mano.

> Nombre provisional del proyecto. Es una plataforma independiente, **para un solo colegio**. Lo propio de Freire (nombre, escala de notas, periodos, prefijo del código) vive en la tabla `configuracion`, no en el código. Así, si otro colegio la quisiera más adelante, bastaría con desplegar otra copia con su propia base de datos.

## ¿Quién la usa y qué ve?

| Rol | Qué puede hacer |
|---|---|
| **Directivo** (dirección / coordinación) | Ve y administra todo: estudiantes, cursos, docentes, acudientes y configuración del colegio. |
| **Docente** | Ve solo los cursos que dicta y a sus estudiantes. Más adelante: registrar notas y observaciones. |
| **Acudiente** (madre, padre o responsable) | Ve solo a los estudiantes a su cargo: notas, asistencia, observaciones y boletines. |
| **Estudiante** | Se ve solo a sí mismo. |

No hay registro público: las cuentas las crea el colegio.

## Estado actual

**Hecho (base de seguridad):**
- Inicio de sesión con correo y contraseña (Better Auth). Contraseñas con **Argon2id**, correo normalizado (minúsculas + dominio en Punycode), sesión en cookie **HttpOnly** guardada en la base, límite de 5 intentos por minuto, usuarios desactivables.
- Cuatro roles y permisos en **dos capas**:
  1. **Por acción** en la API (`lib/permisos.ts`): por ejemplo, solo un directivo crea estudiantes (los demás reciben 403).
  2. **Por objeto**: el repositorio filtra por relación (docente ↔ curso, acudiente ↔ estudiante) y, debajo, **RLS forzado en PostgreSQL** repite la misma regla. Pedir un estudiante ajeno devuelve 404 (no revela que existe).
- Modelo inicial: configuración del colegio, cursos, estudiantes (código `EST-2026-0001` generado por el servidor), acudientes y asignación docente–curso–materia.
- API: `GET /api/yo`, `GET /api/estudiantes`, `GET /api/estudiantes/:id`, `POST /api/estudiantes`. Errores en formato RFC 9457 sin detalle interno.
- Panel básico: ingreso, lista de estudiantes según el rol y salida.
- Cabeceras de seguridad: CSP con nonce, HSTS, `noindex`.

**Pendiente (depende de lo que confirme el colegio):**
- Escala de notas, periodos y cómo se calcula la nota final.
- Registro de notas por docente y cálculo de promedios.
- Boletines en PDF con un clic.
- Asistencia y observaciones.
- Notificaciones a acudientes.
- Panel de coordinación con alertas de estudiantes en riesgo.
- Gestión de usuarios desde el panel (hoy se crean con la semilla).
- Ingreso de estudiantes con su código, además del correo.

## Identidad visual

El logo está en `public/marca/` en PNG de 512 y 1024 px; `app/icon.png` es el favicon. La paleta sale de los colores del logo y está definida en `app/globals.css` como escalas 50–950 de Tailwind:

| Familia | Color del logo | Uso |
|---|---|---|
| `marca` (rojo) | `#DB161E` = `marca-600` | Botones principales (600, hover 700), franja superior, elementos de marca |
| `dorado` (amarillo) | `#F7C601` = `dorado-300` | Acentos y etiquetas destacadas, con texto `carbon-950` |
| `carbon` (gris) | `#3A3A3A` = `carbon-900` | Texto principal (900) y secundario (600 como mínimo), bordes y fondos |
| `laurel` (verde) | `#448B2C` = `laurel-600` | Éxito, «aprobado», confirmaciones |

Todas las combinaciones de texto que se usan cumplen contraste **WCAG AA**: blanco sobre `marca-600` da 5.1:1 y `carbon-600` sobre blanco da 4.7:1. Los errores van en `marca-700`/`800` sobre `marca-50` y siempre con ícono o texto, nunca solo con color, porque el rojo también es el color de marca.

## Stack

| Capa | Tecnología |
|---|---|
| App | Next.js 16 (App Router) + React 19 + TypeScript |
| Estilos | Tailwind CSS 4 |
| Base de datos | PostgreSQL 17: local con `embedded-postgres` (sin Docker), luego **Neon** |
| ORM | Prisma 7 (adaptador `pg`) |
| Autenticación | Better Auth + Argon2id (`hash-wasm`, WebAssembly: sin binarios nativos) |
| Validación | Zod |
| Pruebas | `node:test` |
| Despliegue (futuro) | Contenedor (`output: 'standalone'`) en GCP Cloud Run o AWS. **No Vercel.** |

## Correr en local

Requisitos: Node 22.18 o superior (probado con Node 24).

```powershell
npm ci
```

**1. Base de datos local.** Déjala corriendo en su propia terminal:

```powershell
npm run db:local
```

La primera vez crea `.pgdata/` y los roles `freire_owner` (migraciones) y `freire_app` (la app, sin DDL ni BYPASSRLS). También crea las bases `freire` y `freire_test`, y escribe en `.env` contraseñas y secretos aleatorios, sin mostrarlos.

**2. En otra terminal**, aplica las migraciones y los datos de prueba:

```powershell
npm run db:migrar
```

```powershell
npm run db:migrar:test
```

```powershell
npm run db:semilla
```

**3. La app:**

```powershell
npm run dev
```

Abre http://localhost:5260 e ingresa con un usuario de prueba. La contraseña de todos es el valor de `SEMILLA_CLAVE` en tu `.env`.

| Usuario | Rol | Qué debería ver |
|---|---|---|
| `directivo@freire.test` | Directivo | Los 4 estudiantes |
| `docente1@freire.test` | Docente (Matemáticas 6° A) | Valentina y Brayan |
| `docente2@freire.test` | Docente (Español 7° B) | Camila y Daniel |
| `acudiente1@freire.test` | Acudiente | Solo Valentina |
| `acudiente2@freire.test` | Acudiente | Solo Camila |
| `estudiante1@freire.test` | Estudiante | Solo Valentina (ella misma) |

Todos los datos son **ficticios**. Nunca se usan datos reales de estudiantes en pruebas.

## Pruebas

```powershell
npm test
```

- `tests/api.test.ts`: API sin base de datos: 401, 403 por rol, 404 por objeto ajeno, 400 por validación, CSRF, 415 y 429.
- `tests/permisos.test.ts`: matriz de roles, filtros por relación, Punycode y Argon2id.
- `tests/rls.integracion.test.ts`: **aislamiento RLS contra Postgres real** (`freire_test`) con el mismo rol que la app. Cubre dos familias, dos docentes, un estudiante, un usuario desactivado, escrituras prohibidas y DDL bloqueado. Necesita `npm run db:local` corriendo; si no hay base, se omite.

## Estructura

```
app/                    páginas (ingresar, panel) y rutas de API
lib/permisos.ts         roles y matriz de permisos por acción
lib/correo.ts           normalización de correos (Punycode)
lib/esquemas.ts         validación con Zod
lib/servidor/
  auth.ts               Better Auth (correo + contraseña, sin registro público)
  clave.ts              Argon2id
  sesion.ts             usuario de la sesión (rol y estado leídos de la base)
  db.ts                 Prisma + conUsuario() → fija app.usuario_id para RLS
  repositorio.ts        consultas con filtro por relación
  api.ts                núcleo de la API (dependencias inyectadas, probable sin base)
prisma/
  schema.prisma         modelo de datos
  migrations/           SQL; "rls" contiene las políticas y los permisos del rol de la app
  semilla.ts            datos ficticios de desarrollo
scripts/db-local.ts     Postgres local sin Docker
```

## Seguridad

- **Identidad solo desde la sesión.** El rol lo lee Postgres de la tabla `user` en cada consulta; el cliente no puede subirse de rol.
- **RLS forzado** en `configuracion`, `curso`, `estudiante`, `acudiente_estudiante` y `docente_curso`. Sin usuario fijado no se ve nada.
- **La app nunca usa el rol dueño.** Las migraciones corren aparte (en producción, desde el pipeline).
- **Secretos solo en `.env` local**, ignorado por git. En producción van en un gestor de secretos (Secret Manager / AWS Secrets Manager), nunca en `.env` desplegado.
- **Dependencias** con versiones exactas, `package-lock.json` y `npm ci`. Nada publicado hace menos de 7 días; `npm audit` sin vulnerabilidades.
- **Datos de menores (Ley 1581 de 2012):** antes de cargar datos reales se necesita la autorización de los acudientes y la política de tratamiento de datos del colegio. El colegio es el *responsable* de los datos y el proveedor de la plataforma, el *encargado*.

## Pasar a Neon

1. Crear el proyecto en Neon, en una región de AWS cercana, por ejemplo `us-east-1`.
2. Poner la URL del rol dueño en `MIGRACIONES_DATABASE_URL` y ejecutar `npm run db:migrar`.
3. Crear el rol `freire_app` **por SQL**, no desde la consola de Neon: allí los roles nacen con BYPASSRLS. Luego volver a aplicar los `GRANT` de la migración `rls`.
4. Poner la URL de `freire_app`, con *pooling*, en `DATABASE_URL`. En producción va en el gestor de secretos.
