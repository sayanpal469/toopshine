import { BULK_TIERS, CATEGORIES, KITS, optionPrice, seedProducts, tierFor } from './catalog.js';

/* ------------------------------------------------------------------
   Demo data for the admin UI phase. Deterministic (seeded PRNG) so
   screens look the same on every reset. Replaced by API calls in the
   backend phase — see src/store/db.js.
------------------------------------------------------------------- */

function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ['Ritwik', 'Ananya', 'Imran', 'Priya', 'Sanjay', 'Debjani', 'Arjun', 'Sneha', 'Rahul', 'Moumita', 'Kunal', 'Ishita', 'Sourav', 'Payel', 'Aniket', 'Tanushree', 'Vikram', 'Rupa', 'Abhishek', 'Nandini', 'Faizan', 'Shreya', 'Subhajit', 'Riya', 'Manish', 'Kavya', 'Tapas', 'Poulami', 'Rohit', 'Sayani'];
const LAST = ['Sen', 'Ghosh', 'Qureshi', 'Agarwal', 'Mondal', 'Banerjee', 'Das', 'Chatterjee', 'Roy', 'Mukherjee', 'Saha', 'Bose', 'Dutta', 'Paul', 'Sharma', 'Gupta', 'Khan', 'Singh', 'Biswas', 'Nandi'];
const CITIES = [
  ['Kolkata', 'West Bengal', '700091'], ['Kolkata', 'West Bengal', '700064'], ['Howrah', 'West Bengal', '711101'], ['Kolkata', 'West Bengal', '700156'],
  ['Durgapur', 'West Bengal', '713216'], ['Siliguri', 'West Bengal', '734001'], ['Bhubaneswar', 'Odisha', '751024'], ['Patna', 'Bihar', '800001'],
  ['Ranchi', 'Jharkhand', '834001'], ['Guwahati', 'Assam', '781005'], ['Asansol', 'West Bengal', '713301'], ['Kharagpur', 'West Bengal', '721301'],
];
const STREETS = ['Sector V, Salt Lake', 'Action Area I, New Town', 'Park Street', 'Camac Street', 'EM Bypass, Kasba', 'Rajarhat Main Road', 'Lake Town', 'Ballygunge Circular Rd', 'Esplanade Row', 'VIP Road, Kaikhali'];
const COMPANIES = ['Infinity IT Park', 'Medica Superspecialty', 'Hotel Peerless Inn', 'Techno India Group', 'Spencer’s Retail', 'Ruby General Hospital', 'Merlin Infra Facilities', 'Emami Agrotech', 'City Centre Mall', 'Peerless Hospital', 'DLF IT Park', 'Bengal Ambuja Housing', 'Sodexo Facility Services', 'ITC Sonar', 'Apollo Gleneagles'];

const iso = (d) => d.toISOString();

