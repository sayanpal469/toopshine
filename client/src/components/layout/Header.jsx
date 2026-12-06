import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { ChevronDown, Heart, Menu, Phone, Search, ShoppingBag, Truck, UserRound } from 'lucide-react';
import { EASE, Logo, TextLink } from '../ui';
import { CATEGORIES, byCategory } from '../../data/catalog';
import { ANNOUNCEMENTS, NAV, SITE } from '../../data/site';
import { useCart, useUI, useWishlist } from '../../store';

function AnnouncementBar() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % ANNOUNCEMENTS.length), 3800);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="bg-brand-900 text-cream-50">
      <div className="wrap flex h-9 items-center justify-between text-[11.5px] lg:text-[12px]">
        <span className="hidden items-center gap-2 lg:flex">
          <Truck className="size-4" strokeWidth={1.8} /> Pan-India delivery · GST invoice
        </span>
        <div className="relative h-full flex-1 overflow-hidden lg:max-w-md">
          <AnimatePresence mode="wait">
            <motion.p
              key={i}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="absolute inset-0 flex items-center justify-center font-medium"
            >
              {ANNOUNCEMENTS[i]}
            </motion.p>
          </AnimatePresence>
        </div>
        <div className="hidden items-center gap-3 lg:flex">
          <Link to="/account" className="hover:underline">Track Order</Link>
          <span className="opacity-40">|</span>
          <Link to="/bulk" className="hover:underline">Bulk Enquiry</Link>
          <span className="opacity-40">|</span>
          <a href={SITE.phoneLink} className="flex items-center gap-1.5 hover:underline">
            <Phone className="size-3.5" /> {SITE.phone}
          </a>
        </div>
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, to, children, badge }) {
  const cls = 'relative grid size-10 place-items-center rounded-full text-ink-900 transition-colors hover:bg-ink-900/5';
  const inner = (
    <>
      {children}
      {badge > 0 && (
        <motion.span
          key={badge}
          initial={{ scale: 0.5 }}
          animate={{ scale: [1.3, 1] }}
          className="tabular absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ruby-500 px-1 text-[10px] font-bold text-white"
        >
          {badge > 99 ? '99+' : badge}
        </motion.span>
      )}
    </>
  );
  return to ? (
    <Link to={to} aria-label={label} className={cls}>{inner}</Link>
  ) : (
    <button type="button" aria-label={label} onClick={onClick} className={cls}>{inner}</button>
  );
}

