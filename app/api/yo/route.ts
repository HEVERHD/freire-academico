import { getYo } from '@/lib/servidor/api.ts';
import { depsEstudiantes } from '@/lib/servidor/deps.ts';

export const GET = (req: Request) => getYo(req, depsEstudiantes);