export function buildSeed() {
  const r = rng(20261201);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const between = (lo, hi) => Math.floor(lo + r() * (hi - lo + 1));
  const now = Date.now();
  const ago = (days, hours = 0) => new Date(now - days * 86400000 - hours * 3600000);

  const products = seedProducts();
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const active = products.filter((p) => p.status === 'Active');
  // weight popular items so "top products" isn't flat
  const popular = [...active.filter((p) => p.badges.includes('BESTSELLER')), ...active.filter((p) => p.badges.includes('BESTSELLER')), ...active];

  /* ---------- customers ---------- */
  const customers = Array.from({ length: 46 }, (_, i) => {
    const name = `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`;
    const b2b = i % 3 !== 2;
    const [city, state, pin] = pick(CITIES);
    const company = b2b ? COMPANIES[i % COMPANIES.length] : '';
    return {
      id: 'c' + (1001 + i),
      name,
      phone: '9' + String(830000000 + Math.floor(r() * 169999999)).padStart(9, '0'),
      email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}${b2b ? '@' + company.toLowerCase().replace(/[^a-z]+/g, '').slice(0, 12) + '.in' : '@gmail.com'}`,
      type: b2b ? 'Business' : 'Retail',
      company,
      gstin: b2b ? `19${'ABCDE'.split('').map(() => String.fromCharCode(65 + between(0, 25))).join('')}${between(1000, 9999)}${String.fromCharCode(65 + between(0, 25))}1Z${between(1, 9)}` : '',
      address: { line: `${between(2, 220)}, ${pick(STREETS)}`, city, state, pin },
      createdAt: iso(ago(between(5, 300))),
      status: i === 13 ? 'Blocked' : 'Active',
      notes: '',
      tags: b2b && i % 4 === 0 ? ['Key account'] : [],
    };
  });

  /* ---------- orders ---------- */
  const ORDER_COUNT = 168;
  const orders = [];
  for (let i = 0; i < ORDER_COUNT; i++) {
    // more recent days get more orders (growth curve)
    const day = Math.floor(Math.pow(r(), 1.35) * 90);
    const placed = ago(day, between(0, 13));
    const cust = customers[Math.floor(r() * customers.length)];
    const lineCount = cust.type === 'Business' ? between(2, 5) : between(1, 3);
    const used = new Set();
    const items = [];
    for (let k = 0; k < lineCount; k++) {
      const p = pick(popular);
      if (used.has(p.id)) continue;
      used.add(p.id);
      const option = p.option ? pick(p.option.values) : null;
      const qty = cust.type === 'Business' ? pick([6, 12, 12, 24, 25, 50, 60, 100]) : between(1, 4);
      const base = optionPrice(p, option);
      const unit = Math.round(base * (1 - tierFor(BULK_TIERS, qty).off / 100));
      items.push({ id: p.id, code: p.code, name: p.name, image: p.images[0], option, qty, unit: p.unit, price: unit, total: unit * qty });
    }
    const subtotal = items.reduce((s, l) => s + l.total, 0);
    const shipping = subtotal >= 1999 ? 0 : 99;
    const coupon = r() < 0.12 ? pick(['FIRST10', 'BULK500', 'HOSPITAL15']) : '';
    const discount = coupon === 'FIRST10' ? Math.round(subtotal * 0.1) : coupon === 'BULK500' && subtotal > 5000 ? 500 : coupon === 'HOSPITAL15' ? Math.round(subtotal * 0.05) : 0;
    const total = subtotal + shipping - discount;
    const pay = total > 10000 ? pick(['upi', 'net', 'card']) : pick(['upi', 'upi', 'upi', 'card', 'net', 'cod', 'cod']);

    // status by age
    let status;
    const roll = r();
    if (day === 0) status = roll < 0.65 ? 'Placed' : 'Packed';
    else if (day <= 1) status = roll < 0.3 ? 'Placed' : roll < 0.7 ? 'Packed' : 'Shipped';
    else if (day <= 3) status = roll < 0.15 ? 'Packed' : roll < 0.55 ? 'Shipped' : roll < 0.8 ? 'Out for delivery' : 'Delivered';
    else status = roll < 0.88 ? 'Delivered' : roll < 0.95 ? 'Cancelled' : 'Returned';

    const flow = ['Placed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered'];
    const timeline = [];
    const reached = status === 'Cancelled' ? 1 : status === 'Returned' ? 5 : flow.indexOf(status) + 1;
    for (let s = 0; s < reached; s++) timeline.push({ status: flow[s], at: iso(new Date(placed.getTime() + s * between(5, 20) * 3600000)) });
    if (status === 'Cancelled') timeline.push({ status: 'Cancelled', at: iso(new Date(placed.getTime() + 4 * 3600000)), note: pick(['Customer requested', 'Payment not received', 'Duplicate order']) });
    if (status === 'Returned') timeline.push({ status: 'Returned', at: iso(new Date(placed.getTime() + 6 * 86400000)), note: 'Wrong size delivered' });

    const shipped = ['Shipped', 'Out for delivery', 'Delivered', 'Returned'].includes(status);
    const courier = shipped ? (cust.address.city === 'Kolkata' ? 'Own fleet (Kolkata)' : pick(['Delhivery', 'Blue Dart', 'DTDC', 'Ekart'])) : '';
    const payStatus =
      status === 'Cancelled' ? (pay === 'cod' ? 'Failed' : 'Refunded') : status === 'Returned' ? 'Refunded' : pay === 'cod' ? (status === 'Delivered' ? 'Paid' : 'Pending') : r() < 0.02 ? 'Failed' : 'Paid';

    orders.push({
      id: 'TG' + String(26100000 + 1000 + i * 7),
      createdAt: iso(placed),
      customerId: cust.id,
      name: cust.name,
      phone: cust.phone,
      email: cust.email,
      company: cust.company,
      gstin: cust.gstin,
      address: cust.address,
      items,
      subtotal,
      shipping,
      discount,
      coupon,
      gst: Math.round((total * 18) / 118),
      total,
      pay,
      payStatus,
      status,
      timeline,
      courier,
      awb: shipped ? (courier.startsWith('Own') ? 'TGK' : '') + String(between(10000000, 99999999)) + String(between(1000, 9999)) : '',
      notes: '',
      source: pick(['Website', 'Website', 'Website', 'Website', 'WhatsApp', 'Phone']),
    });
  }
  orders.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  /* ---------- bulk enquiries (WhatsApp + Bulk page) ---------- */
  const enquiries = Array.from({ length: 28 }, (_, i) => {
    const day = Math.floor(Math.pow(r(), 1.6) * 45);
    const c = customers[(i * 5) % customers.length];
    const items = Array.from({ length: between(1, 4) }, () => {
      const p = pick(popular);
      return { id: p.id, option: p.option ? pick(p.option.values) : null, qty: pick([50, 100, 120, 200, 250, 500, 1000]) };
    }).filter((it, k, arr) => arr.findIndex((x) => x.id === it.id) === k);
    const status = day < 2 ? pick(['New', 'New', 'Contacted']) : day < 8 ? pick(['Contacted', 'Quoted', 'Quoted', 'New']) : pick(['Quoted', 'Won', 'Won', 'Lost']);
    const value = items.reduce((s, it) => s + optionPrice(byId[it.id], it.option) * it.qty * 0.85, 0);
    return {
      id: 'BQ-' + (1240 + i),
      createdAt: iso(ago(day, between(0, 10))),
      name: c.name,
      company: c.company || pick(COMPANIES),
      phone: c.phone,
      email: c.email,
      city: c.address.city,
      source: pick(['WhatsApp', 'WhatsApp', 'WhatsApp', 'Bulk form', 'Phone', 'Email']),
      items,
      status,
      quote: ['Quoted', 'Won', 'Lost'].includes(status) ? Math.round(value / 10) * 10 : 0,
      estValue: Math.round(value),
      notes: status === 'Lost' ? 'Went with local vendor on price.' : status === 'Won' ? 'PO received, delivery in 2 lots.' : '',
      followUp: ['Contacted', 'Quoted'].includes(status) ? iso(ago(-between(0, 4))) : null,
      history: [{ at: iso(ago(day)), text: `Enquiry received via ${'WhatsApp'}` }],
    };
  });

  /* ---------- reviews ---------- */
  const REVIEW_TEXTS = [
    [5, 'Switched our whole campus to these. Floors look better and refills last nearly twice as long.'],
    [5, 'Colour-coded mops made zone hygiene audits so much easier. Delivery was on time too.'],
    [4, 'Genuinely lint-free. Bulk pricing for 100+ pieces was very fair and the GST invoice came instantly.'],
    [5, 'Sturdy, no streaks, and the rod doesn’t wobble. Will order mops next.'],
    [4, 'Survives our shop floor. We restock monthly through the bulk quote — painless.'],
    [3, 'Good quality but the handle thread was a bit tight. Support replaced it quickly.'],
    [2, 'Packaging was damaged on arrival, product okay.'],
    [5, 'Best value microfiber we have tried for the hotel. Staff love it.'],
    [4, 'Does the job well. Would like a longer rod option.'],
    [1, 'Received the wrong size. Return was processed though.'],
  ];
  const reviews = Array.from({ length: 34 }, (_, i) => {
    const [rating, text] = REVIEW_TEXTS[i % REVIEW_TEXTS.length];
    const p = pick(popular);
    const c = customers[(i * 3) % customers.length];
    const day = between(0, 60);
    return {
      id: 'rv' + (500 + i),
      productId: p.id,
      name: c.name,
      role: c.company ? `${c.company}` : `${c.address.city}`,
      rating,
      text,
      status: day < 4 ? 'Pending' : rating <= 1 && i % 2 ? 'Rejected' : 'Approved',
      featured: rating === 5 && i % 3 === 0,
      verified: r() < 0.8,
      createdAt: iso(ago(day, between(0, 20))),
      reply: '',
    };
  });

  /* ---------- coupons ---------- */
  const coupons = [
    { id: 'cp1', code: 'FIRST10', type: 'percent', value: 10, minOrder: 499, maxDiscount: 500, limit: 1000, used: 214, perCustomer: 1, expires: iso(ago(-60)), active: true, description: 'New customers — 10% off first order' },
    { id: 'cp2', code: 'BULK500', type: 'flat', value: 500, minOrder: 5000, maxDiscount: 0, limit: 300, used: 87, perCustomer: 3, expires: iso(ago(-25)), active: true, description: '₹500 off bulk orders above ₹5,000' },
    { id: 'cp3', code: 'HOSPITAL15', type: 'percent', value: 5, minOrder: 10000, maxDiscount: 3000, limit: 0, used: 41, perCustomer: 0, expires: iso(ago(-120)), active: true, description: 'Extra 5% for hospitals (on top of bulk tiers)' },
    { id: 'cp4', code: 'PUJA2026', type: 'percent', value: 12, minOrder: 999, maxDiscount: 800, limit: 500, used: 500, perCustomer: 1, expires: iso(ago(30)), active: false, description: 'Festive sale — expired' },
    { id: 'cp5', code: 'FREESHIP', type: 'shipping', value: 0, minOrder: 999, maxDiscount: 0, limit: 0, used: 128, perCustomer: 0, expires: iso(ago(-14)), active: true, description: 'Free delivery above ₹999' },
  ];

  /* ---------- inventory log ---------- */
  const inventoryLog = Array.from({ length: 22 }, (_, i) => {
    const p = pick(active);
    const inbound = i % 3 !== 0;
    return {
      id: 'iv' + (900 + i),
      productId: p.id,
      delta: inbound ? pick([50, 100, 200, 250]) : -pick([2, 5, 10]),
      reason: inbound ? pick(['Purchase received', 'Restock from factory', 'Purchase received']) : pick(['Damaged in warehouse', 'Stock count correction', 'Sample to client']),
      at: iso(ago(between(0, 30), between(0, 12))),
      by: 'Admin',
    };
  }).sort((a, b) => (a.at < b.at ? 1 : -1));

  /* ---------- storefront content (mirrors client/src/data/site.js) ---------- */
  const storefront = {
    announcements: [
      { id: 'a1', text: 'Free delivery on orders above ₹1,999', active: true },
      { id: 'a2', text: 'Bulk pricing — save up to 15% on 100+ units', active: true },
      { id: 'a3', text: 'GST invoice on every order', active: true },
      { id: 'a4', text: 'Same-day dispatch in Kolkata before 2 PM', active: true },
    ],
    heroSlides: [
      { id: 'pro', eyebrow: 'Facility-grade supplies', title: 'Cleaner Sites', script: 'Smarter Tools', body: 'The same wipers, mops and dusters our own housekeeping teams use every day — now delivered to your site.', tags: ['Wipers', 'Mops', 'Dusters', 'Trolleys'], ctaLabel: 'Shop Now', ctaLink: '/shop', image: '/images/floor_mopping.png', active: true },
      { id: 'bulk', eyebrow: 'For offices & hospitals', title: 'Buy in Bulk', script: 'Save up to 15%', body: 'Tiered pricing that drops automatically as your quantity goes up. GST invoice included.', tags: ['12+ · 5% off', '50+ · 10% off', '100+ · 15% off'], ctaLabel: 'Get a Bulk Quote', ctaLink: '/bulk', image: '/images/hospital_interior.png', active: true },
      { id: 'kits', eyebrow: 'New · Ready-made kits', title: 'One Box', script: 'Whole Site Sorted', body: 'Curated housekeeping kits for offices, hospitals and washrooms — pre-packed and priced to save.', tags: ['Office', 'Hospital', 'Washroom'], ctaLabel: 'Explore Kits', ctaLink: '/#kits', image: '/images/glass_cleaning.png', active: true },
    ],
    industries: [
      { id: 'hospitals', name: 'Hospitals', script: 'Sterile', image: '/images/hospital-sanitize.jpg', cats: ['wipers', 'wet-mops', 'housekeeping'] },
      { id: 'offices', name: 'Corporate Offices', script: 'Polished', image: '/images/corporate_office.png', cats: ['dry-mops', 'dusters'] },
      { id: 'hotels', name: 'Hotels & Hospitality', script: 'Guest-ready', image: '/images/hotel_bed_making.png', cats: ['dusters', 'housekeeping'] },
      { id: 'factories', name: 'Factories & Warehouses', script: 'Heavy-duty', image: '/images/factory_production.png', cats: ['wipers', 'dry-mops', 'rods'] },
      { id: 'retail', name: 'Retail & Malls', script: 'Spotless', image: '/images/retail_shop.png', cats: ['dry-mops', 'housekeeping'] },
      { id: 'homes', name: 'Homes', script: 'Everyday', image: '/images/hc-mopping.jpg', cats: ['wet-mops', 'brushes', 'dusters'] },
    ],
    stats: [
      { id: 's1', value: '90+', label: 'Pro-grade products' },
      { id: 's2', value: '500+', label: 'Sites we service' },
      { id: 's3', value: '1L+', label: 'Units shipped' },
      { id: 's4', value: '4.7★', label: 'Average rating' },
    ],
  };

  const settings = {
    store: { name: 'Toopshine', tagline: 'Ultimate Cleaning & Safety Supplies', phone: '+91 89185 86473', whatsapp: '918918586473', email: 'contact@toopshine.com', address: 'Sector V, Salt Lake, Kolkata 700091, West Bengal', gstin: '19AAKCT1234F1Z5', legalName: 'TeamGenix Facility Services Pvt. Ltd.', catalogue: '/Teamgenix_Product_Catalogue.pdf' },
    shipping: { freeAbove: 1999, flatRate: 99, codEnabled: true, codLimit: 10000, codFee: 0, sameDayCutoff: '14:00', sameDayCities: ['Kolkata', 'Howrah', 'New Town', 'Salt Lake'], dispatchDays: 2 },
    tax: { inclusive: true, defaultGst: 18, invoicePrefix: 'TG/26-27/', showHsn: true },
    tiers: BULK_TIERS.map((t) => ({ ...t })),
    payments: { upi: true, card: true, net: true, cod: true, gateway: 'Razorpay', mode: 'Test' },
    notifications: { newOrder: true, lowStock: true, newEnquiry: true, newReview: true, dailySummary: false, email: 'orders@toopshine.com', whatsappAlerts: true },
  };

  const activity = [
    { id: 'ac1', at: iso(ago(0, 1)), type: 'order', text: `New order ${orders[0].id} from ${orders[0].name}` },
    { id: 'ac2', at: iso(ago(0, 3)), type: 'enquiry', text: `Bulk enquiry ${enquiries[0]?.id} via WhatsApp` },
    { id: 'ac3', at: iso(ago(0, 5)), type: 'stock', text: 'Stock received: +200 × Folding Microfiber Dry Mop Set' },
    { id: 'ac4', at: iso(ago(1, 2)), type: 'product', text: 'Price updated on 21" Floor Wiper Set' },
    { id: 'ac5', at: iso(ago(1, 6)), type: 'review', text: 'Review approved on Microfiber Duster' },
    { id: 'ac6', at: iso(ago(2, 1)), type: 'coupon', text: 'Coupon FREESHIP created' },
  ];

  return {
    products,
    categories: CATEGORIES.map((c) => ({ ...c })),
    kits: KITS.map((k) => ({ ...k, items: k.items.map(([id, qty]) => ({ id, qty })) })),
    customers,
    orders,
    enquiries,
    reviews,
    coupons,
    inventoryLog,
    storefront,
    settings,
    activity,
  };
}
