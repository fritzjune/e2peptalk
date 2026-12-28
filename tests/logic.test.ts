import { describe, expect, it } from 'vitest';
import { ageFrom } from '@/lib/age';
import { answer } from '@/lib/chat';
import { isEligible, purchaseState } from '@/lib/eligibility';
import { createToken, verifyToken } from '@/lib/gate';
import { signPayload, validSignature } from '@/lib/payments/signature';
import { seedProducts, testProduct } from '@/lib/seed';
import { detectFile } from '@/lib/upload';
import { safeNext } from '@/lib/safe-next';

describe('eligibility', () => {
  it('starts with 12 records and none for sale', () => {
    expect(seedProducts).toHaveLength(12);
    expect(seedProducts.some((p) => purchaseState(p).canBuy)).toBe(false);
  });
  it('needs every single flag', () => {
    expect(isEligible(testProduct)).toBe(true);
    for (const flag of ['identity_verified', 'documentation_verified', 'regulatory_verified', 'promotion_permitted', 'purchase_permitted'] as const)
      expect(isEligible({ ...testProduct, [flag]: false })).toBe(false);
    expect(isEligible({ ...testProduct, status: 'draft' })).toBe(false);
  });
});

describe('age gate', () => {
  const today = new Date('2026-06-15T04:00:00Z');
  it('rejects impossible and future dates', () => {
    expect(ageFrom(2001, 2, 29, today)).toBeNull();
    expect(ageFrom(2030, 1, 1, today)).toBeNull();
    expect(ageFrom(2026, 6, 16, today)).toBeNull();
  });
  it('counts birthdays exactly', () => {
    expect(ageFrom(2008, 6, 15, today)).toBe(18);
    expect(ageFrom(2008, 6, 16, today)).toBe(17);
  });
  it('rejects forged and expired cookies', async () => {
    const token = await createToken(0);
    expect(await verifyToken(token, 1)).toBe(true);
    expect(await verifyToken(token, 40 * 86400_000)).toBe(false);
    expect(await verifyToken(`${Date.now() * 2}.abc`)).toBe(false);
  });
});

describe('webhooks and uploads', () => {
  it('accepts only a correct signature', () => {
    expect(validSignature('{}', signPayload('{}', 'k'), 'k')).toBe(true);
    expect(validSignature('{ }', signPayload('{}', 'k'), 'k')).toBe(false);
  });
  it('checks real file bytes', () => {
    expect(detectFile(new TextEncoder().encode('%PDF-1.7'), 'pdf')?.ext).toBe('pdf');
    expect(detectFile(new TextEncoder().encode('<svg onload=x>'), 'image')).toBeNull();
    expect(detectFile(new TextEncoder().encode('%PDF-1.7'), 'image')).toBeNull();
  });
});

describe('Peptalk Corner', () => {
  it('never answers medical or dosing questions', () => {
    for (const q of ['What dose of TIRZA?', 'pwede ba sa akin ang GLOW', 'how do I mix it', 'safe ba pag buntis'])
      expect(answer(q, seedProducts, '').text).toMatch(/not a health professional/);
  });
  it('labels unverified identity and admits gaps', () => {
    expect(answer('tell me about LIPOVE', seedProducts, '').text).toMatch(/not yet verified/);
    expect(answer('who is the manufacturer', seedProducts, '').text).toMatch(/won’t guess/);
  });
});

describe('gate return path', () => {
  it('keeps queries and refuses other sites', () => {
    expect(safeNext('/order/abc?t=1')).toBe('/order/abc?t=1');
    for (const bad of ['//evil.test', '/\\evil.test', 'https://evil.test', '/\tevil', '/\n/evil']) expect(safeNext(bad)).toBe('/');
  });
});
