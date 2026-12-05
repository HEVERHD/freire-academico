'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { accionImportarEstudiantes } from '@/app/acciones.ts';
import { aCsv } from '@/lib/csv.ts';
import {
  buscarCurso,
  gradoEscrito,
  gruposDeHojas,
  sugerirCurso,
  type Grupo,
  COLUMNAS_PLANTILLA,
  EJEMPLO_PLANTILLA,
  leerListaRapida,
  leerPlantilla,
  revisarFilas,
  type FilaImportada,
} from '@/lib/importar.ts';
import type { ResultadoImportacion } from '@/lib/servidor/importar.ts';
import { GRADOS, gradoDeTexto, nombreGrado } from '@/lib/grados.ts';
import { ErrorXlsx, leerXlsx } from '@/lib/xlsx.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';

type Curso = { id: string; nombre: string; grado?: number };
type CursoNuevo = { nombre: string; grado: number };
/** Grupo del Excel con su curso: el id de uno existente, 'nuevo' (se crea al importar) u 'omitir'. */
type GrupoConCurso = Grupo & { cursoId: string; nuevoNombre: string; nuevoGrado: string };
const PREFIJO_NUEVO = 'nuevo:';
type Modo = 'rapida' | 'plantilla';

const campo = 'w-full rounded-lg border border-carbon-300 bg-white px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20';
const primario = 'rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700 disabled:opacity-60';
const secundario = 'rounded-lg border border-carbon-300 bg-white px-3 py-2 text-sm font-semibold text-carbon-800 hover:bg-carbon-100 disabled:opacity-60';

