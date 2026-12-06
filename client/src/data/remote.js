/**
 * Loads the live catalogue + storefront from the API and fills the existing data modules
 * in place, so every component keeps importing PRODUCTS / SITE / HERO_SLIDES as before.
 * If the API is unreachable the built-in catalogue (catalog.js / site.js) is used.
 */
import { publicApi } from '../lib/api';
import { useCart, useWishlist } from '../store';
import { BULK_TIERS, CATEGORIES, KITS, PRODUCTS, categoryById, productById } from './catalog';
import { ANNOUNCEMENTS, HERO_SLIDES, INDUSTRIES, REVIEWS, SITE, STATS } from './site';

const refill = (arr, items) => arr.splice(0, arr.length, ...items);
const refillMap = (obj, items) => {
  for (const k of Object.keys(obj)) delete obj[k];
  for (const it of items) obj[it.id] = it;
};

export let liveCatalog = false;

export async function hydrateCatalog() {
  let data;
  try {
    data = await publicApi('/catalog', { timeout: 6000 });
  } catch {
    return false; // offline / API down → keep the bundled catalogue
  }
  if (!data?.products?.length) return false;

  const products = data.products.map((p) => ({
    ...p,
    image: p.images?.[0] ?? '',
    features: p.features ?? [],
    idealFor: p.idealFor ?? [],
    option: p.option ?? null,
  }));
  refill(PRODUCTS, products);
  refillMap(productById, products);

  const cats = data.categories.map((c) => ({ ...c, short: c.short || c.name }));
  refill(CATEGORIES, cats);
  refillMap(categoryById, cats);

  refill(
    KITS,
    data.kits.map((k) => ({ ...k, items: k.items.map((i) => [i.id, i.qty]) })),
  );

  const tiers = [...data.settings.tiers].sort((a, b) => a.min - b.min);
  refill(
    BULK_TIERS,
    tiers.map((t, i) => ({ min: t.min, off: t.off, label: tiers[i + 1] ? `${t.min}–${tiers[i + 1].min - 1}` : `${t.min}+` })),
  );

  const s = data.settings;
  Object.assign(SITE, {
    name: s.store.name || SITE.name,
    tagline: s.store.tagline || SITE.tagline,
    phone: s.store.phone || SITE.phone,
    phoneLink: s.store.phone ? `tel:${s.store.phone.replace(/[^\d+]/g, '')}` : SITE.phoneLink,
    whatsapp: s.store.whatsapp || SITE.whatsapp,
    email: s.store.email || SITE.email,
    catalogue: s.store.catalogue || SITE.catalogue,
    freeShippingAbove: s.shipping.freeAbove,
    flatShipping: s.shipping.flatRate,
    codLimit: s.shipping.codLimit,
    payments: s.payments,
  });

  const sf = data.storefront;
  if (sf.announcements?.length) refill(ANNOUNCEMENTS, sf.announcements);
  if (sf.heroSlides?.length)
    refill(
      HERO_SLIDES,
      sf.heroSlides.map((h) => ({ id: h.id, eyebrow: h.eyebrow, title: h.title, script: h.script, body: h.body, tags: h.tags, cta: { label: h.ctaLabel, to: h.ctaLink }, image: h.image, position: 'center 40%' })),
    );
  if (sf.industries?.length) refill(INDUSTRIES, sf.industries);
  if (sf.stats?.length) refill(STATS, sf.stats);
  if (data.testimonials?.length) refill(REVIEWS, data.testimonials.map((r) => ({ name: r.name, role: r.role, rating: r.rating, text: r.text, product: r.productId })));

  // drop saved cart / wishlist entries for products that are no longer sold
  useCart.setState((st) => ({ lines: st.lines.filter((l) => productById[l.id]) }));
  useWishlist.setState((st) => ({ ids: st.ids.filter((id) => productById[id]) }));

  liveCatalog = true;
  return true;
}
