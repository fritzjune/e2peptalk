import { z } from 'zod';
import { linesSchema } from '@/lib/checkout-schema';
import { quoteCart } from '@/lib/quote';
import { rateLimited } from '@/lib/rate-limit';

export async function POST(request: Request) {
  if (await rateLimited('quote', 120)) return Response.json({ error: 'Too many requests.' }, { status: 429 });
  const body = z.object({ lines: linesSchema }).safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: 'Invalid cart.' }, { status: 400 });
  return Response.json(await quoteCart(body.data.lines));
}
