/**
 * Contenido editable de la landing. Solo datos REALES y autorizados por el colegio:
 * mientras una lista esté vacía (o un campo sin llenar), su bloque no se muestra.
 * Nada de datos personales: en testimonios, solo nombre de pila y rol, con permiso.
 */

/** Cifras con contador animado. Ej.: { valor: 320, prefijo: '+', texto: 'estudiantes' } */
export const CIFRAS: { valor: number; prefijo?: string; sufijo?: string; texto: string }[] = [];

/** Testimonios. Ej.: { frase: '…', nombre: 'Marta', rol: 'Mamá de 4.° grado' } */
export const TESTIMONIOS: { frase: string; nombre: string; rol: string }[] = [];

/** Datos de contacto del colegio para el pie de página. */
export const CONTACTO: {
  direccion?: string;
  telefono?: string; // tal como se marca, ej. '+57 300 000 0000'
  whatsapp?: string; // solo dígitos con indicativo, ej. '573000000000'
  correo?: string;
  horario?: string;
  sitio?: string; // https://…
  redes?: { red: 'facebook' | 'instagram' | 'tiktok' | 'youtube'; url: string }[];
} = {};

export const PREGUNTAS: { pregunta: string; respuesta: string }[] = [
  {
    pregunta: '¿Quién me da mi usuario y contraseña?',
    respuesta: 'La secretaría del colegio. Cada acudiente, estudiante y docente recibe su propio usuario; la primera vez que entres te pediremos cambiar la contraseña.',
  },
  {
    pregunta: 'Olvidé mi contraseña, ¿qué hago?',
    respuesta: 'Acércate o escribe a la secretaría y te asignan una contraseña temporal. Por seguridad, no la enviamos por chat ni redes sociales.',
  },
  {
    pregunta: '¿Tiene algún costo para las familias?',
    respuesta: 'No. La plataforma es parte del servicio del colegio; no hay que pagar nada adicional para usarla.',
  },
  {
    pregunta: '¿Necesito descargar una app?',
    respuesta: 'No hace falta. Funciona desde el navegador de cualquier celular o computador, y si quieres puedes instalarla en tu pantalla de inicio como una app, sin pasar por tiendas.',
  },
  {
    pregunta: 'Tengo más de un hijo en el colegio, ¿necesito varias cuentas?',
    respuesta: 'No. Con tu cuenta de acudiente ves a todos tus hijos vinculados en el mismo panel.',
  },
  {
    pregunta: '¿Quién puede ver las notas de mi hijo?',
    respuesta: 'Solo tú, tu hijo, sus docentes y la dirección. Cada persona ve únicamente lo que le corresponde, y la base de datos lo verifica en cada consulta.',
  },
];
