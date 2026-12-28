# E2 Peptalk

*A little wellness. A lot to discover.* — a custom storefront built with Next.js 16, TypeScript, Tailwind CSS 4, Framer Motion and Supabase, for deployment on Vercel.

## Run it locally

Needs Node.js 20.9 or newer.

```powershell
npm install
```

```powershell
Copy-Item .env.example .env.local
```

Skip that copy if `.env.local` already exists. In `.env.local`, set `GATE_SECRET` to a random string of 32+ characters.

```powershell
npm run dev
```

Open http://localhost:3000. Without Supabase the site runs from the 12 seed records.

Local-only switches (ignored in production):

| Setting | Effect |
|---|---|
| `CATALOG_PREVIEW=true` | Shows published products even before public promotion is permitted |
| `ENABLE_TEST_PRODUCT=true` | Adds a pretend tote bag so you can try cart and checkout (only without Supabase) |
| `PAYMENT_PROVIDER=sandbox` + `SANDBOX_WEBHOOK_SECRET` | Test orders; no money moves |

After a test order, simulate the provider's confirmation with the order ID and total shown on screen:

```powershell
npm run sandbox:pay -- ORDER_ID 100
```

Checks:

```powershell
npm test
```

```powershell
npm run build
```

## Connect Supabase

1. Create a project at supabase.com.
2. In **SQL Editor**, run these files in order, one at a time: `supabase/migrations/0001_init.sql`, `supabase/migrations/0002_storage.sql`, `supabase/seed.sql`, `supabase/migrations/0003_sale_status.sql`, `supabase/migrations/0004_orders.sql`.

   **On the existing live database**, run `0003` and then `0004`, **before** deploying this code. Each is meant to run once. Back up first (Database → Backups). After `0004`, the previously deployed admin can no longer change order statuses, so deploy right away.
3. Copy the project URL, anon key and service role key into `.env.local`. The service role key is secret: never commit it or prefix it with `NEXT_PUBLIC_`.
4. In **Authentication → URL configuration**, set the Site URL and add `https://YOUR-DOMAIN/account/confirm` and `http://localhost:3000/account/confirm` as redirect URLs.

## Create your admin account

