import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { Check, ChevronLeft, ChevronRight, Heart, ShoppingBag } from 'lucide-react';
import { Badge, EASE, Price, RatingInline, Social } from './ui';
import { categoryById } from '../data/catalog';
import { toast, useCart, useUI, useWishlist } from '../store';

export function ProductImage({ product, className, imgClassName, eager }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={clsx('relative isolate overflow-hidden bg-tile', className)}>
      {!loaded && <div className="absolute inset-0 animate-pulse bg-tile" />}
      {/* blurred backdrop of the same photo — fills the tile whatever the aspect ratio */}
      <img
        src={product.image}
        alt=""
        aria-hidden="true"
        loading={eager ? 'eager' : 'lazy'}
        className={clsx('absolute inset-0 -z-10 size-full scale-125 object-cover blur-2xl saturate-[1.2] transition-opacity duration-500', loaded ? 'opacity-60' : 'opacity-0')}
      />
      <img
        src={product.image}
        alt={product.name}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={clsx('size-full object-contain drop-shadow-[0_6px_14px_rgba(17,19,23,0.18)] transition-transform duration-500', loaded ? 'opacity-100' : 'opacity-0', imgClassName)}
      />
    </div>
  );
}

export function HeartButton({ id, className, size = 'sm' }) {
  const has = useWishlist((s) => s.ids.includes(id));
  const toggle = useWishlist((s) => s.toggle);
  return (
    <motion.button
      type="button"
      aria-label={has ? 'Remove from wishlist' : 'Save to wishlist'}
      aria-pressed={has}
      whileTap={{ scale: 0.85 }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toast(toggle(id) ? 'Saved to wishlist' : 'Removed from wishlist');
      }}
      className={clsx(
        'grid place-items-center rounded-full bg-white/90 text-ink-900 shadow-card backdrop-blur transition-colors hover:bg-white',
        size === 'sm' ? 'size-8' : 'size-11',
        className,
      )}
    >
      <motion.span key={String(has)} initial={{ scale: 0.6 }} animate={{ scale: [1.25, 1] }} transition={{ duration: 0.3, ease: EASE }}>
        <Heart className={size === 'sm' ? 'size-4' : 'size-5'} strokeWidth={1.9} fill={has ? '#e0262d' : 'none'} stroke={has ? '#e0262d' : 'currentColor'} />
      </motion.span>
    </motion.button>
  );
}

export function ProductCard({ product, className, onAfterAdd }) {
  const add = useCart((s) => s.add);
  const openCart = useUI((s) => s.openCart);
  const openBulk = useUI((s) => s.openBulk);
  const [added, setAdded] = useState(false);
  const badge = product.badges[0];
  const to = `/product/${product.id}`;

  const handleAdd = (e) => {
    e.preventDefault();
    add(product.id, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
    toast(`${product.name} added to cart`, { action: { label: 'View cart', onClick: openCart } });
    onAfterAdd?.();
  };

  return (
    <article className={clsx('group/card relative flex flex-col', className)}>
      <Link to={to} className="relative block overflow-hidden rounded-md transition-shadow duration-300 group-hover/card:shadow-lift">
        <ProductImage product={product} className="aspect-[4/5]" imgClassName="p-[7%] group-hover/card:scale-[1.04]" />
        {badge && (
          <Badge tone={badge === 'NEW' ? 'leaf' : 'brand'} className="absolute left-2.5 top-2.5">
            {badge}
          </Badge>
        )}
        {product.lowStock && (
          <span className="absolute inset-x-2.5 bottom-2.5 rounded-full bg-white/90 py-1 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-warning backdrop-blur">
            Only few left
          </span>
        )}
      </Link>
      <HeartButton id={product.id} className="absolute right-2.5 top-2.5" />

      <div className="flex flex-1 flex-col pt-3">
        <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-400">
          {categoryById[product.category].short} · {product.code}
        </p>
        <Link to={to} className="line-clamp-2 min-h-[2.6em] text-[13px] font-semibold leading-snug text-ink-700 hover:text-ink-900 lg:text-[14px]">
          {product.name}
        </Link>
        <Price price={product.price} mrp={product.mrp} className="mt-1.5" />
        <div className="mt-1 flex items-center justify-between gap-2">
          <RatingInline rating={product.rating} count={product.reviews} />
          <span className="hidden text-[11px] text-ink-400 sm:inline">/{product.unit}</span>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className={clsx(
            'mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-md text-[12px] font-bold tracking-[0.02em] transition-all duration-200 active:scale-[0.98]',
            added ? 'bg-success text-white' : 'bg-brand-900 text-cream-50 hover:bg-brand-800',
          )}
        >
          {added ? (
            <>
              <Check className="size-4" /> Added
            </>
          ) : (
            <>
              <ShoppingBag className="size-3.5" /> Add to Cart
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => openBulk([{ id: product.id, option: product.option?.values[0] ?? null, qty: 50 }])}
          className="mt-1.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-md text-[11.5px] font-bold text-[#128C4B] transition hover:bg-[#25D366]/10"
        >
          <Social.WhatsApp className="size-3.5" /> Bulk enquiry
        </button>
      </div>
    </article>
  );
}

/** Horizontal rail: swipe on mobile, arrow-scroll on desktop. */
export function ProductRail({ products }) {
  const ref = useRef(null);
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div className="group/rail relative">
      <div ref={ref} className="no-scrollbar -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 md:-mx-5 md:px-5 lg:mx-0 lg:gap-6 lg:px-0">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} className="w-[44vw] max-w-[240px] shrink-0 snap-start sm:w-[30vw] lg:w-[calc((100%-96px)/5)] lg:max-w-none" />
        ))}
      </div>
      {[-1, 1].map((d) => (
        <button
          key={d}
          type="button"
          aria-label={d < 0 ? 'Scroll left' : 'Scroll right'}
          onClick={() => scroll(d)}
          className={clsx(
            'absolute top-[32%] hidden size-10 place-items-center rounded-full bg-white/90 text-ink-900 opacity-0 shadow-float backdrop-blur transition-opacity hover:bg-white group-hover/rail:opacity-100 lg:grid',
            d < 0 ? '-left-5' : '-right-5',
          )}
        >
          {d < 0 ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
        </button>
      ))}
    </div>
  );
}

export function ProductGrid({ products, className }) {
  return (
    <div className={clsx('grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10', className)}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
