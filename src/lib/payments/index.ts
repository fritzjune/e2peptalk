import 'server-only';
import { z } from 'zod';
import { hasSupabase, isProduction } from '../env';
import type { Order } from '../types';
import { validSignature } from './signature';

export interface PaymentEvent {
  eventId: string;
  orderId: string;
  status: 'paid' | 'failed' | 'refunded';
  amountCentavos: number;
}

/**
 * Add an approved provider by implementing this and registering it below.
 * Get written merchant approval for the exact catalog first. PayMongo must not be used:
 * it lists peptides and research chemicals as prohibited.
 */
export interface PaymentProvider {
  id: string;
  label: string;
  isTest: boolean;
  /** Return a hosted payment page URL, or null when there is nothing to redirect to. */
  startPayment(order: Pick<Order, 'id' | 'total_centavos'>): Promise<string | null>;
  /** Verify the signature over the raw body; return null when it is not authentic. */
  parseWebhook(rawBody: string, headers: Headers): PaymentEvent | null;
}

const eventSchema = z.object({
  eventId: z.string().min(1).max(200),
  orderId: z.uuid(),
  status: z.enum(['paid', 'failed', 'refunded']),
  amountCentavos: z.number().int().nonnegative(),
});

const sandbox: PaymentProvider = {
  id: 'sandbox',
  label: 'Sandbox (test orders only — no money moves)',
  isTest: true,
  startPayment: async () => null,
  parseWebhook(rawBody, headers) {
    const secret = process.env.SANDBOX_WEBHOOK_SECRET;
    if (!secret || !validSignature(rawBody, headers.get('x-signature') ?? '', secret)) return null;
    try {
      const parsed = eventSchema.safeParse(JSON.parse(rawBody));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  },
};

/** No gateway: the order is saved unpaid and payment is arranged by the shop. An admin records it. */
const manual: PaymentProvider = {
  id: 'manual',
  label: 'Manual payment, arranged after we confirm your order',
  isTest: false,
  startPayment: async () => null,
  parseWebhook: () => null,
};

const registry: Record<string, PaymentProvider> = { sandbox, manual };

/** The configured provider, falling back to manual. Null when a live site has no database to save orders in. */
export function activeProvider(): PaymentProvider | null {
  if (!hasSupabase && isProduction) return null;
  const provider = registry[process.env.PAYMENT_PROVIDER ?? ''] ?? manual;
  return provider.isTest && isProduction ? manual : provider;
}
