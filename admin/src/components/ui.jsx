import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { forwardRef, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn, initials } from '@/lib/utils';

export const EASE = [0.22, 1, 0.36, 1];

/* ───────── Brand ───────── */
export function Mark({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#00338c" />
      <text x="29" y="52" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontStyle="italic" fontSize="38" fill="#fff">T</text>
      <path d="M49 21 L51.6 29.4 L60 32 L51.6 34.6 L49 43 L46.4 34.6 L38 32 L46.4 29.4 Z" fill="#2f9e01" />
    </svg>
  );
}

/* ───────── Button ───────── */
const variants = {
  primary: 'bg-primary text-primary-fg shadow-[0_8px_20px_-10px_rgb(11_42_74/0.7)] hover:bg-primary-hover',
  secondary: 'border border-border bg-surface text-ink hover:border-primary/40 hover:text-primary',
  ghost: 'text-ink-muted hover:bg-sand/60 hover:text-ink',
  danger: 'bg-danger-soft text-danger hover:bg-danger hover:text-white',
  soft: 'bg-primary-soft text-primary hover:bg-primary/15',
  success: 'bg-success text-white hover:brightness-110',
  whatsapp: 'bg-[#25d366] text-white hover:brightness-105',
};
const sizes = { xs: 'h-7 px-2.5 text-xs gap-1', sm: 'h-8 px-3 text-xs gap-1.5', md: 'h-10 px-4 text-sm gap-2', lg: 'h-11 px-5 text-sm gap-2', icon: 'h-9 w-9', 'icon-sm': 'h-8 w-8' };
const btnBase =
  'inline-flex shrink-0 items-center justify-center rounded-xl font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0';

export const Button = forwardRef(function Button({ className, variant = 'primary', size = 'md', type = 'button', ...p }, ref) {
  return <button ref={ref} type={type} className={cn(btnBase, variants[variant], sizes[size], className)} {...p} />;
});

export function ButtonLink({ to, href, className, variant = 'primary', size = 'md', children, ...p }) {
  const cls = cn(btnBase, variants[variant], sizes[size], className);
  if (href)
    return (
      <a href={href} className={cls} target="_blank" rel="noreferrer" {...p}>
        {children}
      </a>
    );
  return (
    <Link to={to} className={cls} {...p}>
      {children}
    </Link>
  );
}

export function IconButton({ label, className, children, ...p }) {
  return (
    <button type="button" aria-label={label} title={label} className={cn('grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition hover:bg-sand/60 hover:text-ink [&_svg]:h-4 [&_svg]:w-4', className)} {...p}>
      {children}
    </button>
  );
}

