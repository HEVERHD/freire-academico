import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { puede } from '@/lib/permisos.ts';
import { cursosParaPublicar, listarComunicados } from '@/lib/servidor/comunicados.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina, Vacio } from '../_ui/ui.tsx';
import { NuevoComunicado, TarjetaComunicado } from './Comunicados.tsx';

export default async function Comunicados() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  const publica = puede(u.rol, 'comunicados:publicar');
  const [lista, cursos] = await Promise.all([listarComunicados(u), publica ? cursosParaPublicar(u) : Promise.resolve([])]);
  return (
    <>
      <EncabezadoPagina
        titulo="Comunicados"
        subtitulo={publica ? 'Envía circulares a todo el colegio o a un curso y mira quién las leyó.' : 'Circulares del colegio. Confirma que las leíste.'}
      />
      <div className={publica ? 'grid gap-6 lg:grid-cols-3' : ''}>
        {publica ? (
          <div className="lg:order-2">
            <NuevoComunicado cursos={cursos} puedeColegio={u.rol === 'DIRECTIVO'} />
          </div>
        ) : null}
        <div className={`space-y-4 ${publica ? 'lg:order-1 lg:col-span-2' : 'mx-auto max-w-3xl'}`}>
          {lista.length === 0 ? <Vacio>Todavía no hay comunicados.</Vacio> : null}
          {lista.map((c) => (
            <TarjetaComunicado key={c.id} c={c} puedeBorrar={c.esMio || u.rol === 'DIRECTIVO'} esFamilia={u.rol === 'ACUDIENTE' || u.rol === 'ESTUDIANTE'} />
          ))}
        </div>
      </div>
    </>
  );
}
