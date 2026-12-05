import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ROLES } from '@/lib/permisos.ts';
import { CUENTAS_DEMO, modoDemo } from '@/lib/servidor/demo.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { fotosLocales, srcFoto } from '../_ui/fotos.ts';
import { Icono, LISTA_PERFILES, PERFILES_ACCESO, esPerfilAcceso, type PerfilAcceso } from '../_ui/publico.tsx';
import { BotonesDemo } from './BotonesDemo.tsx';
import { FormularioIngreso } from './FormularioIngreso.tsx';

/** Foto de public/fotos para cada perfil; si no está, se usa la primera disponible. */
const FOTO_PERFIL: Record<PerfilAcceso, string> = {
  familias: 'comunidad-celebracion',
  docentes: 'comunidad-patria',
  administrativos: 'comunidad-grado',
};

export const metadata: Metadata = { title: 'Ingresar · Centro de Enseñanza Freire' };

/**
 * Ingreso, separado de la landing. ?perfil= solo cambia textos (lista cerrada); el rol lo da la sesión.
 */
export default async function Ingresar({ searchParams }: { searchParams: Promise<{ perfil?: string }> }) {
  if (await usuarioDeHeaders(await headers())) redirect('/panel');

  const { perfil: valor } = await searchParams;
  const perfil = esPerfilAcceso(valor) ? valor : 'familias';
  const p = PERFILES_ACCESO[perfil];
  const demo = modoDemo();
  const fotos = fotosLocales();
  const portada = fotos.includes(FOTO_PERFIL[perfil]) ? FOTO_PERFIL[perfil] : fotos[0];

  return (
    <main className="grid min-h-dvh bg-carbon-50 lg:grid-cols-[1.05fr_1fr] dark:bg-carbon-950 dark:[color-scheme:dark]">
      {/* ═════════════ Panel de marca ═════════════ */}
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-marca-600 via-marca-700 to-marca-900 px-5 pt-5 pb-14 text-white sm:px-8 lg:flex lg:flex-col lg:justify-between lg:p-12">
        {portada ? (
          <>
            <img key={portada} {...srcFoto(portada)} sizes="(min-width: 1024px) 50vw, 100vw" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_30%]" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-br from-marca-700/90 via-marca-800/75 to-carbon-950/85" />
          </>
        ) : null}
        <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.12] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]" />
        <div aria-hidden className="absolute -top-24 -right-24 -z-10 h-80 w-80 rounded-full bg-dorado-300/30 blur-3xl" />

        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-white shadow-lg shadow-marca-950/30 sm:h-14 sm:w-14">
              <img src="/marca/logo-freire-512.png" alt="" width={56} height={56} className="h-10 w-10 sm:h-12 sm:w-12" />
            </span>
            <span className="leading-tight">
              <span className="block text-[11px] font-semibold tracking-[0.2em] text-dorado-200 uppercase">Plataforma académica</span>
              <span className="block font-bold sm:text-lg">Centro de Enseñanza Freire</span>
            </span>
          </Link>
          <Link href="/" className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold ring-1 ring-white/25 backdrop-blur transition hover:bg-white/20">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden className="h-4 w-4"><path d="m15 6-6 6 6 6" /></svg>
            <span className="hidden sm:inline">Volver al</span> inicio
          </Link>
        </div>

        <div key={perfil} className="mt-8 animate-aparecer lg:mt-0">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold ring-1 ring-white/25 backdrop-blur">
            <Icono nombre={p.icono} className="h-4 w-4" /> {p.titulo}
          </span>
          <h1 className="mt-4 text-3xl leading-[1.08] font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
            {p.saludo}. <span className="text-dorado-300">{p.lema}</span>
          </h1>
          <ul className="mt-6 hidden space-y-3 text-white/90 lg:block">
            {p.puntos.map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white/15 text-dorado-300 ring-1 ring-white/25">✓</span>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <p className="hidden text-sm text-white/70 italic lg:block">«Enseñamos con pedagogía, calidad y profesionalismo»</p>
      </section>

      {/* ═════════════ Formulario ═════════════ */}
      <section className="relative -mt-8 rounded-t-[28px] bg-carbon-50 px-5 dark:bg-carbon-950 pt-8 pb-10 sm:px-8 lg:mt-0 lg:flex lg:items-center lg:justify-center lg:rounded-none lg:p-12">
        <div className="mx-auto w-full max-w-md animate-aparecer [animation-delay:120ms]">
          {/* Selector de perfil */}
          <nav aria-label="Perfil de acceso" className="grid grid-cols-3 gap-1 rounded-2xl bg-carbon-200/60 p-1 dark:bg-white/10">
            {LISTA_PERFILES.map((clave) => {
              const actual = clave === perfil;
              return (
                <Link
                  key={clave}
                  href={`/ingresar?perfil=${clave}`}
                  replace
                  scroll={false}
                  aria-current={actual ? 'page' : undefined}
                  className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs font-bold transition sm:flex-row sm:justify-center sm:gap-1.5 ${
                    actual ? 'bg-white text-marca-700 shadow-sm dark:bg-carbon-900 dark:text-marca-300' : 'text-carbon-600 hover:text-carbon-950 dark:text-carbon-300 dark:hover:text-white'
                  }`}
                >
                  <Icono nombre={PERFILES_ACCESO[clave].icono} className="h-4 w-4" />
                  {PERFILES_ACCESO[clave].corto}
                </Link>
              );
            })}
          </nav>

          <div className="mt-5 rounded-3xl bg-white p-6 shadow-xl shadow-carbon-900/5 ring-1 ring-carbon-200/70 sm:p-8 dark:bg-carbon-900 dark:shadow-none dark:ring-white/10">
            <h2 className="text-2xl font-extrabold tracking-tight text-carbon-950 dark:text-white">Ingresa a tu cuenta</h2>
            <p className="mt-1 mb-6 text-sm text-carbon-600 dark:text-carbon-300">Usa el correo y la contraseña que te entregó el colegio.</p>
            {demo ? (
              <BotonesDemo cuentas={ROLES.map((rol) => ({ rol, quien: CUENTAS_DEMO[rol].quien, descripcion: CUENTAS_DEMO[rol].descripcion }))} />
            ) : null}
            <FormularioIngreso sinMarco />
            <p className="mt-5 text-center text-sm text-carbon-600 dark:text-carbon-300">
              ¿Olvidaste tu contraseña o no tienes usuario? <span className="font-semibold text-carbon-800 dark:text-white">Pídelo en la secretaría del colegio.</span>
            </p>
          </div>

          <p className="mt-5 flex items-center justify-center gap-2 text-xs text-carbon-600 dark:text-carbon-400">
            <Icono nombre="escudo" className="h-4 w-4 shrink-0 text-laurel-600" />
            Conexión segura. Cada persona ve solo la información que le corresponde.
          </p>
        </div>
      </section>
    </main>
  );
}
