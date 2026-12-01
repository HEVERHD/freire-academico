import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { FormularioClave } from './FormularioClave.tsx';

export default async function CambiarClave() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="h-1.5 bg-marca-600" />
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex flex-col items-center text-center">
            <img src="/marca/logo-freire-512.png" alt="" width={96} height={96} className="h-24 w-24" />
            <h1 className="mt-4 text-2xl font-bold text-carbon-950">{u.debeCambiarClave ? 'Crea tu contraseña' : 'Cambiar contraseña'}</h1>
            <p className="mt-2 text-sm text-carbon-600">
              {u.debeCambiarClave ? `Hola, ${u.nombre.split(' ')[0]}. Por seguridad, reemplaza la contraseña temporal que te entregó el colegio.` : 'Usa al menos 10 caracteres.'}
            </p>
          </div>
          <FormularioClave obligatorio={!!u.debeCambiarClave} />
        </div>
      </div>
    </main>
  );
}
