import { postArchivoTarea } from '@/lib/servidor/api-tareas.ts';
import { depsSubida } from '@/lib/servidor/deps-tareas.ts';

export const POST = async (req: Request, ctx: { params: Promise<{ id: string }> }) => postArchivoTarea(req, (await ctx.params).id, depsSubida);
