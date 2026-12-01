import { getEstudiantes, postEstudiante } from '@/lib/servidor/api.ts';
import { depsEstudiantes } from '@/lib/servidor/deps.ts';

export const GET = (req: Request) => getEstudiantes(req, depsEstudiantes);
export const POST = (req: Request) => postEstudiante(req, depsEstudiantes);
