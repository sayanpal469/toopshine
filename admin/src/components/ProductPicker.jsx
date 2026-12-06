import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { optionPrice } from '@/lib/pricing';
import { cn, inr } from '@/lib/utils';
import { useDB } from '@/store/db';
import { Select, Thumb } from './ui';

/** Search-as-you-type product combobox. */
export function ProductSearch({ onPick, exclude = [], placeholder = 'Search products to add…' }) {
  const products = useDB((s) => s.products);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const ref = useRef(null);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter((p) => p.status !== 'Archived' && !exclude.includes(p.id) && (!s || (p.name + p.code).toLowerCase().includes(s))).slice(0, 8);
  }, [q, products, exclude]);

  useEffect(() => {
    const on = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', on);
    return () => document.removeEventListener('mousedown', on);
  }, []);
  useEffect(() => setIdx(0), [q]);

  const pick = (p) => {
    onPick(p);
    setQ('');
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <label className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10">
        <Search className="h-4 w-4 text-ink-muted" />
        <input
          value={q}
          onFocus={() => setOpen(true)}
          onChange={(e) => (setQ(e.target.value), setOpen(true))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') (e.preventDefault(), setIdx((i) => Math.min(results.length - 1, i + 1)));
            if (e.key === 'ArrowUp') (e.preventDefault(), setIdx((i) => Math.max(0, i - 1)));
            if (e.key === 'Enter' && results[idx]) (e.preventDefault(), pick(results[idx]));
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder={placeholder}
          className="h-full flex-1 bg-transparent text-sm outline-none"
        />
      </label>
      <AnimatePresence>
        {open && results.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="thin-scroll absolute inset-x-0 z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-(--shadow-lift)"
          >
            {results.map((p, i) => (
              <li key={p.id}>
                <button type="button" onMouseEnter={() => setIdx(i)} onClick={() => pick(p)} className={cn('flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left', i === idx && 'bg-primary-soft')}>
                  <Thumb src={p.images[0]} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.name}</span>
                    <span className="text-xs text-ink-muted">
                      {p.code} · {p.stock} in stock
                    </span>
                  </span>
                  <b className="tabular text-sm">{inr(p.price)}</b>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Editable list of { id, option?, qty } lines with live price. */
export function LineItems({ lines, onChange, priced = true, unitPrice }) {
  const products = useDB((s) => s.products);
  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const set = (i, patch) => onChange(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-3">
      <ProductSearch exclude={lines.map((l) => l.id)} onPick={(p) => onChange([...lines, { id: p.id, option: p.option?.values[0] ?? null, qty: 1 }])} />
      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {lines.map((l, i) => {
            const p = byId[l.id];
            if (!p) return null;
            const price = unitPrice ? unitPrice(p, l) : optionPrice(p, l.option);
            return (
              <motion.li key={l.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-2 p-2.5">
                  <Thumb src={p.images[0]} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{p.name}</p>
                    <p className="text-xs text-ink-muted">
                      {p.code}
                      {priced && ` · ${inr(price)} each`}
                    </p>
                  </div>
                  {p.option && (
                    <Select value={l.option ?? ''} onChange={(e) => set(i, { option: e.target.value })} className="h-8 w-auto rounded-lg text-xs">
                      {p.option.values.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </Select>
                  )}
                  <div className="flex h-8 items-center rounded-lg border border-border bg-surface">
                    <button type="button" onClick={() => set(i, { qty: Math.max(1, l.qty - 1) })} className="grid h-full w-7 place-items-center text-ink-muted hover:text-ink" aria-label="Decrease">
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input value={l.qty} onChange={(e) => set(i, { qty: Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1) })} className="tabular h-full w-12 bg-transparent text-center text-sm font-semibold outline-none" aria-label="Quantity" />
                    <button type="button" onClick={() => set(i, { qty: l.qty + 1 })} className="grid h-full w-7 place-items-center text-ink-muted hover:text-ink" aria-label="Increase">
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {priced && <b className="tabular w-20 text-right text-sm">{inr(price * l.qty)}</b>}
                  <button type="button" onClick={() => onChange(lines.filter((_, k) => k !== i))} className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger" aria-label="Remove">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
