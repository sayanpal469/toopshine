import { env } from '../config/env.js';
import { Setting } from '../models/index.js';

export const DEFAULT_SETTINGS = {
  store: {
    name: 'Toopshine',
    tagline: 'Ultimate Cleaning & Safety Supplies',
    phone: '+91 89185 86473',
    whatsapp: '918918586473',
    email: 'contact@toopshine.com',
    address: 'Sector V, Salt Lake, Kolkata 700091, West Bengal',
    gstin: '',
    legalName: 'TeamGenix Facility Services Pvt. Ltd.',
    catalogue: '/Teamgenix_Product_Catalogue.pdf',
  },
  shipping: { freeAbove: 1999, flatRate: 99, codEnabled: true, codLimit: 10000, codFee: 0, sameDayCutoff: '14:00', sameDayCities: ['Kolkata', 'Howrah', 'New Town', 'Salt Lake'], dispatchDays: 2 },
  tax: { inclusive: true, defaultGst: 18, invoicePrefix: 'TG/26-27/', showHsn: true },
  tiers: [
    { min: 1, off: 0 },
    { min: 12, off: 5 },
    { min: 50, off: 10 },
    { min: 100, off: 15 },
  ],
  payments: { upi: true, card: true, net: true, cod: true, gateway: 'Razorpay', mode: 'Test' },
  notifications: { newOrder: true, lowStock: true, newEnquiry: true, newReview: true, dailySummary: false, email: 'orders@toopshine.com', whatsappAlerts: true },
};

export const DEFAULT_STOREFRONT = { announcements: [], heroSlides: [], industries: [], stats: [] };

// tiny in-process cache: settings are read on every checkout
let cache = { settings: null, storefront: null, at: 0 };
const TTL = 30_000;

async function read(key, fallback) {
  const doc = await Setting.findOne({ key }).lean();
  return doc ? { ...structuredClone(fallback), ...doc.value } : structuredClone(fallback);
}

export async function getSettings() {
  if (cache.settings && Date.now() - cache.at < TTL) return cache.settings;
  cache.settings = await read('settings', DEFAULT_SETTINGS);
  cache.at = Date.now();
  return cache.settings;
}

export async function getStorefront() {
  if (cache.storefront && Date.now() - cache.at < TTL) return cache.storefront;
  cache.storefront = await read('storefront', DEFAULT_STOREFRONT);
  return cache.storefront;
}

export async function saveSettingsSection(section, value) {
  const current = await read('settings', DEFAULT_SETTINGS);
  current[section] = value;
  await Setting.updateOne({ key: 'settings' }, { $set: { value: current } }, { upsert: true });
  cache = { settings: null, storefront: null, at: 0 };
  return current;
}

export async function saveStorefront(patch) {
  const current = await read('storefront', DEFAULT_STOREFRONT);
  const next = { ...current, ...patch };
  await Setting.updateOne({ key: 'storefront' }, { $set: { value: next } }, { upsert: true });
  cache = { settings: null, storefront: null, at: 0 };
  return next;
}

/** What the public store may see — no internal emails, gateway mode etc. */
export function publicSettings(s) {
  return {
    store: { name: s.store.name, tagline: s.store.tagline, phone: s.store.phone, whatsapp: s.store.whatsapp, email: s.store.email, address: s.store.address, catalogue: s.store.catalogue },
    shipping: { freeAbove: s.shipping.freeAbove, flatRate: s.shipping.flatRate, codEnabled: s.shipping.codEnabled, codLimit: s.shipping.codLimit, codFee: s.shipping.codFee, sameDayCutoff: s.shipping.sameDayCutoff, sameDayCities: s.shipping.sameDayCities, dispatchDays: s.shipping.dispatchDays },
    tax: { inclusive: s.tax.inclusive, defaultGst: s.tax.defaultGst },
    tiers: s.tiers,
    payments: { upi: s.payments.upi, card: s.payments.card, net: s.payments.net, cod: s.payments.cod && s.shipping.codEnabled, gateway: env.razorpay ? 'razorpay' : null },
  };
}

export const clearSettingsCache = () => (cache = { settings: null, storefront: null, at: 0 });
