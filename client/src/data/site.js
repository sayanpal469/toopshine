export const SITE = {
  name: 'Toopshine',
  tagline: 'Ultimate Cleaning & Safety Supplies',
  phone: '+91 89185 86473',
  phoneLink: 'tel:+918918586473',
  whatsapp: '918918586473',
  email: 'contact@toopshine.com',
  freeShippingAbove: 1999,
  catalogue: '/Teamgenix_Product_Catalogue.pdf',
};

export const waLink = (text) => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;

export const ANNOUNCEMENTS = [
  `Free delivery on orders above ₹${SITE.freeShippingAbove.toLocaleString('en-IN')}`,
  'Bulk pricing — save up to 15% on 100+ units',
  'GST invoice on every order',
  'Same-day dispatch in Kolkata before 2 PM',
];

export const HERO_SLIDES = [
  {
    id: 'pro',
    eyebrow: 'Facility-grade supplies',
    title: 'Cleaner Sites',
    script: 'Smarter Tools',
    body: 'The same wipers, mops and dusters our own housekeeping teams use every day — now delivered to your site.',
    tags: ['Wipers', 'Mops', 'Dusters', 'Trolleys'],
    cta: { label: 'Shop Now', to: '/shop' },
    image: '/images/floor_mopping.png',
    position: 'center 40%',
  },
  {
    id: 'bulk',
    eyebrow: 'For offices & hospitals',
    title: 'Buy in Bulk',
    script: 'Save up to 15%',
    body: 'Tiered pricing that drops automatically as your quantity goes up. GST invoice included.',
    tags: ['12+ · 5% off', '50+ · 10% off', '100+ · 15% off'],
    cta: { label: 'Get a Bulk Quote', to: '/bulk' },
    image: '/images/hospital_interior.png',
    position: 'center 45%',
  },
  {
    id: 'kits',
    eyebrow: 'New · Ready-made kits',
    title: 'One Box',
    script: 'Whole Site Sorted',
    body: 'Curated housekeeping kits for offices, hospitals and washrooms — pre-packed and priced to save.',
    tags: ['Office', 'Hospital', 'Washroom'],
    cta: { label: 'Explore Kits', to: '/#kits' },
    image: '/images/glass_cleaning.png',
    position: 'center 30%',
  },
];

export const INDUSTRIES = [
  { id: 'hospitals', name: 'Hospitals', script: 'Sterile', image: '/images/hospital-sanitize.jpg', cats: ['wipers', 'wet-mops', 'housekeeping'] },
  { id: 'offices', name: 'Corporate Offices', script: 'Polished', image: '/images/corporate_office.png', cats: ['dry-mops', 'dusters'] },
  { id: 'hotels', name: 'Hotels & Hospitality', script: 'Guest-ready', image: '/images/hotel_bed_making.png', cats: ['dusters', 'housekeeping'] },
  { id: 'factories', name: 'Factories & Warehouses', script: 'Heavy-duty', image: '/images/factory_production.png', cats: ['wipers', 'dry-mops', 'rods'] },
  { id: 'retail', name: 'Retail & Malls', script: 'Spotless', image: '/images/retail_shop.png', cats: ['dry-mops', 'housekeeping'] },
  { id: 'homes', name: 'Homes', script: 'Everyday', image: '/images/hc-mopping.jpg', cats: ['wet-mops', 'brushes', 'dusters'] },
];

export const REVIEWS = [
  { name: 'Ritwik Sen', role: 'Admin Head, IT Park · Salt Lake', rating: 5, text: 'Switched our whole campus to Toopshine microfiber dry mops. Floors look better and refills last nearly twice as long.', product: 'tg-023' },
  { name: 'Dr. Ananya Ghosh', role: 'Facility Lead, Multi-speciality Hospital', rating: 5, text: 'The colour-coded wet mops and the 40 L trolley made zone hygiene audits so much easier. Delivery was on time too.', product: 'tg-065' },
  { name: 'Imran Qureshi', role: 'Housekeeping Manager, 4★ Hotel', rating: 4.5, text: 'Microfiber dusters are genuinely lint-free. Bulk pricing for 100+ pieces was very fair and the GST invoice came instantly.', product: 'tg-085' },
  { name: 'Priya Agarwal', role: 'Homeowner, Kolkata', rating: 5, text: 'Ordered one 21" wiper set for home — sturdy, no streaks, and the rod doesn’t wobble. Will order mops next.', product: 'tg-003' },
  { name: 'Sanjay Mondal', role: 'Plant Supervisor, FMCG Unit', rating: 4.5, text: 'Heavy 24" metal wipers survive our shop floor. We restock monthly through the bulk quote — painless.', product: 'tg-009' },
];

export const STATS = [
  { value: '90+', label: 'Pro-grade products' },
  { value: '500+', label: 'Sites we service' },
  { value: '1L+', label: 'Units shipped' },
  { value: '4.7★', label: 'Average rating' },
];

export const TRUST = [
  { icon: 'Truck', title: 'Fast Dispatch', text: 'Same-day in Kolkata' },
  { icon: 'ReceiptText', title: 'GST Invoice', text: 'Claim input credit' },
  { icon: 'BadgePercent', title: 'Bulk Pricing', text: 'Up to 15% off' },
  { icon: 'Headphones', title: 'Expert Support', text: 'Mon–Sat, 9–7' },
];

export const NAV = [
  { label: 'Home', to: '/' },
  { label: 'Shop', to: '/shop', mega: true },
  { label: 'Bestsellers', to: '/shop?sort=popular&tag=BESTSELLER' },
  { label: 'Bulk Orders', to: '/bulk' },
  { label: 'Kits', to: '/#kits' },
];
