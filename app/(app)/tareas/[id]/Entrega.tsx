'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { accionEntregarTarea, accionQuitarArchivo } from '@/app/acciones.ts';
import { useCarga } from '@/app/_ui/Carga.tsx';
import { ACEPTA_EVIDENCIA, MAX_ARCHIVOS_INTENTO, MAX_BYTES_EVIDENCIA } from '@/lib/evidencia-comun.ts';
import { pesoArchivo } from '@/lib/tareas.ts';
import type { ArchivoVista } from '@/lib/servidor/tareas.ts';

const LADO_MAX = 2400;

/**
 * Fotos grandes del celular: se reducen en el navegador (menos datos móviles y subida más rápida).
 * createImageBitmap aplica la orientación EXIF y el lienzo descarta todos los metadatos.
 * El servidor de todas formas vuelve a validar y limpiar.
 */
async function prepararFoto(f: File): Promise<Blob> {
  if (!/^image\/(jpeg|png)$/.test(f.type) || typeof createImageBitmap !== 'function') return f;
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
    const escala = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height));
    if (escala === 1 && f.size < 2.5 * 1024 * 1024) { bmp.close(); return f; }
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * escala);
    c.height = Math.round(bmp.height * escala);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
    return b && b.size < f.size ? b : f;
  } catch {
    return f;
  }
}

function subir(tareaId: string, nombre: string, cuerpo: Blob, progreso: (p: number) => void): Promise<{ ok: true } | { ok: false; error: string }> {
  return new Promise((resolver) => {
    const x = new XMLHttpRequest();
    x.open('POST', `/api/tareas/${tareaId}/archivos`);
    x.setRequestHeader('X-Nombre-Archivo', encodeURIComponent(nombre));
    x.upload.onprogress = (e) => { if (e.lengthComputable) progreso(e.loaded / e.total); };
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) return resolver({ ok: true });
      let error = 'No se pudo subir el archivo.';
      try { const j = JSON.parse(x.responseText); error = j.detail ?? j.title ?? error; } catch { /* sin detalle */ }
      resolver({ ok: false, error });
    };
    x.onerror = () => resolver({ ok: false, error: 'Sin conexión. Revisa el internet e intenta de nuevo.' });
    x.send(cuerpo);
  });
}

