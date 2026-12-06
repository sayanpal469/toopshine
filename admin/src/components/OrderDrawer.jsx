import { motion } from 'framer-motion';
import { Ban, Building2, Check, Copy, CreditCard, ExternalLink, FileText, MapPin, MessageCircle, Phone, RotateCcw, Truck, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { COURIERS, ORDER_FLOW, PAY_METHODS } from '@/lib/constants';
import { printInvoice } from '@/lib/invoice';
import { cn, fmtDateTime, inr } from '@/lib/utils';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { Confirm, Drawer, Modal } from './overlay';
import { AffixInput, Badge, Button, Detail, Field, Input, Select, StatusBadge, Textarea, Thumb } from './ui';

function Stepper({ status }) {
  const idx = ORDER_FLOW.indexOf(status);
  const stopped = status === 'Cancelled' || status === 'Returned';
  return (
    <div className="mt-4 flex items-center">
      {ORDER_FLOW.map((s, i) => {
        const done = !stopped && i <= idx;
        return (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <motion.span
                initial={false}
                animate={{ scale: i === idx && !stopped ? [1, 1.15, 1] : 1 }}
                transition={{ duration: 0.5 }}
                className={cn('grid h-7 w-7 place-items-center rounded-full border-2 text-[0.65rem] font-bold transition-colors', done ? 'border-success bg-success text-white' : 'border-border bg-surface text-ink-muted')}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </motion.span>
              <span className={cn('hidden text-[0.65rem] font-semibold whitespace-nowrap sm:block', done ? 'text-ink' : 'text-ink-muted')}>{s === 'Out for delivery' ? 'Out for dlv.' : s}</span>
            </div>
            {i < ORDER_FLOW.length - 1 && (
              <div className="mx-1 mb-0 h-0.5 flex-1 overflow-hidden rounded bg-border sm:mb-5">
                <motion.div className="h-full bg-success" initial={false} animate={{ width: !stopped && i < idx ? '100%' : '0%' }} transition={{ duration: 0.5 }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ShipModal({ order, open, onClose }) {
  const shipOrder = useDB((s) => s.shipOrder);
  const [courier, setCourier] = useState(COURIERS[0]);
  const [awb, setAwb] = useState('');
  useEffect(() => {
    if (open && order) {
      setCourier(order.address?.city === 'Kolkata' ? 'Own fleet (Kolkata)' : COURIERS[0]);
      setAwb('');
    }
  }, [open, order]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Ship ${order?.id ?? ''}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={awb.trim().length < 6}
            onClick={() => {
              shipOrder(order.id, courier, awb.trim())
                .then(() => {
                  toast(`${order.id} marked as shipped`);
                  onClose();
                })
                .catch(() => {});
            }}
          >
            <Truck /> Confirm shipment
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Courier">
          <Select value={courier} onChange={(e) => setCourier(e.target.value)}>
            {COURIERS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="AWB / tracking number" required hint="The customer gets this in their order SMS & WhatsApp.">
          <Input value={awb} onChange={(e) => setAwb(e.target.value.toUpperCase())} placeholder="e.g. 1490 2233 8812" autoFocus />
        </Field>
      </div>
    </Modal>
  );
}

export function OrderDrawer({ order, open, onClose }) {
  const settings = useDB((s) => s.settings);
  const setOrderStatus = useDB((s) => s.setOrderStatus);
  const updateOrder = useDB((s) => s.updateOrder);
  const refundOrder = useDB((s) => s.refundOrder);
  const [ship, setShip] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [refund, setRefund] = useState(false);
  const [refundAmt, setRefundAmt] = useState(0);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (order) {
      setNote(order.notes ?? '');
      setRefundAmt(order.total);
    }
  }, [order]);

  if (!order) return null;
  const o = order;
  const rzp = o.payment?.provider === 'razorpay';
  const next = { Placed: 'Packed', Packed: 'Shipped', Shipped: 'Out for delivery', 'Out for delivery': 'Delivered' }[o.status];
  const advance = () => {
    if (next === 'Shipped') return setShip(true);
    setOrderStatus(o.id, next).then(() => toast(`${o.id} → ${next}`)).catch(() => {});
  };
  const wa = `https://wa.me/91${o.phone}?text=${encodeURIComponent(`Hi ${o.name.split(' ')[0]}, this is TeamGenix about your order ${o.id}.`)}`;

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        width={620}
        title={
          <span className="flex items-center gap-2">
            {o.id}
            <button
              onClick={() => {
                navigator.clipboard?.writeText(o.id);
                toast('Order ID copied', 'info');
              }}
              className="text-ink-muted hover:text-ink"
              aria-label="Copy order ID"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {fmtDateTime(o.createdAt)} · via {o.source} <StatusBadge status={o.status} />
          </span>
        }
        headerExtra={<Stepper status={o.status} />}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => printInvoice(o, settings) || toast('Allow pop-ups to print', 'error')}>
              <FileText /> Invoice
            </Button>
            {!['Cancelled', 'Returned', 'Delivered'].includes(o.status) && (
              <Button variant="ghost" size="sm" className="text-danger" onClick={() => setCancel(true)}>
                <Ban /> Cancel
              </Button>
            )}
            {o.status === 'Delivered' && (
              <Button variant="secondary" size="sm" onClick={() => setOrderStatus(o.id, 'Returned', 'Return approved').then(() => toast(`${o.id} marked returned — stock added back`)).catch(() => {})}>
                <Undo2 /> Mark returned
              </Button>
            )}
            {next && (
              <Button size="sm" onClick={advance} className="ml-auto">
                {next === 'Shipped' ? <Truck /> : <Check />} Mark {next.toLowerCase()}
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-5">
          {/* items */}
          <section className="rounded-2xl border border-border bg-surface">
            <header className="flex items-center justify-between border-b border-border px-4 py-3">
              <h3 className="font-sans text-sm font-bold tracking-normal">Items ({o.items.reduce((s, l) => s + l.qty, 0)} units)</h3>
              {o.gstin && (
                <Badge tone="blue">
                  <Building2 className="h-3 w-3" /> GST invoice
                </Badge>
              )}
            </header>
            <ul className="divide-y divide-border">
              {o.items.map((l) => (
                <li key={l.id + l.option} className="flex items-center gap-3 px-4 py-3">
                  <Thumb src={l.image} size={46} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/products/${l.id}`} className="line-clamp-1 text-sm font-semibold hover:text-accent">
                      {l.name}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      {l.code}
                      {l.option && ` · ${l.option}`} · {inr(l.price)} × {l.qty}
                    </p>
                  </div>
                  <b className="tabular text-sm">{inr(l.total)}</b>
                </li>
              ))}
            </ul>
            <div className="space-y-1 border-t border-border bg-surface-2 px-4 py-3 text-sm">
              <div className="flex justify-between text-ink-muted">
                <span>Subtotal</span>
                <span className="tabular">{inr(o.subtotal)}</span>
              </div>
              {o.discount > 0 && (
                <div className="flex justify-between text-success">
                  <span>Discount {o.coupon && <Badge tone="green">{o.coupon}</Badge>}</span>
                  <span className="tabular">−{inr(o.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-ink-muted">
                <span>Shipping</span>
                <span className="tabular">{o.shipping ? inr(o.shipping) : 'Free'}</span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>GST (incl.)</span>
                <span className="tabular">{inr(o.gst)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
                <span>Total</span>
                <span className="tabular">{inr(o.total)}</span>
              </div>
            </div>
          </section>

          {/* customer + payment */}
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-2xl border border-border bg-surface p-4">
              <h3 className="mb-2 font-sans text-xs font-bold tracking-wider text-ink-muted uppercase">Customer</h3>
              <Link to={`/customers?open=${o.customerId}`} className="font-semibold hover:text-accent">
                {o.name}
              </Link>
              {o.company && <p className="text-sm text-ink-muted">{o.company}</p>}
              {o.gstin && <p className="mt-1 font-mono text-xs">GSTIN {o.gstin}</p>}
              <p className="mt-2 flex items-start gap-1.5 text-sm text-ink-muted">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {o.address.line}, {o.address.city}, {o.address.state} {o.address.pin}
              </p>
              <div className="mt-3 flex gap-2">
                <a href={`tel:+91${o.phone}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-semibold hover:border-accent hover:text-accent">
                  <Phone className="h-3.5 w-3.5" /> {o.phone}
                </a>
                <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25d366]/15 px-2.5 text-xs font-semibold text-[#128c4b] hover:bg-[#25d366]/25 dark:text-[#4fd18b]">
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              </div>
            </section>
            <section className="rounded-2xl border border-border bg-surface p-4">
              <h3 className="mb-2 font-sans text-xs font-bold tracking-wider text-ink-muted uppercase">Payment & shipping</h3>
              <Detail label="Method">
                <span className="inline-flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5" />
                  {PAY_METHODS[o.pay]}
                </span>
              </Detail>
              <Detail label="Status">
                <StatusBadge status={o.payStatus} />
              </Detail>
              {rzp && (
                <Detail label="Razorpay">
                  {o.payment.rzpPaymentId ? (
                    <a href={`https://dashboard.razorpay.com/app/payments/${o.payment.rzpPaymentId}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline">
                      {o.payment.rzpPaymentId} <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-ink-muted">{o.payment.attempts ? `${o.payment.attempts} attempt${o.payment.attempts > 1 ? 's' : ''}, not paid` : 'Not started'}</span>
                  )}
                </Detail>
              )}
              {o.payment?.method && <Detail label="Paid with">{o.payment.method.toUpperCase()}</Detail>}
              {o.payment?.lastError && o.payStatus !== 'Paid' && <p className="mt-1 rounded-lg bg-danger-soft px-2 py-1 text-xs text-danger">{o.payment.lastError}</p>}
              {rzp && o.payStatus === 'Pending' && o.payment.expiresAt && o.status === 'Placed' && (
                <p className="mt-1 text-xs text-ink-muted">Auto-cancels {new Date(o.payment.expiresAt) > new Date() ? `at ${fmtDateTime(o.payment.expiresAt)}` : 'shortly'} if unpaid</p>
              )}
              {o.refund > 0 && <Detail label="Refunded">{inr(o.refund)}</Detail>}
              {o.refunds?.map((r) => (
                <p key={r.id} className="text-right font-mono text-[0.7rem] text-ink-muted">
                  {r.id} · {inr(r.amount)} · {r.status}
                </p>
              ))}
              <Detail label="Courier">{o.courier || '—'}</Detail>
              <Detail label="AWB">{o.awb ? <span className="font-mono text-xs">{o.awb}</span> : '—'}</Detail>
              {['Paid', 'Refunded'].includes(o.payStatus) && o.pay !== 'cod' && o.total - (o.refund ?? 0) > 0 && (
                <button onClick={() => (setRefundAmt(o.total - (o.refund ?? 0)), setRefund(true))} className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-danger hover:underline">
                  <RotateCcw className="h-3.5 w-3.5" /> Issue refund{rzp ? ' via Razorpay' : ''}
                </button>
              )}
              {o.payStatus === 'Pending' && !['Cancelled', 'Returned'].includes(o.status) && (
                <button
                  onClick={() =>
                    updateOrder(o.id, { payStatus: 'Paid' })
                      .then((u) => toast(u.payStatus === 'Paid' ? `Payment for ${o.id} confirmed` : 'Not paid yet', u.payStatus === 'Paid' ? 'success' : 'info'))
                      .catch(() => {})
                  }
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-success hover:underline"
                >
                  <Check className="h-3.5 w-3.5" /> {rzp ? 'Check payment with Razorpay' : 'Mark payment received'}
                </button>
              )}
            </section>
          </div>

          {/* timeline */}
          <section className="rounded-2xl border border-border bg-surface p-4">
            <h3 className="mb-3 font-sans text-xs font-bold tracking-wider text-ink-muted uppercase">Timeline</h3>
            <ol className="relative space-y-3 pl-6">
              <span className="absolute top-1.5 bottom-1.5 left-[0.4rem] w-px bg-border" />
              {[...o.timeline].reverse().map((t, i) => (
                <li key={i} className="relative">
                  <span className={cn('absolute top-1 -left-6 h-3.5 w-3.5 rounded-full border-2 border-surface', i === 0 ? 'bg-accent ring-4 ring-accent/15' : 'bg-sand')} />
                  <p className="text-sm font-semibold">{t.status}</p>
                  <p className="text-xs text-ink-muted">
                    {fmtDateTime(t.at)}
                    {t.note && ` · ${t.note}`}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <Field label="Internal note" hint="Only visible to admins.">
              <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (o.notes ?? '') && updateOrder(o.id, { notes: note }).then(() => toast('Note saved', 'info')).catch(() => {})} placeholder="e.g. Deliver to gate 3, call security first" />
            </Field>
          </section>
        </div>
      </Drawer>

      <ShipModal order={o} open={ship} onClose={() => setShip(false)} />
      <Confirm
        open={cancel}
        onClose={() => setCancel(false)}
        danger
        title={`Cancel ${o.id}?`}
        confirmLabel="Cancel order"
        text={o.payStatus === 'Paid' ? `The customer paid ${inr(o.total)} by ${PAY_METHODS[o.pay]}. Cancelling marks the payment for refund.` : 'The customer will be notified that the order was cancelled.'}
        onConfirm={() => {
          setOrderStatus(o.id, 'Cancelled', 'Cancelled by admin').then(() => toast(`${o.id} cancelled — stock added back`, 'info')).catch(() => {});
        }}
      />
      <Modal
        open={refund}
        onClose={() => setRefund(false)}
        title="Issue refund"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRefund(false)}>
              Cancel
            </Button>
            <Button
              disabled={!refundAmt || refundAmt > o.total - (o.refund ?? 0)}
              onClick={() => {
                refundOrder(o.id, Number(refundAmt))
                  .then(() => {
                    toast(`Refund of ${inr(refundAmt)} recorded`);
                    setRefund(false);
                  })
                  .catch(() => {});
              }}
            >
              Refund {inr(refundAmt)}
            </Button>
          </>
        }
      >
        <Field label="Amount" hint={`Up to ${inr(o.total - (o.refund ?? 0))} — ${rzp ? 'sent back through Razorpay to' : 'record a refund you made to'} the customer's ${PAY_METHODS[o.pay]}.`}>
          <AffixInput prefix="₹" type="number" value={refundAmt} max={o.total} onChange={(e) => setRefundAmt(Number(e.target.value))} />
        </Field>
      </Modal>
    </>
  );
}
