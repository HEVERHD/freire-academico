import fs from 'node:fs';
import path from 'node:path';
import { ROLES } from '@/lib/permisos.ts';
import { CUENTAS_DEMO, modoDemo } from '@/lib/servidor/demo.ts';
import { BotonesDemo } from './BotonesDemo.tsx';
import { FormularioIngreso } from './FormularioIngreso.tsx';

/* Íconos lineales (24×24) para la landing */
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
};
function Icono({ nombre, className = 'h-6 w-6' }: { nombre: keyof typeof ICONOS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {ICONOS[nombre]}
    </svg>
  );
}

const FUNCIONES: { icono: keyof typeof ICONOS; titulo: string; texto: string }[] = [
  { icono: 'notas', titulo: 'Notas al instante', texto: 'Los docentes califican desde el celular y el promedio se calcula solo, con la escala del colegio.' },
  { icono: 'boletin', titulo: 'Boletines en un clic', texto: 'Los boletines de todo un curso, listos para imprimir o guardar en PDF. Sin transcribir nada.' },
  { icono: 'asistencia', titulo: 'Asistencia diaria', texto: 'Se pasa lista en segundos y la familia se entera si su hijo faltó o llegó tarde.' },
  { icono: 'comunicados', titulo: 'Comunicados con lectura', texto: 'Circulares al colegio o a un curso, y la certeza de saber qué familias ya las leyeron.' },
  { icono: 'pagos', titulo: 'Pagos al día', texto: 'Mensualidades, recargos y descuentos según las reglas del colegio, con recibo para cada pago.' },
  { icono: 'alerta', titulo: 'Alerta temprana', texto: 'La coordinación ve a tiempo qué estudiantes necesitan apoyo y en qué materia.' },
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

const CONFIANZA: { icono: keyof typeof ICONOS; titulo: string; texto: string }[] = [
  { icono: 'escudo', titulo: 'Acceso por perfil', texto: 'Directivos, docentes, familias y estudiantes con permisos distintos.' },
  { icono: 'celular', titulo: 'Desde cualquier celular', texto: 'Se instala como una app, sin pasar por tiendas.' },
  { icono: 'candado', titulo: 'Claves protegidas', texto: 'Las contraseñas se guardan con hash seguro, nunca en texto legible.' },
  { icono: 'comunicados', titulo: 'Comunicación directa', texto: 'Avisos del colegio en el mismo lugar que las notas.' },
];

/**
 * Fotos del colegio en public/fotos (con autorización; el repositorio es PRIVADO). Cada foto en dos tamaños:
 * nombre-800.jpg y nombre-1600.jpg, sin metadatos (los originales quedan en fotos-originales/, fuera de git).
 * Si no hay fotos, la landing usa el diseño sin fotos.
 */
function fotosLocales(): string[] {
  try {
    return fs
      .readdirSync(path.join(process.cwd(), 'public', 'fotos'))
      .filter((f) => /^[a-z0-9-]+-1600\.jpg$/.test(f))
      .map((f) => f.replace(/-1600\.jpg$/, ''))
      .sort();
  } catch {
    return [];
  }
}
const srcFoto = (base: string) => ({ src: `/fotos/${base}-1600.jpg`, srcSet: `/fotos/${base}-800.jpg 800w, /fotos/${base}-1600.jpg 1600w` });

export default async function Ingresar() {
  const demo = modoDemo();
  const fotos = fotosLocales();
  const portada = fotos[0];

  return (
    <main className="overflow-x-hidden">
      {/* ═════════════ Portada con ingreso ═════════════ */}
      <section className="relative isolate bg-gradient-to-br from-marca-600 via-marca-700 to-marca-900 text-white">
        {portada ? (
          <>
            <img {...srcFoto(portada)} sizes="100vw" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_30%]" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-br from-marca-700/90 via-marca-800/72 to-carbon-950/80" />
          </>
        ) : null}
        <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.12] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]" />
        <div aria-hidden className="absolute -top-24 -right-24 -z-10 h-80 w-80 rounded-full bg-dorado-300/30 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 -left-20 -z-10 h-96 w-96 rounded-full bg-marca-400/30 blur-3xl" />

        <nav aria-label="Navegación principal" className="relative mx-auto flex max-w-6xl items-center justify-end gap-5 px-4 pt-5 text-sm font-semibold sm:pt-7">
          <a href="#funciones" className="hidden text-white/85 transition hover:text-white sm:inline">La plataforma</a>
          <a href="#perfiles" className="hidden text-white/85 transition hover:text-white sm:inline">Para la comunidad</a>
          <a href="#seguridad" className="hidden text-white/85 transition hover:text-white md:inline">Seguridad</a>
          <a href="/panel" className="hidden text-white/85 transition hover:text-white sm:inline">Mi panel</a>
          <a href="#ingresar" className="rounded-full bg-white px-4 py-2 text-marca-700 shadow-sm transition hover:bg-dorado-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Ingresar</a>
        </nav>

        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-20 sm:pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:pt-12 lg:pb-28">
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

          {/* Ingreso */}
          <div id="ingresar" className="scroll-mt-6 animate-aparecer [animation-delay:150ms]">
            <div className="rounded-3xl bg-white p-6 text-carbon-900 shadow-2xl shadow-marca-950/40 ring-1 ring-black/5 sm:p-8">
              <h2 className="text-2xl font-extrabold tracking-tight text-carbon-950">Ingresa a tu cuenta</h2>
              <p className="mt-1 mb-6 text-sm text-carbon-600">Usa el correo que te entregó el colegio.</p>
              {demo ? (
                <BotonesDemo cuentas={ROLES.map((rol) => ({ rol, quien: CUENTAS_DEMO[rol].quien, descripcion: CUENTAS_DEMO[rol].descripcion }))} />
              ) : null}
              <FormularioIngreso sinMarco />
              <p className="mt-6 flex items-center gap-2 border-t border-carbon-100 pt-4 text-xs text-carbon-600">
                <Icono nombre="escudo" className="h-4 w-4 shrink-0 text-laurel-600" />
                Conexión segura. Cada persona ve solo la información que le corresponde.
              </p>
            </div>
          </div>
        </div>

        {/* Ola de transición */}
        <svg aria-hidden viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-12 w-full text-carbon-50 sm:h-16">
          <path fill="currentColor" d="M0 48 C 240 96 480 0 720 32 C 960 64 1200 16 1440 40 L1440 80 L0 80 Z" />
        </svg>
      </section>

      {/* ═════════════ Cifras ═════════════ */}
      <section aria-label="Beneficios principales" className="mx-auto -mt-2 max-w-6xl px-4">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Seguimiento', 'notas y desempeño por periodo'],
            ['Asistencia', 'registro ágil desde el celular'],
            ['Boletines', 'listos para imprimir o guardar'],
            ['Comunidad', 'información según cada perfil'],
          ].map(([n, t]) => (
            <div key={t} className="rounded-2xl border border-carbon-200 bg-white p-4 text-center shadow-sm sm:p-5">
              <dt className="text-base font-extrabold text-marca-700 sm:text-lg">{n}</dt>
              <dd className="mt-1 text-xs text-carbon-600 sm:text-sm">{t}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ═════════════ Funciones ═════════════ */}
      <section id="funciones" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-16 sm:py-20">
        <p className="text-sm font-semibold tracking-[0.2em] text-marca-700 uppercase">Todo conectado</p>
        <h2 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight text-carbon-950 sm:text-4xl">Lo que antes tomaba días, ahora toma minutos.</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FUNCIONES.map((f) => (
            <article key={f.titulo} className="group rounded-2xl border border-carbon-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-marca-200 hover:shadow-lg">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-marca-50 text-marca-600 transition group-hover:bg-marca-600 group-hover:text-white">
                <Icono nombre={f.icono} />
              </span>
              <h3 className="mt-4 text-lg font-bold text-carbon-950">{f.titulo}</h3>
              <p className="mt-1 text-sm leading-relaxed text-carbon-600">{f.texto}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ═════════════ Nuestra comunidad (solo con fotos locales) ═════════════ */}
      {fotos.length ? (
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:pb-20">
          <div className="grid items-center gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-sm font-semibold tracking-[0.2em] text-marca-700 uppercase">Nuestra comunidad</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-carbon-950 sm:text-4xl">Aprender juntos, todos los días.</h2>
              <p className="mt-4 text-carbon-600">
                Detrás de cada nota hay estudiantes, familias y docentes. La plataforma existe para darles más tiempo para lo importante: aprender y acompañarse.
              </p>
              <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-carbon-800 ring-1 ring-carbon-200">
                <span className="h-2 w-2 rounded-full bg-marca-600" /> «Enseñamos con pedagogía, calidad y profesionalismo»
              </p>
            </div>
            <div className={`-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 sm:pb-0 ${fotos.length > 1 ? 'sm:grid-cols-3 sm:grid-rows-2' : ''}`}>
              {fotos.slice(0, 5).map((f, i) => (
                <figure
                  key={f}
                  className={`group relative w-[85%] shrink-0 snap-center overflow-hidden rounded-3xl shadow-xl ring-1 ring-black/5 sm:w-auto ${
                    i === 0 && fotos.length > 1 ? 'sm:col-span-2 sm:row-span-2' : ''
                  }`}
                >
                  <img
                    {...srcFoto(f)}
                    sizes="(min-width: 1024px) 40vw, 85vw"
                    alt="Estudiantes del Centro de Enseñanza Freire"
                    loading="lazy"
                    className="aspect-[4/5] h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-carbon-950/80 to-transparent p-4 pt-12 text-sm font-semibold text-white">
                    {i === 0 ? 'Centro de Enseñanza Freire' : 'Vida escolar'}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ═════════════ Para cada quien ═════════════ */}
      <section id="perfiles" className="scroll-mt-8 bg-carbon-950 py-16 text-white sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <p className="text-sm font-semibold tracking-[0.2em] text-dorado-300 uppercase">Para toda la comunidad</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">Cada quien ve lo que necesita.</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {ROLES_LANDING.map((r) => (
              <article key={r.titulo} className="rounded-2xl bg-white/5 p-6 ring-1 ring-white/10">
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

      {/* ═════════════ Confianza ═════════════ */}
      <section id="seguridad" className="mx-auto grid max-w-6xl scroll-mt-8 items-center gap-10 px-4 py-16 sm:py-20 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold tracking-[0.2em] text-marca-700 uppercase">Datos protegidos</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-carbon-950 sm:text-4xl">La información de los estudiantes, en buenas manos.</h2>
          <p className="mt-4 text-carbon-600">
            Cada familia ve solo a sus hijos y cada docente solo sus cursos. La base de datos lo verifica en cada consulta, no solo la pantalla.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {CONFIANZA.map((c) => (
            <li key={c.titulo} className="rounded-2xl border border-carbon-200 bg-white p-5 shadow-sm">
              <Icono nombre={c.icono} className="h-6 w-6 text-laurel-600" />
              <p className="mt-3 font-bold text-carbon-950">{c.titulo}</p>
              <p className="mt-1 text-sm text-carbon-600">{c.texto}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* ═════════════ Llamado ═════════════ */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="relative overflow-hidden rounded-3xl bg-dorado-300 px-6 py-10 text-carbon-950 sm:px-12">
          <div aria-hidden className="absolute -right-10 -bottom-16 h-56 w-56 rounded-full bg-dorado-200" />
          <div className="relative flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">¿Eres parte de la familia Freire?</h2>
              <p className="mt-1 text-carbon-800">Pide tu usuario en la secretaría del colegio y entra hoy mismo.</p>
            </div>
            <a href="#ingresar" className="rounded-xl bg-carbon-950 px-6 py-3 font-bold text-white hover:bg-carbon-800">Ingresar ahora</a>
          </div>
        </div>
      </section>

      <footer className="border-t border-carbon-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-carbon-600 sm:flex-row">
          <div className="flex items-center gap-2">
            <img src="/marca/logo-freire-512.png" alt="" width={28} height={28} className="h-7 w-7" />
            <span>Centro de Enseñanza Freire</span>
          </div>
          <p className="italic">«Enseñamos con pedagogía, calidad y profesionalismo»</p>
        </div>
      </footer>
    </main>
  );
}
