import { z } from 'zod';

const text = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max);

export const linesSchema = z
  .array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(99) }))
  .min(1, 'Your bag is empty.')
  .max(30);

export const customerSchema = z.object({
  name: text(2, 100, 'Enter your full name.'),
  email: z.email('Enter a valid email address.').max(200),
  phone: z.string().trim().regex(/^(\+63|0)9\d{9}$/, 'Use a PH mobile number, e.g. 09171234567.'),
  address: text(5, 200, 'Enter your street address.'),
  city: text(2, 80, 'Enter your city or municipality.'),
  province: text(2, 80, 'Enter your province.'),
  postal_code: z.string().trim().regex(/^\d{4}$/, 'Enter a 4-digit postal code.'),
});

export const checkoutSchema = z.object({
  customer: customerSchema,
  lines: linesSchema,
  consent: z.literal(true, 'Please accept the terms to continue.'),
});