/** Descarga un CSV generado en el navegador (no pasa por el servidor). */
function descargar(nombre: string, contenido: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Importador({ cursos: existentes }: { cursos: Curso[] }) {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>('rapida');
  const [cursoId, setCursoId] = useState('');
  const [texto, setTexto] = useState('');
  const [filas, setFilas] = useState<FilaImportada[] | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const esPlantilla = modo === 'plantilla';
  // En la vista previa, cada fila lleva su propio curso (plantilla o Excel con varias pestañas).
  const [porFila, setPorFila] = useState(false);
  const [grupos, setGrupos] = useState<GrupoConCurso[] | null>(null);
  // Cursos que se crearán al importar (vienen del Excel). En la vista previa se eligen como cualquier otro.
  const [cursosNuevos, setCursosNuevos] = useState<CursoNuevo[]>([]);
  const cursos: Curso[] = useMemo(
    () => [...existentes, ...cursosNuevos.map((c) => ({ id: PREFIJO_NUEVO + c.nombre, nombre: c.nombre, grado: c.grado }))],
    [existentes, cursosNuevos],
  );
  const [leyendo, setLeyendo] = useState(false);
  useCarga(pendiente, 'Importando estudiantes…', 'Creando las matrículas. No cierres esta ventana.');
  useCarga(leyendo, 'Leyendo el Excel…', 'Revisando todas las pestañas.');

  // En la plantilla, cada fila trae su curso escrito: se empareja con los cursos del colegio.
  const cursoDe = (f: FilaImportada) => (porFila ? buscarCurso(f.curso ?? '', cursos) : cursos.find((c) => c.id === cursoId));
  const conErrores = (filas ?? []).map((f) => (porFila && f.curso && !cursoDe(f) ? { ...f, errores: [...f.errores, 'Curso no encontrado'] } : f));
  const malas = conErrores.filter((f) => f.errores.length).length;

  const resumen = useMemo(() => {
    if (!filas) return null;
    const acudientes = new Set(filas.filter((f) => f.acudiente).map((f) => f.acudiente!.email));
    return { estudiantes: filas.length, acudientes: acudientes.size };
  }, [filas]);

  function revisar() {
    setError(null);
    if (!esPlantilla && !cursoId) { setError('Primero elige el curso.'); return; }
    const leidas = esPlantilla ? leerPlantilla(texto) : leerListaRapida(texto);
    if (!leidas.length) { setError(esPlantilla ? 'No encontramos filas. Copia las filas de la plantilla desde Excel (sin la de ejemplo) y pégalas aquí.' : 'No encontramos nombres. Pega una persona por línea.'); return; }
    setPorFila(esPlantilla);
    setCursosNuevos([]);
    setFilas(leidas);
  }

  const editar = (i: number, cambio: Partial<FilaImportada>) =>
    setFilas((fs) => fs && revisarFilas(fs.map((f, j) => (j === i ? { ...f, ...cambio } : f)), porFila));

  /** Pasa la última palabra de los nombres a los apellidos, o la primera de los apellidos a los nombres. */
  const mover = (i: number, hacia: 'apellidos' | 'nombres') => {
    const f = filas![i];
    if (hacia === 'apellidos') {
      const p = f.nombres.trim().split(' ');
      if (p.length < 2) return;
      editar(i, { nombres: p.slice(0, -1).join(' '), apellidos: `${p.at(-1)} ${f.apellidos}`.trim() });
    } else {
      const p = f.apellidos.trim().split(' ');
      if (p.length < 2) return;
      editar(i, { nombres: `${f.nombres} ${p[0]}`.trim(), apellidos: p.slice(1).join(' ') });
    }
  };

  function importar() {
    if (!filas) return;
    setError(null);
    iniciar(async () => {
      const usados = new Set<string>();
      const r = await accionImportarEstudiantes({
        filas: filas.map((f) => {
          const id = cursoDe(f)!.id;
          const nuevo = id.startsWith(PREFIJO_NUEVO) ? id.slice(PREFIJO_NUEVO.length) : null;
          if (nuevo) usados.add(nuevo);
          return { nombres: f.nombres.trim(), apellidos: f.apellidos.trim(), ...(nuevo ? { cursoNuevo: nuevo } : { cursoId: id }), ...(f.acudiente ? { acudiente: f.acudiente } : {}) };
        }),
        cursosNuevos: cursosNuevos.filter((c) => usados.has(c.nombre)),
      });
      if (r.ok) { setResultado(r.datos); setFilas(null); setGrupos(null); setCursosNuevos([]); setTexto(''); router.refresh(); }
      else setError(r.campos ? `${r.error} ${Object.values(r.campos)[0]}` : r.error);
    });
  }

  /** Lee el .xlsx en el navegador (no se sube a ningún lado) y lo divide en grupos por pestaña. */
  async function subirExcel(archivo: File | undefined) {
    if (!archivo) return;
    setError(null);
    if (!/\.xlsx$/i.test(archivo.name)) { setError('Sube el archivo de Excel (.xlsx). Si es un .xls antiguo, ábrelo y guárdalo como .xlsx.'); return; }
    setLeyendo(true);
    try {
      const gs = gruposDeHojas(await leerXlsx(await archivo.arrayBuffer()));
      if (!gs.length) { setError('No encontramos nombres en ninguna pestaña del archivo.'); return; }
      setGrupos(gs.map((g) => {
        const sugerido = sugerirCurso(g, existentes)?.id;
        // Si el listado dice "Grado: Jardín" y ese curso no existe, se propone crearlo con ese nombre.
        const leido = gradoEscrito(g)?.slice(0, 20) ?? '';
        const grado = gradoDeTexto(leido);
        // "Jardin" o "Pre jardin" → "Jardín", "Prejardín": el nombre bien escrito cuando es solo el grado en palabras.
        const escrito = grado !== undefined && !/\d/.test(leido) ? nombreGrado(grado) : leido;
        const crear = !sugerido && grado !== undefined && g.partes === 1;
        return { ...g, cursoId: sugerido ?? (crear ? 'nuevo' : ''), nuevoNombre: escrito, nuevoGrado: grado === undefined ? '' : String(grado) };
      }));
    } catch (e) {
      setError(e instanceof ErrorXlsx ? e.message : 'No pudimos leer el archivo. Revisa que sea un Excel (.xlsx).');
    } finally {
      setLeyendo(false);
    }
  }

  /** Pasa los grupos con curso asignado a la vista previa. */
  function revisarGrupos() {
    if (!grupos) return;
    const todas: FilaImportada[] = [];
    const nuevos = new Map<string, CursoNuevo>();
    for (const g of grupos) {
      if (g.cursoId === 'omitir') continue;
      let curso: string;
      if (g.cursoId === 'nuevo') {
        const nombre = g.nuevoNombre.trim().replace(/\s+/g, ' ');
        const igual = existentes.find((c) => c.nombre.toLowerCase() === nombre.toLowerCase());
        if (!igual) {
          const previo = nuevos.get(nombre.toLowerCase());
          if (previo && previo.grado !== Number(g.nuevoGrado)) { setError(`El curso «${nombre}» aparece con dos grados distintos.`); return; }
          nuevos.set(nombre.toLowerCase(), { nombre, grado: Number(g.nuevoGrado) });
        }
        curso = igual?.nombre ?? nombre;
      } else curso = existentes.find((c) => c.id === g.cursoId)!.nombre;
      todas.push(...leerListaRapida(g.lineas.join('\n')).map((f) => ({ ...f, curso })));
    }
    if (!todas.length) { setError('No quedó ningún grupo para importar.'); return; }
    setError(null);
    setPorFila(true);
    setCursosNuevos([...nuevos.values()]);
    setFilas(revisarFilas(todas, true));
  }

  async function leerArchivo(archivo: File | undefined) {
    if (!archivo) return;
    if (!/\.(csv|txt)$/i.test(archivo.name)) { setError('Sube el archivo guardado como CSV, o copia las filas desde Excel y pégalas.'); return; }
    if (archivo.size > 2_000_000) { setError('El archivo es demasiado grande.'); return; }
    setTexto(await archivo.text());
  }

  /* ---------- Resultado ---------- */
  if (resultado) {
    return (
      <div className="space-y-5">
        <div data-tour="imp-resultado" className="rounded-2xl border border-laurel-200 bg-laurel-50 p-5">
          <p className="text-lg font-bold text-laurel-800">✓ {resultado.creados} {resultado.creados === 1 ? 'estudiante matriculado' : 'estudiantes matriculados'}</p>
          <p className="mt-1 text-sm text-laurel-800">
            {resultado.cursosCreados.length ? `${resultado.cursosCreados.length === 1 ? 'Curso creado' : 'Cursos creados'}: ${resultado.cursosCreados.join(', ')}. ` : ''}
            {resultado.vinculos ? `${resultado.vinculos} vínculos con acudientes. ` : ''}
            {resultado.cuentas.length ? `${resultado.cuentas.length} cuentas nuevas de acudientes.` : ''}
          </p>
        </div>

        {resultado.omitidos.length ? (
          <div className="rounded-2xl border border-dorado-200 bg-dorado-50 p-5">
            <p className="font-semibold text-dorado-800">No se importaron ({resultado.omitidos.length})</p>
            <ul className="mt-2 space-y-1 text-sm text-carbon-800">
              {resultado.omitidos.map((o, i) => <li key={i}><b>{o.nombre}</b> · {o.motivo}</li>)}
            </ul>
          </div>
        ) : null}

        {resultado.cuentas.length ? (
          <div className="rounded-2xl border border-carbon-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-carbon-950">Contraseñas temporales de los acudientes</h2>
                <p className="text-sm text-carbon-600">Se muestran <b>solo esta vez</b>. Al primer ingreso, cada persona elige la suya.</p>
              </div>
              <button
                type="button"
                className={primario}
                onClick={() => descargar('contrasenas-acudientes.csv', aCsv([['Nombre', 'Correo', 'Contraseña temporal'], ...resultado.cuentas.map((c) => [c.nombre, c.email, c.claveTemporal])]))}
              >
                ⤓ Descargar para entregar
              </button>
            </div>
            <p className="mt-3 rounded-lg bg-dorado-50 px-3 py-2 text-xs text-dorado-800">
              Entrega cada contraseña solo a su dueño y borra el archivo cuando termines. No lo envíes por grupos de WhatsApp.
            </p>
            <div className="mt-3 max-h-80 overflow-auto rounded-xl border border-carbon-100">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-carbon-50 text-left text-xs text-carbon-600"><tr><th className="px-3 py-2">Acudiente</th><th className="px-3 py-2">Correo</th><th className="px-3 py-2">Contraseña</th></tr></thead>
                <tbody>
                  {resultado.cuentas.map((c) => (
                    <tr key={c.email} className="border-t border-carbon-100"><td className="px-3 py-2">{c.nombre}</td><td className="px-3 py-2 text-carbon-600">{c.email}</td><td className="px-3 py-2 font-mono font-semibold">{c.claveTemporal}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <button type="button" className={primario} onClick={() => setResultado(null)}>Importar otro listado</button>
          <Link href="/usuarios" className={secundario}>Volver a Usuarios</Link>
        </div>
      </div>
    );
  }

  /* ---------- Vista previa ---------- */
  if (filas) {
    return (
      <div className="space-y-4">
        <div data-tour="imp-resumen" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-carbon-200 bg-white p-4 shadow-sm">
          <div>
            <p className="font-semibold text-carbon-950">
              {resumen!.estudiantes} {resumen!.estudiantes === 1 ? 'estudiante' : 'estudiantes'}
              {!porFila ? <> para <b>{cursos.find((c) => c.id === cursoId)?.nombre}</b></> : null}
              {resumen!.acudientes ? <> · {resumen!.acudientes} acudientes</> : null}
            </p>
            <p className={`text-sm ${malas ? 'text-marca-700' : 'text-laurel-700'}`}>
              {malas ? `${malas} ${malas === 1 ? 'fila necesita' : 'filas necesitan'} corrección antes de importar.` : 'Todo listo. Revisa que nombres y apellidos estén bien separados.'}
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" className={secundario} onClick={() => setFilas(null)} disabled={pendiente}>← Volver</button>
            <button type="button" className={primario} onClick={importar} disabled={pendiente || malas > 0 || filas.length === 0}>
              {pendiente ? 'Importando…' : `Importar ${filas.length}`}
            </button>
          </div>
        </div>
        {error ? <p role="alert" className="rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800">⚠ {error}</p> : null}

        <div data-tour="imp-tabla" className="overflow-x-auto rounded-2xl border border-carbon-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-carbon-50 text-left text-xs font-semibold text-carbon-600">
              <tr>
                <th className="px-3 py-2">#</th>
                {porFila ? <th className="px-3 py-2">Curso</th> : null}
                <th className="px-3 py-2">Nombres</th>
                <th className="px-1 py-2" aria-label="Mover palabras" />
                <th className="px-3 py-2">Apellidos</th>
                {esPlantilla ? <th className="px-3 py-2">Acudiente</th> : null}
                <th className="px-3 py-2" aria-label="Quitar" />
              </tr>
            </thead>
            <tbody>
              {conErrores.map((f, i) => (
                <tr key={`${f.linea}-${i}`} className={`border-t border-carbon-100 align-top ${f.errores.length ? 'bg-marca-50/50' : ''}`}>
                  <td className="px-3 py-2 text-xs text-carbon-500 tabular-nums">{i + 1}</td>
                  {porFila ? (
                    <td className="px-3 py-2">
                      <select
                        value={cursoDe(f)?.id ?? ''}
                        onChange={(e) => editar(i, { curso: cursos.find((c) => c.id === e.target.value)?.nombre ?? '' })}
                        aria-label={`Curso de la fila ${i + 1}`}
                        className={`${campo} min-w-28 py-1.5`}
                      >
                        <option value="">{f.curso ? `¿${f.curso}?` : 'Elegir…'}</option>
                        {cursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}{c.id.startsWith(PREFIJO_NUEVO) ? ' (nuevo)' : ''}</option>)}
                      </select>
                    </td>
                  ) : null}
                  <td className="px-3 py-2"><input value={f.nombres} onChange={(e) => editar(i, { nombres: e.target.value })} aria-label={`Nombres de la fila ${i + 1}`} className={`${campo} min-w-40 py-1.5`} /></td>
                  <td className="px-1 py-2">
                    <div data-tour={i === 0 ? 'imp-mover' : undefined} className="flex gap-0.5 pt-1">
                      <button type="button" title="Pasar la última palabra de los nombres a los apellidos" aria-label="Pasar palabra a apellidos" onClick={() => mover(i, 'apellidos')} className="rounded px-1.5 py-1 text-xs font-bold text-carbon-500 hover:bg-carbon-100 hover:text-marca-700">→</button>
                      <button type="button" title="Pasar la primera palabra de los apellidos a los nombres" aria-label="Pasar palabra a nombres" onClick={() => mover(i, 'nombres')} className="rounded px-1.5 py-1 text-xs font-bold text-carbon-500 hover:bg-carbon-100 hover:text-marca-700">←</button>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <input value={f.apellidos} onChange={(e) => editar(i, { apellidos: e.target.value })} aria-label={`Apellidos de la fila ${i + 1}`} className={`${campo} min-w-40 py-1.5`} />
                    {f.errores.length ? <p className="mt-1 text-xs font-semibold text-marca-700">⚠ {f.errores.join(' · ')}</p> : null}
                  </td>
                  {esPlantilla ? (
                    <td className="px-3 py-2 text-xs text-carbon-700">
                      {f.acudiente ? <><b className="text-carbon-900">{f.acudiente.nombre}</b> · {f.acudiente.parentesco}<br /><span className="text-carbon-500">{f.acudiente.email}</span></> : <span className="text-carbon-400">Sin acudiente</span>}
                    </td>
                  ) : null}
                  <td className="px-3 py-2">
                    <button type="button" aria-label={`Quitar la fila ${i + 1}`} title="Quitar" onClick={() => setFilas((fs) => fs && revisarFilas(fs.filter((_, j) => j !== i), porFila))} className="rounded px-2 py-1 text-carbon-400 hover:bg-carbon-100 hover:text-marca-700">✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  /* ---------- Excel: asignar curso a cada grupo ---------- */
  if (grupos) {
    const incompleto = (g: GrupoConCurso) => !g.cursoId || (g.cursoId === 'nuevo' && (!g.nuevoNombre.trim() || g.nuevoGrado === ''));
    const faltan = grupos.filter(incompleto).length;
    const cambiar = (i: number, cambio: Partial<GrupoConCurso>) => setGrupos((gs) => gs && gs.map((x, j) => (j === i ? { ...x, ...cambio } : x)));
    const total = grupos.filter((g) => g.cursoId && g.cursoId !== 'omitir').reduce((n, g) => n + g.lineas.length, 0);
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-carbon-200 bg-white p-4 shadow-sm">
          <div>
            <p className="font-semibold text-carbon-950">{grupos.length} {grupos.length === 1 ? 'grupo encontrado' : 'grupos encontrados'} en el Excel</p>
            <p className={`text-sm ${faltan ? 'text-marca-700' : 'text-laurel-700'}`}>
              {faltan ? `Elige el curso de ${faltan === 1 ? '1 grupo' : `${faltan} grupos`} (o «No importar»).` : `Listo: ${total} estudiantes para revisar.`}
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" className={secundario} onClick={() => setGrupos(null)}>← Volver</button>
            <button type="button" data-tour="imp-grupos-revisar" className={primario} onClick={revisarGrupos} disabled={faltan > 0}>Revisar estudiantes →</button>
          </div>
        </div>
        {error ? <p role="alert" className="rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800">⚠ {error}</p> : null}
        <p className="text-sm text-carbon-600">Cuando la numeración vuelve a empezar en 1 dentro de una pestaña, la dividimos en grupos: suele ser otro curso.</p>
        <div data-tour="imp-grupos" className="grid gap-3 md:grid-cols-2">
          {grupos.map((g, i) => (
            <div key={`${g.hoja}-${g.parte}`} className={`rounded-2xl border bg-white p-4 shadow-sm ${incompleto(g) ? 'border-dorado-300 ring-2 ring-dorado-100' : 'border-carbon-200'}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-carbon-950">Pestaña «{g.hoja}»{g.partes > 1 ? <span className="text-carbon-500"> · grupo {g.parte} de {g.partes}</span> : null}</p>
                  {g.pista ? <p className="truncate text-xs text-carbon-500">{g.pista}</p> : null}
                </div>
                <span className="rounded-full bg-carbon-100 px-2.5 py-0.5 text-xs font-semibold text-carbon-700">{g.lineas.length} estudiantes</span>
              </div>
              <p className="mt-2 text-xs text-carbon-600">
                Desde <b className="text-carbon-800">{g.lineas[0]}</b>{g.lineas.length > 1 ? <> hasta <b className="text-carbon-800">{g.lineas.at(-1)}</b></> : null}
              </p>
              <select
                value={g.cursoId}
                onChange={(e) => cambiar(i, { cursoId: e.target.value })}
                aria-label={`Curso para la pestaña ${g.hoja}, grupo ${g.parte}`}
                className={`${campo} mt-3`}
              >
                <option value="">Elige el curso…</option>
                {existentes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                <option value="nuevo">＋ Crear curso nuevo{g.nuevoNombre ? ` «${g.nuevoNombre}»` : '…'}</option>
                <option value="omitir">No importar este grupo</option>
              </select>
              {g.cursoId === 'nuevo' ? (
                <div className="mt-2 flex flex-wrap items-end gap-2 rounded-xl bg-carbon-50 p-2.5">
                  <label className="min-w-36 flex-1">
                    <span className="text-xs font-semibold text-carbon-700">Nombre del curso</span>
                    <input value={g.nuevoNombre} maxLength={20} placeholder="Ej. Jardín" onChange={(e) => cambiar(i, { nuevoNombre: e.target.value })}
                      aria-label={`Nombre del curso nuevo para la pestaña ${g.hoja}`} className={`${campo} mt-1 py-1.5`} />
                  </label>
                  <label className="w-36">
                    <span className="text-xs font-semibold text-carbon-700">Grado</span>
                    <select value={g.nuevoGrado} onChange={(e) => cambiar(i, { nuevoGrado: e.target.value })}
                      aria-label={`Grado del curso nuevo para la pestaña ${g.hoja}`} className={`${campo} mt-1 py-1.5`}>
                      <option value="">Elige…</option>
                      {GRADOS.map((x) => <option key={x.grado} value={x.grado}>{x.nombre}</option>)}
                    </select>
                  </label>
                  <p className="w-full text-xs text-carbon-500">Se crea al importar. Si ya existe un curso con ese nombre, se usa ese.</p>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ---------- Entrada ---------- */
  return (
    <div className="space-y-5">
      <div data-tour="imp-modos" className="inline-flex rounded-xl bg-carbon-100 p-1">
        {([['rapida', 'Lista rápida'], ['plantilla', 'Plantilla completa']] as const).map(([m, t]) => (
          <button key={m} type="button" onClick={() => { setModo(m); setError(null); }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${modo === m ? 'bg-white text-carbon-950 shadow-sm' : 'text-carbon-600 hover:text-carbon-900'}`}>
            {t}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {esPlantilla ? (
            <div data-tour="imp-plantilla" className="flex flex-wrap items-center gap-3 rounded-2xl border border-carbon-200 bg-white p-4 shadow-sm">
              <button type="button" className={secundario} onClick={() => descargar('plantilla-estudiantes.csv', aCsv([[...COLUMNAS_PLANTILLA], [...EJEMPLO_PLANTILLA]]))}>
                ⤓ Descargar plantilla
              </button>
              <label className={`${secundario} cursor-pointer`}>
                ⤒ Subir CSV
                <input type="file" accept=".csv,text/csv,.txt" className="sr-only" onChange={(e) => { void leerArchivo(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              <p className="text-xs text-carbon-600">O copia las filas en Excel y pégalas abajo.</p>
            </div>
          ) : (
            <>
            <div data-tour="imp-excel" className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-marca-300 bg-marca-50/40 p-4">
              <label className={`${primario} cursor-pointer`}>
                {leyendo ? 'Leyendo…' : '⤒ Subir el Excel (.xlsx)'}
                <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" disabled={leyendo}
                  onChange={(e) => { void subirExcel(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              <p className="min-w-0 flex-1 text-xs text-carbon-700">Lee <b>todas las pestañas</b> y luego eliges el curso de cada una. El archivo se lee en tu navegador.</p>
            </div>
            {error ? <p role="alert" className="rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800">⚠ {error}</p> : null}
            <p className="pt-1 text-center text-xs font-semibold tracking-wider text-carbon-400 uppercase">o pega la lista de un solo curso</p>
            <label data-tour="imp-curso" className="block max-w-xs">
              <span className="text-xs font-semibold text-carbon-700">Curso</span>
              <select value={cursoId} onChange={(e) => setCursoId(e.target.value)} className={`${campo} mt-1`}>
                <option value="">Elige el curso…</option>
                {cursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </label>
            </>
          )}
          <label className="block">
            <span className="text-xs font-semibold text-carbon-700">{esPlantilla ? 'Filas de la plantilla' : 'Lista de estudiantes'}</span>
            <textarea
              data-tour="imp-pegar"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={14}
              spellCheck={false}
              placeholder={esPlantilla ? 'Pega aquí las filas copiadas de Excel (Curso, Nombres, Apellidos, Acudiente, Correo, Parentesco)' : 'Pega aquí los nombres, uno por línea. Puedes copiar la columna completa desde Excel, con la numeración incluida.'}
              className={`${campo} mt-1 font-mono text-[13px]`}
            />
          </label>
          {error && esPlantilla ? <p role="alert" className="rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-800">⚠ {error}</p> : null}
          <button type="button" data-tour="imp-revisar" className={primario} onClick={revisar} disabled={!texto.trim()}>Revisar antes de importar →</button>
        </div>

        <aside className="h-fit rounded-2xl border border-carbon-200 bg-white p-5 text-sm text-carbon-700 shadow-sm">
          {esPlantilla ? (
            <>
              <h2 className="font-semibold text-carbon-950">Plantilla completa</h2>
              <p className="mt-1">Además de matricular, crea las cuentas de los acudientes y los vincula con sus hijos.</p>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5">
                <li>Descarga la plantilla y ábrela en Excel.</li>
                <li>Llena una fila por estudiante. El curso se escribe como en la plataforma, por ejemplo <b>{cursos[0]?.nombre ?? '1° A'}</b>.</li>
                <li>Si un acudiente tiene varios hijos, repite su correo: se crea una sola cuenta.</li>
                <li>Copia las filas y pégalas aquí, o guarda como CSV y súbelo.</li>
              </ol>
            </>
          ) : (
            <>
              <h2 className="font-semibold text-carbon-950">Lista rápida</h2>
              <p className="mt-1">Para matricular un curso completo en segundos, con el listado tal como lo tienen.</p>
              <ul className="mt-3 space-y-1.5">
                <li>✓ Quita la numeración («01.», «07», «10.»).</li>
                <li>✓ Ignora títulos como «Grado:» o «Nombre de estudiante».</li>
                <li>✓ Separa nombres y apellidos: las dos últimas palabras son los apellidos.</li>
                <li>✓ Si un curso viene mezclado con otro, pega cada uno por separado.</li>
              </ul>
              <p className="mt-3 text-xs text-carbon-500">Los acudientes se agregan después con la plantilla completa o desde Usuarios.</p>
            </>
          )}
          <p className="mt-3 text-xs text-carbon-500">Si importas dos veces el mismo listado, no se duplica a nadie.</p>
        </aside>
      </div>
    </div>
  );
}