function MegaMenu({ onClose }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2, ease: EASE }}
      className="absolute inset-x-0 top-full border-t border-sand-200 bg-cream-50 shadow-lift"
      onMouseLeave={onClose}
    >
      <div className="wrap grid grid-cols-12 gap-8 py-8">
        <div className="col-span-8 grid grid-cols-4 gap-x-6 gap-y-7">
          {CATEGORIES.map((c) => (
            <div key={c.id}>
              <Link to={`/shop?cat=${c.id}`} onClick={onClose} className="mb-2.5 flex items-center gap-2.5 font-display text-[15px] font-semibold text-ink-900 hover:text-brand-700">
                <span className="grid size-9 place-items-center overflow-hidden rounded-full" style={{ background: c.tint }}>
                  <img src={c.image} alt="" className="size-full scale-110 object-cover" />
                </span>
                {c.short}
              </Link>
              <ul className="space-y-1.5">
                {byCategory(c.id).slice(0, 4).map((p) => (
                  <li key={p.id}>
                    <Link to={`/product/${p.id}`} onClick={onClose} className="line-clamp-1 text-[13px] text-ink-500 hover:text-ink-900">
                      {p.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="flex items-end">
            <TextLink to="/shop" className="mb-1">All products</TextLink>
          </div>
        </div>
        <div className="col-span-4 grid grid-cols-2 gap-4">
          {[
            { t: 'Ready-made Kits', s: 'Save up to 15%', img: '/images/office-sanitize.jpg', to: '/#kits' },
            { t: 'Bulk Orders', s: '100+ units · best price', img: '/images/janitor.jpg', to: '/bulk' },
          ].map((x) => (
            <Link key={x.t} to={x.to} onClick={onClose} className="group relative overflow-hidden rounded-lg">
              <img src={x.img} alt="" className="aspect-[3/4] w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-950/85 via-brand-950/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-cream-50">
                <p className="font-display text-[17px] font-semibold text-cream-50">{x.t}</p>
                <p className="text-[12px] opacity-80">{x.s}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export default function Header() {
  const { pathname, search } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState(false);
  const count = useCart((s) => s.lines.reduce((a, l) => a + l.qty, 0));
  const wish = useWishlist((s) => s.ids.length);
  const { openCart, openSearch, setMenu } = useUI();

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => setMega(false), [pathname, search]);

  const isActive = (to) => {
    const [path] = to.split('?');
    if (to.includes('#') || to.includes('?')) return false;
    return path === '/' ? pathname === '/' : pathname.startsWith(path);
  };

  return (
    <>
      <AnnouncementBar />
      <header
        className={clsx(
          'sticky top-0 z-40 transition-[background,box-shadow] duration-300',
          scrolled ? 'bg-white/95 shadow-card backdrop-blur' : 'bg-cream-50',
        )}
      >
        <div className={clsx('wrap flex items-center gap-2 transition-[height] duration-300 lg:gap-8', scrolled ? 'h-[60px]' : 'h-16 lg:h-[76px]')}>
          <button type="button" aria-label="Open menu" onClick={() => setMenu(true)} className="-ml-2 grid size-10 place-items-center rounded-full text-ink-900 hover:bg-ink-900/5 lg:hidden">
            <Menu className="size-[22px]" strokeWidth={1.8} />
          </button>
          <Logo className="mr-auto lg:mr-0" />

          <nav className="hidden h-full items-center gap-7 lg:flex" aria-label="Main">
            {NAV.map((n) =>
              n.mega ? (
                <button
                  key={n.label}
                  type="button"
                  onMouseEnter={() => setMega(true)}
                  onClick={() => setMega((m) => !m)}
                  aria-expanded={mega}
                  className={clsx('relative flex h-full items-center gap-1 text-[14px] font-semibold', pathname.startsWith('/shop') ? 'text-ink-900' : 'text-ink-700 hover:text-ink-900')}
                >
                  {n.label} <ChevronDown className={clsx('size-4 transition-transform', mega && 'rotate-180')} />
                  {pathname.startsWith('/shop') && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-brand-900" />}
                </button>
              ) : (
                <NavLink
                  key={n.label}
                  to={n.to}
                  onMouseEnter={() => setMega(false)}
                  className={clsx('relative flex h-full items-center text-[14px] font-semibold', isActive(n.to) ? 'text-ink-900' : 'text-ink-700 hover:text-ink-900')}
                >
                  {n.label}
                  {isActive(n.to) && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-brand-900" />}
                </NavLink>
              ),
            )}
          </nav>

          <button
            type="button"
            onClick={openSearch}
            className="ml-auto hidden h-11 w-full max-w-[300px] items-center gap-2.5 rounded-full border border-sand-300 bg-white px-4 text-left text-[13px] text-ink-400 transition hover:border-ink-300 xl:flex"
          >
            <Search className="size-4 text-ink-700" /> Search mops, wipers, dusters…
          </button>

          <div className="flex items-center gap-0.5 lg:gap-1">
            <span className="xl:hidden">
              <IconBtn label="Search" onClick={openSearch}><Search className="size-[21px]" strokeWidth={1.8} /></IconBtn>
            </span>
            <span className="hidden sm:block">
              <IconBtn label="Wishlist" to="/wishlist" badge={wish}><Heart className="size-[21px]" strokeWidth={1.8} /></IconBtn>
            </span>
            <span className="hidden lg:block">
              <IconBtn label="Account" to="/account"><UserRound className="size-[21px]" strokeWidth={1.8} /></IconBtn>
            </span>
            <IconBtn label="Cart" onClick={openCart} badge={count}><ShoppingBag className="size-[21px]" strokeWidth={1.8} /></IconBtn>
          </div>
        </div>
        <AnimatePresence>{mega && <MegaMenu onClose={() => setMega(false)} />}</AnimatePresence>
      </header>
    </>
  );
}
