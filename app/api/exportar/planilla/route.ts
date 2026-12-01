import { exportarPlanilla } from '@/lib/servidor/exportar.ts';
import { usuarioDeHeaders } from '@/lib/servidor/sesion.ts';

export const GET = (req: Request) => exportarPlanilla(req, { usuario: (r) => usuarioDeHeaders(r.headers) });
