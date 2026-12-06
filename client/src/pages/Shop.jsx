import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowUpDown, Check, PackageSearch, SlidersHorizontal, X } from 'lucide-react';
import { Button, Crumbs, Empty } from '../components/ui';
import { ProductGrid } from '../components/product';
import { Drawer } from '../components/layout/Overlays';
import { CATEGORIES, PRODUCTS, categoryById } from '../data/catalog';
import { inr } from '../utils/format';

const SORTS = [
  { id: 'popular', label: 'Most popular' },
  { id: 'new', label: 'Newest first' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
  { id: 'rating', label: 'Top rated' },
];

const PRICES = [
  { id: 'u200', label: `Under ${inr(200)}`, test: (p) => p.price < 200 },
  { id: '200-500', label: `${inr(200)} – ${inr(500)}`, test: (p) => p.price >= 200 && p.price <= 500 },
  { id: '500-1000', label: `${inr(500)} – ${inr(1000)}`, test: (p) => p.price > 500 && p.price <= 1000 },
  { id: 'o1000', label: `Above ${inr(1000)}`, test: (p) => p.price > 1000 },
];

const TAGS = [
  { id: 'BESTSELLER', label: 'Bestsellers' },
  { id: 'NEW', label: 'New arrivals' },
];

function useFilters() {
  const [sp, setSp] = useSearchParams();
  const get = (k) => sp.get(k) ?? '';
  const set = (k, v) => {
    const next = new URLSearchParams(sp);
    if (v) next.set(k, v);
    else next.delete(k);
    setSp(next, { replace: true });
  };
  return {
    cat: get('cat'),
    q: get('q'),
    sort: get('sort') || 'popular',
    price: get('price'),
    tag: get('tag'),
    rating: get('rating'),
    set,
    clear: () => setSp(new URLSearchParams(sp.get('q') ? { q: sp.get('q') } : {}), { replace: true }),
  };
}

function Radio({ active, onClick, children, count }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 py-2 text-left text-[13.5px] text-ink-700 hover:text-ink-900">
      <span className={clsx('grid size-[18px] shrink-0 place-items-center rounded-[5px] border transition', active ? 'border-brand-900 bg-brand-900 text-cream-50' : 'border-sand-300 bg-white')}>
        {active && <Check className="size-3" strokeWidth={3} />}
      </span>
      <span className={clsx('flex-1', active && 'font-bold text-ink-900')}>{children}</span>
      {count != null && <span className="tabular text-[12px] text-ink-400">{count}</span>}
    </button>
  );
}

function FilterPanel({ f, base }) {
  const group = (title, children) => (
    <div className="border-b border-sand-200 py-5 first:pt-0">
      <p className="eyebrow mb-2 text-ink-900">{title}</p>
      {children}
    </div>
  );
  return (
    <div>
      {group(
        'Category',
        <>
          <Radio active={!f.cat} onClick={() => f.set('cat', '')} count={base.length}>All products</Radio>
          {CATEGORIES.map((c) => (
            <Radio key={c.id} active={f.cat === c.id} onClick={() => f.set('cat', f.cat === c.id ? '' : c.id)} count={base.filter((p) => p.category === c.id).length}>
              {c.name}
            </Radio>
          ))}
        </>,
      )}
      {group(
        'Price',
        PRICES.map((pr) => (
          <Radio key={pr.id} active={f.price === pr.id} onClick={() => f.set('price', f.price === pr.id ? '' : pr.id)}>{pr.label}</Radio>
        )),
      )}
      {group(
        'Highlights',
        <>
          {TAGS.map((t) => (
            <Radio key={t.id} active={f.tag === t.id} onClick={() => f.set('tag', f.tag === t.id ? '' : t.id)}>{t.label}</Radio>
          ))}
          <Radio active={f.rating === '4.5'} onClick={() => f.set('rating', f.rating === '4.5' ? '' : '4.5')}>Rated 4.5★ & above</Radio>
        </>,
      )}
      <div className="mt-5 rounded-lg bg-brand-900 p-5 text-cream-50">
        <p className="font-display text-[17px] font-semibold text-cream-50">Ordering 100+ units?</p>
        <p className="mt-1 text-[12.5px] text-cream-50/70">Get a custom quote with trade pricing & credit terms.</p>
        <Button to="/bulk" variant="leaf" size="sm" pill arrow className="mt-4">Bulk quote</Button>
      </div>
    </div>
  );
}

