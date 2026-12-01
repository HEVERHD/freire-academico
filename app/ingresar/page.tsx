import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { ROLES } from '@/lib/permisos.ts';
import { CUENTAS_DEMO, modoDemo } from '@/lib/servidor/demo.ts';
import { BotonesDemo } from './BotonesDemo.tsx';
import { FormularioIngreso } from './FormularioIngreso.tsx';

export default async function Ingresar() {
  if (await usuarioDeHeaders(await headers())) redirect('/panel');
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="h-1.5 bg-marca-600" />
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex flex-col items-center text-center">
            <img src="/marca/logo-freire-512.png" alt="Escudo del Centro de Enseñanza Freire" width={168} height={168} className="h-42 w-42 drop-shadow-sm" />
            <p className="mt-4 text-xs font-semibold tracking-[0.2em] text-marca-700 uppercase">Plataforma académica</p>
            <h1 className="mt-1 text-2xl font-bold text-carbon-950">Centro de Enseñanza Freire</h1>
            <p className="mt-2 text-sm text-carbon-600">Ingresa con el correo que te dio el colegio.</p>
          </div>
          {modoDemo() ? <BotonesDemo cuentas={ROLES.map((rol) => ({ rol, quien: CUENTAS_DEMO[rol].quien, descripcion: CUENTAS_DEMO[rol].descripcion }))} /> : null}
          <FormularioIngreso />
          <p className="mt-6 text-center text-xs text-carbon-600">«Enseñamos con pedagogía, calidad y profesionalismo»</p>
        </div>
      </div>
    </main>
  );
}
