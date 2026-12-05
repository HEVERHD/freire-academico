import type { Rol } from './permisos.ts';

/**
 * Contenido de los recorridos guiados. El general sale en el inicio; los de sección explican
 * la pantalla en la que está la persona. Cada paso señala un elemento con data-tour="…";
 * si ese elemento no está en pantalla (por ejemplo, no hay datos todavía), el paso se salta.
 */

export interface Paso {
  /** data-tour del elemento a resaltar; sin objetivo, el paso sale centrado */
  objetivo?: string;
  titulo: string;
  texto: string;
}

export interface Seccion {
  /** Se usa para recordar si ya se vio */
  clave: string;
  ruta: RegExp;
  icono: string;
  nombre: string;
  /** Texto de la bienvenida; puede cambiar según el rol */
  descripcion: string | Partial<Record<Rol, string>>;
  pasos: Partial<Record<Rol, Paso[]>>;
}

export const AL_FINAL_GENERAL: Paso = {
  objetivo: 'ayuda',
  titulo: 'Ayuda en cada pantalla',
  texto: 'Toca este botón en cualquier pantalla y te explicamos cómo se usa. Desde Inicio repites este recorrido.',
};

export const AL_FINAL_SECCION: Paso = {
  objetivo: 'ayuda',
  titulo: '¿Dudas en otra pantalla?',
  texto: 'Toca «?» donde estés y te explicamos esa pantalla. Desde Inicio vuelves a ver el recorrido general.',
};

/* ═════════════ Recorrido general (Inicio) ═════════════ */

export const GENERAL: Record<Rol, Paso[]> = {
  DIRECTIVO: [
    { objetivo: 'metricas', titulo: 'Tu colegio de un vistazo', texto: 'Estudiantes, promedio general, asistencia de los últimos 30 días y cuántos estudiantes están en riesgo.' },
    { objetivo: 'alerta', titulo: 'Alerta temprana', texto: 'Aquí aparecen las materias con acumulado por debajo de la nota para aprobar. Toca un estudiante para ver su ficha.' },
    { objetivo: 'nav-/notas', titulo: 'Notas', texto: 'Todas las planillas del colegio: actividades, porcentajes y promedios que se calculan solos.' },
    { objetivo: 'nav-/asistencia', titulo: 'Asistencia', texto: 'Pasa lista en segundos. Las familias reciben aviso si su hijo faltó o llegó tarde.' },
    { objetivo: 'nav-/comunicados', titulo: 'Comunicados', texto: 'Envía circulares a todo el colegio o a un curso y mira cuántas familias ya las leyeron.' },
    { objetivo: 'nav-/boletines', titulo: 'Boletines', texto: 'Genera los boletines de un curso completo con un clic, listos para imprimir o guardar en PDF.' },
    { objetivo: 'nav-/pagos', titulo: 'Pagos y cartera', texto: 'Mensualidades, recargos y descuentos según tus reglas. Registra pagos y entrega recibos al instante.' },
    { objetivo: 'nav-/usuarios', titulo: 'Usuarios', texto: 'Crea cuentas para docentes y familias, vincula acudientes con sus hijos y matricula estudiantes.' },
    { objetivo: 'nav-/configuracion', titulo: 'Configuración', texto: 'Escala de notas, periodos, materias, cursos, docentes y reglas de pago: todo se ajusta aquí, sin programar.' },
    { objetivo: 'campana', titulo: 'Notificaciones', texto: 'La campanita te avisa de las novedades importantes.' },
  ],
  DOCENTE: [
    { objetivo: 'materias', titulo: 'Tus cursos y materias', texto: 'Cada tarjeta muestra el promedio del periodo y cuántos estudiantes necesitan apoyo. Tócala para abrir la planilla.' },
    { objetivo: 'tomar-asistencia', titulo: 'Asistencia en segundos', texto: 'Todos empiezan como presentes; solo marcas las novedades. La familia se entera al instante.' },
    { objetivo: 'nav-/notas', titulo: 'Planillas de notas', texto: 'Crea actividades con su porcentaje y escribe las notas: se guardan solas y el promedio se calcula al momento.' },
    { objetivo: 'nav-/estudiantes', titulo: 'Tus estudiantes', texto: 'Ficha de cada estudiante con su evolución, asistencia y observaciones para la familia.' },
    { objetivo: 'nav-/comunicados', titulo: 'Comunicados del curso', texto: 'Envía avisos a las familias de tus cursos y mira quién ya los leyó.' },
    { objetivo: 'campana', titulo: 'Notificaciones', texto: 'La campanita te avisa de las novedades importantes.' },
  ],
  ACUDIENTE: [
    { objetivo: 'hijo', titulo: 'Así va tu estudiante', texto: 'Su promedio, asistencia y la nota de cada materia en el periodo actual. Toca «Ver detalle» para ver su evolución.' },
    { objetivo: 'nav-/comunicados', titulo: 'Comunicados', texto: 'Las circulares del colegio. Si te piden confirmar que las leíste, lo haces con un toque.' },
    { objetivo: 'nav-/boletines', titulo: 'Boletines', texto: 'Los boletines de cada periodo, listos para ver, imprimir o guardar.' },
    { objetivo: 'nav-/pagos', titulo: 'Pagos', texto: 'Tu estado de cuenta: lo que está al día, lo pendiente y los recibos de cada pago.' },
    { objetivo: 'campana', titulo: 'Te avisamos de todo', texto: 'Faltas, notas que necesitan refuerzo, observaciones de los docentes, comunicados y pagos: todo llega a la campanita.' },
  ],
  ESTUDIANTE: [
    { objetivo: 'hijo', titulo: 'Así vas', texto: 'Tu promedio, tu asistencia y la nota de cada materia en el periodo actual.' },
    { objetivo: 'nav-/comunicados', titulo: 'Comunicados', texto: 'Las circulares del colegio para ti y tu familia.' },
    { objetivo: 'nav-/boletines', titulo: 'Boletines', texto: 'Tus boletines de cada periodo.' },
    { objetivo: 'campana', titulo: 'Notificaciones', texto: 'Aquí llegan los avisos importantes.' },
  ],
};

