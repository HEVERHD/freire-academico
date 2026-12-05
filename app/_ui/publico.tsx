/* Piezas compartidas por la landing (/) y la página de ingreso (/ingresar). */

/* Íconos lineales (24×24) */
const ICONOS = {
  notas: <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5M9 8h7M9 12h5" />,
  asistencia: <><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12.5 2.5 2.5 4.5-5" /></>,
  boletin: <><path d="M6 2.8h8.5L19 7.3v13.9H6z" /><path d="M14 2.8v4.8h5M9 12h7M9 15.5h7M9 19h4" /></>,
  comunicados: <><path d="M3.5 10.5v3l11 5V5.5l-11 5z" /><path d="M14.5 8.5a4 4 0 0 1 0 7M6.5 14l1.2 5h2.3l-.9-4" /></>,
  pagos: <><rect x="2.5" y="5.5" width="19" height="13" rx="2" /><path d="M2.5 9.5h19M6.5 14.5h4" /></>,
  alerta: <><path d="M12 3.5 21.5 20h-19z" /><path d="M12 9.5v4.5M12 17.2v.1" /></>,
  escudo: <><path d="M12 2.8 19.5 5.6v6c0 4.6-3.2 8.2-7.5 9.6-4.3-1.4-7.5-5-7.5-9.6v-6z" /><path d="m8.6 12 2.4 2.4 4.6-4.8" /></>,
  celular: <><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></>,
  candado: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>,
  familia: <><circle cx="8" cy="7" r="2.8" /><circle cx="16.5" cy="9" r="2.2" /><path d="M2.8 20c.4-3.6 2.4-6 5.2-6s4.8 2.4 5.2 6M12.8 20c.3-2.8 1.7-4.6 3.7-4.6s3.4 1.8 3.7 4.6" /></>,
  pizarra: <><rect x="2.5" y="3.5" width="19" height="12.5" rx="1.5" /><path d="M7 20.5 9 16M17 20.5 15 16M6.5 8h7M6.5 11.5h4" /></>,
  maletin: <><rect x="2.5" y="7" width="19" height="13" rx="2" /><path d="M8.5 7V5.2A1.7 1.7 0 0 1 10.2 3.5h3.6a1.7 1.7 0 0 1 1.7 1.7V7M2.5 12.5h19M10.5 12.5v2h3v-2" /></>,
  flecha: <path d="M5 12h14M13 6l6 6-6 6" />,
};
export type NombreIcono = keyof typeof ICONOS;

export function Icono({ nombre, className = 'h-6 w-6' }: { nombre: NombreIcono; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {ICONOS[nombre]}
    </svg>
  );
}

/**
 * Perfiles de acceso. Solo personalizan los textos de /ingresar: el rol real lo decide el servidor
 * a partir de la sesión, nunca este parámetro.
 */
export const PERFILES_ACCESO = {
  familias: {
    titulo: 'Familias y estudiantes',
    corto: 'Familias',
    icono: 'familia',
    saludo: 'Hola, familia Freire',
    lema: 'Acompaña cada paso de su vida escolar.',
    puntos: ['Notas y desempeño por periodo', 'Avisos de faltas y comunicados', 'Boletines y recibos a la mano'],
  },
  docentes: {
    titulo: 'Docentes',
    corto: 'Docentes',
    icono: 'pizarra',
    saludo: 'Hola, profe',
    lema: 'Menos planillas, más tiempo para enseñar.',
    puntos: ['Notas con guardado automático', 'Asistencia en segundos', 'Tareas y observaciones'],
  },
  administrativos: {
    titulo: 'Directivos y administrativos',
    corto: 'Administrativos',
    icono: 'maletin',
    saludo: 'Hola, equipo Freire',
    lema: 'El colegio entero, de un vistazo.',
    puntos: ['Resumen académico y alertas', 'Cartera y recaudo del mes', 'Usuarios y configuración'],
  },
} as const satisfies Record<string, { titulo: string; corto: string; icono: NombreIcono; saludo: string; lema: string; puntos: readonly string[] }>;
export type PerfilAcceso = keyof typeof PERFILES_ACCESO;
export const LISTA_PERFILES = Object.keys(PERFILES_ACCESO) as PerfilAcceso[];

export function esPerfilAcceso(valor: unknown): valor is PerfilAcceso {
  return typeof valor === 'string' && Object.hasOwn(PERFILES_ACCESO, valor);
}
