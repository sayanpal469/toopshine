import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { ArrowRight, BadgePercent, Check, ChevronLeft, ChevronRight, Download, Package, Quote, ReceiptText, ShieldCheck, Truck } from 'lucide-react';
import HeroSlider from '../components/home/HeroSlider';
import { Button, EASE, Reveal, SectionHead, Stars } from '../components/ui';
import { ProductCard, ProductImage, ProductRail } from '../components/product';
import { CATEGORIES, KITS, PRODUCTS, bestsellers, kitTotals, newArrivals, productById } from '../data/catalog';
import { INDUSTRIES, REVIEWS, SITE, STATS } from '../data/site';
import { toast, useCart, useUI } from '../store';
import { inr } from '../utils/format';

/* ---------- Category circles ---------- */
function CategoryCircles() {
  return (
    <section className="wrap pt-8 lg:pt-14">
      <div className="no-scrollbar -mx-3 flex gap-4 overflow-x-auto px-3 sm:justify-between lg:mx-0 lg:gap-6 lg:px-0">
        {CATEGORIES.map((c, i) => (
          <Reveal key={c.id} delay={i * 0.04} className="shrink-0">
            <Link to={`/shop?cat=${c.id}`} className="group flex w-[76px] flex-col items-center text-center sm:w-[92px] lg:w-[128px]">
              <span className="relative grid size-[76px] place-items-center overflow-hidden rounded-full transition-transform duration-300 group-hover:-translate-y-1 sm:size-[88px] lg:size-[120px]" style={{ background: c.tint }}>
                <img src={c.image} alt="" className="size-full scale-[1.15] object-cover transition-transform duration-500 group-hover:scale-125" />
              </span>
              <span className="mt-2.5 text-[12px] font-semibold leading-tight text-ink-900 lg:text-[13px]">{c.short}</span>
            </Link>
          </Reveal>
        ))}
        <Reveal delay={0.3} className="shrink-0">
          <Link to="/shop" className="group flex w-[76px] flex-col items-center text-center sm:w-[92px] lg:w-[128px]">
            <span className="grid size-[76px] place-items-center rounded-full border-2 border-dashed border-sand-300 text-ink-700 transition group-hover:border-brand-900 group-hover:text-brand-900 sm:size-[88px] lg:size-[120px]">
              <ArrowRight className="size-6" />
            </span>
            <span className="mt-2.5 text-[12px] font-semibold text-ink-900 lg:text-[13px]">View All</span>
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- Promo split cards ---------- */
const PROMOS = [
  {
    eyebrow: 'Bestsellers',
    title: 'Microfiber\nDry Mops',
    body: 'Trap fine dust in one sweep. Washable, reusable, built for daily use.',
    cta: 'Shop Dry Mops',
    to: '/shop?cat=dry-mops',
    image: '/images/high_dusting.png',
  },
  {
    eyebrow: 'Washroom care',
    title: 'Brushes &\nHygiene Tools',
    body: 'Toilet brushes, tile scrubbers, urinal mats & gloves.',
    cta: 'Shop Now',
    to: '/shop?cat=brushes',
    image: '/images/hc-sanitize.jpg',
  },
];

function PromoCards() {
  return (
    <section className="wrap grid gap-4 pt-10 md:grid-cols-2 lg:gap-6 lg:pt-16">
      {PROMOS.map((p, i) => (
        <Reveal key={p.title} delay={i * 0.08}>
          <Link to={p.to} className="group grid h-full grid-cols-[46%_1fr] overflow-hidden rounded-lg bg-cream-100 shadow-card">
            <div className="relative min-h-[220px] overflow-hidden lg:min-h-[280px]">
              <img src={p.image} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
            </div>
            <div className="flex flex-col justify-center p-5 lg:p-9">
              <p className="eyebrow mb-2.5 text-ink-500">{p.eyebrow}</p>
              <h3 className="whitespace-pre-line text-[21px] font-medium leading-[1.1] lg:text-[30px]">{p.title}</h3>
              <p className="mt-2.5 text-[12.5px] text-ink-500 lg:text-[14px]">{p.body}</p>
              <span className="mt-4 inline-flex h-10 w-fit items-center gap-2 rounded-md bg-brand-900 px-4 text-[12px] font-bold text-cream-50 transition group-hover:bg-brand-800 lg:mt-6 lg:h-11 lg:px-5 lg:text-[13px]">
                {p.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-[3px]" />
              </span>
            </div>
          </Link>
        </Reveal>
      ))}
    </section>
  );
}

/* ---------- Bulk offer strip ---------- */
function OfferStrip() {
  const items = [
    { icon: BadgePercent, t: 'Buy 12+ · Get 5% off' },
    { icon: BadgePercent, t: 'Buy 50+ · Get 10% off' },
    { icon: BadgePercent, t: 'Buy 100+ · Get 15% off' },
    { icon: Truck, t: `Free delivery above ${inr(SITE.freeShippingAbove)}` },
    { icon: ReceiptText, t: 'GST invoice on every order' },
  ];
  const row = [...items, ...items];
  return (
    <section className="mt-12 overflow-hidden border-y border-sand-200 bg-cream-100 py-4 lg:mt-20">
      <div className="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
        {row.map((x, i) => (
          <span key={i} className="flex shrink-0 items-center gap-2 rounded-full border border-sand-300 bg-white px-4 py-2 text-[12.5px] font-bold text-ink-900 lg:text-[13.5px]">
            <x.icon className="size-4 text-leaf-700" /> {x.t}
          </span>
        ))}
      </div>
    </section>
  );
}

/* ---------- New arrivals with tabs ---------- */
function NewArrivals() {
  const tabs = [{ id: 'all', short: 'All' }, ...CATEGORIES.slice(0, 6)];
  const [tab, setTab] = useState('all');
  const list = useMemo(() => {
    const base = tab === 'all' ? [...newArrivals(), ...PRODUCTS.filter((p) => !p.badges.includes('NEW')).slice(-10)] : PRODUCTS.filter((p) => p.category === tab).reverse();
    return base.slice(0, 8);
  }, [tab]);
  return (
    <section className="wrap pt-14 lg:pt-24">
      <SectionHead eyebrow="Fresh in stock" title="New arrivals," script="every week" link="/shop?sort=new" />
      <div className="no-scrollbar -mx-3 mb-6 flex gap-2 overflow-x-auto px-3 lg:mx-0 lg:px-0">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={clsx(
              'relative shrink-0 rounded-full px-4 py-2 text-[13px] font-bold transition-colors',
              tab === t.id ? 'text-cream-50' : 'border border-sand-300 bg-white text-ink-700 hover:border-ink-900',
            )}
          >
            {tab === t.id && <motion.span layoutId="na-tab" className="absolute inset-0 rounded-full bg-brand-900" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
            <span className="relative">{t.short}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10"
        >
          {list.map((p) => <ProductCard key={p.id} product={p} />)}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

/* ---------- Kits ---------- */
function KitCard({ kit }) {
  const add = useCart((s) => s.add);
  const openCart = useUI((s) => s.openCart);
  const [done, setDone] = useState(false);
  const t = kitTotals(kit);
  const addKit = () => {
    kit.items.forEach(([id, q]) => add(id, q));
    setDone(true);
    setTimeout(() => setDone(false), 1800);
    toast(`${kit.name} added — ${t.count} items`, { action: { label: 'View cart', onClick: openCart } });
  };
  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-lg bg-white shadow-card transition-shadow hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden">
        <img src={kit.image} alt="" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <span className="absolute left-3 top-3 rounded-full bg-ruby-500 px-3 py-1 text-[11px] font-extrabold tracking-wide text-white">SAVE {kit.off}%</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-[19px] font-semibold">{kit.name}</h3>
        <p className="mt-1 text-[13px] text-ink-500">{kit.tagline}</p>
        <ul className="mt-4 space-y-2">
          {kit.items.map(([id, q]) => {
            const p = productById[id];
            return (
              <li key={id} className="flex items-center gap-3 text-[12.5px]">
                <ProductImage product={p} className="size-9 shrink-0 rounded-sm" imgClassName="p-0.5" />
                <Link to={`/product/${id}`} className="line-clamp-1 flex-1 text-ink-700 hover:text-ink-900">{p.name}</Link>
                <span className="tabular font-bold text-ink-900">×{q}</span>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div className="tabular">
            <p className="text-[12px] text-ink-300 line-through">{inr(t.mrp)}</p>
            <p className="text-[22px] font-extrabold leading-none text-ink-900">{inr(t.price)}</p>
          </div>
          <button
            type="button"
            onClick={addKit}
            className={clsx('flex h-11 items-center gap-2 rounded-md px-5 text-[13px] font-bold transition active:scale-[0.98]', done ? 'bg-success text-white' : 'bg-brand-900 text-cream-50 hover:bg-brand-800')}
          >
            {done ? <><Check className="size-4" /> Added</> : <><Package className="size-4" /> Add Kit</>}
          </button>
        </div>
      </div>
    </div>
  );
}

function Kits() {
  return (
    <section id="kits" className="scroll-mt-24 pt-14 lg:pt-24">
      <div className="wrap">
        <SectionHead eyebrow="Ready-made kits" title="One box," script="whole site sorted" />
        <div className="no-scrollbar -mx-3 flex snap-x gap-4 overflow-x-auto px-3 md:mx-0 md:grid md:grid-cols-3 md:px-0 lg:gap-6">
          {KITS.map((k, i) => (
            <Reveal key={k.id} delay={i * 0.08} className="w-[82vw] max-w-[360px] shrink-0 snap-start md:w-auto md:max-w-none">
              <KitCard kit={k} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Shop by industry ---------- */
function Industries() {
  return (
    <section className="wrap pt-14 lg:pt-24">
      <SectionHead eyebrow="Shop by industry" title="Built for" script="your site" />
      <div className="no-scrollbar -mx-3 flex snap-x gap-3 overflow-x-auto px-3 lg:mx-0 lg:grid lg:grid-cols-6 lg:gap-5 lg:px-0">
        {INDUSTRIES.map((ind, i) => (
          <Reveal key={ind.id} delay={i * 0.05} className="w-[42vw] max-w-[220px] shrink-0 snap-start lg:w-auto lg:max-w-none">
            <Link to={`/shop?cat=${ind.cats[0]}`} className="group relative block aspect-[3/4.4] overflow-hidden rounded-lg">
              <img src={ind.image} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-950/90 via-brand-950/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-cream-50">
                <p className="font-script text-[30px] leading-none text-leaf-500 lg:text-[34px]">{ind.script}</p>
                <p className="mt-1 text-[13px] font-bold leading-tight lg:text-[14px]">{ind.name}</p>
                <span className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-cream-50/80 transition group-hover:text-cream-50">
                  Shop picks <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ---------- Brand band ---------- */
function BrandBand() {
  return (
    <section className="mt-14 lg:mt-24">
      <div className="wrap">
        <div className="relative overflow-hidden rounded-xl bg-brand-900 text-cream-50">
          <div className="grid lg:grid-cols-2">
            <div className="relative z-10 p-7 sm:p-10 lg:p-14">
              <p className="eyebrow text-leaf-500">Why TeamGenix</p>
              <h2 className="mt-3 text-[28px] font-semibold leading-[1.08] text-cream-50 lg:text-[44px]">
                Tested on our sites
                <span className="block font-script text-[1.25em] font-normal tracking-normal text-leaf-500">before yours.</span>
              </h2>
              <p className="mt-4 max-w-md text-[14px] text-cream-50/75 lg:text-[15px]">
                We run housekeeping across hospitals, offices and factories every day. Every tool in this store has earned its place
                with our own crews first — so you buy what actually works.
              </p>
              <ul className="mt-6 grid gap-2.5 text-[13.5px] sm:grid-cols-2">
                {['Virgin-grade materials', 'Colour-coded hygiene', 'Replacement on defects', 'Dedicated account manager'].map((x) => (
                  <li key={x} className="flex items-center gap-2"><ShieldCheck className="size-4 text-leaf-500" /> {x}</li>
                ))}
              </ul>
              <div className="mt-8 grid grid-cols-2 gap-6 border-t border-cream-50/15 pt-6 sm:grid-cols-4">
                {STATS.map((s) => (
                  <div key={s.label}>
                    <p className="tabular font-display text-[26px] font-semibold text-cream-50 lg:text-[30px]">{s.value}</p>
                    <p className="text-[11.5px] text-cream-50/60">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative min-h-[260px]">
              <img src="/images/hc-team.jpg" alt="TeamGenix housekeeping crew" className="absolute inset-0 size-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-b from-brand-900 via-transparent to-transparent lg:bg-gradient-to-r" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Reviews ---------- */
function Reviews() {
  const ref = useRef(null);
  const scroll = (d) => ref.current?.scrollBy({ left: d * 360, behavior: 'smooth' });
  return (
    <section className="wrap pt-14 lg:pt-24">
      <div className="mb-6 flex items-end justify-between gap-4 lg:mb-8">
        <div>
          <p className="eyebrow mb-2 text-brand-700">Loved by facility teams</p>
          <h2 className="text-[22px] font-semibold lg:text-[32px]">
            4.7<span className="text-ink-300">/5</span> from 2,400+ buyers
          </h2>
        </div>
        <div className="hidden gap-2 md:flex">
          {[-1, 1].map((d) => (
            <button key={d} type="button" onClick={() => scroll(d)} aria-label={d < 0 ? 'Previous reviews' : 'Next reviews'} className="grid size-10 place-items-center rounded-full border border-sand-300 bg-white hover:border-ink-900">
              {d < 0 ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
            </button>
          ))}
        </div>
      </div>
      <div ref={ref} className="no-scrollbar -mx-3 flex snap-x gap-4 overflow-x-auto px-3 lg:mx-0 lg:px-0">
        {REVIEWS.map((r) => {
          const p = productById[r.product];
          return (
            <figure key={r.name} className="flex w-[84vw] max-w-[360px] shrink-0 snap-start flex-col rounded-lg bg-white p-5 shadow-card lg:p-6">
              <div className="flex items-center justify-between">
                <Stars value={r.rating} />
                <Quote className="size-6 text-brand-100" fill="currentColor" />
              </div>
              <blockquote className="mt-3 flex-1 text-[14px] leading-relaxed text-ink-700">“{r.text}”</blockquote>
              <Link to={`/product/${p.id}`} className="mt-4 flex items-center gap-2.5 rounded-md bg-cream-50 p-2">
                <ProductImage product={p} className="size-10 shrink-0 rounded-sm" imgClassName="p-0.5" />
                <span className="line-clamp-1 text-[12px] font-semibold text-ink-700">{p.name}</span>
              </Link>
              <figcaption className="mt-4 flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-brand-900 text-[13px] font-bold text-cream-50">
                  {r.name.replace('Dr. ', '').split(' ').map((w) => w[0]).join('')}
                </span>
                <span className="leading-tight">
                  <span className="flex items-center gap-1.5 text-[13.5px] font-bold text-ink-900">
                    {r.name} <span className="rounded-full bg-leaf-100 px-1.5 py-0.5 text-[9.5px] font-bold text-leaf-700">VERIFIED</span>
                  </span>
                  <span className="text-[11.5px] text-ink-500">{r.role}</span>
                </span>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Trade club band ---------- */
function TradeBand() {
  const [v, setV] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <section className="mt-14 bg-brand-900 lg:mt-24">
      <div className="wrap grid items-center gap-8 py-12 lg:grid-cols-[1.1fr_1fr] lg:py-16">
        <div className="flex items-center gap-6">
          <img src="/images/janitor.jpg" alt="" className="hidden h-36 w-28 shrink-0 rounded-lg object-cover lg:block" />
          <div>
            <h2 className="text-[26px] font-semibold leading-tight text-cream-50 lg:text-[36px]">
              Join the <span className="font-script text-[1.2em] font-normal tracking-normal text-leaf-500">TeamGenix Trade</span> Club
            </h2>
            <p className="mt-2 max-w-md text-[13.5px] text-cream-50/70 lg:text-[15px]">
              Trade pricing, credit terms for verified businesses, restock reminders and early access to new products.
            </p>
          </div>
        </div>
        <div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (v.trim()) setSent(true);
            }}
            className="flex h-14 items-center rounded-full bg-white p-1.5 pl-5"
          >
            <input
              value={v}
              onChange={(e) => setV(e.target.value)}
              type="email"
              required
              placeholder="Enter your work email"
              aria-label="Work email"
              className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-ink-900 outline-none placeholder:text-ink-300"
            />
            <button type="submit" aria-label="Join" className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-900 text-cream-50 transition hover:bg-brand-800">
              {sent ? <Check className="size-5" /> : <ArrowRight className="size-5" />}
            </button>
          </form>
          <p className="mt-3 text-[12px] text-cream-50/60">{sent ? 'Thanks! Our team will reach out within one working day.' : 'No spam. Unsubscribe anytime.'}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button to="/bulk" variant="leaf" size="sm" pill arrow>Request bulk quote</Button>
            <Button href={SITE.catalogue} variant="outlineLight" size="sm" pill target="_blank">
              <Download className="size-4" /> Catalogue PDF
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <HeroSlider />
      <CategoryCircles />
      <PromoCards />
      <section className="wrap pt-12 lg:pt-20">
        <SectionHead eyebrow="Most ordered" title="Trending Now" link="/shop?sort=popular&tag=BESTSELLER" />
        <ProductRail products={bestsellers()} />
      </section>
      <OfferStrip />
      <NewArrivals />
      <Kits />
      <Industries />
      <BrandBand />
      <Reviews />
      <TradeBand />
    </>
  );
}
