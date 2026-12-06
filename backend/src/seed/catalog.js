import { RAW } from './raw.js';

/* Mirrors client/src/data/catalog.js — the storefront's current product
   source. In the backend phase this becomes the database seed.        */

export const CATEGORIES = [
  { id: 'wipers', name: 'Floor Wipers & Squeegees', short: 'Wipers', blurb: 'Rubber, silicone & double-blade wipers for wet floors.', image: '/products/tg-003.jpg', tint: '#e3edf7', visible: true, order: 1 },
  { id: 'dry-mops', name: 'Dry Mops & Refills', short: 'Dry Mops', blurb: 'Cotton, woolen & microfiber dust-control mops.', image: '/products/tg-022.jpg', tint: '#ecf5e1', visible: true, order: 2 },
  { id: 'wet-mops', name: 'Wet Mops & Clips', short: 'Wet Mops', blurb: 'Clip, round & bottle mops with heavy-duty rods.', image: '/products/tg-049.jpg', tint: '#fbe7e7', visible: true, order: 3 },
  { id: 'housekeeping', name: 'Housekeeping Equipment', short: 'Housekeeping', blurb: 'Trolleys, caddies, caution boards & tool holders.', image: '/products/tg-065.jpg', tint: '#e3edf7', visible: true, order: 4 },
  { id: 'brushes', name: 'Brushes & Washroom Care', short: 'Brushes', blurb: 'Toilet, tile & hockey brushes, urinal mats.', image: '/products/tg-071.jpg', tint: '#ecf5e1', visible: true, order: 5 },
  { id: 'dusters', name: 'Dusters & Cloths', short: 'Dusters', blurb: 'Microfiber, check & feather dusters in every GSM.', image: '/products/tg-085.jpg', tint: '#fbe7e7', visible: true, order: 6 },
  { id: 'rods', name: 'Rods & Poles', short: 'Rods', blurb: 'Aluminium, MS & telescopic handles that last.', image: '/products/tg-091.jpg', tint: '#e3edf7', visible: true, order: 7 },
];
const RANGE = { wipers: [149, 549], 'dry-mops': [249, 899], 'wet-mops': [129, 499], housekeeping: [99, 899], brushes: [69, 299], dusters: [39, 249], rods: [99, 399] };

const PRICE_OVERRIDE = { 'TG-065': 6499, 'TG-060': 449, 'TG-061': 599, 'TG-063': 749, 'TG-064': 349, 'TG-066': 399, 'TG-067': 69, 'TG-059': 299, 'TG-058': 129, 'TG-070': 349, 'TG-057': 899, 'TG-030': 1199, 'TG-039': 1099 };

const OPTIONS = {
  'TG-009': { label: 'Size', values: ['16"', '18"', '21"', '24"'] },
  'TG-011': { label: 'Size', values: ['16"', '21"'] },
  'TG-020': { label: 'Size', values: ['18"', '21"'] },
  'TG-021': { label: 'Size', values: ['18"', '24"'] },
  'TG-026': { label: 'Size', values: ['18"', '24"'] },
  'TG-035': { label: 'Size', values: ['18"', '24"'] },
  'TG-038': { label: 'Size', values: ['18"', '24"'] },
  'TG-039': { label: 'Size', values: ['45 cm', '55 cm'] },
  'TG-040': { label: 'Size', values: ['45 cm', '55 cm'] },
  'TG-041': { label: 'Size', values: ['45 cm', '55 cm'] },
  'TG-047': { label: 'Clip', values: ['6"', '9"'] },
  'TG-068': { label: 'Weight', values: ['250 gsm', '300 gsm', '350 gsm'] },
  'TG-091': { label: 'Length', values: ['4 ft', '5 ft', '9 ft'] },
  'TG-060': { label: 'Message', values: ['Wet Floor', 'Cleaning in Progress', 'Work in Progress'], flat: true },
  'TG-064': { label: 'Colour', values: ['Blue', 'Yellow'], flat: true },
  'TG-061': { label: 'Colour', values: ['Red', 'Blue', 'Green', 'Yellow'], flat: true },
};

const BESTSELLERS = new Set(['TG-003', 'TG-022', 'TG-023', 'TG-049', 'TG-060', 'TG-065', 'TG-071', 'TG-085', 'TG-091', 'TG-013', 'TG-043', 'TG-068']);
const NEW_ARRIVALS = new Set(['TG-036', 'TG-039', 'TG-054', 'TG-084', 'TG-088', 'TG-090', 'TG-079', 'TG-019', 'TG-033', 'TG-070']);

