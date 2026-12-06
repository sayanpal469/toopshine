# Decisions (backend phase)

| # | Decision | Why |
|---|---|---|
| 1 | Express 5 + Mongoose 8 + zod; one Express app serves the public and admin APIs under `/api/v1`. | Asked for Node/Express/Mongoose; zod gives one validation layer for types, limits and allow-lists. |
| 2 | Every record has its own readable string `id` (`tg-003`, `TG26200001`, `BQ-1301`); Mongo `_id` never leaves the server. | Matches the ids the admin UI and the store already use. Order and enquiry numbers come from an atomic counter. |
| 3 | Admin auth = short-lived bearer JWT + `tokenVersion` re-checked from the DB on each request. No refresh tokens. | Instant revocation (password change, sign out everywhere) without a session table; bearer header means no CSRF. |
| 4 | Admin token in **sessionStorage**, not localStorage. | Closing the browser ends the session; an 8 h lifetime limits a stolen token. |
| 5 | Mongoose global `sanitizeFilter` **off**; injection blocked at the edge (strip `$`/dotted keys + zod types). | `sanitizeFilter` also neutralises the server's own `$gte` / `$in` queries. |
| 6 | Server-side pricing is the single source of truth. The admin's manual orders may override per-line prices (for quotes); the public checkout never can. | Customers can't tamper with prices; staff can still honour a negotiated quote. |
| 7 | Stock is reserved when the order is placed; cancelled or returned orders put it back (once — a `restocked` flag). | Prevents overselling; inventory stays right through the order life-cycle. |
| 8 | Order status follows a fixed transition table; Shipped only via `/ship` with courier + AWB. | Stops accidental jumps (Placed → Delivered) and gives tracking to every shipped order. |
| 9 | Razorpay Standard Checkout via its REST API (no SDK). Online orders are *Pending* until Razorpay confirms the capture (browser callback, webhook or sweeper — whichever comes first). Without keys, staff confirm payments by hand; with keys, staff can only *check* with Razorpay, not mark paid. | The browser can't be trusted about money; one fewer dependency; works before keys exist. |
| 10 | Images stored in MongoDB (one doc per image, ≤ 3 MB), served at `/media/…` with a long cache. SVG refused. | No extra storage service to run; SVG can carry scripts. Switch to S3/R2 if the library gets large. |
| 11 | The store loads the catalogue once from `GET /public/catalog` (cached 60 s) and fills its existing data modules; it falls back to the bundled catalogue if the API is down. | No component rewrites; the store never shows a blank page. Admin edits reach the store within about a minute. |
| 12 | WhatsApp bulk enquiries are logged in the admin only when the buyer leaves a name and mobile. | No phantom leads; the WhatsApp flow itself is unchanged. |
| 13 | One admin role (owner) today; the model has `owner` / `manager` ready for staff accounts later. | Matches the current team; avoids an unused permissions UI. |
| 14 | Settings saved per section, each with its own strict schema; public settings are an explicit allow-list. | A bad payload can't overwrite other sections or leak internal values (alert emails, gateway mode). |
| 15 | Unpaid online orders hold stock for 30 min, then are cancelled; a payment arriving later is refunded automatically. | Abandoned carts can't lock stock forever; nobody pays for a cancelled order. |
| 16 | Cancelling or returning a paid online order refunds the remaining amount through Razorpay before the status changes. | Refund status in the admin always matches real money. |
