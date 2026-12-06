import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { ArrowRight, Minus, Plus, Star } from 'lucide-react';
import { inr, pctOff } from '../utils/format';

export const EASE = [0.2, 0.8, 0.2, 1];

/* ---------- Brand mark: the three TeamGenix diamonds ---------- */
export function Mark({ className = 'size-6' }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect x="14" y="2" width="12" height="12" rx="1.2" transform="rotate(45 20 8)" fill="#1d78c8" />
      <rect x="6" y="10" width="12" height="12" rx="1.2" transform="rotate(45 12 16)" fill="#e0262d" />
      <rect x="22" y="10" width="12" height="12" rx="1.2" transform="rotate(45 28 16)" fill="#7cb53b" />
    </svg>
  );
}

export function Logo({ light = false, className, sub = true }) {
  return (
    <Link to="/" className={clsx('flex items-center gap-2', className)} aria-label="TeamGenix Store home">
      <Mark className="size-7 shrink-0 lg:size-8" />
      <span className="flex flex-col leading-none">
        <span
          className={clsx(
            'font-sans text-[17px] font-semibold tracking-[0.22em] lg:text-[20px]',
            light ? 'text-cream-50' : 'text-ink-900',
          )}
        >
          TEAMGENIX
        </span>
        {sub && (
          <span className={clsx('mt-1 text-[8.5px] font-bold tracking-[0.42em] lg:text-[9px]', light ? 'text-cream-50/60' : 'text-ink-500')}>
            FACILITY STORE
          </span>
        )}
      </span>
    </Link>
  );
}

/* ---------- Buttons ---------- */
const BTN = {
  primary: 'bg-brand-900 text-cream-50 hover:bg-brand-800',
  secondary: 'border-[1.5px] border-ink-900 text-ink-900 hover:bg-ink-900 hover:text-cream-50',
  light: 'bg-cream-50 text-brand-900 hover:bg-white',
  leaf: 'bg-leaf-500 text-white hover:bg-leaf-700',
  outlineLight: 'border-[1.5px] border-cream-50/70 text-cream-50 hover:bg-cream-50 hover:text-brand-900',
};

export function Button({ as = 'button', to, href, variant = 'primary', size = 'md', arrow, pill, className, children, ...rest }) {
  const cls = clsx(
    'group/btn inline-flex select-none items-center justify-center gap-2 font-sans font-bold tracking-[0.02em] transition-all duration-200 active:scale-[0.98] disabled:opacity-50',
    BTN[variant],
    size === 'sm' && 'h-9 px-4 text-[12px]',
    size === 'md' && 'h-11 px-6 text-[13px] lg:h-12 lg:text-[14px]',
    size === 'lg' && 'h-12 px-7 text-[14px] lg:h-14 lg:text-[15px]',
    pill ? 'rounded-full' : 'rounded-md',
    className,
  );
  const inner = (
    <>
      {children}
      {arrow && <ArrowRight className="size-4 transition-transform duration-200 group-hover/btn:translate-x-[3px]" />}
    </>
  );
  if (to) return <Link to={to} className={cls} {...rest}>{inner}</Link>;
  if (href) return <a href={href} className={cls} {...rest}>{inner}</a>;
  const Comp = as;
  return <Comp className={cls} {...rest}>{inner}</Comp>;
}

export function TextLink({ to, children, className }) {
  return (
    <Link to={to} className={clsx('group inline-flex items-center gap-1.5 text-[13px] font-bold text-brand-700 hover:text-brand-900', className)}>
      {children}
      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-[3px]" />
    </Link>
  );
}

/* ---------- Section heading ---------- */
export function SectionHead({ eyebrow, title, script, link, linkLabel = 'View All', className, center }) {
  return (
    <div className={clsx('mb-6 flex items-end justify-between gap-4 lg:mb-8', center && 'flex-col items-center text-center', className)}>
      <div>
        {eyebrow && <p className="eyebrow mb-2 text-brand-700">{eyebrow}</p>}
        <h2 className="text-[22px] font-semibold leading-tight lg:text-[32px]">
          {title}
          {script && <span className="ml-2 font-script text-[1.2em] font-normal tracking-normal text-brand-500">{script}</span>}
        </h2>
      </div>
      {link && <TextLink to={link} className="shrink-0">{linkLabel}</TextLink>}
    </div>
  );
}

/* ---------- Reveal on scroll ---------- */
export function Reveal({ children, className, delay = 0, as = 'div' }) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.55, ease: EASE, delay }}
    >
      {children}
    </M>
  );
}

