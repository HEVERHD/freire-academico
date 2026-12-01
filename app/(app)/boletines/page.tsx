import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { iniciales } from '@/lib/formato.ts';
import { datosConfiguracion, leerConfig, periodoActual } from '@/lib/servidor/academico.ts';
import { listarEstudiantes } from '@/lib/servidor/repositorio.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina, Tarjeta, Vacio } from '../_ui/ui.tsx';

export default async function Boletines() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');

  if (u.rol === 'DIRECTIVO') {
    const d = await datosConfiguracion(u);
    const actual = periodoActual(d.cfg);
    return (
      <>
        <EncabezadoPagina titulo="Boletines" subtitulo="Genera los boletines de todo un curso con un clic. Se abren listos para imprimir o guardar en PDF." />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {d.cursos.map((c, i) => (
            <Tarjeta key={c.id} className="p-5" tour={i === 0 ? 'bol-curso' : undefined}>
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-bold text-carbon-950">{c.nombre}</h2>
                <span className="text-sm text-carbon-600">{c.estudiantes} estudiantes</span>
              </div>
              <a data-tour={i === 0 ? 'bol-excel' : undefined} href={`/api/exportar/curso?curso=${c.id}`} className="mt-1 inline-block text-sm font-semibold text-marca-700 hover:underline">⤓ Consolidado en Excel</a>
              <div data-tour={i === 0 ? 'bol-periodos' : undefined} className="mt-4 grid grid-cols-2 gap-2">
                {d.cfg.periodos.map((p) => (
                  <Link
                    key={p.id}
                    href={`/boletin/curso/${c.id}?periodo=${p.id}`}
                    className={`rounded-lg px-3 py-2 text-center text-sm font-semibold transition ${
                      p.id === actual?.id ? 'bg-marca-600 text-white hover:bg-marca-700' : 'border border-carbon-200 text-carbon-800 hover:border-marca-300 hover:bg-marca-50'
                    }`}
                  >
                    {p.nombre}
                  </Link>
                ))}
              </div>
            </Tarjeta>
          ))}
        </div>
      </>
    );
  }

  const [cfg, estudiantes] = await Promise.all([leerConfig(u), listarEstudiantes(u)]);
  const actual = periodoActual(cfg);
  return (
    <>
      <EncabezadoPagina titulo="Boletines" subtitulo="Consulta e imprime los boletines de cada periodo." />
      {estudiantes.length === 0 ? <Vacio>No hay estudiantes para mostrar.</Vacio> : null}
      <div className="grid gap-4 md:grid-cols-2">
        {estudiantes.map((e, i) => (
          <Tarjeta key={e.id} className="p-5" tour={i === 0 ? 'bol-estudiante' : undefined}>
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-marca-100 text-sm font-bold text-marca-800">{iniciales(e.nombres, e.apellidos)}</span>
              <div>
                <p className="font-bold text-carbon-950">{e.nombres} {e.apellidos}</p>
                <p className="text-sm text-carbon-600">{e.curso}</p>
              </div>
            </div>
            <div data-tour={i === 0 ? 'bol-periodos' : undefined} className="mt-4 grid grid-cols-2 gap-2">
              {cfg.periodos.map((p) => (
                <Link
                  key={p.id}
                  href={`/boletin/${e.id}?periodo=${p.id}`}
                  className={`rounded-lg px-3 py-2 text-center text-sm font-semibold transition ${
                    p.id === actual?.id ? 'bg-marca-600 text-white hover:bg-marca-700' : 'border border-carbon-200 text-carbon-800 hover:bg-carbon-50'
                  }`}
                >
                  {p.nombre}
                </Link>
              ))}
            </div>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
