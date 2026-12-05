/** Límites de las evidencias, compartidos por el navegador y el servidor (sin dependencias de Node). */
export const TIPOS_EVIDENCIA = ['image/jpeg', 'image/png', 'application/pdf'] as const;
export type TipoEvidencia = (typeof TIPOS_EVIDENCIA)[number];

export const MAX_BYTES_EVIDENCIA = 10 * 1024 * 1024;
export const MAX_ARCHIVOS_INTENTO = 5;
/** Para el selector de archivos (la validación real la hace el servidor por firma). */
export const ACEPTA_EVIDENCIA = 'image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf';
