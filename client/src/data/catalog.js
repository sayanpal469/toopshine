import { RAW } from './raw';

/* ------------------------------------------------------------------
   NOTE: prices, MRPs, ratings and review counts below are generated
   placeholders for the UI only. Replace with real numbers from the
   pricing sheet / backend before launch.
------------------------------------------------------------------- */

export const CATEGORIES = [
  {
    id: 'wipers',
    name: 'Floor Wipers & Squeegees',
    short: 'Wipers',
    blurb: 'Rubber, silicone & double-blade wipers for wet floors.',
    image: '/products/tg-003.jpg',
    tint: '#e3edf7',
    range: [149, 549],
  },
  {
    id: 'dry-mops',
    name: 'Dry Mops & Refills',
    short: 'Dry Mops',
    blurb: 'Cotton, woolen & microfiber dust-control mops.',
    image: '/products/tg-022.jpg',
    tint: '#ecf5e1',
    range: [249, 899],
  },
  {
    id: 'wet-mops',
    name: 'Wet Mops & Clips',
    short: 'Wet Mops',
    blurb: 'Clip, round & bottle mops with heavy-duty rods.',
    image: '/products/tg-049.jpg',
    tint: '#fbe7e7',
    range: [129, 499],
  },
  {
    id: 'housekeeping',
    name: 'Housekeeping Equipment',
    short: 'Housekeeping',
    blurb: 'Trolleys, caddies, caution boards & tool holders.',
    image: '/products/tg-065.jpg',
    tint: '#e3edf7',
    range: [99, 899],
  },
  {
    id: 'brushes',
    name: 'Brushes & Washroom Care',
    short: 'Brushes',
    blurb: 'Toilet, tile & hockey brushes, urinal mats.',
    image: '/products/tg-071.jpg',
    tint: '#ecf5e1',
    range: [69, 299],
  },
  {
    id: 'dusters',
    name: 'Dusters & Cloths',
    short: 'Dusters',
    blurb: 'Microfiber, check & feather dusters in every GSM.',
    image: '/products/tg-085.jpg',
    tint: '#fbe7e7',
    range: [39, 249],
  },
  {
    id: 'rods',
    name: 'Rods & Poles',
    short: 'Rods',
    blurb: 'Aluminium, MS & telescopic handles that last.',
    image: '/products/tg-091.jpg',
    tint: '#e3edf7',
    range: [99, 399],
  },
];

export const categoryById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

const PRICE_OVERRIDE = {
  'TG-065': 6499, // wringer trolley
  'TG-060': 449,
  'TG-061': 599,
  'TG-063': 749,
  'TG-064': 349,
  'TG-066': 399,
  'TG-067': 69,
  'TG-059': 299,
  'TG-058': 129,
  'TG-070': 349,
  'TG-057': 899,
  'TG-030': 1199,
  'TG-039': 1099,
};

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

const roundTo9 = (n) => Math.max(9, Math.round(n / 10) * 10 - 1);

function unitFrom(stock) {
  if (/dozen/i.test(stock)) return 'dozen';
  if (/pair/i.test(stock)) return 'pair';
  return 'pc';
}

export const BULK_TIERS = [
  { min: 1, off: 0, label: '1–11' },
  { min: 12, off: 5, label: '12–49' },
  { min: 50, off: 10, label: '50–99' },
  { min: 100, off: 15, label: '100+' },
];

export const tierFor = (qty) => [...BULK_TIERS].reverse().find((t) => qty >= t.min) ?? BULK_TIERS[0];

export const PRODUCTS = RAW.map(([code, name, desc, stock, category]) => {
  const n = Number(code.slice(3));
  const cat = categoryById[category];
  const [lo, hi] = cat.range;
  const price = PRICE_OVERRIDE[code] ?? roundTo9(lo + ((n * 7919) % (hi - lo)));
  const mrp = roundTo9(price * (1.22 + (n % 5) * 0.06));
  const stockNum = parseInt(stock, 10) || 0;
  const badges = [];
  if (BESTSELLERS.has(code)) badges.push('BESTSELLER');
  if (NEW_ARRIVALS.has(code)) badges.push('NEW');

  return {
    id: code.toLowerCase(),
    code,
    name,
    desc,
    category,
    image: `/products/${code.toLowerCase()}.jpg`,
    price,
    mrp,
    rating: Math.round((4.2 + ((n * 13) % 8) / 10) * 10) / 10,
    reviews: 18 + ((n * 37) % 340),
    unit: unitFrom(stock),
    stock: stockNum,
    lowStock: stockNum > 0 && stockNum <= 20,
    badges,
    option: OPTIONS[code] ?? null,
    features: FEATURES[category],
    idealFor: IDEAL_FOR[category],
  };
});

export const productById = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

/** Price for a chosen option value (bigger sizes cost a little more). */
export function optionPrice(product, value) {
  if (!product.option || !value) return { price: product.price, mrp: product.mrp };
  const idx = Math.max(0, product.option.values.indexOf(value));
  if (product.option.flat) return { price: product.price, mrp: product.mrp };
  const bump = 1 + idx * 0.14;
  return { price: roundTo9(product.price * bump), mrp: roundTo9(product.mrp * bump) };
}

export const byCategory = (id) => PRODUCTS.filter((p) => p.category === id);
export const bestsellers = () => PRODUCTS.filter((p) => p.badges.includes('BESTSELLER'));
export const newArrivals = () => PRODUCTS.filter((p) => p.badges.includes('NEW'));

export function related(product, n = 8) {
  return PRODUCTS.filter((p) => p.category === product.category && p.id !== product.id).slice(0, n);
}

/* ---------------- Ready-made kits (bundles) ---------------- */
export const KITS = [
  {
    id: 'office-kit',
    name: 'Office Housekeeping Kit',
    tagline: 'Everything a 5,000 sq ft office needs for a week.',
    image: '/images/office-sanitize.jpg',
    items: [['tg-023', 2], ['tg-049', 2], ['tg-085', 6], ['tg-060', 2], ['tg-061', 1]],
    off: 12,
  },
  {
    id: 'hospital-kit',
    name: 'Hospital Hygiene Kit',
    tagline: 'Colour-coded tools for wards, OTs and corridors.',
    image: '/images/hospital-sanitize.jpg',
    items: [['tg-003', 2], ['tg-055', 3], ['tg-065', 1], ['tg-067', 10], ['tg-068', 10]],
    off: 15,
  },
  {
    id: 'washroom-kit',
    name: 'Washroom Care Kit',
    tagline: 'Spotless washrooms, shift after shift.',
    image: '/images/hc-sanitize.jpg',
    items: [['tg-071', 4], ['tg-073', 2], ['tg-076', 6], ['tg-013', 2], ['tg-067', 6]],
    off: 10,
  },
];

export function kitTotals(kit) {
  const mrp = kit.items.reduce((s, [id, q]) => s + productById[id].price * q, 0);
  return { mrp, price: Math.round(mrp * (1 - kit.off / 100)), count: kit.items.reduce((s, [, q]) => s + q, 0) };
}
