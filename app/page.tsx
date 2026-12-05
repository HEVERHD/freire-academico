import Link from 'next/link';
import { AnimarAlScroll, BotonInstalar, Contador } from './_ui/Animaciones.tsx';
import { CIFRAS, CONTACTO, PREGUNTAS, TESTIMONIOS } from './_ui/contenidoLanding.ts';
import { fotosLocales, srcFoto } from './_ui/fotos.ts';
import { MenuPublico } from './_ui/MenuPublico.tsx';
import { Icono, LISTA_PERFILES, PERFILES_ACCESO, type NombreIcono } from './_ui/publico.tsx';
import { TelefonoDemo } from './_ui/TelefonoDemo.tsx';

const FUNCIONES: { icono: NombreIcono; titulo: string; texto: string }[] = [
  { icono: 'notas', titulo: 'Notas al instante', texto: 'Los docentes califican desde el celular y el promedio se calcula solo, con la escala del colegio.' },
  { icono: 'boletin', titulo: 'Boletines en un clic', texto: 'Los boletines de todo un curso, listos para imprimir o guardar en PDF. Sin transcribir nada.' },
  { icono: 'asistencia', titulo: 'Asistencia diaria', texto: 'Se pasa lista en segundos y la familia se entera si su hijo faltó o llegó tarde.' },
  { icono: 'comunicados', titulo: 'Comunicados con lectura', texto: 'Circulares al colegio o a un curso, y la certeza de saber qué familias ya las leyeron.' },
  { icono: 'pagos', titulo: 'Pagos al día', texto: 'Mensualidades, recargos y descuentos según las reglas del colegio, con recibo para cada pago.' },
  { icono: 'alerta', titulo: 'Alerta temprana', texto: 'La coordinación ve a tiempo qué estudiantes necesitan apoyo y en qué materia.' },
];

const PASOS: { icono: NombreIcono; titulo: string; texto: string }[] = [
  { icono: 'familia', titulo: 'Pide tu usuario', texto: 'En la secretaría del colegio te entregan tu correo de acceso y una contraseña temporal.' },
  { icono: 'celular', titulo: 'Entra desde tu celular', texto: 'Elige tu perfil en «Acceso», ingresa y crea tu propia contraseña. Listo en un minuto.' },
  { icono: 'comunicados', titulo: 'Entérate de todo', texto: 'Notas, faltas, tareas, comunicados y pagos llegan al instante. Sin grupos de chat ni papelitos.' },
];

const ROLES_LANDING = [
  {
    titulo: 'Dirección y coordinación',
    color: 'bg-marca-500',
    puntos: ['Resumen académico de todo el colegio', 'Cartera y recaudo del mes', 'Comunicados con estadísticas de lectura', 'Configuración a la medida del colegio'],
  },
  {
    titulo: 'Docentes',
    color: 'bg-white',
    puntos: ['Planilla de notas con guardado automático', 'Asistencia en segundos desde el celular', 'Observaciones para las familias', 'Descarga a Excel'],
  },
  {
    titulo: 'Familias y estudiantes',
    color: 'bg-dorado-300',
    puntos: ['Notas y desempeño en tiempo real', 'Avisos de faltas y notas bajas', 'Boletines y recibos siempre a la mano', 'App instalable en el celular'],
  },
];

const CONFIANZA: { icono: NombreIcono; titulo: string; texto: string }[] = [
  { icono: 'escudo', titulo: 'Acceso por perfil', texto: 'Directivos, docentes, familias y estudiantes con permisos distintos.' },
  { icono: 'celular', titulo: 'Desde cualquier celular', texto: 'Se instala como una app, sin pasar por tiendas.' },
  { icono: 'candado', titulo: 'Claves protegidas', texto: 'Las contraseñas se guardan con hash seguro, nunca en texto legible.' },
  { icono: 'comunicados', titulo: 'Comunicación directa', texto: 'Avisos del colegio en el mismo lugar que las notas.' },
];

