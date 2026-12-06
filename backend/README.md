# Toopshine — API

Node.js + Express 5 + Mongoose 8. Serves the store (`../client`) and the admin panel (`../admin`).

## Run locally

Needs **MongoDB 7.0+** on `127.0.0.1:27017` (or an Atlas URI).

```bash
cp .env.example .env      # fill in the secrets (commands are in the file)
npm install
npm run seed              # 91 products, categories, kits, storefront, settings + the admin from SEED_ADMIN_*
npm run seed:demo         # same + demo customers, orders, enquiries, reviews, coupons
npm run dev               # http://localhost:5000
```

Then `npm run dev` in `../admin` (port 5174) and `../client` (5173). Both proxy `/api` and `/media` to the API in development.

| Command | What it does |
|---|---|
| `npm run create-admin -- <email> "<password>" [name]` | Create an admin, or reset one (clears lock + 2FA, signs out every session) |
| `npm test` | 51 API, security and Razorpay tests (Razorpay is faked — no keys needed). Needs `TEST_MONGODB_URI` (DB name must contain "test"; it is wiped) |

## API

`/api/v1/public/*` — no sign-in

| | |
|---|---|
| `GET /catalog` | Active products (no cost price), visible categories, kits, featured reviews, public settings, storefront |
| `GET /products/:id/reviews` | Approved reviews |
| `POST /orders` | Checkout. Prices, options, tiers, coupon, shipping and COD limit are all computed on the server; stock is reserved atomically |
| `POST /coupons/check` | Preview a coupon |
| `POST /payments/razorpay/verify` | Browser callback after the Razorpay popup (needs order number + phone) |
| `POST /payments/razorpay/retry` | Re-open payment for an unpaid order (same deadline, max 5 attempts) |

`POST /api/v1/webhooks/razorpay` — Razorpay → server, signed with `RAZORPAY_WEBHOOK_SECRET`
| `POST /orders/track` | Order status — needs order number **and** the phone used |
| `POST /enquiries` | Bulk / WhatsApp enquiry → admin's Bulk Enquiries |
| `POST /reviews` | Held as Pending until approved |

`/api/v1/admin/*` — `Authorization: Bearer <token>`

`auth/login`, `auth/2fa`, `auth/me`, `auth/password`, `auth/logout-all`, `auth/2fa/{setup,enable,disable}` · `bootstrap` · `products` (+ `bulk`, `:id/duplicate`, `:id/stock`) · `inventory-log` · `categories` (+ `reorder`) · `kits` · `media` · `orders` (+ `status`, `:id/ship`, `:id/refund`, `PATCH :id`) · `enquiries` · `customers` · `reviews` (+ `bulk`) · `coupons` · `storefront` · `settings/:section` · `activity`

## Security

| Threat | Defence |
|---|---|
| Password guessing | bcrypt (12 rounds); account locks after 5 failures for 15 min; rate limit per IP+email; same error for wrong email and wrong password; same timing for both |
| Stolen session | JWT (HS256 only, issuer + audience checked, 8 h). `tokenVersion` is checked on **every** request, so changing the password or "sign out everywhere" kills all old tokens at once. The admin keeps the token in sessionStorage, so closing the browser signs out |
| Second factor | Optional TOTP 2FA; secret encrypted at rest (AES-256-GCM); a code can't be replayed; the password step only yields a 5-minute ticket that can't call the API |
| NoSQL injection | `$` / dotted keys stripped from every body; every field typed by zod (a string can't arrive as `{ $gt: "" }`); query strings parsed flat; search text escaped before use in a regex |
| Mass assignment | zod schemas list exactly which fields each route accepts; Mongoose `strict: 'throw'` |
| Fake payments | An order turns Paid only when **Razorpay itself** reports a captured payment for that Razorpay order with exactly the order total in INR. Checked on top of the HMAC signature (constant-time compare). A signed payment for another order, a smaller amount, a wrong phone or a forged webhook all fail |
| Double processing | Paid is set with an atomic conditional update; webhook event ids are stored so retries are ignored; a late payment on an expired order is claimed atomically and refunded once |
| Abandoned payments | Stock is held for `PAYMENT_TIMEOUT_MINUTES` (30); a sweeper re-checks Razorpay (missed webhooks), then cancels and restocks. Retrying can't extend the deadline |
| Refunds | Cancel / return / refund call Razorpay first; if Razorpay refuses, nothing is marked refunded. Refunds can't exceed what was paid |
| Price / cart tampering | The browser only sends `{ id, option, qty }`; price, tier, discount, shipping and total are recomputed from the database. Online payments stay **Pending** until confirmed |
| Overselling / races | Stock decremented with a conditional atomic update (`stock >= qty`), rolled back if anything fails; coupon usage limit checked atomically |
| Malicious uploads | Real type sniffed from the bytes (JPEG/PNG/WebP/GIF only, no SVG), 3 MB cap, random names; served with `nosniff` and a sandbox CSP |
| XSS / injected links | Image and CTA URLs must be site paths or https (no `javascript:` / `data:`); the front-ends render text with React (escaped) and printouts HTML-escape |
| CSRF | Bearer header, not cookies; CORS allow-list (`CLIENT_URL`, `ADMIN_URL`) |
| Spam / bots | Honeypot field on public forms; per-IP limits on checkout (20/h), forms (10/h), lookups (30/15 min) |
| Info leaks | Generic 500s in production (no stack traces); logs redact auth headers and passwords; public API omits cost prices, customer data, internal settings; admin responses are `no-store` |
| Misconfiguration | Env validated at boot (secret length, https in production); helmet headers (CSP `default-src 'none'`, HSTS in production, no `x-powered-by`) |

## Production checklist

- Fresh `JWT_ADMIN_SECRET` and `DATA_ENCRYPTION_KEY`. **Don't lose `DATA_ENCRYPTION_KEY`** — 2FA secrets can't be decrypted without it (fix: `create-admin` to reset).
- `NODE_ENV=production`, `API_PUBLIC_URL=https://…`, `CLIENT_URL` / `ADMIN_URL` set to the real domains, `TRUST_PROXY=true` behind nginx or a load balancer.
- A MongoDB user that can only access this database; MongoDB not reachable from the internet.
- Turn on 2FA for every admin.
- **Razorpay:** put **live** keys in `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` (test keys are refused in production). Add the webhook (below) and set its secret.

## Razorpay setup

1. Razorpay Dashboard → **Account & Settings → API Keys** → generate keys. Start with **Test mode** keys (`rzp_test_…`).
2. Put them in `.env` as `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. Dashboard → **Webhooks → Add new webhook**
   - URL: `https://<your-api-domain>/api/v1/webhooks/razorpay`
   - Secret: any long random string → also put it in `.env` as `RAZORPAY_WEBHOOK_SECRET`
   - Events: `payment.captured`, `payment.failed`, `order.paid`
   - Razorpay can't reach `localhost`. For local webhook testing use a tunnel (e.g. `ngrok http 5000`). Without the webhook, payments are still confirmed by the browser callback and the 5-minute sweeper.
4. Restart the API. The log line shows `payments: Razorpay Test`; the admin's Settings → Payments shows the same.
5. Test with Razorpay's test cards / UPI ids (e.g. `success@razorpay`), then switch to live keys.

Without keys, online orders arrive as *Pending* and staff confirm them with "Mark payment received".
