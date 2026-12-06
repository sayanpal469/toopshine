# TeamGenix Facility Store (UI)

E-commerce storefront UI for TeamGenix housekeeping & facility-management supplies.
React 19 + Vite 7 + Tailwind CSS v4 + Framer Motion + Zustand. Frontend only, no backend yet.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

## Structure

```
src/
  data/raw.js          91 real products from the TeamGenix catalogue (code, name, desc, stock, category)
  data/catalog.js      categories, generated prices / ratings, size options, bulk tiers, kits
  data/site.js         contact info, hero slides, industries, reviews, nav
  store/index.js       cart (with bulk-tier pricing), wishlist, UI state, toasts — persisted to localStorage
  components/ui.jsx    Logo, Button, Price, Stars, QtyStepper, Field, SectionHead…
  components/product.jsx  ProductCard, ProductRail, ProductGrid, ProductImage
  components/layout/   Header (+ mega menu), Footer, Overlays (cart drawer, search, mobile menu, bottom nav, toasts)
  pages/               Home, Shop, Product, Cart, Checkout, OrderSuccess, Wishlist, Bulk, Account, NotFound
```

## Placeholders to replace before launch

- **Prices, MRPs, ratings, review counts** are generated in `data/catalog.js`; swap in the real price list.
- Reviews and stats in `data/site.js` are sample copy.
- Checkout, OTP login, bulk-quote form and coupon (`GENIX10`) are UI-only mocks.
- Social links in the footer point to `#`.

Design language follows the Volterra (Genz) storefront: cream canvas, deep primary, script accents,
circular categories, split promo cards. It's recoloured to the TeamGenix navy plus the red/blue/green diamond mark.