/* ---------- Price / rating / badge ---------- */
export function Price({ price, mrp, size = 'md', className }) {
  const off = pctOff(price, mrp);
  return (
    <div className={clsx('tabular flex flex-wrap items-baseline gap-x-2 gap-y-0.5', className)}>
      <span className={clsx('font-extrabold text-ink-900', size === 'lg' ? 'text-[26px] lg:text-[30px]' : 'text-[15px] lg:text-[16px]')}>
        {inr(price)}
      </span>
      {mrp > price && (
        <>
          <span className={clsx('text-ink-300 line-through', size === 'lg' ? 'text-[15px]' : 'text-[12px] lg:text-[13px]')}>{inr(mrp)}</span>
          <span className={clsx('font-bold text-leaf-700', size === 'lg' ? 'text-[15px]' : 'text-[12px]')}>-{off}%</span>
        </>
      )}
    </div>
  );
}

export function Stars({ value, className = 'size-3.5' }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative inline-block">
            <Star className={clsx(className, 'text-ink-900/15')} fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={clsx(className, 'text-ink-900')} fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function RatingInline({ rating, count, className }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 text-[12px] text-ink-500', className)}>
      <Star className="size-3.5 text-ink-900" fill="currentColor" strokeWidth={0} />
      <span className="font-semibold text-ink-900">{rating.toFixed(1)}</span>
      {count != null && <span>({count})</span>}
    </span>
  );
}

export function Badge({ children, tone = 'brand', className }) {
  return (
    <span
      className={clsx(
        'inline-flex h-[22px] items-center rounded-full px-2.5 text-[10px] font-extrabold tracking-[0.12em]',
        tone === 'brand' && 'bg-brand-900 text-cream-50',
        tone === 'leaf' && 'bg-leaf-500 text-white',
        tone === 'ruby' && 'bg-ruby-500 text-white',
        tone === 'cream' && 'bg-white text-ink-900',
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ---------- Quantity stepper ---------- */
export function QtyStepper({ value, onChange, min = 1, max = 9999, size = 'md', className }) {
  const h = size === 'sm' ? 'h-8' : 'h-11';
  const w = size === 'sm' ? 'w-8' : 'w-11';
  return (
    <div className={clsx('inline-flex items-center rounded-full border border-sand-300 bg-white', h, className)}>
      <button type="button" aria-label="Decrease quantity" disabled={value <= min} onClick={() => onChange(value - 1)} className={clsx('grid place-items-center rounded-full text-ink-900 hover:bg-cream-100 disabled:text-ink-300', h, w)}>
        <Minus className="size-3.5" />
      </button>
      <input
        aria-label="Quantity"
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
          onChange(Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min);
        }}
        className={clsx('tabular w-10 bg-transparent text-center font-bold text-ink-900 outline-none', size === 'sm' ? 'text-[13px]' : 'text-[15px]')}
      />
      <button type="button" aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(value + 1)} className={clsx('grid place-items-center rounded-full text-ink-900 hover:bg-cream-100 disabled:text-ink-300', h, w)}>
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

/* ---------- Form field ---------- */
export function Field({ label, hint, className, as = 'input', children, ...rest }) {
  const Comp = as;
  return (
    <label className={clsx('block', className)}>
      <span className="mb-1.5 block text-[12px] font-bold text-ink-700">{label}</span>
      {children ?? (
        <Comp
          {...rest}
          className={clsx(
            'w-full rounded-sm border border-sand-300 bg-white px-3.5 text-[14px] text-ink-900 outline-none transition placeholder:text-ink-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20',
            as === 'textarea' ? 'min-h-28 py-3' : 'h-12',
          )}
        />
      )}
      {hint && <span className="mt-1 block text-[11px] text-ink-400">{hint}</span>}
    </label>
  );
}

/* ---------- Breadcrumbs ---------- */
export function Crumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="no-scrollbar flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-[12px] text-ink-500">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-ink-300">/</span>}
          {it.to ? <Link to={it.to} className="hover:text-ink-900">{it.label}</Link> : <span className="text-ink-900">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/* ---------- Empty state ---------- */
export function Empty({ icon: Icon, title, text, cta }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center py-16 text-center">
      <div className="mb-5 grid size-20 place-items-center rounded-full bg-brand-100 text-brand-800">
        <Icon className="size-8" strokeWidth={1.5} />
      </div>
      <h2 className="text-[22px] font-semibold">{title}</h2>
      <p className="mt-2 text-ink-500">{text}</p>
      {cta && <div className="mt-6">{cta}</div>}
    </div>
  );
}

/* ---------- Social icons (lucide dropped brand marks) ---------- */
export const Social = {
  Instagram: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
  ),
  Facebook: (p) => (
    <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21h3z" /></svg>
  ),
  Linkedin: (p) => (
    <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M6.9 8.8H3.8V20h3.1V8.8zM5.3 3.8a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6zM20.2 13.5c0-3-1.6-4.9-4.2-4.9-1.4 0-2.4.8-2.8 1.5V8.8h-3V20h3.1v-5.9c0-1.5.6-2.6 2-2.6s1.8 1.1 1.8 2.6V20h3.1v-6.5z" /></svg>
  ),
  WhatsApp: (p) => (
    <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" /></svg>
  ),
};
