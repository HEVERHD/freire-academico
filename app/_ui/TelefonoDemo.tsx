'use client';

import { useEffect, useState } from 'react';

/* Vista previa de la app en un celular. Datos 100 % ficticios (no usar datos reales de estudiantes). */

const PANTALLAS = [
  { clave: 'notas', titulo: 'Notas al día', texto: 'La familia ve cada nota apenas el docente la registra, con el promedio y el nivel de desempeño.', quien: 'Familias' },
  { clave: 'asistencia', titulo: 'Lista en segundos', texto: 'El docente marca presente, ausente o tarde con un toque. Se guarda solo y la familia recibe el aviso.', quien: 'Docentes' },
  { clave: 'avisos', titulo: 'Todo llega al celular', texto: 'Comunicados, tareas, notas nuevas y pagos en un mismo lugar, sin grupos de chat ni papelitos.', quien: 'Toda la comunidad' },
] as const;
type Clave = (typeof PANTALLAS)[number]['clave'];

const MATERIAS = [
  { nombre: 'Matemáticas', nota: 4.8 },
  { nombre: 'Lenguaje', nota: 4.5 },
  { nombre: 'Ciencias naturales', nota: 4.2 },
  { nombre: 'Inglés', nota: 3.8 },
  { nombre: 'Sociales', nota: 4.7 },
];
const nivel = (n: number) =>
  n >= 4.6 ? { t: 'Superior', c: 'bg-laurel-500', tx: 'text-laurel-700' } : n >= 4 ? { t: 'Alto', c: 'bg-dorado-300', tx: 'text-dorado-700' } : { t: 'Básico', c: 'bg-marca-400', tx: 'text-marca-700' };

const LISTA = [
  { n: 'Ana M.', e: 'P' },
  { n: 'Bruno S.', e: 'P' },
  { n: 'Camila T.', e: 'T' },
  { n: 'Daniel P.', e: 'P' },
  { n: 'Elena G.', e: 'A' },
  { n: 'Felipe R.', e: 'P' },
] as const;

const AVISOS = [
  { i: '📢', t: 'Reunión de padres', d: 'Viernes 7:00 a. m. · Salón 5° A', h: 'Hace 5 min', nuevo: true },
  { i: '📝', t: 'Nueva nota en Matemáticas', d: 'Taller de fracciones · 4.8', h: 'Hace 1 h', nuevo: true },
  { i: '📚', t: 'Tarea para el lunes', d: 'Lectura: capítulo 3 y resumen', h: 'Ayer' },
  { i: '💳', t: 'Pago recibido', d: 'Mensualidad · Recibo N.º 252', h: 'Ayer' },
];

