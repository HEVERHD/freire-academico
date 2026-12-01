'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authCliente } from '@/lib/authCliente.ts';

export function FormularioIngreso() {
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
    <form onSubmit={enviar} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      <label className="block">
        <span className="text-sm font-medium">Correo</span>
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-marca focus:ring-2 focus:ring-marca/20"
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
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-marca focus:ring-2 focus:ring-marca/20"
        />
      </label>
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-acento">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={enviando}
        className="w-full rounded-lg bg-marca px-4 py-2.5 font-semibold text-white hover:bg-marca-oscuro disabled:opacity-60"
      >
        {enviando ? 'Ingresando…' : 'Ingresar'}
      </button>
    </form>
  );
}
