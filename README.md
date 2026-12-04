# Plataforma académica · Centro de Enseñanza Freire

Aplicación web para que el **Centro de Enseñanza Freire** maneje en un solo lugar su vida académica: estudiantes con código único, cursos, docentes, notas, boletines y comunicación con las familias. Reemplaza las planillas en papel, los Excel sueltos y los boletines que se transcriben a mano.

> Nombre provisional del proyecto. Es una plataforma independiente, **para un solo colegio**. Lo propio de Freire (nombre, escala de notas, periodos, prefijo del código) vive en la tabla `configuracion`, no en el código. Así, si otro colegio la quisiera más adelante, bastaría con desplegar otra copia con su propia base de datos.

## ¿Quién la usa y qué ve?

| Rol | Qué puede hacer |
|---|---|
| **Directivo** (dirección / coordinación) | Resumen del colegio con alerta temprana, todas las planillas, boletines por curso y la configuración completa. |
| **Docente** (profesor) | Sus cursos y materias, planilla de notas con actividades y pesos, observaciones de sus estudiantes. Solo ve y califica lo que tiene asignado. |
| **Acudiente** (madre, padre o responsable del estudiante) | Notas, observaciones y boletines de **sus** estudiantes; si tiene varios hijos, ve a todos. |
| **Estudiante** | Sus propias notas, observaciones y boletines. |

No hay registro público: las cuentas las crea el colegio.

## Funcionalidades

**Todo configurable** (pantalla *Configuración*, solo directivo):
- Nombre, lema, año lectivo y prefijo del código de estudiante.
- Escala de notas (por ejemplo 1.0–5.0 o 0–10), nota aprobatoria y decimales.
- Periodos: cuántos son y cuánto pesa cada uno (deben sumar 100 %). Se pueden **cerrar**: el docente ya no puede cambiar esas notas.
- Niveles de desempeño (por ejemplo Bajo / Básico / Alto / Superior) con sus rangos, validados para que cubran toda la escala sin huecos.
- Materias, cursos y asignación docente → curso → materia.

**Notas:** cada docente crea actividades con su peso dentro del periodo (taller 30 %, evaluación 40 %…). La planilla guarda cada nota al salir de la casilla, calcula el promedio en vivo y muestra el desempeño. Si los pesos no suman 100 %, se calcula el acumulado con lo registrado.

**Importar estudiantes** (*Usuarios → Importar desde Excel*, solo directivo): «Lista rápida» matricula un curso pegando el listado tal como lo tiene el colegio (quita la numeración, ignora títulos y separa nombres y apellidos); «Plantilla completa» además crea las cuentas de los acudientes y los vincula. Siempre hay una vista previa editable, todo se guarda en una sola transacción y un listado importado dos veces no duplica a nadie. La lógica de lectura está en `lib/importar.ts`, con pruebas.

**Recorrido guiado:** la primera vez en *Inicio* sale un recorrido general según el rol, y la primera vez en cada pantalla (Configuración, Usuarios, Pagos, planilla de notas, asistencia, comunicados, boletines, ficha del estudiante, notificaciones) uno que explica cómo se usa. Se puede omitir y repetir con el botón «?». El contenido está en `lib/recorridos.ts`; que ya se vio se guarda solo en el navegador.

**Cerrar sesión** pide confirmación con un diálogo amable.

**Cálculo** (`lib/calculos.ts`, funciones puras con pruebas):
- Nota del periodo = promedio ponderado de sus actividades.
- Nota final = promedio ponderado de los periodos con nota (acumulado).
- Desempeño = nivel en el que cae la nota ya redondeada.

**Boletines:** por estudiante o por curso completo, uno por hoja A4, con logo, notas por periodo, acumulado, desempeño, escala, observaciones visibles y firmas. «Imprimir / Guardar PDF» usa el navegador; no requiere servicios externos.

**Inicio según el rol:**
- Directivo: métricas, promedio por curso, distribución por desempeño y **alerta temprana**, con las materias por debajo de la nota aprobatoria.
- Docente: tarjetas de cada curso y materia con promedio, actividades y estudiantes en riesgo.
- Acudiente y estudiante: notas por materia, acumulado y observaciones.

**Observaciones** (felicitación, seguimiento, compromiso): las escribe el docente o el directivo, y pueden ser visibles para el acudiente o solo internas.

**Asistencia:**
- El docente pasa lista desde el celular: todos empiezan como presentes y solo se marcan las novedades (tarde, ausente, excusa con motivo).
- El acudiente ve el porcentaje de asistencia y la lista de fallas.
- El directivo ve la asistencia por curso y los ausentes del día.
- La base no permite registrar fechas futuras.

