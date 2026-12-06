# Decisions (admin)

| # | Decision | Why |
|---|---|---|
| 1 | React + Vite SPA in JSX, same libraries as `client/`. | One stack across the repo; an admin needs no SSR or SEO. |
| 2 | Separate app; product photos and site images are **copied** into `public/`. | Each folder deploys on its own. In the backend phase images come from the media API. |
| 3 | Same brand as the store (navy, the red/blue/green diamonds, Manrope + Bricolage) plus a **dark mode**. | Staff work long hours; the brand stays recognisable. |
| 4 | ~~Demo data in localStorage~~ — replaced: all data comes from the API (`GET /admin/bootstrap`). Demo data can still be loaded into the database with `npm run seed:demo` in the backend. | Backend phase. |
| 5 | One write path: every change goes through an action in `store/db.js` → API; the server writes the Activity log. | One place to reason about data; the audit trail lives on the server. |
| 6 | Bulk-tier pricing is a **single store-wide table** (Settings → Bulk pricing), applied to every product, the cart, manual orders and quote estimates. | Matches how the store's `BULK_TIERS` works today. |
| 7 | Bulk enquiries get their own pipeline (board + list) with convert-to-order. | Most B2B demand arrives on WhatsApp; it needs tracking beyond the chat. |
| 8 | Prices are GST-inclusive; invoices back the tax out, split CGST/SGST (West Bengal) or IGST (other states). | Same rule as the store's cart. |
| 9 | An order can't be marked Shipped without courier + AWB. | Tracking info is what customers ask for first. |
| 10 | Stock for existing products changes only via Inventory → Adjust (with a reason), not in the product form. | Every stock movement is logged. |
| 11 | GST invoice and packing slips print from the browser (print-to-PDF). | No PDF service needed. |
| 12 | CSV exports instead of Excel libraries. | Excel opens CSV directly (UTF-8 BOM keeps ₹). |
| 13 | Client-side table search/sort/paging over up to 2,000 orders loaded at sign-in. | Fast at the current size; move to server paging when it grows. |
| 14 | Storefront edits are drafted and only go live on **Publish**. | Avoids half-edited hero slides showing on the store. |
