import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { BadgePercent, Check, ChevronDown, MapPin, PackageCheck, RotateCcw, ShieldCheck, ShoppingBag, Truck, Zap } from 'lucide-react';
import { Badge, Button, Crumbs, EASE, Price, QtyStepper, SectionHead, Social, Stars } from '../components/ui';
import { HeartButton, ProductImage, ProductRail } from '../components/product';
import { BULK_TIERS, PRODUCTS, categoryById, optionPrice, productById, related, tierFor } from '../data/catalog';
import { SITE } from '../data/site';
import { toast, useCart, useUI } from '../store';
import { inr } from '../utils/format';
import NotFound from './NotFound';

const LIFESTYLE = {
  wipers: '/images/machine_scrubbing.png',
  'dry-mops': '/images/manual_sweeping.png',
  'wet-mops': '/images/floor_mopping.png',
  housekeeping: '/images/janitor.jpg',
  brushes: '/images/hc-sanitize.jpg',
  dusters: '/images/furniture_cleaning.png',
  rods: '/images/worker_cleaning.png',
};

function Accordion({ title, children, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-sand-200">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between py-4 text-left text-[14px] font-bold text-ink-900">
        {title}
        <ChevronDown className={clsx('size-4 transition-transform duration-300', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
            <div className="pb-5 text-[13.5px] leading-relaxed text-ink-700">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Gallery({ product }) {
  const shots = [
    { src: product.image, alt: product.name, product: true },
    { src: LIFESTYLE[product.category], alt: `${product.name} in use` },
  ];
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(null);
  useEffect(() => setI(0), [product.id]);
  const s = shots[i];

  return (
    <div className="flex flex-col-reverse gap-3 lg:flex-row lg:gap-4">
      <div className="flex gap-2.5 lg:flex-col">
        {shots.map((x, k) => (
          <button
            key={x.src}
            type="button"
            onClick={() => setI(k)}
            aria-label={`View image ${k + 1}`}
            className={clsx('relative size-16 overflow-hidden rounded-md bg-tile ring-offset-2 ring-offset-cream-50 transition lg:size-20', i === k ? 'ring-2 ring-brand-900' : 'opacity-70 hover:opacity-100')}
          >
            <img src={x.src} alt="" className="size-full object-cover" />
          </button>
        ))}
      </div>
      <div
        className="relative aspect-square flex-1 overflow-hidden rounded-lg bg-tile lg:aspect-[5/6]"
        onMouseMove={(e) => {
          if (!s.product) return;
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => setZoom(null)}
      >
        {s.product && (
          <img src={s.src} alt="" aria-hidden="true" className="absolute inset-0 size-full scale-125 object-cover opacity-60 blur-3xl saturate-[1.2]" />
        )}
        <AnimatePresence mode="wait">
          <motion.img
            key={s.src}
            src={s.src}
            alt={s.alt}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={clsx('relative size-full transition-transform duration-200', s.product ? 'object-contain p-[6%] drop-shadow-[0_10px_24px_rgba(17,19,23,0.22)]' : 'object-cover')}
            style={zoom ? { transform: 'scale(1.9)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          />
        </AnimatePresence>
        <div className="absolute left-3 top-3 flex gap-1.5">
          {product.badges.map((b) => <Badge key={b} tone={b === 'NEW' ? 'leaf' : 'brand'}>{b}</Badge>)}
        </div>
        <HeartButton id={product.id} size="lg" className="absolute right-3 top-3" />
      </div>
    </div>
  );
}

function PincodeCheck() {
  const [pin, setPin] = useState('');
  const [res, setRes] = useState(null);
  return (
    <div className="rounded-md border border-sand-200 bg-white p-4">
      <p className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-ink-900"><MapPin className="size-4" /> Check delivery</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^\d{6}$/.test(pin)) return setRes({ ok: false, msg: 'Enter a valid 6-digit pincode' });
          const local = pin.startsWith('7');
          setRes({ ok: true, msg: local ? 'Delivery by tomorrow · Same-day dispatch' : 'Delivery in 3–5 working days' });
        }}
        className="flex gap-2"
      >
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          placeholder="Enter pincode"
          aria-label="Pincode"
          className="h-10 min-w-0 flex-1 rounded-sm border border-sand-300 px-3 text-[13px] outline-none focus:border-brand-500"
        />
        <button type="submit" className="h-10 rounded-sm px-4 text-[13px] font-bold text-brand-700 hover:bg-brand-50">Check</button>
      </form>
      {res && <p className={clsx('mt-2 text-[12.5px] font-semibold', res.ok ? 'text-success' : 'text-danger')}>{res.msg}</p>}
    </div>
  );
}

export default function Product() {
  const { id } = useParams();
  const product = productById[id];
  const navigate = useNavigate();
  const add = useCart((s) => s.add);
  const openCart = useUI((s) => s.openCart);
  const [option, setOption] = useState(product?.option?.values[0] ?? null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setOption(product?.option?.values[0] ?? null);
    setQty(1);
  }, [product]);

  const rel = useMemo(() => (product ? related(product) : []), [product]);
  const alsoBought = useMemo(() => (product ? PRODUCTS.filter((p) => p.category !== product.category && p.badges.includes('BESTSELLER')).slice(0, 8) : []), [product]);

  if (!product) return <NotFound />;

  const cat = categoryById[product.category];
  const base = optionPrice(product, option);
  const tier = tierFor(qty);
  const unit = Math.round(base.price * (1 - tier.off / 100));
  const nextTier = BULK_TIERS.find((t) => t.min > qty);

  const openBulk = useUI.getState().openBulk;

  const addToCart = (buyNow) => {
    add(product.id, qty, option);
    if (buyNow) return navigate('/checkout');
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
    toast(`${qty} × ${product.name} added`, { action: { label: 'View cart', onClick: openCart } });
  };

  return (
    <div className="pb-28 lg:pb-16">
      <div className="wrap pt-4 lg:pt-6">
        <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Shop', to: '/shop' }, { label: cat.short, to: `/shop?cat=${cat.id}` }, { label: product.name }]} />
      </div>

      <section className="wrap grid gap-8 pt-4 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pt-6">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Gallery product={product} />
        </div>

        <div>
          <p className="eyebrow text-brand-700">{cat.name}</p>
          <h1 className="mt-2 text-[24px] font-semibold leading-tight lg:text-[34px]">{product.name}</h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-500">
            <span className="flex items-center gap-1.5">
              <Stars value={product.rating} />
              <b className="text-ink-900">{product.rating}</b> ({product.reviews} reviews)
            </span>
            <span className="text-ink-300">|</span>
            <span>SKU <b className="text-ink-900">{product.code}</b></span>
          </div>

          <div className="mt-5 flex items-end gap-3">
            <Price price={unit} mrp={base.mrp} size="lg" />
          </div>
          <p className="mt-1 text-[12px] text-ink-500">per {product.unit} · inclusive of all taxes · GST invoice available</p>

          <p className="mt-5 text-[14.5px] leading-relaxed text-ink-700">{product.desc}.</p>

          {product.option && (
            <div className="mt-6">
              <p className="mb-2.5 text-[13px] font-bold text-ink-900">
                {product.option.label}: <span className="font-semibold text-ink-500">{option}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {product.option.values.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setOption(v)}
                    className={clsx('h-11 min-w-14 rounded-md px-4 text-[13px] font-bold transition', option === v ? 'bg-brand-900 text-cream-50' : 'border border-sand-300 bg-white text-ink-900 hover:border-ink-900')}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bulk pricing */}
          <div className="mt-6 overflow-hidden rounded-lg border border-sand-200 bg-white">
            <div className="flex items-center justify-between gap-2 bg-brand-50 px-4 py-3">
              <p className="flex items-center gap-2 text-[13px] font-bold text-brand-900"><BadgePercent className="size-4" /> Bulk pricing</p>
              {nextTier && (
                <p className="text-[11.5px] text-brand-800">
                  Add <b>{nextTier.min - qty}</b> more to save {nextTier.off}%
                </p>
              )}
            </div>
            <div className="grid grid-cols-4 divide-x divide-sand-200 text-center">
              {BULK_TIERS.map((t) => {
                const active = t.min === tier.min;
                return (
                  <button
                    key={t.min}
                    type="button"
                    onClick={() => setQty(Math.max(t.min, 1))}
                    className={clsx('relative px-1 py-3 transition', active ? 'bg-brand-900 text-cream-50' : 'hover:bg-cream-50')}
                  >
                    <p className={clsx('text-[11px] font-semibold', active ? 'text-cream-50/70' : 'text-ink-500')}>{t.label} units</p>
                    <p className="tabular mt-0.5 text-[14px] font-extrabold lg:text-[15px]">{inr(Math.round(base.price * (1 - t.off / 100)))}</p>
                    <p className={clsx('text-[10.5px] font-bold', active ? 'text-leaf-500' : 'text-leaf-700')}>{t.off ? `${t.off}% off` : 'Base'}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Qty + actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <QtyStepper value={qty} onChange={setQty} />
            <div className="flex gap-1.5">
              {[12, 50, 100].map((n) => (
                <button key={n} type="button" onClick={() => setQty(n)} className={clsx('h-9 rounded-full px-3 text-[12px] font-bold transition', qty === n ? 'bg-leaf-100 text-leaf-700' : 'border border-sand-300 bg-white text-ink-700 hover:border-ink-900')}>
                  {n}
                </button>
              ))}
            </div>
            <p className="tabular ml-auto text-[13px] text-ink-500">
              Total <b className="text-[16px] text-ink-900">{inr(unit * qty)}</b>
            </p>
          </div>

          <div className="mt-5 hidden gap-3 lg:flex">
            <button
              type="button"
              onClick={() => addToCart(false)}
              className={clsx('flex h-14 flex-1 items-center justify-center gap-2 rounded-md text-[15px] font-bold transition active:scale-[0.98]', added ? 'bg-success text-white' : 'bg-brand-900 text-cream-50 hover:bg-brand-800')}
            >
              {added ? <><Check className="size-5" /> Added to cart</> : <><ShoppingBag className="size-5" /> Add to Cart</>}
            </button>
            <Button variant="secondary" size="lg" className="h-14 flex-1" onClick={() => addToCart(true)}>
              <Zap className="size-4" /> Buy Now
            </Button>
          </div>
          <button
            type="button"
            onClick={() => openBulk([{ id: product.id, option, qty }])}
            className="mt-3 flex w-full items-center gap-3.5 rounded-lg border border-[#25D366]/40 bg-[#25D366]/10 p-3.5 text-left transition hover:bg-[#25D366]/20"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#25D366] text-white">
              <Social.WhatsApp className="size-6" />
            </span>
            <span className="flex-1 leading-tight">
              <span className="block text-[14px] font-bold text-ink-900">Buying in bulk? Enquire on WhatsApp</span>
              <span className="text-[12px] text-ink-500">Pick quantity (50 – 1000+) · get the best price in 2 hrs</span>
            </span>
            <span className="hidden rounded-full bg-[#25D366] px-3 py-1.5 text-[12px] font-bold text-white sm:block">Enquire</span>
          </button>

          <div className="mt-6 grid grid-cols-3 gap-2 text-center">
            {[
              { i: Truck, t: product.stock > 0 ? 'In stock · ships fast' : 'Made to order' },
              { i: RotateCcw, t: '7-day replacement' },
              { i: ShieldCheck, t: 'Quality checked' },
            ].map(({ i: I, t }) => (
              <div key={t} className="flex flex-col items-center gap-1.5 rounded-md bg-cream-100 px-2 py-3 text-[11.5px] font-semibold leading-tight text-ink-700">
                <I className="size-5 text-brand-700" strokeWidth={1.8} /> {t}
              </div>
            ))}
          </div>

          <div className="mt-6"><PincodeCheck /></div>

          <div className="mt-6 border-t border-sand-200">
            <Accordion title="Highlights" defaultOpen>
              <ul className="space-y-2">
                {product.features.map((x) => (
                  <li key={x} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-leaf-700" /> {x}</li>
                ))}
              </ul>
            </Accordion>
            <Accordion title="Specifications">
              <dl className="grid grid-cols-[120px_1fr] gap-y-2.5">
                <dt className="text-ink-500">SKU</dt><dd className="font-semibold text-ink-900">{product.code}</dd>
                <dt className="text-ink-500">Category</dt><dd className="font-semibold text-ink-900">{cat.name}</dd>
                <dt className="text-ink-500">Details</dt><dd className="font-semibold text-ink-900">{product.desc}</dd>
                {product.option && (<><dt className="text-ink-500">{product.option.label}s</dt><dd className="font-semibold text-ink-900">{product.option.values.join(' · ')}</dd></>)}
                <dt className="text-ink-500">Sold per</dt><dd className="font-semibold capitalize text-ink-900">{product.unit}</dd>
                <dt className="text-ink-500">Ideal for</dt><dd className="font-semibold text-ink-900">{product.idealFor.join(', ')}</dd>
              </dl>
            </Accordion>
            <Accordion title="Delivery & returns">
              <p>Same-day dispatch in Kolkata on orders before 2 PM; 3–5 working days elsewhere in India. Free delivery above {inr(SITE.freeShippingAbove)}.</p>
              <p className="mt-2">Damaged or defective items are replaced free within 7 days of delivery — just share a photo with our support team.</p>
            </Accordion>
          </div>
        </div>
      </section>

      <section className="wrap pt-14 lg:pt-24">
        <SectionHead eyebrow="Same category" title="You may also need" link={`/shop?cat=${cat.id}`} />
        <ProductRail products={rel} />
      </section>
      <section className="wrap pt-14 lg:pt-20">
        <SectionHead eyebrow="Complete the setup" title="Frequently bought together" link="/shop" />
        <ProductRail products={alsoBought} />
      </section>

      {/* Sticky mobile bar */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-sand-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2 px-3 py-3">
          <div className="tabular min-w-0 leading-tight">
            <p className="text-[18px] font-extrabold text-ink-900">{inr(unit * qty)}</p>
            <p className="text-[11px] text-ink-500">{qty} × {inr(unit)}{tier.off > 0 && <span className="font-bold text-leaf-700"> · −{tier.off}%</span>}</p>
          </div>
          <button type="button" aria-label="Bulk enquiry on WhatsApp" onClick={() => openBulk([{ id: product.id, option, qty }])} className="ml-auto grid size-12 shrink-0 place-items-center rounded-md bg-[#25D366] text-white"><Social.WhatsApp className="size-6" /></button>
          <button type="button" onClick={() => addToCart(true)} className="h-12 rounded-md border-[1.5px] border-ink-900 px-3 text-[13px] font-bold text-ink-900">Buy Now</button>
          <button
            type="button"
            onClick={() => addToCart(false)}
            className={clsx('flex h-12 items-center gap-1.5 rounded-md px-3 text-[13px] font-bold', added ? 'bg-success text-white' : 'bg-brand-900 text-cream-50')}
          >
            {added ? <Check className="size-4" /> : <PackageCheck className="size-4" />} {added ? 'Added' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  );
}
