import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/servidor/auth.ts';

// Se crea al primer request (no en el build).
export const GET = (req: Request) => toNextJsHandler(auth()).GET(req);
export const POST = (req: Request) => toNextJsHandler(auth()).POST(req);
