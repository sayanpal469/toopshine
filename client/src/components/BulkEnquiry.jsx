import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { BadgePercent, Trash2 } from 'lucide-react';
import { Drawer } from './layout/Overlays';
import { ProductImage } from './product';
import { QtyStepper, Social } from './ui';
import { optionPrice, productById, tierFor } from '../data/catalog';
import { SITE, waLink } from '../data/site';
import { publicApi } from '../lib/api';
import { toast, useUI } from '../store';
import { inr } from '../utils/format';

const PRESETS = [50, 100, 250, 500, 1000];
const UNIT = { pc: 'pcs', pair: 'pairs', dozen: 'dozen' };
const CONTACT_KEY = 'tg-bulk-contact';

function useIsDesktop() {
  const q = '(min-width: 1024px)';
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

function loadContact() {
  try {
    return JSON.parse(localStorage.getItem(CONTACT_KEY)) ?? {};
  } catch {
    return {};
  }
}

export function buildBulkMessage(items, contact = {}) {
  const list = items
    .map((it, i) => {
      const p = productById[it.id];
      const opt = it.option ? ` – ${p.option.label}: ${it.option}` : '';
      return `${i + 1}. ${p.name} (${p.code})${opt}\n   Quantity: ${it.qty} ${UNIT[p.unit]}`;
    })
    .join('\n');
  const who = [
    contact.name && `Name: ${contact.name}`,
    contact.company && `Company: ${contact.company}`,
    contact.city && `Delivery city: ${contact.city}`,
  ].filter(Boolean);
  const link = items.length === 1 && typeof window !== 'undefined' ? `\n\nProduct link: ${window.location.origin}/product/${items[0].id}` : '';
  return [
    'Hi Toopshine, I would like a *bulk quote* for:',
    '',
    list,
    who.length ? `\n${who.join('\n')}` : '',
    link,
    '\n\nPlease share your best price and delivery time. Thank you!',
  ].join('\n').replace(/\n{3,}/g, '\n\n');
}

function SingleItem({ item, onChange }) {
  const p = productById[item.id];
  const [custom, setCustom] = useState(!PRESETS.includes(item.qty));
  return (
    <div>
      <div className="flex items-center gap-3.5 rounded-lg bg-white p-3 shadow-card">
        <ProductImage product={p} className="size-16 shrink-0 rounded-md" imgClassName="p-1" />
        <div className="min-w-0">
          <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink-900">{p.name}</p>
          <p className="text-[12px] text-ink-500">SKU {p.code} · {inr(optionPrice(p, item.option).price)}/{p.unit}</p>
        </div>
      </div>

      {p.option && (
        <div className="mt-5">
          <p className="mb-2 text-[12px] font-bold text-ink-700">{p.option.label}</p>
          <div className="flex flex-wrap gap-2">
            {p.option.values.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onChange({ ...item, option: v })}
                className={clsx('h-10 rounded-md px-3.5 text-[13px] font-bold transition', item.option === v ? 'bg-brand-900 text-cream-50' : 'border border-sand-300 bg-white text-ink-900 hover:border-ink-900')}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="mb-2 mt-5 text-[12px] font-bold text-ink-700">Bulk quantity ({UNIT[p.unit]})</p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {PRESETS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              setCustom(false);
              onChange({ ...item, qty: n });
            }}
            className={clsx(
              'h-11 rounded-md text-[13.5px] font-bold transition',
              !custom && item.qty === n ? 'bg-brand-900 text-cream-50' : 'border border-sand-300 bg-white text-ink-900 hover:border-ink-900',
            )}
          >
            {n >= 1000 ? `${n / 1000}k` : n}
            {n === 1000 && '+'}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setCustom(true)}
          className={clsx('h-11 rounded-md text-[13px] font-bold transition', custom ? 'bg-brand-900 text-cream-50' : 'border border-sand-300 bg-white text-ink-900 hover:border-ink-900')}
        >
          Custom
        </button>
      </div>
      {custom && (
        <div className="mt-3 flex items-center gap-3">
          <QtyStepper value={item.qty} min={12} onChange={(q) => onChange({ ...item, qty: q })} />
          <span className="text-[12px] text-ink-500">Minimum 12 {UNIT[p.unit]}</span>
        </div>
      )}
    </div>
  );
}

function MultiItems({ items, setItems }) {
  return (
    <div className="divide-y divide-sand-200 rounded-lg bg-white px-3 shadow-card">
      {items.map((it, i) => {
        const p = productById[it.id];
        return (
          <div key={`${it.id}-${it.option}`} className="flex items-center gap-3 py-3">
            <ProductImage product={p} className="size-12 shrink-0 rounded-sm" imgClassName="p-0.5" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-[13px] font-semibold text-ink-900">{p.name}</p>
              <p className="text-[11.5px] text-ink-500">{p.code}{it.option && ` · ${it.option}`}</p>
              <QtyStepper size="sm" className="mt-1.5" value={it.qty} onChange={(q) => setItems(items.map((x, k) => (k === i ? { ...x, qty: q } : x)))} />
            </div>
            {items.length > 1 && (
              <button type="button" aria-label="Remove" onClick={() => setItems(items.filter((_, k) => k !== i))} className="grid size-8 place-items-center rounded-full text-ink-400 hover:text-danger">
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function BulkEnquiry() {
  const bulk = useUI((s) => s.bulk);
  const close = useUI((s) => s.closeBulk);
  const desktop = useIsDesktop();
  const [items, setItems] = useState([]);
  const [contact, setContact] = useState(loadContact);

  useEffect(() => {
    if (bulk) setItems(bulk.items.map((it) => ({ ...it, qty: bulk.items.length === 1 ? Math.max(it.qty ?? 0, 50) : it.qty })));
  }, [bulk]);

  const estimate = useMemo(
    () =>
      items.reduce((s, it) => {
        const p = productById[it.id];
        return s + Math.round(optionPrice(p, it.option).price * (1 - tierFor(it.qty).off / 100)) * it.qty;
      }, 0),
    [items],
  );
  const message = useMemo(() => (items.length ? buildBulkMessage(items, contact) : ''), [items, contact]);

  const send = () => {
    try {
      localStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
    } catch {
      /* ignore */
    }
    window.open(waLink(message), '_blank', 'noopener');
    // also log the lead in the admin (only when we have a way to call back)
    const phone = String(contact.phone ?? '').replace(/\D/g, '').slice(-10);
    if (contact.name?.trim() && /^[6-9]\d{9}$/.test(phone)) {
      publicApi('/enquiries', {
        method: 'POST',
        body: { name: contact.name.trim(), company: contact.company?.trim() ?? '', phone, city: contact.city?.trim() ?? '', source: 'WhatsApp', items: items.map(({ id, option, qty }) => ({ id, option: option ?? null, qty })) },
      }).catch(() => {});
    }
    toast('Opening WhatsApp — our team replies within 2 working hours');
    close();
  };

  const field = (k, placeholder) => (
    <input
      value={contact[k] ?? ''}
      onChange={(e) => setContact({ ...contact, [k]: e.target.value })}
      placeholder={placeholder}
      aria-label={placeholder}
      className="h-11 w-full rounded-sm border border-sand-300 bg-white px-3 text-[13.5px] text-ink-900 outline-none placeholder:text-ink-300 focus:border-brand-500"
    />
  );

  return (
    <Drawer
      open={!!bulk}
      onClose={close}
      side={desktop ? 'right' : 'bottom'}
      title="Bulk enquiry on WhatsApp"
      footer={
        items.length > 0 && (
          <div className="p-4">
            <button
              type="button"
              onClick={send}
              className="flex h-13 w-full items-center justify-center gap-2.5 rounded-md bg-[#25D366] py-3.5 text-[14.5px] font-bold text-white transition hover:bg-[#1ebe5b] active:scale-[0.98]"
            >
              <Social.WhatsApp className="size-5" /> Send enquiry on WhatsApp
            </button>
            <p className="mt-2 text-center text-[11px] text-ink-400">Opens WhatsApp chat with {SITE.phone}</p>
          </div>
        )
      }
    >
      {items.length > 0 && (
        <div className="space-y-5 px-5 py-5">
          {items.length === 1 ? <SingleItem item={items[0]} onChange={(it) => setItems([it])} /> : <MultiItems items={items} setItems={setItems} />}

          <div className="flex items-start gap-2.5 rounded-md bg-brand-100 p-3.5 text-[12.5px] text-brand-900">
            <BadgePercent className="mt-0.5 size-4 shrink-0" />
            <span>
              Estimated <b className="tabular">{inr(estimate)}</b> with bulk discount. Larger orders often get an even better price on the final quote.
            </span>
          </div>

          <div>
            <p className="mb-2 text-[12px] font-bold text-ink-700">Your details <span className="font-normal text-ink-400">(optional)</span></p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {field('name', 'Your name')}
              {field('company', 'Company / organisation')}
              {field('phone', 'Mobile (for a call-back)')}
              {field('city', 'Delivery city')}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[12px] font-bold text-ink-700">Message preview</p>
            <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-[#25D366]/30 bg-[#e7fbe9] p-3.5 font-sans text-[12.5px] leading-relaxed text-ink-900">{message}</pre>
          </div>
        </div>
      )}
    </Drawer>
  );
}
