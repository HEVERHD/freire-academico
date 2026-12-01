import { getEstudiante } from '@/lib/servidor/api.ts';
import { depsEstudiantes } from '@/lib/servidor/deps.ts';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return getEstudiante(req, id, depsEstudiantes);
}
