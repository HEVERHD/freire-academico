import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { puede } from '@/lib/permisos.ts';
import { datosConfiguracion } from '@/lib/servidor/academico.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';
import { EncabezadoPagina } from '../_ui/ui.tsx';
import { FormAsignaciones, FormColegio, FormCursos, FormMaterias, FormNiveles, FormPeriodos } from './Formularios.tsx';

export default async function Configuracion() {
  const u = await usuarioDeHeaders(await headers());
  if (!u) redirect('/ingresar');
  if (!puede(u.rol, 'configuracion:editar')) notFound();
  const d = await datosConfiguracion(u);
  return (
    <>
      <EncabezadoPagina titulo="Configuración del colegio" subtitulo="Todo lo que cambia de un colegio a otro se ajusta aquí, sin tocar el código." />
      <div className="grid gap-6 lg:grid-cols-2">
        <FormColegio cfg={d.cfg} />
        <FormPeriodos periodos={d.cfg.periodos} />
        <FormNiveles niveles={d.cfg.niveles} escala={d.cfg.escala} />
        <FormMaterias materias={d.cfg.materias} />
        <FormCursos cursos={d.cursos} />
        <FormAsignaciones asignaciones={d.asignaciones} docentes={d.docentes} cursos={d.cursos} materias={d.cfg.materias.filter((m) => m.activa)} />
      </div>
    </>
  );
}