/* ═════════════ Recorridos por sección ═════════════ */

const PLANILLA: Paso[] = [
  { objetivo: 'nts-periodos', titulo: 'Elige el periodo', texto: 'Cada periodo tiene sus propias actividades. El candado 🔒 indica que está cerrado y ya no se pueden cambiar notas.' },
  { objetivo: 'nts-resumen', titulo: 'Resumen del curso', texto: 'Promedio, cuántos aprueban, cuántos van por debajo y si los porcentajes de las actividades ya suman 100 %.' },
  { objetivo: 'nts-actividad', titulo: 'Actividades', texto: 'Cada columna es una actividad con su porcentaje. Desde su encabezado la puedes editar o eliminar.' },
  { objetivo: 'nts-celda', titulo: 'Escribe las notas', texto: 'Se guardan solas al salir de la casilla. Enter baja al siguiente estudiante y dejar la casilla vacía borra la nota.' },
  { objetivo: 'nts-promedio', titulo: 'Nota del periodo', texto: 'Se calcula al momento con los porcentajes y muestra el nivel de desempeño con su color.' },
  { objetivo: 'nts-nueva', titulo: 'Nueva actividad', texto: 'Ponle nombre, porcentaje y fecha. Te sugerimos el porcentaje que falta para llegar al 100 %.' },
  { objetivo: 'nts-excel', titulo: 'Descargar en Excel', texto: 'La planilla completa del periodo, lista para abrir en Excel.' },
];

const TOMAR_LISTA: Paso[] = [
  { objetivo: 'ast-fecha', titulo: 'La fecha', texto: 'Empieza en hoy. Elige otro día si necesitas registrar o corregir una asistencia anterior.' },
  { objetivo: 'ast-estados', titulo: 'Marca solo las novedades', texto: 'Todos empiezan como presentes. Toca Ausente, Tarde o Excusa cuando aplique y, si quieres, escribe el motivo.' },
  { objetivo: 'ast-conteo', titulo: 'El conteo', texto: 'Cuántos van en cada estado mientras pasas lista.' },
  { objetivo: 'ast-guardar', titulo: 'Guarda', texto: 'Toca «Guardar asistencia». Las familias de quienes faltaron o llegaron tarde reciben un aviso.' },
];

