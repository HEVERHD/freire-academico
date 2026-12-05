import { getArchivoTarea } from '@/lib/servidor/api-tareas.ts';
import { depsLectura } from '@/lib/servidor/deps-tareas.ts';

export const GET = async (req: Request, ctx: { params: Promise<{ id: string }> }) => getArchivoTarea(req, (await ctx.params).id, depsLectura);