1. Supabase → **Authentication → Users → Add user** (email and a strong password, auto-confirm on).
2. In the SQL Editor:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'YOUR_EMAIL');
```

3. Sign in at `/admin`.

## Everyday management (no code)

- **Products:** name, identity, descriptions, specifications, price, stock, category, sizes or variants (each with its own price and stock), homepage feature, publishing and sale status. The shop shows names as typography; there are no product images.
- **Documents:** upload a PDF guide or COA, open and check it, then choose **Mark reviewed**. Nothing shows before that.
- **Orders:** search and filter, open an order, confirm, process, ship, complete or cancel it, set payment status, add internal notes, and resend a failed Telegram alert. Every change is kept in the order's history. Pages refresh every 15 seconds.
- **Content:** homepage, hero photo, About, Contact, footer and social links, legal pages, flat delivery fee, manual payment instructions.

Uploads are limited to about 4 MB per save (Vercel's request limit).

## Selling rules

A product can be bought only when all of this is true:

- **Published**, with sale status **Approved for online sale**.
- Category is topical cosmetic, food supplement or general merchandise. Prescription, injectable, research and unclassified products cannot be approved.
- All five boxes ticked (identity, documentation, regulatory status, public promotion, purchase).
- Manufacturer and net content filled in, plus the FDA notification number (cosmetics) or registration number (supplements).
- It has a price and stock (per size, if it has sizes).

The other sale statuses: **Pending verification** shows the product (if promotion is permitted) with no purchase button; **Restricted** also keeps it out of the shop and homepage; **Unavailable** hides it everywhere. Each product's admin page lists what is still missing. Selling regulated goods also generally needs an FDA License to Operate for the business; confirm this with a regulatory adviser, as the site does not check it.

 The server checks this when pricing the cart, and the database checks it again when creating the order.

A product appears publicly only when it is Published **and** public promotion is permitted. On a fresh install the live shop is therefore empty until you permit promotion. Get regulatory advice first: publicly promoting unapproved drugs or research peptides can breach Philippine FDA rules.

Cancelling an order returns its stock. Unpaid orders keep stock reserved until you cancel them.

## Payments

No online payment gateway is connected. Checkout uses **manual payment**: the order is saved as *Pending* and *Unpaid*, the customer sees the instructions from **Admin → Content → Checkout**, and you contact them. Set the status to *Awaiting verification* when they say they paid, and to *Paid* only after you see the money. Only paid, non-cancelled, non-test orders count as sales.

To add a gateway later:

1. Read its current documentation and prohibited-business list.
2. Get **written** approval for your exact catalog. Do not use PayMongo: it prohibits peptides and research chemicals. Do not assume Maya, Xendit or GCash partners will accept.
3. Implement `PaymentProvider` in `src/lib/payments/index.ts`: create the hosted payment page, and verify the webhook signature exactly as the provider documents.
4. Test with sandbox keys, set `PAYMENT_PROVIDER` and point the provider's webhook at `/api/webhooks/<id>`.

## Telegram order alerts

1. In Telegram, open **@BotFather**, send `/newbot` and follow the prompts. It gives you the bot token. Treat it like a password.
2. Open your new bot and send it any message. A bot cannot message you until you do.
3. Easiest: run `node scripts/telegram-setup.mjs`, which asks for the token hidden, finds your chat ID, sends a test message and saves both values to `.env.local`. Or do it by hand: in PowerShell, run this and paste the token when asked (it stays out of your command history):

```powershell
$t = Read-Host "Bot token"; (Invoke-RestMethod "https://api.telegram.org/bot$t/getUpdates").result.message.chat
```

4. The `id` shown is your chat ID. Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in Vercel (mark the token **Sensitive**) and, for local use, in `.env.local`. Never commit them.
5. Redeploy, place one order and check that the alert arrives.

Alerts are sent for new orders and for payment and status changes. They contain the customer's name, mobile number and address, so keep the chat private and mention Telegram in your privacy policy. If sending fails, the order is still saved; open it in the admin and press **Retry**. Without the two variables, orders still work and the alert is recorded as not configured.

## Push to GitHub

Create an empty private repository on github.com, then:

```powershell
git add src tests supabase README.md .env.example
```

```powershell
git commit -m "Build E2 Peptalk storefront"
```

```powershell
git remote add origin https://github.com/YOUR_NAME/e2-peptalk.git
```

```powershell
git push -u origin main
```

## Deploy on Vercel

1. vercel.com → **Add New → Project** → import the repository.
2. Add these environment variables: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GATE_SECRET`, `AGE_THRESHOLD`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`. Optional, for order emails: `RESEND_API_KEY`, `ORDER_EMAIL_FROM`, `ORDER_NOTIFY_EMAIL`.
3. Leave `PAYMENT_PROVIDER`, `CATALOG_PREVIEW` and `ENABLE_TEST_PRODUCT` unset.
4. Deploy. Redeploy after changing any variable.

## Before launch

- [ ] Lawyer review of the draft Privacy, Terms and Shipping text
- [ ] Regulatory review of every product before permitting promotion or purchase
- [ ] Contact email, phone and social links added
- [ ] Migrations 0003 and 0004 run on the live database
- [ ] Telegram alert received for a real test order, then that order cancelled
- [ ] Admin flows checked against your real Supabase project
- [ ] Lighthouse run on the deployed site

## Known limits

- The age gate is an entry control, not identity verification. Because it blocks all pages without a passed cookie, search engines see only the entry page. Changing that means letting some pages bypass the gate.
- Rate limits are per server instance; use a shared store if abused.
- Order emails are sent only when `RESEND_API_KEY` and `ORDER_EMAIL_FROM` are set; failed sends are logged, not retried. Supabase's built-in sign-in email is heavily rate limited; add your own SMTP for production.
- Shipping is a flat fee placeholder.

## Layout

```
src/app/(store)   storefront pages        src/lib        rules, data, payments, chat
src/app/admin     dashboard               src/components shared UI and artwork
src/app/entry     birthday gate           supabase/      schema, policies, seed
src/proxy.ts      gate and session check  tests/         rules, gate, database
```

Lifestyle photos are from Unsplash. Product sculptures are decorative SVG drawn in code.
