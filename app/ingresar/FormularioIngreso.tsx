'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authCliente } from '@/lib/authCliente.ts';

export function FormularioIngreso({ sinMarco = false }: { sinMarco?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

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
        <span className="text-sm font-medium">Correo</span>
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          className="mt-1 w-full rounded-lg border border-carbon-300 px-3 py-2 outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20"
        />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Contraseña</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={10}
          className="mt-1 w-full rounded-lg border border-carbon-300 px-3 py-2 outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20"
        />
      </label>
      {error ? (
        <p role="alert" className="flex items-center gap-2 rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800">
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