**Usuarios y acudientes** (pantalla *Usuarios*, solo directivo):
- Crea cuentas de cualquier rol con una **contraseña temporal** que se muestra una sola vez; la app obliga a cambiarla en el primer ingreso.
- Restablece contraseñas cerrando las sesiones de esa cuenta, y activa o desactiva cuentas.
- Vincula acudientes con uno o varios estudiantes, con su parentesco.
- Matricula estudiantes (el código se genera solo), los cambia de curso y les vincula una cuenta propia.

**Gráficas y Excel:**
- La ficha del estudiante muestra la evolución del promedio por periodo, con la línea de la nota aprobatoria.
- La planilla y el consolidado del curso se descargan en CSV para Excel en español: tildes, `;` y coma decimal, protegido contra inyección de fórmulas.

**App instalable (PWA):** manifiesto, íconos con el escudo y service worker. Se instala en Android desde el aviso de la app; en iPhone, con Compartir → «Agregar a inicio». Por privacidad, el service worker **no guarda páginas ni datos**: solo archivos estáticos y una página «sin conexión».

**Diseño para celular:** todas las pantallas se adaptan a teléfonos. Por ejemplo, en la ficha del estudiante la tabla de notas se convierte en tarjetas, y la planilla se desplaza con la columna de nombres fija.

**Comunicados** (circulares):
- El directivo publica a todo el colegio o a un curso; el docente, solo a los cursos donde dicta.
- Las familias confirman que leyeron, y quien publica ve «11 de 23 familias leyeron», con la lista de quién falta.
- Al publicar, se avisa a las familias destinatarias.

**Notificaciones** (campanita): se crean solas cuando…
- un estudiante falta o llega tarde;
- le ponen una nota por debajo de la aprobatoria;
- hay una observación visible para la familia;
- llega un comunicado;
- se cierra un periodo y el boletín ya está disponible.

Cada persona ve solo las suyas, y la base rechaza enlaces externos dentro de ellas.

**Modo presentación:** botones en la pantalla de ingreso para entrar con un clic como directivo, docente, acudiente o estudiante.
- Solo aparece si el servidor tiene `MODO_DEMO="true"`, y solo sirve para las cuentas ficticias `@freire.test`.
- El servidor inicia sesión con la contraseña de demo (`SEMILLA_CLAVE`), que nunca llega al navegador.
- **En producción no se define.**

**Pagos y cartera** (directivo; el acudiente ve su estado de cuenta):
- **Todo configurable** en *Configuración → Pagos*:
  - día límite de pago (por defecto el 5) y meses que se cobran (por ejemplo, febrero a noviembre);
  - matrícula y mes en que vence;
  - valor general y valor por grado;
  - recargo por mora (fijo o porcentaje);
  - descuento por hermanos (a partir del segundo hijo del mismo acudiente) y por pronto pago (si se paga hasta cierto día);
  - días de anticipación del recordatorio.
- «Generar cobros del año» crea la matrícula y las mensualidades de cada estudiante. No duplica.
- Al registrar un pago (efectivo, transferencia, Nequi, Daviplata) se calcula el total de ese día (recargo o pronto pago) y se genera un **recibo consecutivo para imprimir**. La familia recibe el aviso.
- Cartera por mes con lo recaudado, lo que falta por cobrar, las familias al día y la cartera vencida del año. Incluye filtros, búsqueda, recordatorios con un clic y descarga a Excel.
- Los pagos no se borran: se **anulan** y quedan registrados.
- Por RLS, lo financiero solo lo ven el directivo y el acudiente del estudiante; docentes y cuentas de estudiante no.
- **La mora no bloquea boletines ni el acceso.** La jurisprudencia colombiana no permite retener calificaciones por deudas.

**Pendiente:** pago en línea (PSE, tarjeta, Nequi) con una pasarela colombiana; los datos de tarjeta irían directo a la pasarela. Recordatorios automáticos diarios (Cloud Scheduler), envío real por WhatsApp o correo, ingreso con código de estudiante, horarios y calendario.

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
| Despliegue | Vercel (Next.js Functions) + PostgreSQL en Neon. El modo `standalone` se conserva para despliegues alternativos en contenedor. |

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
| `directivo@freire.test` | Directivo | Todo: 3 cursos, 24 estudiantes, configuración |
| `docente1@freire.test` | Docente: Matemáticas y Ciencias Naturales en 4° y 5° | Sus 4 planillas |
| `docente2@freire.test` | Docente: Lengua, Sociales e Inglés en 4° y 5° | Sus 6 planillas |
| `docente3@freire.test` | Docente titular de 3° y Artística | Sus 8 planillas |
| `acudiente1@freire.test` | Acudiente (madre de Valentina y Samuel) | Sus 2 hijos |
| `acudiente2@freire.test` | Acudiente (padre de Camila) | Solo Camila |
| `estudiante1@freire.test` | Estudiante (Valentina, 5° A) | Solo ella misma |

