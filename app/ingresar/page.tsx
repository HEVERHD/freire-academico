import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { FormularioIngreso } from './FormularioIngreso.tsx';

export default async function Ingresar() {
  if (await usuarioDeHeaders(await headers())) redirect('/panel');
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-sm font-semibold tracking-widest text-marca uppercase">Plataforma académica</p>
          <h1 className="mt-2 text-2xl font-bold">Centro de Enseñanza Freire</h1>
          <p className="mt-2 text-sm text-stone-500">Ingresa con el correo que te dio el colegio.</p>
        </div>
        <FormularioIngreso />
      </div>
    </main>
  );
}
