import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { Button } from './ui';

let locks = 0;
function useEscape(open, onClose) {
  useEffect(() => {
    if (!open) return;
    const on = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    locks++;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', on);
      if (--locks === 0) document.body.style.overflow = '';
    };
  }, [open, onClose]);
}

/** Right-side panel for record details and quick edits. */
export function Drawer({ open, onClose, title, subtitle, children, footer, width = 560, headerExtra }) {
  useEscape(open, onClose);
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-50 bg-[#06121f]/45 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 36 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-bg shadow-2xl"
            style={{ maxWidth: width }}
          >
            <header className="border-b border-border bg-surface px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="truncate font-sans text-lg font-bold tracking-normal">{title}</h2>
                  {subtitle && <div className="mt-0.5 text-sm text-ink-muted">{subtitle}</div>}
                </div>
                <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl transition hover:rotate-90 hover:bg-sand/60">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {headerExtra}
            </header>
            <div className="thin-scroll flex-1 overflow-y-auto p-5">{children}</div>
            {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-5 py-3">{footer}</footer>}
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  useEscape(open, onClose);
  const w = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' }[size];
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-[#06121f]/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className={cn('relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl', w)}
          >
            <header className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="font-sans text-lg font-bold tracking-normal">{title}</h2>
              <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-xl transition hover:rotate-90 hover:bg-sand/60">
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="thin-scroll overflow-y-auto p-5">{children}</div>
            {footer && <footer className="flex justify-end gap-2 border-t border-border bg-surface-2 px-5 py-3">{footer}</footer>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function Confirm({ open, onClose, onConfirm, title, text, confirmLabel = 'Confirm', danger }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            className={danger ? 'bg-danger text-white hover:brightness-110' : ''}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3">
        {danger && (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger">
            <AlertTriangle className="h-5 w-5" />
          </span>
        )}
        <div className="text-sm leading-relaxed text-ink-muted">{text}</div>
      </div>
    </Modal>
  );
}

/** Small anchored dropdown (row actions, filters, profile). */
export function Menu({ trigger, children, align = 'right', className }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const on = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const key = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', on);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', on);
      window.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <div onClick={() => setOpen((o) => !o)}>{trigger(open)}</div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className={cn('absolute z-40 mt-2 min-w-48 overflow-hidden rounded-xl border border-border bg-surface p-1 shadow-(--shadow-lift)', align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left', className)}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function MenuItem({ children, onClick, danger, icon, disabled }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition disabled:opacity-40 [&_svg]:h-4 [&_svg]:w-4', danger ? 'text-danger hover:bg-danger-soft' : 'text-ink hover:bg-sand/60')}
    >
      {icon}
      {children}
    </button>
  );
}

export const MenuDivider = () => <div className="my-1 h-px bg-border" />;
