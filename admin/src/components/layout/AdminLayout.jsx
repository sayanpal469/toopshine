import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, RotateCw, WifiOff, X, XCircle } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useDB } from '@/store/db';
import { useAuth, useUi } from '@/store/ui';
import { Button, Skeleton } from '../ui';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function Toasts() {
  const { toasts, dismiss } = useUi();
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[90] flex flex-col items-end gap-2">
      <AnimatePresence>
        {toasts.map((t) => {
          const I = t.tone === 'error' ? XCircle : t.tone === 'info' ? Info : CheckCircle2;
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: 40, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.18 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-xl border border-border bg-surface py-2.5 pr-2 pl-3.5 text-sm font-medium shadow-(--shadow-lift)"
            >
              <I className={cn('h-5 w-5 shrink-0', t.tone === 'error' ? 'text-danger' : t.tone === 'info' ? 'text-info' : 'text-success')} />
              <span className="flex-1">{t.text}</span>
              {t.action && (
                <button
                  onClick={() => {
                    t.action.onClick();
                    dismiss(t.id);
                  }}
                  className="rounded-lg px-2 py-1 text-xs font-bold text-accent hover:bg-accent-soft"
                >
                  {t.action.label}
                </button>
              )}
              <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="grid h-6 w-6 place-items-center rounded-md text-ink-muted hover:bg-sand/60">
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

function PageLoader() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}

function LoadFailed({ message, onRetry }) {
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-sm text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-danger-soft text-danger">
          <WifiOff className="h-6 w-6" />
        </span>
        <p className="mt-4 font-bold">Couldn’t load the admin</p>
        <p className="mt-1 text-sm text-ink-muted">{message}</p>
        <Button className="mt-5" onClick={onRetry}>
          <RotateCw /> Try again
        </Button>
      </div>
      <Toasts />
    </div>
  );
}

export function AdminLayout() {
  const token = useAuth((s) => s.token);
  const { ready, loadError, load, reset } = useDB();
  const [mobile, setMobile] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setMobile(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (token && !ready) load();
    if (!token) reset();
  }, [token, ready, load, reset]);

  if (!token) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (loadError) return <LoadFailed message={loadError} onRetry={() => load()} />;
  if (!ready)
    return (
      <div className="flex min-h-dvh">
        <div className="hidden w-[264px] shrink-0 border-r border-border bg-surface lg:block" />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 md:px-6">
          <PageLoader />
        </main>
      </div>
    );

  return (
    <div className="flex min-h-dvh">
      <Sidebar mobileOpen={mobile} onClose={() => setMobile(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMobile(true)} />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 pb-24 md:px-6 md:py-8">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <Toasts />
    </div>
  );
}