const FICHA_PERSONAL: Paso[] = [
  { objetivo: 'fic-resumen', titulo: 'El estudiante de un vistazo', texto: 'Curso, código, acudientes, promedio general y asistencia.' },
  { objetivo: 'fic-evolucion', titulo: 'Evolución', texto: 'Cómo ha ido su promedio periodo a periodo.' },
  { objetivo: 'fic-calificaciones', titulo: 'Calificaciones', texto: 'La nota de cada materia en cada periodo del año.' },
  { objetivo: 'fic-asistencia', titulo: 'Asistencia', texto: 'Presentes, tardes, ausencias y excusas, con la fecha y el motivo de cada novedad.' },
  { objetivo: 'fic-observaciones', titulo: 'Observaciones', texto: 'Felicitaciones, seguimientos y compromisos. Las marcadas «Interna» no las ve la familia.' },
  { objetivo: 'fic-nueva-obs', titulo: 'Escribe una observación', texto: 'Elige el tipo y escribe. Si la dejas visible para el acudiente, la familia recibe un aviso.' },
  { objetivo: 'fic-boletin', titulo: 'Boletín', texto: 'Abre su boletín del periodo actual, listo para imprimir.' },
];

const FICHA_FAMILIA = (tu: boolean): Paso[] => [
  { objetivo: 'fic-resumen', titulo: tu ? 'Así vas' : 'Así va tu estudiante', texto: 'Promedio general y asistencia del año.' },
  { objetivo: 'fic-evolucion', titulo: 'Evolución', texto: 'Cómo ha ido el promedio periodo a periodo.' },
  { objetivo: 'fic-calificaciones', titulo: 'Calificaciones', texto: 'La nota de cada materia en cada periodo del año.' },
  { objetivo: 'fic-asistencia', titulo: 'Asistencia', texto: 'Presentes, tardes, ausencias y excusas, con la fecha de cada novedad.' },
  { objetivo: 'fic-observaciones', titulo: 'Observaciones', texto: 'Lo que escriben los docentes: felicitaciones, seguimientos y compromisos.' },
  { objetivo: 'fic-boletin', titulo: 'Boletín', texto: 'Ábrelo para verlo, imprimirlo o guardarlo en PDF.' },
];

const NOTIFICACIONES: Paso[] = [
  { objetivo: 'ntf-lista', titulo: 'Tus avisos', texto: 'Los nuevos salen resaltados con un punto rojo. Toca uno para ir directo a lo que pasó.' },
  { objetivo: 'ntf-marcar', titulo: 'Marcar todas como leídas', texto: 'Deja la campanita en cero con un toque.' },
];

const BOLETINES_FAMILIA = (tu: boolean): Paso[] => [
  { objetivo: 'bol-estudiante', titulo: tu ? 'Tus boletines' : 'Boletines de tus estudiantes', texto: tu ? 'Aquí están tus boletines del año.' : 'Una tarjeta por cada estudiante a tu cargo.' },
  { objetivo: 'bol-periodos', titulo: 'Elige el periodo', texto: 'Se abre el boletín listo para ver, imprimir o guardar en PDF. El periodo actual está resaltado.' },
];

