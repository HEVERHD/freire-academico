'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authCliente } from '@/lib/authCliente.ts';

export function FormularioIngreso({ sinMarco = false }: { sinMarco?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [mostrarClave, setMostrarClave] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setEnviando(true);
    setError(null);
    const { error } = await authCliente.signIn.email({
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
    });
    setEnviando(false);
    if (error) {
      // Mensaje genérico: no decimos si el correo existe.
      setError(error.status === 429 ? 'Demasiados intentos. Espera un minuto.' : 'Correo o contraseña incorrectos.');
      return;
    }
    router.replace('/panel');
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className={sinMarco ? 'space-y-4' : 'space-y-4 rounded-2xl border border-carbon-200 bg-white p-6 shadow-sm'}>
      <label className="block">
        <span className="text-sm font-medium dark:text-carbon-100">Correo</span>
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          className="mt-1 w-full rounded-lg border border-carbon-300 bg-white px-3 py-2 outline-none dark:border-white/15 dark:bg-carbon-950 dark:text-white focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20"
        />
      </label>
      <label className="block">
        <span className="text-sm font-medium dark:text-carbon-100">Contraseña</span>
        <span className="relative mt-1 block">
          <input
            name="password"
            type={mostrarClave ? 'text' : 'password'}
            autoComplete="current-password"
            required
            minLength={10}
            className="w-full rounded-lg border border-carbon-300 bg-white px-3 py-2 pr-12 outline-none dark:border-white/15 dark:bg-carbon-950 dark:text-white focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20"
          />
          <button
            type="button"
            onClick={() => setMostrarClave((visible) => !visible)}
            aria-label={mostrarClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={mostrarClave}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-carbon-600 transition hover:text-carbon-950 dark:text-carbon-400 dark:hover:text-white focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-marca-600"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-5 w-5">
              {mostrarClave ? (
                <>
                  <path d="M3 3 21 21" />
                  <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                  <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.2 0 8.6 4.8 9.5 6.4a1.1 1.1 0 0 1 0 1.2 15 15 0 0 1-3.1 3.7" />
                  <path d="M6.2 6.2a15 15 0 0 0-3.7 5.2 1.1 1.1 0 0 0 0 1.2C3.4 14.2 6.8 19 12 19a10 10 0 0 0 3-.5" />
                </>
              ) : (
                <>
                  <path d="M2.5 12s3.4-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.4 6.5-9.5 6.5S2.5 12 2.5 12Z" />
                  <circle cx="12" cy="12" r="2.5" />
                </>
              )}
            </svg>
          </button>
        </span>
      </label>
      {error ? (
        <p role="alert" className="flex items-center gap-2 rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800 dark:bg-marca-950/60 dark:text-marca-200">
          <span aria-hidden>⚠</span>
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={enviando}
        className="w-full rounded-lg bg-marca-600 px-4 py-2.5 font-semibold text-white transition hover:bg-marca-700 focus-visible:ring-2 focus-visible:ring-marca-600/40 focus-visible:outline-none disabled:opacity-60"
      >
        {enviando ? 'Ingresando…' : 'Ingresar'}
      </button>
    </form>
  );
}