Con `MODO_DEMO="true"` en tu `.env` aparecen los botones de **modo presentación** en la pantalla de ingreso. Para la demo, el orden sugerido es: directivo (inicio y alerta temprana) → docente (asistencia y planilla) → acudiente (campanita y comunicado por confirmar) → directivo (comunicados con «X de Y familias leyeron»).

Para probar la creación de cuentas, entra como directivo y crea una en *Usuarios*. Con la contraseña temporal que aparece, ingresa en otra ventana privada: la app te pedirá cambiarla.

La semilla deja los periodos 1 y 2 cerrados, el 3 en curso con 2 de 3 actividades calificadas y el 4 vacío. Algunos estudiantes quedan por debajo de 3.0 para que se vea la alerta temprana. `npm run db:semilla` **borra y recrea** los datos académicos locales (los usuarios de prueba se conservan) e incluye la asistencia de noviembre. Solo corre contra `localhost`.

Todos los datos son **ficticios**. Nunca se usan datos reales de estudiantes en pruebas.

## Pruebas

```powershell
npm test
```

- `tests/api.test.ts`: API sin base de datos: 401, 403 por rol, 404 por objeto ajeno, 400 por validación, CSRF, 415 y 429.
- `tests/permisos.test.ts`: matriz de roles, filtros por relación, Punycode y Argon2id.
- `tests/calculos.test.ts`: redondeo, promedios ponderados, nota final, niveles y validaciones de configuración.
- `tests/acciones.test.ts`: acciones del servidor (401 / 429 / 403 / 400, errores internos ocultos) y armado de calificaciones.
- `tests/pagos.test.ts`: cálculo de cobros (pronto pago, recargo fijo o porcentual, hermanos, abonos, pagos anulados y estados).
- `tests/pro.test.ts`: modo presentación (apagado por defecto, solo cuentas `.test`), comunicados, asistencia, contraseñas temporales y cambio obligatorio, permisos de gestión de usuarios, CSV para Excel (incluida la inyección de fórmulas) y permisos de las descargas.
- `tests/rls.integracion.test.ts`: **aislamiento RLS contra Postgres real** (`freire_test`) con el mismo rol que la app. Cubre:
  - qué ve cada rol;
  - que el docente no califique materias ajenas, periodos cerrados ni estudiantes de otro curso;
  - notas fuera de escala rechazadas por la base;
  - observaciones internas ocultas al acudiente;
  - que nadie firme a nombre de otro;
  - asistencia por rol y sin fechas futuras;
  - comunicados por curso, lecturas y notificaciones privadas;
  - el docente solo ve los acudientes de sus estudiantes;
  - pagos visibles solo para el directivo y el acudiente; solo el directivo registra, a su nombre;
  - DDL bloqueado.

  Necesita `npm run db:local` corriendo; si no hay base, se omite.

## Estructura

```
app/(app)/              pantallas con sesión: panel, notas, estudiantes, boletines, configuración
app/boletin/            boletines para imprimir (estudiante y curso completo)
app/acciones.ts         server actions (sesión → permiso → Zod → lógica)
lib/calculos.ts         cálculo de notas (puro)
lib/resumen.ts          calificaciones por materia y periodo (puro)
lib/servidor/academico.ts  lógica académica sobre la base (RLS + filtro por relación)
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
- **Secretos solo en `.env` local**, ignorado por git. En producción configúralos como variables cifradas del proveedor (Vercel Environment Variables o un gestor de secretos); nunca los incluyas en el repositorio ni en una imagen.
- **Dependencias** con versiones exactas, `package-lock.json` y `npm ci`. Nada publicado hace menos de 7 días; `npm audit` sin vulnerabilidades.
- **Datos de menores (Ley 1581 de 2012):** antes de cargar datos reales se necesita la autorización de los acudientes y la política de tratamiento de datos del colegio. El colegio es el *responsable* de los datos y el proveedor de la plataforma, el *encargado*.

## Despliegue

Guía paso a paso (Vercel + Neon, variables y migraciones): **[DESPLIEGUE.md](DESPLIEGUE.md)**.

Scripts de producción (todos leen el archivo indicado en `ARCHIVO_ENV`):

| Script | Para qué |
|---|---|
| `npm run db:migrar` | Aplica las migraciones con el rol dueño |
| `npm run db:rol-app` | Crea `freire_app` por SQL con permisos mínimos y guarda `DATABASE_URL` sin mostrarla (`--solo-permisos` para re-aplicarlos) |
| `npm run db:inicializar -- --nombre … --correo …` | Configuración por defecto y primer directivo con contraseña temporal |
| `npm run gcp:secretos -- --proyecto … --cuenta …` | Sube los secretos a Secret Manager y da acceso solo a la cuenta de la app |
