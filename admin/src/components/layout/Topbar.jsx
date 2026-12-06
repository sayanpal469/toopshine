import { AnimatePresence, motion } from 'framer-motion';
import { Bell, ChevronDown, CornerDownLeft, LogOut, Menu as MenuIcon, Moon, Package, Plus, Search, Settings, ShoppingBag, Sun, UserRound, Users } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cn, inr, timeAgo } from '@/lib/utils';
import { useDB } from '@/store/db';
import { useAlerts } from '@/store/derived';
import { useAuth, useUi } from '@/store/ui';
import { Menu, MenuDivider, MenuItem } from '../overlay';
import { Avatar, Kbd } from '../ui';
import { allNavItems } from './nav';

const toneDot = { danger: 'bg-danger', warning: 'bg-warning', info: 'bg-info', success: 'bg-success' };

/** Ctrl/⌘ + K: jump to any page, product, order or customer. */
function CommandPalette({ open, onClose }) {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const nav = useNavigate();
  const ref = useRef(null);
  const listRef = useRef(null);
  const products = useDB((s) => s.products);
  const orders = useDB((s) => s.orders);
  const customers = useDB((s) => s.customers);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    const pages = allNavItems.map((i) => ({ to: i.to, label: i.label, sub: i.group, icon: i.icon }));
    const actions = [
      { to: '/products/new', label: 'Add new product', sub: 'Action', icon: Plus },
      { to: '/orders?new=1', label: 'Create manual order', sub: 'Action', icon: Plus },
    ];
    if (!s) return [...actions, ...pages].slice(0, 12);
    const match = (t) => t.toLowerCase().includes(s);
    return [
      ...[...actions, ...pages].filter((i) => match(i.label + ' ' + i.sub)),
      ...products.filter((p) => match(p.name + ' ' + p.code)).slice(0, 5).map((p) => ({ to: `/products/${p.id}`, label: p.name, sub: `Product · ${p.code}`, icon: ShoppingBag })),
      ...orders.filter((o) => match(o.id + ' ' + o.name + ' ' + o.phone)).slice(0, 5).map((o) => ({ to: `/orders?open=${o.id}`, label: `${o.id} · ${o.name}`, sub: `Order · ${inr(o.total)}`, icon: Package })),
      ...customers.filter((c) => match(c.name + ' ' + c.company + ' ' + c.phone)).slice(0, 4).map((c) => ({ to: `/customers?open=${c.id}`, label: c.name, sub: c.company || 'Customer', icon: Users })),
    ].slice(0, 14);
  }, [q, products, orders, customers]);

  useEffect(() => {
    if (open) {
      setQ('');
      setIdx(0);
      setTimeout(() => ref.current?.focus(), 50);
    }
  }, [open]);
  useEffect(() => setIdx(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${idx}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [idx]);

  const go = (to) => {
    nav(to);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh]">
          <motion.div className="absolute inset-0 bg-[#06121f]/45 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-border px-4">
              <Search className="h-5 w-5 text-accent" />
              <input
                ref={ref}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') (e.preventDefault(), setIdx((i) => Math.min(results.length - 1, i + 1)));
                  if (e.key === 'ArrowUp') (e.preventDefault(), setIdx((i) => Math.max(0, i - 1)));
                  if (e.key === 'Enter' && results[idx]) go(results[idx].to);
                  if (e.key === 'Escape') onClose();
                }}
                placeholder="Search pages, products, orders, customers…"
                className="h-14 flex-1 bg-transparent text-[0.95rem] outline-none"
              />
              <Kbd>Esc</Kbd>
            </div>
            <ul ref={listRef} className="thin-scroll max-h-[52vh] overflow-y-auto p-2">
              {results.length === 0 && <li className="py-10 text-center text-sm text-ink-muted">No matches for “{q}”</li>}
              {results.map((r, i) => (
                <li key={r.to + r.label} data-i={i}>
                  <button onMouseEnter={() => setIdx(i)} onClick={() => go(r.to)} className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors', i === idx ? 'bg-primary-soft text-primary' : 'text-ink')}>
                    <r.icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 truncate font-medium">{r.label}</span>
                    <span className="shrink-0 text-xs text-ink-muted">{r.sub}</span>
                    {i === idx && <CornerDownLeft className="h-3.5 w-3.5" />}
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-3 border-t border-border bg-surface-2 px-4 py-2 text-[0.7rem] text-ink-muted">
              <span className="flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> navigate
              </span>
              <span className="flex items-center gap-1">
                <Kbd>↵</Kbd> open
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

const SEEN_KEY = 'tg-admin-seen-alerts';

export function Topbar({ onMenu }) {
  const { theme, toggleTheme } = useUi();
  const { user, signOut } = useAuth();
  const nav = useNavigate();
  const [palette, setPalette] = useState(false);
  const alerts = useAlerts();
  const [seen, setSeen] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    } catch {
      return [];
    }
  });
  const unseen = alerts.filter((a) => !seen.includes(a.id));
  const markRead = () => {
    const ids = alerts.map((a) => a.id);
    setSeen(ids);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
    } catch {
      /* private mode */
    }
  };

  useEffect(() => {
    const on = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-bg/80 px-4 backdrop-blur-xl md:px-6">
      <button onClick={onMenu} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-sand/60 lg:hidden" aria-label="Open menu">
        <MenuIcon className="h-5 w-5" />
      </button>

      <button onClick={() => setPalette(true)} className="group flex h-10 flex-1 items-center gap-2.5 rounded-xl border border-border bg-surface px-3 text-sm text-ink-muted transition hover:border-accent/40 hover:shadow-(--shadow-soft) md:max-w-sm">
        <Search className="h-4 w-4 transition group-hover:text-accent" />
        <span className="flex-1 truncate text-left">Search orders, products…</span>
        <span className="hidden items-center gap-1 md:flex">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      <div className="ml-auto flex items-center gap-1">
        <button onClick={toggleTheme} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-sand/60" aria-label="Toggle dark mode" title="Toggle theme">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={theme} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
              {theme === 'dark' ? <Sun className="h-[1.15rem] w-[1.15rem]" /> : <Moon className="h-[1.15rem] w-[1.15rem]" />}
            </motion.span>
          </AnimatePresence>
        </button>

        <Menu
          className="w-[22rem] max-w-[calc(100vw-2rem)]"
          trigger={() => (
            <button className="relative grid h-10 w-10 place-items-center rounded-xl hover:bg-sand/60" aria-label="Notifications">
              <Bell className="h-[1.15rem] w-[1.15rem]" />
              {unseen.length > 0 && (
                <span className="absolute top-1.5 right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ruby px-1 text-[0.6rem] font-bold text-white ring-2 ring-bg">{unseen.length}</span>
              )}
            </button>
          )}
        >
          {(close) => (
            <div>
              <div className="flex items-center justify-between px-3 py-2">
                <p className="text-sm font-bold">Alerts</p>
                <button onClick={markRead} className="text-xs font-semibold text-accent">
                  Mark all read
                </button>
              </div>
              {alerts.length === 0 && <p className="px-3 py-6 text-center text-sm text-ink-muted">All clear ✨</p>}
              {alerts.map((n) => (
                <Link key={n.id} to={n.href} onClick={close} className={cn('flex gap-3 rounded-lg px-3 py-2.5 transition hover:bg-sand/50', !seen.includes(n.id) && 'bg-primary-soft/40')}>
                  <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', toneDot[n.tone])} />
                  <span className="min-w-0 flex-1 text-sm">
                    <b className="block font-semibold">{n.title}</b>
                    <span className="block truncate text-xs text-ink-muted">{n.body}</span>
                  </span>
                  <span className="shrink-0 text-[0.65rem] text-ink-muted">{timeAgo(n.at)}</span>
                </Link>
              ))}
            </div>
          )}
        </Menu>

        <Menu
          trigger={(open) => (
            <button className="ml-1 flex items-center gap-2 rounded-xl py-1 pr-2 pl-1 hover:bg-sand/60">
              <Avatar name={user?.name ?? 'Admin'} size={32} />
              <span className="hidden text-left leading-tight md:block">
                <b className="block text-sm font-semibold">{user?.name}</b>
                <span className="text-[0.7rem] text-ink-muted">Store admin</span>
              </span>
              <ChevronDown className={cn('hidden h-4 w-4 text-ink-muted transition md:block', open && 'rotate-180')} />
            </button>
          )}
        >
          {(close) => (
            <>
              <div className="border-b border-border px-3 py-2 text-xs text-ink-muted">{user?.email}</div>
              <MenuItem icon={<UserRound />} onClick={() => (close(), nav('/settings?tab=account'))}>
                My account
              </MenuItem>
              <MenuItem icon={<Settings />} onClick={() => (close(), nav('/settings'))}>
                Settings
              </MenuItem>
              <MenuDivider />
              <MenuItem
                danger
                icon={<LogOut />}
                onClick={() => {
                  close();
                  signOut();
                  nav('/login');
                }}
              >
                Sign out
              </MenuItem>
            </>
          )}
        </Menu>
      </div>

      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </header>
  );
}