export function Entrega({ tareaId, archivos, devuelta }: { tareaId: string; archivos: ArchivoVista[]; devuelta: boolean }) {
  const router = useRouter();
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState<{ nombre: string; p: number } | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [comentario, setComentario] = useState('');
  const [pendiente, iniciar] = useTransition();
  const [hecho, setHecho] = useState(false);
  useCarga(pendiente, 'Entregando tarea…', 'Le avisaremos al profesor.');
  const cupo = MAX_ARCHIVOS_INTENTO - archivos.length;

  const recibir = async (lista: FileList | null) => {
    if (!lista?.length) return;
    const fallas: string[] = [];
    const elegidos = [...lista];
    if (elegidos.length > cupo) fallas.push(`Solo caben ${cupo} archivo${cupo === 1 ? '' : 's'} más (máximo ${MAX_ARCHIVOS_INTENTO}).`);
    for (const f of elegidos.slice(0, Math.max(0, cupo))) {
      setSubiendo({ nombre: f.name, p: 0 });
      const cuerpo = await prepararFoto(f);
      if (cuerpo.size > MAX_BYTES_EVIDENCIA) { fallas.push(`${f.name}: pesa más de 10 MB.`); continue; }
      const r = await subir(tareaId, f.name, cuerpo, (p) => setSubiendo({ nombre: f.name, p }));
      if (!r.ok) fallas.push(`${f.name}: ${r.error}`);
    }
    setSubiendo(null);
    setErrores(fallas);
    if (camara.current) camara.current.value = '';
    if (galeria.current) galeria.current.value = '';
    router.refresh();
  };

  const quitar = (id: string) =>
    iniciar(async () => {
      const r = await accionQuitarArchivo({ id });
      if (!r.ok) setErrores([r.error]);
      router.refresh();
    });

  const entregar = () =>
    iniciar(async () => {
      const r = await accionEntregarTarea({ id: tareaId, comentario });
      if (!r.ok) { setErrores([r.campos ? Object.values(r.campos)[0] : r.error]); return; }
      setHecho(true);
      router.refresh();
    });

  if (hecho) {
    return (
      <section className="mb-6 rounded-2xl border border-laurel-200 bg-laurel-50 p-6 text-center">
        <p className="text-4xl" aria-hidden>📤</p>
        <h2 className="mt-2 text-lg font-bold text-carbon-950">¡Tarea entregada!</h2>
        <p className="text-sm text-carbon-700">El profesor ya recibió el aviso. Te contaremos cuando la revise.</p>
      </section>
    );
  }

  const ocupado = !!subiendo || pendiente;
  return (
    <section data-tour="tar-entrega" className="mb-6 rounded-2xl border border-carbon-200 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="font-semibold text-carbon-950">{devuelta ? 'Corrige y entrega de nuevo' : 'Entregar la tarea'}</h2>
      <p className="mt-0.5 text-sm text-carbon-600">
        Toma fotos claras de cada página (con buena luz y sin sombras) o sube un PDF. Hasta {MAX_ARCHIVOS_INTENTO} archivos de 10 MB.
        Por tu privacidad, quitamos la ubicación y los datos ocultos de las fotos.
      </p>

      <input ref={camara} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={(e) => recibir(e.target.files)} />
      <input ref={galeria} type="file" accept={ACEPTA_EVIDENCIA} multiple className="sr-only" tabIndex={-1} onChange={(e) => recibir(e.target.files)} />

      {cupo > 0 ? (
        <div
          className="mt-4 grid gap-2 rounded-2xl border-2 border-dashed border-carbon-300 p-4 sm:grid-cols-2"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); if (!ocupado) recibir(e.dataTransfer.files); }}
        >
          <button type="button" disabled={ocupado} onClick={() => camara.current?.click()} className="flex items-center justify-center gap-2 rounded-xl bg-marca-600 px-4 py-3 text-sm font-bold text-white hover:bg-marca-700 disabled:opacity-60">
            <span aria-hidden>📷</span> Tomar foto
          </button>
          <button type="button" disabled={ocupado} onClick={() => galeria.current?.click()} className="flex items-center justify-center gap-2 rounded-xl border border-carbon-300 bg-white px-4 py-3 text-sm font-bold text-carbon-800 hover:bg-carbon-50 disabled:opacity-60">
            <span aria-hidden>📎</span> Elegir fotos o PDF
          </button>
          <p className="text-center text-xs text-carbon-500 sm:col-span-2">En el computador también puedes arrastrar los archivos aquí.</p>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-carbon-50 px-3 py-2 text-sm text-carbon-700">Llegaste al máximo de {MAX_ARCHIVOS_INTENTO} archivos. Quita uno si necesitas cambiarlo.</p>
      )}

      {subiendo ? (
        <div role="status" className="mt-3 text-sm text-carbon-700">
          Subiendo <span className="font-semibold">{subiendo.nombre}</span>…
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-carbon-100">
            <div className="h-full rounded-full bg-marca-600 transition-[width]" style={{ width: `${Math.round(subiendo.p * 100)}%` }} />
          </div>
        </div>
      ) : null}

      {errores.length ? (
        <ul role="alert" className="mt-3 space-y-1 rounded-xl bg-marca-50 px-3 py-2 text-sm text-marca-800">
          {errores.map((e, i) => <li key={i}>⚠ {e}</li>)}
        </ul>
      ) : null}

      {archivos.length ? (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {archivos.map((a) => (
            <li key={a.id} className="relative overflow-hidden rounded-xl border border-carbon-200">
              <a href={`/api/tareas/archivos/${a.id}`} target="_blank" rel="noopener">
                {a.tipo.startsWith('image/') ? (
                  <img src={`/api/tareas/archivos/${a.id}`} alt={`Evidencia: ${a.nombre}`} className="aspect-[4/3] w-full bg-carbon-50 object-cover" />
                ) : (
                  <span className="grid aspect-[4/3] w-full place-items-center bg-marca-50 text-3xl" aria-hidden>📄</span>
                )}
              </a>
              <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                <span className="min-w-0 truncate text-xs text-carbon-700" title={a.nombre}>{a.nombre} · {pesoArchivo(a.tamano)}</span>
                <button type="button" disabled={ocupado} onClick={() => quitar(a.id)} aria-label={`Quitar ${a.nombre}`} className="rounded-md px-1.5 text-sm text-carbon-500 hover:bg-marca-50 hover:text-marca-700">✕</button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <label className="mt-4 block">
        <span className="text-xs font-semibold text-carbon-700">Mensaje para el profesor (opcional)</span>
        <textarea value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={600} rows={2} placeholder="Ej.: El ejercicio 5 no lo entendimos bien." className="mt-1 w-full rounded-lg border border-carbon-300 px-3 py-2 text-sm outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20" />
      </label>

      <div className="mt-4 flex justify-end">
        <button type="button" disabled={ocupado || archivos.length === 0} onClick={entregar} className="rounded-xl bg-laurel-700 px-6 py-3 text-sm font-bold text-white hover:bg-laurel-800 disabled:opacity-50">
          {archivos.length === 0 ? 'Sube al menos un archivo' : `Entregar tarea (${archivos.length} archivo${archivos.length === 1 ? '' : 's'})`}
        </button>
      </div>
    </section>
  );
}
