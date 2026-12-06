import { motion } from 'framer-motion';
import { Copy, Pencil, Plus, Shuffle, Tag, Trash2, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Confirm, Drawer } from '@/components/overlay';
import { AffixInput, Badge, Button, EASE, EmptyState, Field, IconButton, Input, Page, PageHeader, Progress, Segmented, Toggle } from '@/components/ui';
import { cn, fmtDate, inr } from '@/lib/utils';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';

const state = (c) => (!c.active ? 'Paused' : new Date(c.expires) < new Date() ? 'Expired' : c.limit && c.used >= c.limit ? 'Used up' : 'Active');
const label = (c) => (c.type === 'percent' ? `${c.value}% off` : c.type === 'flat' ? `${inr(c.value)} off` : 'Free shipping');

function CouponDrawer({ coupon, open, onClose }) {
  const coupons = useDB((s) => s.coupons);
  const saveCoupon = useDB((s) => s.saveCoupon);
  const [c, setC] = useState(coupon);
  useEffect(() => setC(coupon), [coupon]);
  if (!c) return null;
  const isNew = !c.id;
  const set = (patch) => setC((x) => ({ ...x, ...patch }));
  const save = () => {
    const code = c.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,16}$/.test(code)) return toast('Code: 3–16 letters or numbers', 'error');
    if (coupons.some((x) => x.code === code && x.id !== c.id)) return toast('That code already exists', 'error');
    if (c.type !== 'shipping' && !c.value) return toast('Set a discount value', 'error');
    saveCoupon({ ...c, code })
      .then(() => {
        toast(isNew ? `Coupon ${code} created` : 'Coupon saved');
        onClose();
      })
      .catch(() => {});
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isNew ? 'New coupon' : c.code}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>{isNew ? 'Create coupon' : 'Save'}</Button>
        </>
      }
    >
      <div className="space-y-5">
        <Field label="Code" required hint="Customers type this at checkout.">
          <div className="flex gap-2">
            <Input value={c.code} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} className="font-mono text-base font-bold tracking-widest" placeholder="SAVE10" />
            <Button variant="secondary" size="icon" aria-label="Generate code" title="Generate" onClick={() => set({ code: 'TG' + Math.random().toString(36).slice(2, 8).toUpperCase() })}>
              <Shuffle />
            </Button>
          </div>
        </Field>
        <Field label="Discount type">
          <Segmented
            size="md"
            options={[
              ['percent', '% off'],
              ['flat', '₹ off'],
              ['shipping', <><Truck /> Free shipping</>],
            ]}
            value={c.type}
            onChange={(type) => set({ type })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          {c.type !== 'shipping' && (
            <Field label="Value">
              <AffixInput {...(c.type === 'percent' ? { suffix: '%' } : { prefix: '₹' })} type="number" min="0" value={c.value || ''} onChange={(e) => set({ value: Number(e.target.value) })} />
            </Field>
          )}
          {c.type === 'percent' && (
            <Field label="Max discount" hint="0 = no cap">
              <AffixInput prefix="₹" type="number" min="0" value={c.maxDiscount || ''} onChange={(e) => set({ maxDiscount: Number(e.target.value) })} />
            </Field>
          )}
          <Field label="Minimum order">
            <AffixInput prefix="₹" type="number" min="0" value={c.minOrder || ''} onChange={(e) => set({ minOrder: Number(e.target.value) })} />
          </Field>
          <Field label="Expires on">
            <Input type="date" value={c.expires.slice(0, 10)} onChange={(e) => set({ expires: new Date(e.target.value + 'T23:59:59').toISOString() })} />
          </Field>
          <Field label="Total uses" hint="0 = unlimited">
            <Input type="number" min="0" value={c.limit} onChange={(e) => set({ limit: Number(e.target.value) })} />
          </Field>
          <Field label="Per customer" hint="0 = unlimited">
            <Input type="number" min="0" value={c.perCustomer} onChange={(e) => set({ perCustomer: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Internal description">
          <Input value={c.description} onChange={(e) => set({ description: e.target.value })} placeholder="e.g. Diwali campaign for hospitals" />
        </Field>
        <div className="flex items-center justify-between rounded-xl bg-surface-2 p-3">
          <span className="text-sm font-semibold">Active</span>
          <Toggle checked={c.active} onChange={(active) => set({ active })} />
        </div>
      </div>
    </Drawer>
  );
}

export default function Coupons() {
  const coupons = useDB((s) => s.coupons);
  const toggleCoupon = useDB((s) => s.toggleCoupon);
  const deleteCoupon = useDB((s) => s.deleteCoupon);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [filter, setFilter] = useState('All');
  const list = coupons.filter((c) => filter === 'All' || state(c) === filter);

  return (
    <Page>
      <PageHeader
        title="Coupons"
        subtitle="Discount codes for checkout. Bulk tier pricing applies separately."
        actions={
          <Button onClick={() => setEdit({ id: '', code: '', type: 'percent', value: 10, minOrder: 0, maxDiscount: 0, limit: 0, used: 0, perCustomer: 1, expires: new Date(Date.now() + 30 * 86400000).toISOString(), active: true, description: '' })}>
            <Plus /> New coupon
          </Button>
        }
      />
      <div className="mb-4">
        <Segmented options={['All', 'Active', 'Paused', 'Expired']} value={filter} onChange={setFilter} />
      </div>
      {list.length === 0 ? (
        <EmptyState icon={Tag} title="No coupons here" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c, i) => {
            const st = state(c);
            return (
              <motion.div
                key={c.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, ease: EASE }}
                className={cn('group relative overflow-hidden rounded-2xl border border-border bg-surface shadow-(--shadow-soft) transition hover:shadow-(--shadow-lift)', st !== 'Active' && 'opacity-75')}
              >
                {/* ticket notch */}
                <span className="absolute top-[4.6rem] -left-2.5 h-5 w-5 rounded-full border border-border bg-bg" />
                <span className="absolute top-[4.6rem] -right-2.5 h-5 w-5 rounded-full border border-border bg-bg" />
                <div className="flex items-start justify-between gap-3 bg-linear-to-br from-primary-soft to-transparent p-4 pb-5">
                  <div>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(c.code);
                        toast(`${c.code} copied`, 'info');
                      }}
                      className="group/code flex items-center gap-1.5 font-mono text-lg font-bold tracking-widest text-primary"
                    >
                      {c.code} <Copy className="h-3.5 w-3.5 opacity-0 transition group-hover/code:opacity-60" />
                    </button>
                    <p className="font-display text-xl font-semibold">{label(c)}</p>
                  </div>
                  <Badge tone={st === 'Active' ? 'green' : st === 'Paused' ? 'gray' : 'amber'} dot>
                    {st}
                  </Badge>
                </div>
                <div className="border-t border-dashed border-border p-4 pt-4">
                  <p className="line-clamp-1 text-sm text-ink-muted">{c.description || '—'}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <span className="text-ink-muted">
                      Min order <b className="text-ink">{c.minOrder ? inr(c.minOrder) : 'none'}</b>
                    </span>
                    <span className="text-right text-ink-muted">
                      Ends <b className="text-ink">{fmtDate(c.expires)}</b>
                    </span>
                  </div>
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-xs text-ink-muted">
                      <span>
                        Used <b className="tabular text-ink">{c.used}</b>
                        {c.limit ? ` / ${c.limit}` : ''}
                      </span>
                      {c.limit > 0 && <span>{Math.round((c.used / c.limit) * 100)}%</span>}
                    </div>
                    <Progress value={c.limit ? (c.used / c.limit) * 100 : Math.min(100, c.used / 3)} tone={c.limit && c.used >= c.limit ? 'warning' : 'info'} />
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <Toggle size="sm" checked={c.active} label="Active" onChange={(active) => (toggleCoupon(c, active), toast(active ? `${c.code} activated` : `${c.code} paused`, 'info'))} />
                    <div className="flex gap-1">
                      <IconButton label="Edit" onClick={() => setEdit(c)}>
                        <Pencil />
                      </IconButton>
                      <IconButton label="Delete" className="hover:bg-danger-soft hover:text-danger" onClick={() => setDel(c)}>
                        <Trash2 />
                      </IconButton>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
      <CouponDrawer coupon={edit} open={!!edit} onClose={() => setEdit(null)} />
      <Confirm open={!!del} onClose={() => setDel(null)} danger title={`Delete ${del?.code}?`} confirmLabel="Delete" text="Customers won’t be able to use this code any more. Past orders keep their discount." onConfirm={() => (deleteCoupon(del.id), toast('Coupon deleted', 'info'))} />
    </Page>
  );
}