function Pantalla({ clave }: { clave: Clave }) {
  if (clave === 'notas') {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-marca-600 to-marca-800 p-3 text-white">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-base font-extrabold text-laurel-700 ring-4 ring-laurel-400">4.6</span>
          <div className="leading-tight">
            <p className="text-[10px] font-semibold tracking-wider text-white/75 uppercase">Periodo 3</p>
            <p className="text-sm font-bold">Valentina R. · 5° A</p>
            <p className="text-[11px] font-semibold text-dorado-200">Desempeño superior</p>
          </div>
        </div>
        <ul className="space-y-2">
          {MATERIAS.map((m) => {
            const nv = nivel(m.nota);
            return (
              <li key={m.nombre} className="rounded-xl bg-white p-2.5 ring-1 ring-carbon-200/80">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-carbon-900">{m.nombre}</span>
                  <span className={`font-extrabold ${nv.tx}`}>{m.nota.toFixed(1)}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-carbon-100">
                  <div className={`h-full rounded-full ${nv.c}`} style={{ width: `${(m.nota / 5) * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }
  if (clave === 'asistencia') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="leading-tight">
            <p className="text-sm font-bold text-carbon-950">5° A · Asistencia</p>
            <p className="text-[11px] text-carbon-600">Hoy · 6 estudiantes</p>
          </div>
          <span className="rounded-full bg-laurel-50 px-2 py-1 text-[10px] font-bold text-laurel-700">✓ Guardado</span>
        </div>
        <ul className="space-y-1.5">
          {LISTA.map((s) => (
            <li key={s.n} className="flex items-center gap-2 rounded-xl bg-white p-2 ring-1 ring-carbon-200/80">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-carbon-100 text-[10px] font-bold text-carbon-700">{s.n.slice(0, 1)}</span>
              <span className="flex-1 text-[11px] font-semibold text-carbon-900">{s.n}</span>
              {(['P', 'A', 'T'] as const).map((op) => (
                <span
                  key={op}
                  className={`grid h-6 w-6 place-items-center rounded-md text-[10px] font-bold ${
                    s.e === op ? (op === 'P' ? 'bg-laurel-600 text-white' : op === 'A' ? 'bg-marca-600 text-white' : 'bg-dorado-300 text-carbon-950') : 'bg-carbon-100 text-carbon-500'
                  }`}
                >
                  {op}
                </span>
              ))}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-carbon-950">Notificaciones</p>
        <span className="rounded-full bg-marca-600 px-2 py-0.5 text-[10px] font-bold text-white">2 nuevas</span>
      </div>
      <ul className="space-y-2">
        {AVISOS.map((a) => (
          <li key={a.t} className={`flex gap-2.5 rounded-xl p-2.5 ring-1 ${a.nuevo ? 'bg-marca-50 ring-marca-100' : 'bg-white ring-carbon-200/80'}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-sm shadow-sm">{a.i}</span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-[11px] font-bold text-carbon-950">{a.t}</p>
              <p className="truncate text-[10px] text-carbon-600">{a.d}</p>
              <p className="mt-0.5 text-[9px] text-carbon-500">{a.h}</p>
            </div>
            {a.nuevo ? <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-marca-600" /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TelefonoDemo() {
  const [actual, setActual] = useState<Clave>('notas');
  const [tocado, setTocado] = useState(false);

  // Rota sola hasta que la persona elige una pantalla (y nunca con «reducir movimiento»).
  useEffect(() => {
    if (tocado || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      setActual((c) => PANTALLAS[(PANTALLAS.findIndex((p) => p.clave === c) + 1) % PANTALLAS.length]!.clave);
    }, 5000);
    return () => clearInterval(t);
  }, [tocado]);

  return (
    <div className="grid items-center gap-12 lg:grid-cols-[1fr_auto] lg:gap-20">
      <div>
        <p className="text-sm font-semibold tracking-[0.2em] text-marca-700 uppercase dark:text-marca-400">Así se ve por dentro</p>
        <h2 className="mt-2 max-w-xl text-3xl font-extrabold tracking-tight text-carbon-950 sm:text-4xl dark:text-white">Sencilla para todos, desde el primer día.</h2>
        <div role="tablist" aria-label="Pantallas de la app" className="mt-8 space-y-3">
          {PANTALLAS.map((p) => {
            const activa = p.clave === actual;
            return (
              <button
                key={p.clave}
                type="button"
                role="tab"
                aria-selected={activa}
                aria-controls="pantalla-telefono"
                onClick={() => { setActual(p.clave); setTocado(true); }}
                className={`relative block w-full overflow-hidden rounded-2xl border p-5 text-left transition ${
                  activa
                    ? 'border-marca-200 bg-white shadow-lg shadow-marca-900/5 dark:border-marca-800 dark:bg-carbon-900'
                    : 'border-transparent hover:bg-white/70 dark:hover:bg-carbon-900/60'
                }`}
              >
                <span className="text-[11px] font-bold tracking-wider text-carbon-500 uppercase dark:text-carbon-400">{p.quien}</span>
                <span className={`mt-0.5 block text-lg font-bold ${activa ? 'text-marca-700 dark:text-marca-400' : 'text-carbon-950 dark:text-white'}`}>{p.titulo}</span>
                <span className="mt-1 block text-sm text-carbon-600 dark:text-carbon-300">{p.texto}</span>
                {activa && !tocado ? <span key={actual} aria-hidden className="absolute bottom-0 left-0 h-1 animate-[barra_5s_linear] bg-marca-600 motion-reduce:hidden" /> : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Celular */}
      <div className="relative mx-auto">
        <div aria-hidden className="absolute -inset-10 -z-10 rounded-full bg-gradient-to-br from-marca-200/70 via-dorado-200/60 to-transparent blur-3xl dark:from-marca-900/50 dark:via-dorado-900/30" />
        <div className="w-[270px] rounded-[2.6rem] bg-carbon-950 p-2.5 shadow-2xl shadow-carbon-950/30 ring-1 ring-carbon-800 sm:w-[290px]">
          <div className="relative overflow-hidden rounded-[2.1rem] bg-carbon-50">
            <div className="absolute top-2 left-1/2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-carbon-950" />
            <div className="flex items-center justify-between px-6 pt-2.5 pb-1 text-[10px] font-semibold text-carbon-900">
              <span>7:30</span>
              <span>●●● 100%</span>
            </div>
            <div className="h-1 bg-marca-600" />
            <div className="flex items-center gap-2 bg-white px-4 py-2.5 shadow-sm">
              <img src="/marca/logo-freire-512.png" alt="" width={24} height={24} className="h-6 w-6" />
              <span className="text-xs font-bold text-carbon-950">Freire</span>
              <span className="ml-auto grid h-6 w-6 place-items-center rounded-full bg-marca-50 text-[10px]">🔔</span>
            </div>
            <div id="pantalla-telefono" role="tabpanel" className="h-[430px] overflow-hidden p-3.5 sm:h-[460px]">
              <div key={actual} className="animate-aparecer [animation-duration:0.45s]">
                <Pantalla clave={actual} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