const FEATURES = {
  wipers: ['Virgin-grade blade — no streaks, no marks', 'Rust-proof powder-coated handle', 'Pulls water in a single pass'],
  'dry-mops': ['High-absorbency yarn traps fine dust', 'Washable, replaceable refill', 'Folding frame reaches under furniture'],
  'wet-mops': ['Heavy-duty unbreakable clip lock', 'Bleach-safe yarn, quick-dry', 'Ergonomic grip, reduced fatigue'],
  housekeeping: ['Built for daily commercial use', 'Virgin plastic / aluminium construction', 'Colour-coded for zone hygiene'],
  brushes: ['Stiff, long-lasting bristles', 'Virgin plastic, chemical resistant', 'Comfortable non-slip grip'],
  dusters: ['Lint-free, scratch-free finish', 'Machine washable, 300+ washes', 'Works dry or damp'],
  rods: ['Universal thread — fits our mops & wipers', 'Lightweight yet rigid', 'Anti-slip grip, hanging cap'],
};
const IDEAL_FOR = {
  wipers: ['Hospitals', 'Factories', 'Washrooms', 'Kitchens'],
  'dry-mops': ['Offices', 'Malls', 'Airports', 'Hospitals'],
  'wet-mops': ['Hotels', 'Hospitals', 'Schools', 'Homes'],
  housekeeping: ['Hotels', 'Offices', 'Malls', 'Hospitals'],
  brushes: ['Washrooms', 'Hostels', 'Hotels', 'Homes'],
  dusters: ['Offices', 'Hotels', 'Retail', 'Homes'],
  rods: ['All sites'],
};
const HSN = { wipers: '9603', 'dry-mops': '9603', 'wet-mops': '9603', housekeeping: '3924', brushes: '9603', dusters: '6307', rods: '7616' };

const roundTo9 = (n) => Math.max(9, Math.round(n / 10) * 10 - 1);
const unitFrom = (stock) => (/dozen/i.test(stock) ? 'dozen' : /pair/i.test(stock) ? 'pair' : 'pc');

export const BULK_TIERS = [
  { min: 1, off: 0 },
  { min: 12, off: 5 },
  { min: 50, off: 10 },
  { min: 100, off: 15 },
];

export function seedProducts() {
  return RAW.map(([code, name, desc, stock, category]) => {
    const n = Number(code.slice(3));
    const [lo, hi] = RANGE[category];
    const price = PRICE_OVERRIDE[code] ?? roundTo9(lo + ((n * 7919) % (hi - lo)));
    const mrp = roundTo9(price * (1.22 + (n % 5) * 0.06));
    const badges = [];
    if (BESTSELLERS.has(code)) badges.push('BESTSELLER');
    if (NEW_ARRIVALS.has(code)) badges.push('NEW');
    // a few items run low / out so inventory screens have something to show
    let stockNum = parseInt(stock, 10) || 0;
    if (n % 17 === 0) stockNum = 0;
    else if (n % 11 === 0) stockNum = 8 + (n % 9);
    return {
      id: code.toLowerCase(),
      code,
      name,
      desc,
      category,
      images: [`/products/${code.toLowerCase()}.jpg`],
      price,
      mrp,
      cost: Math.round(price * 0.58),
      stock: stockNum,
      lowStockAt: 20,
      unit: unitFrom(stock),
      badges,
      option: OPTIONS[code] ?? null,
      features: FEATURES[category],
      idealFor: IDEAL_FOR[category],
      hsn: HSN[category],
      gst: 18,
      weight: Math.round((0.4 + (n % 7) * 0.15) * 100) / 100,
      status: n === 11 ? 'Draft' : 'Active',
      featured: BESTSELLERS.has(code),
      rating: Math.round((4.2 + ((n * 13) % 8) / 10) * 10) / 10,
      reviews: 18 + ((n * 37) % 340),
      seoTitle: '',
      seoDescription: '',
      createdAt: new Date(Date.now() - (120 - n) * 86400000).toISOString(),
    };
  });
}

/** Option bump: bigger sizes cost a little more (same rule as the store). */
export function optionPrice(product, value) {
  if (!product?.option || !value || product.option.flat) return product?.price ?? 0;
  const idx = Math.max(0, product.option.values.indexOf(value));
  return roundTo9(product.price * (1 + idx * 0.14));
}

export const tierFor = (tiers, qty) => [...tiers].sort((a, b) => b.min - a.min).find((t) => qty >= t.min) ?? { min: 1, off: 0 };

export const KITS = [
  { id: 'office-kit', name: 'Office Housekeeping Kit', tagline: 'Everything a 5,000 sq ft office needs for a week.', image: '/images/office-sanitize.jpg', items: [['tg-023', 2], ['tg-049', 2], ['tg-085', 6], ['tg-060', 2], ['tg-061', 1]], off: 12, active: true },
  { id: 'hospital-kit', name: 'Hospital Hygiene Kit', tagline: 'Colour-coded tools for wards, OTs and corridors.', image: '/images/hospital-sanitize.jpg', items: [['tg-003', 2], ['tg-055', 3], ['tg-065', 1], ['tg-067', 10], ['tg-068', 10]], off: 15, active: true },
  { id: 'washroom-kit', name: 'Washroom Care Kit', tagline: 'Spotless washrooms, shift after shift.', image: '/images/hc-sanitize.jpg', items: [['tg-071', 4], ['tg-073', 2], ['tg-076', 6], ['tg-013', 2], ['tg-067', 6]], off: 10, active: true },
];