export const SECCIONES: Seccion[] = [
  {
    clave: 'configuracion',
    ruta: /^\/configuracion$/,
    icono: '⚙️',
    nombre: 'Configuración',
    descripcion: 'Aquí defines cómo funciona el colegio. Lo que cambies se aplica en toda la plataforma, sin programar.',
    pasos: {
      DIRECTIVO: [
        { objetivo: 'cfg-colegio', titulo: 'Colegio y escala de notas', texto: 'Nombre, año lectivo, la escala (por ejemplo 1.0 a 5.0) y la nota mínima para aprobar. Planillas y boletines usan estos valores.' },
        { objetivo: 'cfg-periodos', titulo: 'Periodos y su peso', texto: 'Cuántos periodos tiene el año y cuánto vale cada uno en la nota final. La suma debe dar 100 %.' },
        { objetivo: 'cfg-cerrar', titulo: 'Cerrar un periodo', texto: 'Al terminar un periodo, ciérralo: los docentes ya no podrán cambiar notas. Si hace falta corregir, lo vuelves a abrir con el mismo botón.' },
        { objetivo: 'cfg-niveles', titulo: 'Niveles de desempeño', texto: 'Bajo, Básico, Alto, Superior… Los rangos deben cubrir toda la escala sin huecos y aparecen en los boletines.' },
        { objetivo: 'cfg-materias', titulo: 'Materias', texto: 'Agrega las materias del colegio. Si desactivas una, ya no se puede asignar, pero sus notas se conservan.' },
        { objetivo: 'cfg-cursos', titulo: 'Cursos del año', texto: 'Los grupos del año lectivo, por ejemplo 1° A u 8° A.' },
        { objetivo: 'cfg-pagos', titulo: 'Reglas de pago', texto: 'Día límite, mensualidad y matrícula por grado, recargo por mora y descuento por pronto pago. Aplican a los cobros que se generen después del cambio.' },
        { objetivo: 'cfg-docentes', titulo: 'Asignar docentes', texto: 'Elige docente, curso y materia. Cada docente solo ve y califica lo que tenga asignado aquí.' },
      ],
    },
  },
  {
    clave: 'usuarios',
    ruta: /^\/usuarios$/,
    icono: '👥',
    nombre: 'Usuarios y estudiantes',
    descripcion: 'Aquí das acceso a docentes y familias, y matriculas a los estudiantes.',
    pasos: {
      DIRECTIVO: [
        { objetivo: 'usr-importar', titulo: 'Importar desde Excel', texto: 'Matricula un curso completo pegando su listado, o carga estudiantes y acudientes con la plantilla. Revisas todo antes de guardar.' },
        { objetivo: 'usr-nueva', titulo: 'Crear una cuenta', texto: 'Escribe nombre y correo, elige el rol y toca «Crear». Se genera una contraseña temporal para entregarla; al primer ingreso, la persona elige la suya.' },
        { objetivo: 'usr-buscar', titulo: 'Buscar y filtrar', texto: 'Encuentra a cualquier persona por nombre o correo, o muestra solo un rol.' },
        { objetivo: 'usr-acciones', titulo: '¿Olvidó su contraseña?', texto: '«Restablecer contraseña» genera una temporal nueva y cierra sus sesiones. «Desactivar» le quita el acceso sin borrar nada.' },
        { objetivo: 'usr-vincular', titulo: 'Vincular acudientes', texto: 'En cada acudiente eliges qué estudiantes tiene a cargo y el parentesco. Así ve las notas, la asistencia y los pagos de sus hijos.' },
        { objetivo: 'usr-pestanas', titulo: 'Matricular estudiantes', texto: 'En la pestaña «Estudiantes» matriculas a un estudiante nuevo, lo cambias de curso o le vinculas su cuenta.' },
        { objetivo: 'usr-matricular', titulo: 'Matricular', texto: 'Nombres, apellidos y curso. El código del estudiante se genera automáticamente.' },
      ],
    },
  },
  {
    clave: 'importar',
    ruta: /^\/usuarios\/importar$/,
    icono: '📥',
    nombre: 'Importar estudiantes',
    descripcion: 'Matricula cursos completos desde los listados que ya tiene el colegio.',
    pasos: {
      DIRECTIVO: [
        { objetivo: 'imp-modos', titulo: 'Dos formas de importar', texto: '«Lista rápida» matricula un curso pegando solo los nombres. «Plantilla completa» además crea las cuentas de los acudientes y los vincula con sus hijos.' },
        { objetivo: 'imp-excel', titulo: 'Sube el Excel del colegio', texto: 'Lee todas las pestañas a la vez. Si en una pestaña la numeración vuelve a empezar en 1, la divide en grupos, y tú eliges el curso de cada uno.' },
        { objetivo: 'imp-curso', titulo: 'O pega un solo curso', texto: 'Para un listado suelto: elige el curso y pega los nombres. Todos quedan matriculados en ese curso.' },
        { objetivo: 'imp-plantilla', titulo: 'La plantilla', texto: 'Descárgala, llénala en Excel y pega las filas o sube el archivo guardado como CSV.' },
        { objetivo: 'imp-pegar', titulo: 'Pega el listado', texto: 'Copia la columna desde Excel, con la numeración incluida: se quita sola. Los títulos como «Grado:» se ignoran.' },
        { objetivo: 'imp-revisar', titulo: 'Revisa antes de guardar', texto: 'Verás una vista previa donde corriges nombres y apellidos, quitas filas y ves los errores. Nada se guarda hasta que confirmes.' },
      ],
    },
  },
  {
    clave: 'pagos',
    ruta: /^\/pagos$/,
    icono: '💳',
    nombre: 'Pagos',
    descripcion: {
      DIRECTIVO: 'Mensualidades y matrículas: quién está al día, quién debe y cuánto se ha recaudado.',
      ACUDIENTE: 'Tu estado de cuenta: lo pagado, lo pendiente y los recibos de cada pago.',
    },
    pasos: {
      DIRECTIVO: [
        { objetivo: 'pag-generar', titulo: 'Generar los cobros del año', texto: 'Al iniciar el año, un clic crea la matrícula y las mensualidades de cada estudiante con las reglas de Configuración. Si ya existen, no se duplican.' },
        { objetivo: 'pag-vistas', titulo: 'Por mes o el año completo', texto: '«Año completo» muestra a cada estudiante con todos sus meses en una cuadrícula: verde pagado, rojo vencido. Toca una casilla para marcarla.' },
        { objetivo: 'pag-meses', titulo: 'Elige el mes', texto: 'Cambia entre la matrícula y cada mes para ver su cartera.' },
        { objetivo: 'pag-metricas', titulo: 'El mes en números', texto: 'Lo recaudado, lo que falta por cobrar, cuántas familias están al día y la cartera vencida del año.' },
        { objetivo: 'pag-filtros', titulo: 'Filtra la cartera', texto: 'Vencidos, pendientes, abonados o pagados. También puedes buscar por estudiante o acudiente.' },
        { objetivo: 'pag-registrar', titulo: 'Marcar que ya pagó', texto: 'Los pagos se reciben por fuera (efectivo, transferencia, Nequi…). «✓ Pagó» lo marca en un toque con el valor completo de hoy y genera el recibo; si fue un error, toca «Deshacer». «Más…» es para abonos, otra fecha o la referencia de una transferencia.' },
        { objetivo: 'pag-recordatorios', titulo: 'Recordatorios', texto: 'Avisa a las familias con pagos vencidos o por vencer. Les llega a la campanita.' },
        { objetivo: 'pag-excel', titulo: 'Descargar en Excel', texto: 'La cartera del mes, lista para abrir en Excel.' },
      ],
      ACUDIENTE: [
        { objetivo: 'pag-reglas', titulo: 'Cómo se paga', texto: 'El día límite de cada mes, el descuento por pronto pago y el recargo si hay mora.' },
        { objetivo: 'pag-hijo', titulo: 'Estado de cuenta', texto: 'Por cada estudiante: lo vencido, el próximo pago y cada mensualidad con su estado. Toca «Recibo N.º» para ver o imprimir un recibo.' },
      ],
    },
  },
  {
    clave: 'planilla',
    ruta: /^\/notas\/[^/]+\/[^/]+$/,
    icono: '📝',
    nombre: 'Planilla de notas',
    descripcion: 'Así se registran las notas de una materia: actividades con porcentaje y promedios automáticos.',
    pasos: { DIRECTIVO: PLANILLA, DOCENTE: PLANILLA },
  },
  {
    clave: 'notas',
    ruta: /^\/notas$/,
    icono: '📝',
    nombre: 'Notas',
    descripcion: 'Desde aquí abres cualquier planilla de notas.',
    pasos: {
      DIRECTIVO: [{ objetivo: 'nts-curso', titulo: 'Elige curso y materia', texto: 'Todas las planillas del colegio, agrupadas por curso y con el docente de cada materia. Toca una para abrirla; adentro, el «?» te explica cómo se califica.' }],
      DOCENTE: [{ objetivo: 'nts-curso', titulo: 'Elige curso y materia', texto: 'Tus materias agrupadas por curso. Toca una para abrir su planilla; adentro, el «?» te explica cómo se califica.' }],
    },
  },
  {
    clave: 'tomar-lista',
    ruta: /^\/asistencia\/[^/]+$/,
    icono: '✅',
    nombre: 'Tomar asistencia',
    descripcion: 'Pasar lista toma segundos: solo marcas a quien no está presente.',
    pasos: { DIRECTIVO: TOMAR_LISTA, DOCENTE: TOMAR_LISTA },
  },
  {
    clave: 'asistencia',
    ruta: /^\/asistencia$/,
    icono: '✅',
    nombre: 'Asistencia',
    descripcion: 'Elige un curso para pasar lista.',
    pasos: {
      DIRECTIVO: [{ objetivo: 'ast-cursos', titulo: 'Elige el curso', texto: 'Cada curso muestra si la asistencia de hoy ya se tomó o sigue pendiente. Tócalo para pasar lista.' }],
      DOCENTE: [{ objetivo: 'ast-cursos', titulo: 'Elige el curso', texto: 'Cada curso muestra si la asistencia de hoy ya se tomó o sigue pendiente. Tócalo para pasar lista.' }],
    },
  },
  {
    clave: 'comunicados',
    ruta: /^\/comunicados$/,
    icono: '📣',
    nombre: 'Comunicados',
    descripcion: {
      DIRECTIVO: 'Circulares para las familias, con aviso en la campanita y control de lectura.',
      DOCENTE: 'Avisos para las familias de tus cursos, con control de lectura.',
      ACUDIENTE: 'Las circulares del colegio. Algunas te piden confirmar que las leíste.',
      ESTUDIANTE: 'Las circulares del colegio para ti y tu familia.',
    },
    pasos: {
      DIRECTIVO: [
        { objetivo: 'com-nuevo', titulo: 'Nuevo comunicado', texto: 'Escribe el título y el mensaje. Al publicarlo, a cada familia le llega un aviso en la campanita.' },
        { objetivo: 'com-alcance', titulo: '¿Para quién?', texto: 'Envíalo a todo el colegio o solo a las familias de un curso.' },
        { objetivo: 'com-confirmacion', titulo: 'Confirmación de lectura', texto: 'Si la activas, las familias confirman con un toque que lo leyeron.' },
        { objetivo: 'com-lecturas', titulo: '¿Quién lo leyó?', texto: 'Mira cuántas familias ya lo leyeron y toca «Ver quién falta» para saber a quién recordarle.' },
      ],
      DOCENTE: [
        { objetivo: 'com-nuevo', titulo: 'Nuevo comunicado', texto: 'Escribe a las familias de uno de tus cursos. Al publicarlo, les llega un aviso en la campanita.' },
        { objetivo: 'com-confirmacion', titulo: 'Confirmación de lectura', texto: 'Si la activas, las familias confirman con un toque que lo leyeron.' },
        { objetivo: 'com-lecturas', titulo: '¿Quién lo leyó?', texto: 'Mira cuántas familias ya lo leyeron y toca «Ver quién falta» para saber a quién recordarle.' },
      ],
      ACUDIENTE: [
        { objetivo: 'com-tarjeta', titulo: 'Circulares del colegio', texto: 'Las más recientes salen primero. Las resaltadas en amarillo esperan tu confirmación.' },
        { objetivo: 'com-confirmar', titulo: 'Confirma que lo leíste', texto: 'Toca «Confirmo que lo leí» para que el colegio sepa que lo recibiste.' },
      ],
      ESTUDIANTE: [
        { objetivo: 'com-tarjeta', titulo: 'Circulares del colegio', texto: 'Los avisos del colegio para ti y tu familia, los más recientes primero.' },
        { objetivo: 'com-confirmar', titulo: 'Confirma que lo leíste', texto: 'Toca «Confirmo que lo leí» para que el colegio sepa que lo recibiste.' },
      ],
    },
  },
  {
    clave: 'boletines',
    ruta: /^\/boletines$/,
    icono: '📄',
    nombre: 'Boletines',
    descripcion: {
      DIRECTIVO: 'Los boletines de cada curso, listos para imprimir o guardar en PDF.',
      DOCENTE: 'Los boletines de los estudiantes de tus cursos.',
      ACUDIENTE: 'Los boletines de cada periodo, listos para ver, imprimir o guardar en PDF.',
      ESTUDIANTE: 'Tus boletines de cada periodo, listos para ver, imprimir o guardar en PDF.',
    },
    pasos: {
      DIRECTIVO: [
        { objetivo: 'bol-curso', titulo: 'Un curso por tarjeta', texto: 'Cada tarjeta es un curso con su número de estudiantes.' },
        { objetivo: 'bol-periodos', titulo: 'Elige el periodo', texto: 'Abre los boletines de todo el curso, uno por página, listos para imprimir o guardar en PDF. El periodo actual está resaltado.' },
        { objetivo: 'bol-excel', titulo: 'Consolidado en Excel', texto: 'Todas las notas del curso en una sola hoja, por materia y periodo.' },
      ],
      DOCENTE: [
        { objetivo: 'bol-estudiante', titulo: 'Tus estudiantes', texto: 'Una tarjeta por cada estudiante de tus cursos.' },
        { objetivo: 'bol-periodos', titulo: 'Elige el periodo', texto: 'Se abre el boletín listo para ver, imprimir o guardar en PDF. El periodo actual está resaltado.' },
      ],
      ACUDIENTE: BOLETINES_FAMILIA(false),
      ESTUDIANTE: BOLETINES_FAMILIA(true),
    },
  },
  {
    clave: 'ficha',
    ruta: /^\/estudiantes\/[^/]+$/,
    icono: '🎓',
    nombre: 'Ficha del estudiante',
    descripcion: {
      DIRECTIVO: 'Todo sobre un estudiante en un solo lugar.',
      DOCENTE: 'Todo sobre un estudiante en un solo lugar.',
      ACUDIENTE: 'Cómo va tu estudiante en todas sus materias.',
      ESTUDIANTE: 'Cómo vas en todas tus materias.',
    },
    pasos: { DIRECTIVO: FICHA_PERSONAL, DOCENTE: FICHA_PERSONAL, ACUDIENTE: FICHA_FAMILIA(false), ESTUDIANTE: FICHA_FAMILIA(true) },
  },
  {
    clave: 'estudiantes',
    ruta: /^\/estudiantes$/,
    icono: '🎓',
    nombre: 'Estudiantes',
    descripcion: 'Encuentra a cualquier estudiante y abre su ficha.',
    pasos: {
      DIRECTIVO: [{ objetivo: 'est-curso', titulo: 'Estudiantes por curso', texto: 'Toca un estudiante para abrir su ficha: notas, evolución, asistencia y observaciones.' }],
      DOCENTE: [{ objetivo: 'est-curso', titulo: 'Estudiantes por curso', texto: 'Los estudiantes de tus cursos. Toca uno para abrir su ficha y escribir observaciones.' }],
    },
  },
  {
    clave: 'notificaciones',
    ruta: /^\/notificaciones$/,
    icono: '🔔',
    nombre: 'Notificaciones',
    descripcion: 'Todos tus avisos en un solo lugar.',
    pasos: { DIRECTIVO: NOTIFICACIONES, DOCENTE: NOTIFICACIONES, ACUDIENTE: NOTIFICACIONES, ESTUDIANTE: NOTIFICACIONES },
  },
];

/** Descripción de la sección para este rol. */
export function descripcionDe(s: Seccion, rol: Rol): string {
  return typeof s.descripcion === 'string' ? s.descripcion : s.descripcion[rol] ?? '';
}

/** Sección con recorrido para esta ruta y este rol; null si corresponde el general. */
export function seccionDe(ruta: string, rol: Rol): Seccion | null {
  return SECCIONES.find((s) => s.ruta.test(ruta) && (s.pasos[rol]?.length ?? 0) > 0) ?? null;
}
