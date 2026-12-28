// Plays the payment provider in development:
//   npm run sandbox:pay -- <orderId> <amountInPesos> [paid|failed|refunded]
import { createHmac, randomUUID } from 'node:crypto';
try { process.loadEnvFile('.env.local'); } catch {}

const [orderId, pesos, status = 'paid'] = process.argv.slice(2);
const secret = process.env.SANDBOX_WEBHOOK_SECRET;
if (!orderId || !pesos || !secret) {
  console.error('Usage: npm run sandbox:pay -- <orderId> <amountInPesos> [status]  (needs SANDBOX_WEBHOOK_SECRET)');
  process.exit(1);
}
const body = JSON.stringify({ eventId: randomUUID(), orderId, status, amountCentavos: Math.round(Number(pesos) * 100) });
const res = await fetch(`${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/api/webhooks/sandbox`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-signature': createHmac('sha256', secret).update(body).digest('hex') },
  body,
});
console.log(res.status, await res.text());