const INSTALAR = [
  { so: 'Android', pasos: ['Abre la plataforma en Chrome.', 'Toca el menú ⋮ (arriba a la derecha).', 'Elige «Instalar app» o «Agregar a pantalla de inicio».'] },
  { so: 'iPhone', pasos: ['Abre la plataforma en Safari.', 'Toca Compartir (el cuadrito con flecha).', 'Elige «Agregar a inicio» y confirma.'] },
];

/* Estilos repetidos (claro / oscuro) */
const ETIQUETA = 'text-sm font-semibold tracking-[0.2em] text-marca-700 uppercase dark:text-marca-400';
const TITULO = 'mt-2 text-3xl font-extrabold tracking-tight text-carbon-950 sm:text-4xl dark:text-white';
const TARJETA = 'rounded-2xl border border-carbon-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5 dark:shadow-none';
const SUAVE = 'text-carbon-600 dark:text-carbon-300';

/** Landing pública. No tiene formulario: el ingreso vive en /ingresar, al que se llega eligiendo un perfil. */
export default function Inicio() {
  const fotos = fotosLocales();
  const portada = fotos[0];
  const contacto = [
    CONTACTO.direccion ? { t: CONTACTO.direccion } : null,
    CONTACTO.telefono ? { t: CONTACTO.telefono, href: `tel:${CONTACTO.telefono.replace(/[^\d+]/g, '')}` } : null,
    CONTACTO.whatsapp ? { t: 'Escríbenos por WhatsApp', href: `https://wa.me/${CONTACTO.whatsapp.replace(/\D/g, '')}` } : null,
    CONTACTO.correo ? { t: CONTACTO.correo, href: `mailto:${CONTACTO.correo}` } : null,
    CONTACTO.horario ? { t: CONTACTO.horario } : null,
    CONTACTO.sitio ? { t: 'Sitio web del colegio', href: CONTACTO.sitio } : null,
  ].filter((c) => c !== null);

  return (
    <main className="overflow-x-hidden bg-carbon-50 dark:bg-carbon-950 dark:[color-scheme:dark]">
      <MenuPublico />
      <AnimarAlScroll />

      {/* ═════════════ Portada ═════════════ */}
      <section id="inicio" className="relative isolate overflow-hidden bg-gradient-to-br from-marca-600 via-marca-700 to-marca-900 text-white">
        {portada ? (
          <>
            <img {...srcFoto(portada)} sizes="100vw" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_30%]" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-br from-marca-700/90 via-marca-800/72 to-carbon-950/80" />
          </>
        ) : null}
        <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.12] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]" />
        <div aria-hidden className="absolute -top-24 -right-24 -z-10 h-80 w-80 rounded-full bg-dorado-300/30 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 -left-20 -z-10 h-96 w-96 rounded-full bg-marca-400/30 blur-3xl" />

        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-24 pb-20 sm:pt-28 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:pt-32 lg:pb-28">
          <div className="animate-aparecer">
            <div className="flex items-center gap-3">
              <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white shadow-lg shadow-marca-950/30 sm:h-20 sm:w-20">
                <img src="/marca/logo-freire-512.png" alt="Escudo del Centro de Enseñanza Freire" width={80} height={80} className="h-14 w-14 sm:h-[72px] sm:w-[72px]" />
              </span>
              <div className="leading-tight">
                <p className="text-xs font-semibold tracking-[0.2em] text-dorado-200 uppercase">Plataforma académica</p>
                <p className="text-lg font-bold sm:text-xl">Centro de Enseñanza Freire</p>
              </div>
            </div>

            <h1 className="mt-8 text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Toda la vida escolar, <span className="text-dorado-300">en un solo lugar.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base text-white/85 sm:text-lg">
              Notas, asistencia, boletines, comunicados y pagos conectados para que directivos, docentes y familias trabajen juntos. Menos papeleo, más tiempo para enseñar.
            </p>

            <ul className="mt-6 flex flex-wrap gap-2">
              {['Notas', 'Asistencia', 'Boletines', 'Comunicados', 'Pagos'].map((t) => (
                <li key={t} className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold ring-1 ring-white/25 backdrop-blur">{t}</li>
              ))}
            </ul>

            {/* Vista previa: tarjetas flotantes con lo que ve una familia (datos ficticios) */}
            <div aria-hidden className="relative mt-10 hidden h-48 sm:block">
              <div className="absolute top-0 left-0 w-64 animate-flotar rounded-2xl bg-white p-4 text-carbon-950 shadow-2xl shadow-marca-950/40">
                <p className="text-[11px] font-semibold tracking-wider text-carbon-500 uppercase">Promedio general</p>
                <div className="mt-2 flex items-center gap-3">
                  <span className="grid h-14 w-14 place-items-center rounded-full text-lg font-extrabold text-laurel-700 ring-[6px] ring-laurel-500">4.6</span>
                  <div>
                    <p className="font-bold">Valentina R.</p>
                    <p className="text-sm font-semibold text-laurel-700">Superior · 5° A</p>
                  </div>
                </div>
              </div>
              <div className="absolute top-8 left-72 w-64 animate-flotar rounded-2xl bg-white p-4 text-carbon-950 shadow-2xl shadow-marca-950/40 [animation-delay:1.2s]">
                <div className="flex items-center gap-2">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-laurel-50 text-laurel-700"><Icono nombre="pagos" className="h-5 w-5" /></span>
                  <p className="text-sm font-bold">Pago recibido</p>
                </div>
                <p className="mt-2 text-sm text-carbon-700">Mensualidad de noviembre · <b>Recibo N.º 252</b></p>
              </div>
              <div className="absolute top-32 left-20 w-64 animate-flotar rounded-2xl bg-dorado-300 p-3 text-carbon-950 shadow-2xl shadow-marca-950/40 [animation-delay:2.4s]">
                <p className="text-sm font-bold">📢 Reunión de padres</p>
                <p className="text-xs">18 de 24 familias ya la leyeron</p>
              </div>
            </div>
          </div>

          {/* Acceso por perfil (el formulario está en /ingresar) */}
          <div id="acceso" className="scroll-mt-24 animate-aparecer [animation-delay:150ms]">
            <div className="rounded-3xl bg-white/10 p-2 shadow-2xl shadow-marca-950/40 ring-1 ring-white/25 backdrop-blur-md">
              <div className="rounded-[20px] bg-white p-6 text-carbon-900 sm:p-7 dark:bg-carbon-950 dark:text-white">
                <p className="text-xs font-bold tracking-[0.2em] text-marca-600 uppercase dark:text-marca-400">Acceso a la plataforma</p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-carbon-950 dark:text-white">¿Quién eres?</h2>
                <p className={`mt-1 text-sm ${SUAVE}`}>Elige tu perfil y entra con el usuario que te dio el colegio.</p>
                <ul className="mt-5 space-y-2.5">
                  {LISTA_PERFILES.map((clave) => {
                    const p = PERFILES_ACCESO[clave];
                    return (
                      <li key={clave}>
                        <Link
                          href={`/ingresar?perfil=${clave}`}
                          className="group flex items-center gap-4 rounded-2xl border border-carbon-200 p-3.5 transition hover:-translate-y-0.5 hover:border-marca-300 hover:bg-marca-50/60 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-600 dark:border-white/10 dark:hover:border-marca-700 dark:hover:bg-white/5"
                        >
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-marca-50 text-marca-600 transition group-hover:bg-marca-600 group-hover:text-white dark:bg-marca-950/60 dark:text-marca-300">
                            <Icono nombre={p.icono} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-bold text-carbon-950 dark:text-white">{p.titulo}</span>
                            <span className={`block text-sm ${SUAVE}`}>{p.lema}</span>
                          </span>
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-carbon-100 text-carbon-600 transition group-hover:bg-marca-600 group-hover:text-white dark:bg-white/10 dark:text-carbon-300">
                            <Icono nombre="flecha" className="h-4 w-4" />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <p className={`mt-5 flex items-center gap-2 border-t border-carbon-100 pt-4 text-xs dark:border-white/10 ${SUAVE}`}>
                  <Icono nombre="escudo" className="h-4 w-4 shrink-0 text-laurel-600" />
                  Cada persona ve solo la información que le corresponde.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Ola de transición */}
        <svg aria-hidden viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-12 w-full text-carbon-50 sm:h-16 dark:text-carbon-950">
          <path fill="currentColor" d="M0 48 C 240 96 480 0 720 32 C 960 64 1200 16 1440 40 L1440 80 L0 80 Z" />
        </svg>
      </section>

      {/* ═════════════ Cifras (reales, de contenidoLanding.ts) o beneficios ═════════════ */}
      <section aria-label={CIFRAS.length ? 'El colegio en cifras' : 'Beneficios principales'} className="mx-auto -mt-2 max-w-6xl px-4">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CIFRAS.length
            ? CIFRAS.slice(0, 4).map((c) => (
                <div key={c.texto} className={`${TARJETA} p-4 text-center sm:p-5`}>
                  <dt className={`order-2 mt-1 text-xs sm:text-sm ${SUAVE}`}>{c.texto}</dt>
                  <dd className="text-2xl font-extrabold text-marca-700 sm:text-3xl dark:text-marca-400">
                    {c.prefijo}<Contador valor={c.valor} />{c.sufijo}
                  </dd>
                </div>
              ))
            : [
                ['Seguimiento', 'notas y desempeño por periodo'],
                ['Asistencia', 'registro ágil desde el celular'],
                ['Boletines', 'listos para imprimir o guardar'],
                ['Comunidad', 'información según cada perfil'],
              ].map(([n, t]) => (
                <div key={t} className={`${TARJETA} p-4 text-center sm:p-5`}>
                  <dt className="text-base font-extrabold text-marca-700 sm:text-lg dark:text-marca-400">{n}</dt>
                  <dd className={`mt-1 text-xs sm:text-sm ${SUAVE}`}>{t}</dd>
                </div>
              ))}
        </dl>
      </section>

      {/* ═════════════ Funciones ═════════════ */}
      <section id="funciones" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:py-24">
        <div data-revelar>
          <p className={ETIQUETA}>Todo conectado</p>
          <h2 className={`${TITULO} max-w-2xl`}>Lo que antes tomaba días, ahora toma minutos.</h2>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FUNCIONES.map((f, i) => (
            <div key={f.titulo} data-revelar data-retraso={(i % 3) * 90}>
              <article className={`group h-full p-6 transition hover:-translate-y-1 hover:border-marca-200 hover:shadow-lg dark:hover:border-marca-800 ${TARJETA}`}>
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-marca-50 text-marca-600 transition group-hover:bg-marca-600 group-hover:text-white dark:bg-marca-950/60 dark:text-marca-300">
                  <Icono nombre={f.icono} />
                </span>
                <h3 className="mt-4 text-lg font-bold text-carbon-950 dark:text-white">{f.titulo}</h3>
                <p className={`mt-1 text-sm leading-relaxed ${SUAVE}`}>{f.texto}</p>
              </article>
            </div>
          ))}
        </div>
      </section>

      {/* ═════════════ Así se ve por dentro ═════════════ */}
      <section id="por-dentro" className="scroll-mt-24 border-y border-carbon-200/70 bg-gradient-to-b from-white to-carbon-50 py-16 sm:py-24 dark:border-white/5 dark:from-carbon-950 dark:to-black/40">
        <div data-revelar className="mx-auto max-w-6xl px-4">
          <TelefonoDemo />
        </div>
      </section>

      {/* ═════════════ Cómo funciona ═════════════ */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <div data-revelar className="text-center">
          <p className={ETIQUETA}>Cómo empezar</p>
          <h2 className={TITULO}>Tres pasos y ya estás dentro.</h2>
        </div>
        <ol className="relative mt-12 grid gap-8 md:grid-cols-3 md:gap-6">
          <span aria-hidden className="absolute top-8 right-[16%] left-[16%] hidden border-t-2 border-dashed border-marca-200 md:block dark:border-marca-900" />
          {PASOS.map((p, i) => (
            <li key={p.titulo} data-revelar data-retraso={i * 120} className="relative text-center">
              <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-marca-600 text-white shadow-lg shadow-marca-600/30">
                <Icono nombre={p.icono} className="h-7 w-7" />
                <span className="absolute -top-2 -right-2 grid h-7 w-7 place-items-center rounded-full bg-dorado-300 text-sm font-extrabold text-carbon-950 ring-4 ring-carbon-50 dark:ring-carbon-950">{i + 1}</span>
              </span>
              <h3 className="mt-5 text-lg font-bold text-carbon-950 dark:text-white">{p.titulo}</h3>
              <p className={`mx-auto mt-1 max-w-xs text-sm ${SUAVE}`}>{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ═════════════ Nuestra comunidad (solo con fotos locales) ═════════════ */}
      {fotos.length ? (
        <section className="pb-16 sm:pb-24">
          <div data-revelar className="mx-auto max-w-6xl px-4">
            <div className="grid items-end gap-4 md:grid-cols-[1fr_auto]">
              <div>
                <p className={ETIQUETA}>Nuestra comunidad</p>
                <h2 className={TITULO}>Aprender juntos, todos los días.</h2>
                <p className={`mt-3 max-w-2xl ${SUAVE}`}>
                  Detrás de cada nota hay estudiantes, familias y docentes. La plataforma existe para darles más tiempo para lo importante: aprender y acompañarse.
                </p>
              </div>
              <p className="inline-flex items-center gap-2 justify-self-start rounded-full bg-white px-4 py-2 text-sm font-semibold text-carbon-800 ring-1 ring-carbon-200 dark:bg-white/5 dark:text-carbon-100 dark:ring-white/10">
                <span className="h-2 w-2 rounded-full bg-marca-600" /> «Enseñamos con pedagogía, calidad y profesionalismo»
              </p>
            </div>
          </div>
          {/* Desfile de fotos: se mueve solo y se pausa al pasar el mouse; con «reducir movimiento» queda como carrusel manual. */}
          <div className="desfile group mt-10 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
            <ul className="desfile-pista flex w-max gap-4 group-hover:[animation-play-state:paused]">
              {[...fotos, ...fotos].map((f, i) => (
                <li key={`${f}-${i}`} aria-hidden={i >= fotos.length} className="shrink-0">
                  <img
                    {...srcFoto(f)}
                    sizes="(min-width: 640px) 480px, 300px"
                    alt={i >= fotos.length ? '' : 'Estudiantes del Centro de Enseñanza Freire'}
                    loading="lazy"
                    className="h-64 w-auto rounded-3xl object-cover shadow-xl ring-1 ring-black/5 sm:h-80"
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* ═════════════ Para cada quien ═════════════ */}
      <section id="perfiles" className="scroll-mt-24 bg-carbon-950 py-16 text-white sm:py-24 dark:bg-black/40">
        <div className="mx-auto max-w-6xl px-4">
          <div data-revelar>
            <p className="text-sm font-semibold tracking-[0.2em] text-dorado-300 uppercase">Para toda la comunidad</p>
            <h2 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">Cada quien ve lo que necesita.</h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {ROLES_LANDING.map((r, i) => (
              <article key={r.titulo} data-revelar data-retraso={i * 100} className="rounded-2xl bg-white/5 p-6 ring-1 ring-white/10">
                <span className={`block h-1.5 w-12 rounded-full ${r.color}`} />
                <h3 className="mt-4 text-xl font-bold">{r.titulo}</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-carbon-200">
                  {r.puntos.map((p) => (
                    <li key={p} className="flex gap-2">
                      <span aria-hidden className="mt-0.5 text-dorado-300">✓</span>
                      {p}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ═════════════ Testimonios (reales, de contenidoLanding.ts) ═════════════ */}
      {TESTIMONIOS.length ? (
        <section className="mx-auto max-w-6xl px-4 pt-16 sm:pt-24">
          <div data-revelar>
            <p className={ETIQUETA}>Lo que dice la comunidad</p>
            <h2 className={TITULO}>Familias y docentes que ya la usan.</h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {TESTIMONIOS.slice(0, 3).map((t, i) => (
              <figure key={t.nombre + t.rol} data-revelar data-retraso={i * 100} className={`flex flex-col p-6 ${TARJETA}`}>
                <span aria-hidden className="text-5xl leading-none font-extrabold text-marca-200 dark:text-marca-900">“</span>
                <blockquote className="mt-1 flex-1 text-carbon-800 dark:text-carbon-100">{t.frase}</blockquote>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-carbon-100 pt-4 dark:border-white/10">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-marca-600 font-bold text-white">{t.nombre.slice(0, 1)}</span>
                  <span className="leading-tight">
                    <span className="block font-bold text-carbon-950 dark:text-white">{t.nombre}</span>
                    <span className={`block text-sm ${SUAVE}`}>{t.rol}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ) : null}

      {/* ═════════════ Confianza ═════════════ */}
      <section id="seguridad" className="mx-auto grid max-w-6xl scroll-mt-24 items-center gap-10 px-4 py-16 sm:py-24 lg:grid-cols-2">
        <div data-revelar>
          <p className={ETIQUETA}>Datos protegidos</p>
          <h2 className={TITULO}>La información de los estudiantes, en buenas manos.</h2>
          <p className={`mt-4 ${SUAVE}`}>
            Cada familia ve solo a sus hijos y cada docente solo sus cursos. La base de datos lo verifica en cada consulta, no solo la pantalla.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {CONFIANZA.map((c, i) => (
            <li key={c.titulo} data-revelar data-retraso={i * 80} className={`p-5 ${TARJETA}`}>
              <Icono nombre={c.icono} className="h-6 w-6 text-laurel-600 dark:text-laurel-400" />
              <p className="mt-3 font-bold text-carbon-950 dark:text-white">{c.titulo}</p>
              <p className={`mt-1 text-sm ${SUAVE}`}>{c.texto}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* ═════════════ Instálala ═════════════ */}
      <section id="instalar" className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-16 sm:pb-24">
        <div data-revelar className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-marca-600 to-marca-800 p-6 text-white sm:p-10">
          <div aria-hidden className="absolute inset-0 opacity-[0.1] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:20px_20px]" />
          <div aria-hidden className="absolute -top-20 -right-16 h-64 w-64 rounded-full bg-dorado-300/30 blur-3xl" />
          <div className="relative grid items-center gap-8 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white shadow-lg">
                <img src="/marca/icono-192.png" alt="" width={44} height={44} className="h-11 w-11 rounded-xl" />
              </span>
              <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">Llévala en tu celular.</h2>
              <p className="mt-3 text-white/85">Instálala como una app más, sin tiendas ni descargas pesadas. Se abre desde tu pantalla de inicio en un toque.</p>
              <div className="mt-6"><BotonInstalar /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {INSTALAR.map((s) => (
                <div key={s.so} className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/20 backdrop-blur">
                  <p className="font-bold">En {s.so}</p>
                  <ol className="mt-3 space-y-2.5 text-sm text-white/90">
                    {s.pasos.map((p, i) => (
                      <li key={p} className="flex gap-2.5">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-dorado-300 text-[11px] font-extrabold text-carbon-950">{i + 1}</span>
                        {p}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═════════════ Preguntas frecuentes ═════════════ */}
      <section id="preguntas" className="mx-auto grid max-w-6xl scroll-mt-24 gap-10 px-4 pb-16 sm:pb-24 lg:grid-cols-[0.8fr_1.2fr]">
        <div data-revelar>
          <p className={ETIQUETA}>Preguntas frecuentes</p>
          <h2 className={TITULO}>¿Tienes dudas?</h2>
          <p className={`mt-3 ${SUAVE}`}>Si no encuentras tu respuesta, la secretaría del colegio te ayuda con gusto.</p>
        </div>
        <div data-revelar className="space-y-3">
          {PREGUNTAS.map((q) => (
            <details key={q.pregunta} className={`group p-0 [&_summary::-webkit-details-marker]:hidden ${TARJETA}`}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-5 font-bold text-carbon-950 focus-visible:outline-2 focus-visible:outline-marca-600 dark:text-white">
                {q.pregunta}
                <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-marca-50 text-lg text-marca-600 transition group-open:rotate-45 group-open:bg-marca-600 group-open:text-white dark:bg-marca-950/60 dark:text-marca-300">+</span>
              </summary>
              <p className={`px-5 pb-5 text-sm leading-relaxed ${SUAVE}`}>{q.respuesta}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ═════════════ Llamado ═════════════ */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div data-revelar className="relative overflow-hidden rounded-3xl bg-dorado-300 px-6 py-10 text-carbon-950 sm:px-12">
          <div aria-hidden className="absolute -right-10 -bottom-16 h-56 w-56 rounded-full bg-dorado-200" />
          <div className="relative flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">¿Eres parte de la familia Freire?</h2>
              <p className="mt-1 text-carbon-800">Pide tu usuario en la secretaría del colegio y entra hoy mismo.</p>
            </div>
            <a href="#acceso" className="rounded-xl bg-carbon-950 px-6 py-3 font-bold text-white hover:bg-carbon-800">Ingresar ahora</a>
          </div>
        </div>
      </section>

      {/* ═════════════ Pie ═════════════ */}
      <footer className="bg-carbon-950 text-carbon-300 dark:bg-black/50">
        <div className="h-1 bg-gradient-to-r from-marca-600 via-dorado-300 to-marca-600" />
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.2fr]">
          <div>
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-white">
                <img src="/marca/logo-freire-512.png" alt="" width={40} height={40} className="h-10 w-10" />
              </span>
              <span className="leading-tight">
                <span className="block text-[11px] font-semibold tracking-[0.18em] text-dorado-300 uppercase">Plataforma académica</span>
                <span className="block font-bold text-white">Centro de Enseñanza Freire</span>
              </span>
            </div>
            <p className="mt-4 text-sm italic">«Enseñamos con pedagogía, calidad y profesionalismo»</p>
          </div>
          <nav aria-label="La plataforma">
            <p className="text-sm font-bold text-white">La plataforma</p>
            <ul className="mt-3 space-y-2 text-sm">
              {[
                ['#funciones', 'Funciones'],
                ['#por-dentro', 'Cómo se ve'],
                ['#seguridad', 'Seguridad'],
                ['#instalar', 'Instalar la app'],
                ['#preguntas', 'Preguntas frecuentes'],
              ].map(([href, t]) => (
                <li key={href}><a href={href} className="transition hover:text-white">{t}</a></li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Acceso">
            <p className="text-sm font-bold text-white">Acceso</p>
            <ul className="mt-3 space-y-2 text-sm">
              {LISTA_PERFILES.map((clave) => (
                <li key={clave}><Link href={`/ingresar?perfil=${clave}`} className="transition hover:text-white">{PERFILES_ACCESO[clave].titulo}</Link></li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="text-sm font-bold text-white">Contacto</p>
            {contacto.length ? (
              <ul className="mt-3 space-y-2 text-sm">
                {contacto.map((c) => (
                  <li key={c.t}>
                    {'href' in c && c.href ? (
                      <a href={c.href} className="transition hover:text-white" {...(c.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{c.t}</a>
                    ) : c.t}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm">Para usuarios, contraseñas o dudas, acércate a la secretaría del colegio.</p>
            )}
            {CONTACTO.redes?.length ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {CONTACTO.redes.map((r) => (
                  <li key={r.url}>
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white capitalize ring-1 ring-white/15 transition hover:bg-white/20">{r.red}</a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-carbon-400">© {new Date().getFullYear()} Centro de Enseñanza Freire. Todos los derechos reservados.</p>
        </div>
      </footer>
    </main>
  );
}
