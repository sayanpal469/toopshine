# Toopshine — Admin Panel

Staff console for the Toopshine facility store (`../client`): orders, bulk quotes, catalogue, stock, pricing, marketing and the storefront.

Every screen reads and writes the **backend API** (`../backend`). Every change is validated on the server and written to the Activity log.

## Run

```bash
npm install
npm run dev       # http://localhost:5174
npm run build     # production build → dist/
```

Start the API first (`../backend`, `npm run dev`). In development `/api` and `/media` are proxied to `http://localhost:5000`. Sign in with the admin created by `npm run seed` in the backend (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`), then turn on 2FA under Settings → My account.

Production env (`.env`, see `.env.example`): `VITE_API_URL` (the API's https URL) and `VITE_CLIENT_SITE_URL`. Add the admin's domain as `ADMIN_URL` in the API's `.env` (CORS).

## Stack

Same as the store: React 19 · Vite · React Router 7 · Tailwind CSS v4 · Framer Motion · Zustand · Lucide icons, plus Recharts for charts. Plain JSX, matching `client/`.

## Screens

| Area | Screen | What it does |
|---|---|---|
| Overview | **Dashboard** | Needs-attention strip, revenue vs previous period, order status, recent orders, bulk-quote pipeline, top products, category sales, activity |
| | **Reports** | Sales / margin / GST / refunds; payment mix, cities, B2B share; CSV downloads (sales, GSTR-1-ready GST split, product sales) |
| Sales | **Orders** | Status tabs, filters, bulk pack, packing slips, CSV; drawer with progress stepper, ship (courier + AWB), cancel, refund, GST invoice print, WhatsApp; manual orders with automatic bulk-tier pricing |
| | **Bulk Enquiries** | Drag-and-drop pipeline board (New → Contacted → Quoted → Won / Lost) + list; tier-price estimate, quote, follow-up date, WhatsApp quote message, one-click convert to order |
| | **Customers** | Retail / business, lifetime value, order history, GSTIN, tags, block/unblock |
| Catalogue | **Products** | Table or grid, live toggle, bulk publish/hide/delete, duplicate; editor with gallery, pricing + margin, GST/HSN, bulk-tier preview, option values with price bump, features, SEO preview, live store-card preview, unsaved-changes bar |
| | **Categories** | Drag to reorder the store menu, show/hide, image + tile colour |
| | **Kits & Bundles** | Build kits from products with a kit discount |
| | **Inventory** | Stock levels with alert thresholds, add/remove/set with reason, movement log, stock-sheet CSV |
| Marketing | **Coupons** | % / ₹ / free-shipping codes, limits, expiry, usage |
| | **Reviews** | Approve / reject, reply, feature on the home page, rating breakdown |
| | **Storefront** | Hero slides (live preview, reorder), announcement bar, industries, stats band; publish when ready |
| System | **Activity log** | Every admin change, grouped by day |
| | **Settings** | Store details, shipping & COD, bulk-tier table, tax & invoice prefix, payment methods, notifications, my account (profile, password, 2FA, sign out everywhere) |

Global: Ctrl/⌘ + K palette (pages, products, orders, customers), alerts bell, light and dark mode, collapsible sidebar with live badge counts, works down to phone width.

## Structure

```
src/main.jsx                  routes (pages lazy-loaded)
src/components/layout/        AdminLayout, Sidebar, Topbar (palette, alerts, theme), nav.js
src/components/ui.jsx         Button, Card, Badge, Stat, fields, Tabs, Segmented, Toggle, TagInput, SaveBar…
src/components/overlay.jsx    Drawer, Modal, Confirm, Menu
src/components/DataTable.jsx  search · sort · paging · selection · bulk bar
src/components/charts.jsx     theme-aware Recharts wrappers
src/components/OrderDrawer.jsx, ProductPicker.jsx, ImageField.jsx
src/pages/                    one file per screen (products/ holds list + editor)
src/store/db.js               API-backed data store (bootstrap + every write action)
src/store/derived.js          badge counts, alerts
src/store/ui.js               theme, sidebar, toasts, session
src/lib/                      api client, utils, analytics, pricing preview, invoice printing, constants
```

## Data flow

- `store/db.js` loads everything once from `GET /admin/bootstrap` after sign-in.
- Quick toggles (publish, approve, reorder, delete) update the screen first, then the server; if the server refuses, the error is shown and data re-syncs.
- Form saves wait for the server, so validation errors appear before a drawer closes.
- Images upload to `POST /admin/media`; only the returned URL is stored.
- Analytics (dashboard, reports) are computed in the browser from the loaded orders (up to 2,000). Move them to server-side aggregation if orders grow past that.