export default function Shop() {
  const f = useFilters();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);

  // search applies first, so category counts reflect it
  const base = useMemo(() => {
    const t = f.q.trim().toLowerCase();
    if (!t) return PRODUCTS;
    const words = t.split(/\s+/);
    return PRODUCTS.filter((p) => {
      const hay = `${p.name} ${p.desc} ${p.code} ${categoryById[p.category].name}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [f.q]);

  const list = useMemo(() => {
    let l = base;
    if (f.cat) l = l.filter((p) => p.category === f.cat);
    if (f.price) l = l.filter(PRICES.find((x) => x.id === f.price)?.test ?? (() => true));
    if (f.tag) l = l.filter((p) => p.badges.includes(f.tag));
    if (f.rating) l = l.filter((p) => p.rating >= Number(f.rating));
    const sorted = [...l];
    if (f.sort === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    else if (f.sort === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    else if (f.sort === 'rating') sorted.sort((a, b) => b.rating - a.rating);
    else if (f.sort === 'new') sorted.sort((a, b) => Number(b.badges.includes('NEW')) - Number(a.badges.includes('NEW')) || b.code.localeCompare(a.code));
    else sorted.sort((a, b) => Number(b.badges.includes('BESTSELLER')) - Number(a.badges.includes('BESTSELLER')) || b.reviews - a.reviews);
    return sorted;
  }, [base, f.cat, f.price, f.tag, f.rating, f.sort]);

  const cat = f.cat ? categoryById[f.cat] : null;
  const chips = [
    f.price && { k: 'price', label: PRICES.find((x) => x.id === f.price)?.label },
    f.tag && { k: 'tag', label: TAGS.find((x) => x.id === f.tag)?.label },
    f.rating && { k: 'rating', label: '4.5★ & above' },
  ].filter(Boolean);
  const activeCount = chips.length + (f.cat ? 1 : 0);

  return (
    <div className="pb-16">
      {/* Banner */}
      <section className="grain border-b border-sand-200 bg-cream-100">
        <div className="wrap flex items-center justify-between gap-6 py-6 lg:py-10">
          <div className="min-w-0">
            <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Shop', to: cat || f.q ? '/shop' : undefined }, ...(cat ? [{ label: cat.short }] : [])]} />
            <h1 className="mt-2 text-[26px] font-semibold leading-tight lg:text-[40px]">
              {f.q ? <>Results for “{f.q}”</> : cat ? cat.name : <>All <span className="font-script text-[1.15em] font-normal tracking-normal text-brand-500">facility supplies</span></>}
            </h1>
            <p className="mt-1.5 text-[13px] text-ink-500 lg:text-[14px]">{cat ? cat.blurb : `${list.length} pro-grade products · bulk pricing applied in cart`}</p>
          </div>
          {cat && (
            <span className="hidden size-28 shrink-0 place-items-center overflow-hidden rounded-full sm:grid lg:size-36" style={{ background: cat.tint }}>
              <img src={cat.image} alt="" className="size-full scale-110 object-cover" />
            </span>
          )}
        </div>
        <div className="wrap no-scrollbar flex gap-2 overflow-x-auto pb-4 lg:hidden">
          {[{ id: '', short: 'All' }, ...CATEGORIES].map((c) => (
            <button
              key={c.id || 'all'}
              type="button"
              onClick={() => f.set('cat', c.id)}
              className={clsx('shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold', f.cat === c.id ? 'bg-brand-900 text-cream-50' : 'border border-sand-300 bg-white text-ink-700')}
            >
              {c.short}
            </button>
          ))}
        </div>
      </section>

      {/* Mobile toolbar */}
      <div className="sticky top-[60px] z-30 border-b border-sand-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="grid grid-cols-2 divide-x divide-sand-200">
          <button type="button" onClick={() => setFiltersOpen(true)} className="flex h-12 items-center justify-center gap-2 text-[13px] font-bold text-ink-900">
            <SlidersHorizontal className="size-4" /> Filter {activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand-900 text-[10px] text-cream-50">{activeCount}</span>}
          </button>
          <button type="button" onClick={() => setSortOpen(true)} className="flex h-12 items-center justify-center gap-2 text-[13px] font-bold text-ink-900">
            <ArrowUpDown className="size-4" /> {SORTS.find((s) => s.id === f.sort)?.label}
          </button>
        </div>
      </div>

      <div className="wrap grid gap-10 pt-6 lg:grid-cols-[260px_1fr] lg:pt-10">
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <FilterPanel f={f} base={base} />
          </div>
        </aside>

        <div>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <p className="mr-auto text-[13px] text-ink-500">
              Showing <b className="text-ink-900">{list.length}</b> products
            </p>
            {chips.map((c) => (
              <button key={c.k} type="button" onClick={() => f.set(c.k, '')} className="flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1.5 text-[12px] font-bold text-brand-900">
                {c.label} <X className="size-3.5" />
              </button>
            ))}
            {activeCount > 0 && (
              <button type="button" onClick={f.clear} className="text-[12px] font-bold text-ink-500 underline underline-offset-2 hover:text-ink-900">Clear all</button>
            )}
            <label className="hidden items-center gap-2 text-[13px] text-ink-500 lg:flex">
              Sort by
              <select value={f.sort} onChange={(e) => f.set('sort', e.target.value)} className="h-10 rounded-full border border-sand-300 bg-white px-4 text-[13px] font-bold text-ink-900 outline-none focus:border-brand-500">
                {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
          </div>

          {list.length ? (
            <ProductGrid products={list} className="lg:grid-cols-3 xl:grid-cols-4" />
          ) : (
            <Empty
              icon={PackageSearch}
              title="Nothing matches yet"
              text="Try removing a filter or searching a broader term like “mop”."
              cta={<Button onClick={f.clear} variant="secondary">Clear filters</Button>}
            />
          )}

          <div className="mt-14 rounded-lg border border-dashed border-sand-300 bg-white p-6 text-center">
            <p className="font-display text-[18px] font-semibold text-ink-900">Can’t find a specific size or spec?</p>
            <p className="mt-1 text-[13px] text-ink-500">We stock more than what’s listed. Tell us what you need and we’ll source it.</p>
            <Link to="/bulk" className="mt-3 inline-block text-[13px] font-bold text-brand-700 underline underline-offset-4">Send a requirement →</Link>
          </div>
        </div>
      </div>

      <Drawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        side="bottom"
        title="Filters"
        footer={
          <div className="grid grid-cols-2 gap-2.5 p-4">
            <Button variant="secondary" onClick={f.clear}>Clear</Button>
            <Button onClick={() => setFiltersOpen(false)}>Show {list.length}</Button>
          </div>
        }
      >
        <div className="px-5 py-5"><FilterPanel f={f} base={base} /></div>
      </Drawer>

      <Drawer open={sortOpen} onClose={() => setSortOpen(false)} side="bottom" title="Sort by">
        <div className="pb-safe px-5 py-3">
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                f.set('sort', s.id);
                setSortOpen(false);
              }}
              className={clsx('flex w-full items-center justify-between border-b border-sand-200 py-4 text-[14px] last:border-0', f.sort === s.id ? 'font-bold text-brand-900' : 'text-ink-700')}
            >
              {s.label} {f.sort === s.id && <Check className="size-4" />}
            </button>
          ))}
        </div>
      </Drawer>
    </div>
  );
}