/* ───────── Card ───────── */
export function Card({ className, children, title, subtitle, action, padded = true, bodyClassName }) {
  return (
    <section className={cn('min-w-0 rounded-2xl border border-border bg-surface shadow-(--shadow-soft)', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="font-sans text-[0.95rem] font-bold tracking-normal">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn(padded && 'p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

/* ───────── Page header ───────── */
export function PageHeader({ title, subtitle, crumbs, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {crumbs && (
          <nav className="mb-1.5 flex flex-wrap items-center gap-1 text-xs text-ink-muted" aria-label="Breadcrumb">
            {crumbs.map(([l, h], i) => (
              <span key={l} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="h-3 w-3" />}
                {h ? (
                  <Link to={h} className="hover:text-primary">
                    {l}
                  </Link>
                ) : (
                  <span className="text-ink">{l}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-2xl font-semibold md:text-[1.8rem]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ───────── Badges ───────── */
const tones = {
  green: 'bg-success-soft text-success',
  amber: 'bg-warning-soft text-warning',
  red: 'bg-danger-soft text-danger',
  blue: 'bg-info-soft text-info',
  navy: 'bg-primary text-primary-fg',
  gray: 'bg-sand text-ink-muted',
  leaf: 'bg-leaf/15 text-leaf',
};

export function Badge({ children, tone = 'gray', dot, className }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', tones[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const statusTone = {
  Active: 'green', Delivered: 'green', Paid: 'green', Approved: 'green', Won: 'green',
  Draft: 'gray', Archived: 'gray', Returned: 'gray', Refunded: 'gray', Retail: 'gray', Lost: 'gray',
  Placed: 'blue', New: 'blue', Business: 'blue', Contacted: 'blue',
  Packed: 'amber', Shipped: 'amber', 'Out for delivery': 'amber', Pending: 'amber', Quoted: 'amber',
  Cancelled: 'red', Failed: 'red', Rejected: 'red', Blocked: 'red', 'Out of stock': 'red', 'Low stock': 'amber', 'In stock': 'green', Expired: 'gray', Scheduled: 'blue', Paused: 'gray',
};
export const StatusBadge = ({ status, className }) => (
  <Badge tone={statusTone[status] ?? 'gray'} dot className={className}>
    {status}
  </Badge>
);

/* ───────── Avatar ───────── */
const avatarTints = ['from-[#0b2a4a] to-[#1d78c8]', 'from-[#e0262d] to-[#a3191e]', 'from-[#7cb53b] to-[#4f7d1f]', 'from-[#1d78c8] to-[#103e6b]', 'from-amber-500 to-orange-600', 'from-teal-500 to-cyan-700'];
export function Avatar({ name = '', size = 36, className }) {
  const tint = avatarTints[(name.charCodeAt(0) || 0) % avatarTints.length];
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-full bg-linear-to-br font-bold text-white', tint, className)} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(name)}
    </span>
  );
}

/* ───────── Product thumbnail ───────── */
export function Thumb({ src, alt = '', size = 44, className }) {
  return (
    <span className={cn('photo-tile grid shrink-0 place-items-center overflow-hidden rounded-xl', className)} style={{ width: size, height: size }}>
      {src ? <img src={src} alt={alt} loading="lazy" className="h-full w-full object-contain p-1" /> : null}
    </span>
  );
}

/* ───────── Stat tile ───────── */
const statAccents = { navy: 'bg-primary-soft text-primary', blue: 'bg-info-soft text-info', red: 'bg-danger-soft text-danger', green: 'bg-success-soft text-success', amber: 'bg-warning-soft text-warning' };
export function Stat({ label, value, change, icon: Icon, hint = 'vs previous period', delay = 0, accent = 'navy', children, to }) {
  const up = (change ?? 0) >= 0;
  const body = (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.45, ease: EASE }}
      className="group relative h-full min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-(--shadow-soft) transition duration-300 hover:-translate-y-0.5 hover:shadow-(--shadow-lift)"
    >
      <span className="pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full bg-primary/[0.04] transition-transform duration-700 group-hover:scale-150" />
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.82rem] font-medium text-ink-muted">{label}</p>
        <span className={cn('grid h-9 w-9 place-items-center rounded-xl', statAccents[accent])}>
          <Icon className="h-[1.1rem] w-[1.1rem]" />
        </span>
      </div>
      <p className="tabular mt-1.5 font-display text-[1.7rem] font-semibold tracking-tight text-ink">{value}</p>
      <div className="mt-1 flex items-center gap-1.5 text-xs">
        {change !== undefined && (
          <span className={cn('inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold', up ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
            {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {Math.abs(change)}%
          </span>
        )}
        <span className="truncate text-ink-muted">{hint}</span>
      </div>
      {children}
    </motion.div>
  );
  return to ? (
    <Link to={to} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

/* ───────── Form fields ───────── */
export const inputCls =
  'h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink outline-none transition placeholder:text-ink-muted/60 hover:border-ink-muted/40 focus:border-accent focus:ring-4 focus:ring-accent/10 disabled:opacity-60';

export function Field({ label, hint, children, className, required, error }) {
  return (
    <label className={cn('block min-w-0', className)}>
      {label && (
        <span className="mb-1.5 block text-[0.8rem] font-semibold text-ink-2">
          {label} {required && <span className="text-danger">*</span>}
        </span>
      )}
      {children}
      {error ? <span className="mt-1 block text-xs text-danger">{error}</span> : hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
    </label>
  );
}

export const Input = forwardRef(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cn(inputCls, className)} {...p} />;
});

/** Input with a fixed prefix/suffix (₹, %, kg). */
export function AffixInput({ prefix, suffix, className, ...p }) {
  return (
    <div className={cn('flex h-10 items-center overflow-hidden rounded-xl border border-border bg-surface transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10', className)}>
      {prefix && <span className="grid h-full place-items-center border-r border-border bg-surface-2 px-3 text-sm text-ink-muted">{prefix}</span>}
      <input className="tabular h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" {...p} />
      {suffix && <span className="grid h-full place-items-center border-l border-border bg-surface-2 px-3 text-sm text-ink-muted">{suffix}</span>}
    </div>
  );
}

export function Textarea({ className, ...p }) {
  return <textarea className={cn(inputCls, 'h-auto py-2.5 leading-relaxed', className)} {...p} />;
}

export function Select({ className, children, ...p }) {
  return (
    <select
      className={cn(inputCls, 'cursor-pointer appearance-none pr-9', className)}
      style={{
        backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23868a90' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 10px center',
        backgroundSize: '16px',
      }}
      {...p}
    >
      {children}
    </select>
  );
}

export function Toggle({ checked, onChange, label, size = 'md' }) {
  const s = size === 'sm' ? { w: 'h-5 w-9', k: 'h-4 w-4' } : { w: 'h-6 w-11', k: 'h-5 w-5' };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={cn('relative shrink-0 rounded-full transition-colors duration-300', s.w, checked ? 'bg-success' : 'bg-sand')}
    >
      <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 32 }} className={cn('absolute top-0.5 rounded-full bg-white shadow', s.k, checked ? 'right-0.5' : 'left-0.5')} />
    </button>
  );
}

/** Toggle with title + description — for settings rows. */
export function ToggleRow({ title, text, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        {text && <p className="mt-0.5 text-xs text-ink-muted">{text}</p>}
      </div>
      <Toggle checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

export function Checkbox({ checked, onChange, label, indeterminate }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={cn('grid h-[1.15rem] w-[1.15rem] shrink-0 place-items-center rounded-md border-2 transition', checked || indeterminate ? 'border-primary bg-primary text-primary-fg' : 'border-border bg-surface hover:border-primary/60')}
    >
      {indeterminate ? (
        <span className="h-0.5 w-2 rounded bg-current" />
      ) : (
        checked && (
          <svg viewBox="0 0 12 12" className="h-2.5 w-2.5">
            <path d="M2 6.5 4.8 9 10 3" stroke="currentColor" strokeWidth="2" fill="none" />
          </svg>
        )
      )}
    </button>
  );
}

/** Free-text chips (features, tags, option values). Enter or comma adds. */
export function TagInput({ value = [], onChange, placeholder = 'Type and press Enter', className }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const v = draft.trim().replace(/,$/, '');
    if (v && !value.includes(v)) onChange([...value, v]);
    setDraft('');
  };
  return (
    <div className={cn('flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface px-2 py-1.5 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10', className)}>
      <AnimatePresence initial={false}>
        {value.map((t) => (
          <motion.span key={t} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="inline-flex items-center gap-1 rounded-lg bg-primary-soft py-0.5 pr-1 pl-2 text-xs font-semibold text-primary">
            {t}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="rounded p-0.5 hover:bg-primary/10">
              <X className="h-3 w-3" />
            </button>
          </motion.span>
        ))}
      </AnimatePresence>
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add();
          } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={add}
        placeholder={value.length ? '' : placeholder}
        className="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-ink-muted/60"
      />
    </div>
  );
}

/* ───────── Tabs ───────── */
export function Tabs({ tabs, value, onChange, className }) {
  const id = useId();
  const ref = useRef(null);
  const [edge, setEdge] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, [measure, tabs.length]);

  useEffect(() => {
    const el = ref.current;
    const btn = el?.querySelector('[aria-selected="true"]');
    if (!el || !btn) return;
    const pad = 40;
    if (btn.offsetLeft - pad < el.scrollLeft) el.scrollTo({ left: btn.offsetLeft - pad, behavior: 'smooth' });
    else if (btn.offsetLeft + btn.offsetWidth + pad > el.scrollLeft + el.clientWidth) el.scrollTo({ left: btn.offsetLeft + btn.offsetWidth + pad - el.clientWidth, behavior: 'smooth' });
  }, [value]);

  const nudge = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.6, behavior: 'smooth' });

  return (
    <div className={cn('relative border-b border-border', className)}>
      <div ref={ref} className="no-scrollbar flex gap-1 overflow-x-auto" role="tablist">
        {tabs.map(([v, label, count]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={value === v}
            onClick={() => onChange(v)}
            className={cn('relative flex shrink-0 items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold transition-colors', value === v ? 'text-primary' : 'text-ink-muted hover:text-ink')}
          >
            {label}
            {count !== undefined && <span className={cn('tabular rounded-full px-1.5 text-[0.7rem]', value === v ? 'bg-primary-soft' : 'bg-sand')}>{count}</span>}
            {value === v && <motion.span layoutId={`tab-${id}`} className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          </button>
        ))}
      </div>
      {['left', 'right'].map((side) => (
        <AnimatePresence key={side}>
          {edge[side] && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={cn('pointer-events-none absolute inset-y-0 flex w-16 items-center', side === 'left' ? 'left-0 justify-start bg-linear-to-r' : 'right-0 justify-end bg-linear-to-l', 'from-bg via-bg/90 to-transparent')}
            >
              <button
                type="button"
                onClick={() => nudge(side === 'left' ? -1 : 1)}
                aria-label={side === 'left' ? 'Previous tabs' : 'More tabs'}
                className="pointer-events-auto grid h-7 w-7 place-items-center rounded-full border border-border bg-surface text-ink-muted shadow-(--shadow-soft) transition hover:text-primary"
              >
                {side === 'left' ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      ))}
    </div>
  );
}

/** Segmented pill switcher. options: string[] or [value,label][] */
export function Segmented({ options, value, onChange, size = 'sm' }) {
  const id = useId();
  const opts = options.map((o) => (Array.isArray(o) ? o : [o, o]));
  return (
    <div className="inline-flex rounded-xl border border-border bg-surface p-0.5">
      {opts.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={cn('relative flex items-center gap-1.5 rounded-lg font-semibold transition-colors [&_svg]:h-3.5 [&_svg]:w-3.5', size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm', value === v ? 'text-primary-fg' : 'text-ink-muted hover:text-ink')}
        >
          {value === v && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-lg bg-primary" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
          <span className="relative flex items-center gap-1.5">{label}</span>
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-primary-soft text-primary">
        <Icon className="h-6 w-6" />
      </span>
      <p className="mt-4 font-bold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Progress({ value, tone = 'primary', className }) {
  const c = { primary: 'bg-primary', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', info: 'bg-info' }[tone];
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-sand', className)}>
      <motion.div className={cn('h-full rounded-full', c)} initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, value))}%` }} transition={{ duration: 0.9, ease: EASE }} />
    </div>
  );
}

/** Fades content in when a page mounts. */
export function Page({ children, className }) {
  return <div className={cn('animate-fade-in', className)}>{children}</div>;
}

export function Kbd({ children }) {
  return <kbd className="rounded-md border border-border bg-surface-2 px-1.5 py-0.5 font-sans text-[0.65rem] font-semibold text-ink-muted">{children}</kbd>;
}

/** Label / value row used in drawers. */
export function Detail({ label, children, className }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 py-2 text-sm', className)}>
      <span className="shrink-0 text-ink-muted">{label}</span>
      <span className="min-w-0 text-right font-medium break-words">{children}</span>
    </div>
  );
}

/** Sticky bottom save bar for editors with unsaved changes. */
export function SaveBar({ dirty, onSave, onReset, saving, label = 'You have unsaved changes' }) {
  return (
    <AnimatePresence>
      {dirty && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          className="fixed inset-x-0 bottom-4 z-40 mx-auto flex w-[min(640px,calc(100%-2rem))] items-center gap-3 rounded-2xl border border-border bg-surface/95 py-2.5 pr-2.5 pl-4 shadow-(--shadow-lift) backdrop-blur-xl"
        >
          <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-warning" />
          <p className="flex-1 truncate text-sm font-semibold">{label}</p>
          {onReset && (
            <Button variant="ghost" size="sm" onClick={onReset}>
              Discard
            </Button>
          )}
          <Button size="sm" onClick={onSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Skeleton({ className }) {
  return <div className={cn('skeleton rounded-xl', className)} />;
}

export { AnimatePresence, motion };
