import { AnimatePresence, motion } from 'framer-motion';
import { ChevronsLeft, ExternalLink, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { CLIENT_SITE_URL } from '@/config';
import { cn } from '@/lib/utils';
import { useNavCounts } from '@/store/derived';
import { useUi } from '@/store/ui';
import { Mark } from '../ui';
import logoUrl from '@/assets/toopshine-logo.webp';
import { navGroups } from './nav';

function Brand({ collapsed }) {
  return (
    <div className={cn('flex h-16 items-center gap-2.5 px-4', collapsed && 'justify-center px-0')}>
      <AnimatePresence initial={false} mode="wait">
        {collapsed ? (
          <motion.span key="mark" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="shrink-0">
            <Mark className="h-9 w-9" />
          </motion.span>
        ) : (
          <motion.div key="logo" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }} className="flex min-w-0 items-center gap-2 leading-none">
            {/* white chip keeps the navy logo readable in dark mode */}
            <span className="shrink-0 rounded-lg bg-white px-1.5 py-1">
              <img src={logoUrl} alt="Toopshine" width="517" height="180" className="h-8 w-auto" draggable="false" />
            </span>
            <span className="text-[0.58rem] font-bold tracking-[0.24em] text-ink-muted uppercase">Admin</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavList({ collapsed, onNavigate }) {
  const counts = useNavCounts();
  return (
    <nav className="thin-scroll flex-1 overflow-x-hidden overflow-y-auto px-3 pb-4" aria-label="Admin">
      {navGroups.map((g) => (
        <div key={g.title} className="mt-4 first:mt-1">
          {!collapsed ? <p className="mb-1.5 px-3 text-[0.64rem] font-bold tracking-[0.16em] text-ink-muted/80 uppercase">{g.title}</p> : <div className="mx-3 mb-2 h-px bg-border" />}
          <ul className="space-y-0.5">
            {g.items.map(({ to, label, icon: I, badge: badgeKey, tone }) => {
              const badge = badgeKey && counts[badgeKey] ? counts[badgeKey] : undefined;
              return (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    onClick={onNavigate}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) =>
                      cn('group relative flex h-9 items-center gap-3 rounded-xl px-3 text-[0.86rem] font-semibold transition-colors', isActive ? 'text-primary' : 'text-ink-muted hover:bg-sand/50 hover:text-ink', collapsed && 'justify-center px-0')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-primary-soft" transition={{ type: 'spring', stiffness: 450, damping: 36 }} />}
                        {isActive && <motion.span layoutId="nav-bar" className="absolute top-1.5 bottom-1.5 -left-3 w-1 rounded-r-full bg-accent" transition={{ type: 'spring', stiffness: 450, damping: 36 }} />}
                        <I className="relative h-[1.1rem] w-[1.1rem] shrink-0 transition-transform group-hover:scale-110" />
                        {!collapsed && <span className="relative flex-1 truncate">{label}</span>}
                        {badge !== undefined &&
                          (collapsed ? (
                            <span className={cn('absolute top-1 right-1.5 h-2 w-2 rounded-full', tone === 'warning' ? 'bg-warning' : 'bg-ruby')} />
                          ) : (
                            <span className={cn('tabular relative min-w-5 rounded-full px-1.5 text-center text-[0.65rem] leading-[1.15rem] font-bold text-white', tone === 'warning' ? 'bg-warning' : 'bg-ruby')}>{badge}</span>
                          ))}
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar({ mobileOpen, onClose }) {
  const { collapsed, toggleCollapsed } = useUi();
  return (
    <>
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 76 : 264 }}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        className="no-print sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface lg:flex"
      >
        <Brand collapsed={collapsed} />
        <NavList collapsed={collapsed} />
        <div className="border-t border-border p-3">
          <a
            href={CLIENT_SITE_URL}
            target="_blank"
            rel="noreferrer"
            title={collapsed ? 'View store' : undefined}
            className={cn('mb-1 flex h-9 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink-muted hover:bg-sand/50 hover:text-ink', collapsed && 'justify-center px-0')}
          >
            <ExternalLink className="h-4 w-4" /> {!collapsed && 'View store'}
          </a>
          <button onClick={toggleCollapsed} className={cn('flex h-9 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink-muted hover:bg-sand/50 hover:text-ink', collapsed && 'justify-center px-0')}>
            <ChevronsLeft className={cn('h-4 w-4 transition-transform duration-300', collapsed && 'rotate-180')} /> {!collapsed && 'Collapse'}
          </button>
        </div>
      </motion.aside>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-[#06121f]/45 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 36 }}
              className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-surface shadow-2xl lg:hidden"
            >
              <div className="flex items-center justify-between pr-3">
                <Brand collapsed={false} />
                <button onClick={onClose} aria-label="Close menu" className="grid h-9 w-9 place-items-center rounded-xl hover:bg-sand/60">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <NavList collapsed={false} onNavigate={onClose} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
