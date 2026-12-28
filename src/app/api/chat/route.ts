import { z } from 'zod';
import { answer } from '@/lib/chat';
import { getContent, listProducts } from '@/lib/data';
import { rateLimited } from '@/lib/rate-limit';

export async function POST(request: Request) {
  if (await rateLimited('chat', 30)) return Response.json({ error: 'Slow down a little, mamsh.' }, { status: 429 });
  const body = z.object({ message: z.string().trim().min(1).max(300) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: 'Send a short message.' }, { status: 400 });
  const [products, content] = await Promise.all([listProducts(), getContent()]);
  return Response.json(answer(body.data.message, products, content.contact_email));
}
