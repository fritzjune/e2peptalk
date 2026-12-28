import { z } from 'zod';

export const contentSchema = z.object({
  hero_headline: z.string().default('CURIOUS KA?\nLET’S TALK WELLNESS.'),
  hero_copy: z.string().default('A little wellness. A lot to discover. Explore, learn, and discover with E2 Peptalk.'),
  hero_image: z.string().default(''),
  intro_title: z.string().default('Curious is a good place to start.'),
  intro_body: z.string().default('E2 Peptalk is a Filipino wellness storefront for people who like to ask first. We put product details and documents where you can actually see them, mamsh — and when we don’t know something yet, we say so.'),
  promise: z.string().default('Honest labels: What is verified and what is not, clearly marked.\nDocuments first: Guides and certificates appear only once uploaded and reviewed.\nNo pressure: Ask, read, and check with a professional before deciding.'),
  cta_title: z.string().default('Ready to look around, pareh?'),
  about_body: z.string().default('E2 Peptalk started with a simple idea: wellness conversations should be friendly and honest.\n\nWe organise what is known about each item in our catalog, show the documents we hold, and keep purchasing closed for anything that has not been cleared.'),
  contact_email: z.string().default(''),
  contact_phone: z.string().default(''),
  contact_address: z.string().default('Philippines'),
  contact_hours: z.string().default(''),
  contact_whatsapp: z.string().default(''),
  payment_instructions: z.string().default('No payment is taken on this website yet. After you place your order, we will contact you on your mobile number to confirm it and explain how to pay. Please do not send money until we have confirmed your order.'),
  social_links: z.string().default(''),
  footer_links: z.string().default('Privacy | /privacy\nTerms | /terms\nShipping & refunds | /shipping-refunds'),
  shipping_flat_centavos: z.coerce.number().int().min(0).default(0),
  privacy_body: z.string().default('DRAFT — have this reviewed by a lawyer before launch.\n\nWhat we collect: the name, email, phone and delivery address you give us at checkout, and your account email if you sign in.\n\nBirthday entry: the date you enter is checked and immediately discarded. We keep only a signed cookie saying you may enter.\n\nWhy we use it: to process and deliver orders and to answer you. We do not sell personal data.\n\nYour rights under the Data Privacy Act of 2012: you may ask to access, correct or delete your data. Contact us to do so.'),
  terms_body: z.string().default('DRAFT — have this reviewed by a lawyer before launch.\n\nInformation on this site is general and is not medical advice.\n\nA product appearing in the catalog does not mean it is available for sale. Purchasing is enabled only for items cleared by us.\n\nWe may cancel an order that cannot lawfully or practically be fulfilled; any verified payment for it is refunded.'),
  shipping_body: z.string().default('DRAFT — confirm these terms before launch.\n\nShipping: fees and delivery times are confirmed at checkout.\n\nRefunds: contact us within 7 days of delivery if an item arrives damaged or incorrect. Approved refunds go back to the original payment method.\n\nNothing here limits your rights under the Consumer Act of the Philippines.'),
});

export type SiteContent = z.infer<typeof contentSchema>;
export const defaultContent: SiteContent = contentSchema.parse({});
