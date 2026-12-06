import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, Columns3, List, Mail, MessageCircle, MessagesSquare, Phone, Plus, ShoppingCart, ThumbsDown } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DataTable } from '@/components/DataTable';
import { LineItems } from '@/components/ProductPicker';
import { Drawer, Modal } from '@/components/overlay';
import { AffixInput, Avatar, Badge, Button, EASE, Field, Input, Page, PageHeader, Segmented, Select, StatusBadge, Textarea, Thumb } from '@/components/ui';
import { optionPrice, tierFor } from '@/lib/pricing';
import { ENQUIRY_SOURCES, ENQUIRY_STATUSES, UNITS } from '@/lib/constants';
import { cn, compactINR, fmtDate, fmtDateTime, inr, timeAgo } from '@/lib/utils';
import { useDB, useProductMap } from '@/store/db';
import { toast } from '@/store/ui';

const COL_TONE = { New: 'border-t-info', Contacted: 'border-t-[#7c5cc4]', Quoted: 'border-t-warning', Won: 'border-t-success', Lost: 'border-t-ink-muted' };
const SRC_ICON = { WhatsApp: MessageCircle, 'Bulk form': MessagesSquare, Phone, Email: Mail };

function useEstimate() {
  const byId = useProductMap();
  const tiers = useDB((s) => s.settings.tiers);
  return (items) =>
    items.reduce((s, it) => {
      const p = byId[it.id];
      if (!p) return s;
      return s + Math.round(optionPrice(p, it.option) * (1 - tierFor(tiers, it.qty).off / 100)) * it.qty;
    }, 0);
}

function EnquiryCard({ e, onOpen, onDragStart }) {
  const byId = useProductMap();
  const Src = SRC_ICON[e.source] ?? MessagesSquare;
  const overdue = e.followUp && new Date(e.followUp) < new Date() && ['Contacted', 'Quoted'].includes(e.status);
  return (
    <motion.div layout layoutId={e.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ ease: EASE, duration: 0.3 }}>
    <button
      type="button"
      draggable
      onDragStart={(ev) => onDragStart(ev, e.id)}
      onClick={() => onOpen(e.id)}
      className="w-full cursor-grab rounded-xl border border-border bg-surface p-3 text-left shadow-(--shadow-soft) transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-(--shadow-lift) active:cursor-grabbing"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{e.company || e.name}</p>
          <p className="truncate text-xs text-ink-muted">
            {e.name} · {e.city}
          </p>
        </div>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-muted" title={e.source}>
          <Src className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-2.5 flex -space-x-1.5">
        {e.items.slice(0, 4).map((it) => (
          <Thumb key={it.id} src={byId[it.id]?.images[0]} size={26} className="rounded-md ring-2 ring-surface" />
        ))}
        <span className="pl-3 text-xs leading-[26px] text-ink-muted">{e.items.reduce((s, it) => s + it.qty, 0)} units</span>
      </div>
      <div className="mt-2.5 flex items-center justify-between text-xs">
        <b className="tabular text-sm">{compactINR(e.quote || e.estValue)}</b>
        <span className={cn('flex items-center gap-1', overdue ? 'font-semibold text-danger' : 'text-ink-muted')}>
          {overdue && <CalendarClock className="h-3 w-3" />}
          {overdue ? 'Follow up' : timeAgo(e.createdAt)}
        </span>
      </div>
    </button>
    </motion.div>
  );
}

function EnquiryDrawer({ e, open, onClose }) {
  const saveEnquiry = useDB((s) => s.saveEnquiry);
  const createOrder = useDB((s) => s.createOrder);
  const saveCustomer = useDB((s) => s.saveCustomer);
  const customers = useDB((s) => s.customers);
  const settings = useDB((s) => s.settings);
  const byId = useProductMap();
  const estimate = useEstimate();
  const nav = useNavigate();
  const [d, setD] = useState(e);
  useEffect(() => setD(e), [e]);
  if (!d) return null;
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const est = estimate(d.items);
  const dirty = JSON.stringify(d) !== JSON.stringify(e);

  const save = (extra = {}, text) => {
    const next = { ...d, ...extra };
    return saveEnquiry(next, text ?? (next.status !== e.status ? `Status → ${next.status}` : 'Details updated')).then(() => toast(text ?? 'Enquiry saved'));
  };

  const waText = [
    `Hi ${d.name.split(' ')[0]}, thanks for your bulk enquiry with Toopshine (${d.id}).`,
    '',
    ...d.items.map((it, i) => `${i + 1}. ${byId[it.id]?.name}${it.option ? ` (${it.option})` : ''} — ${it.qty} ${UNITS[byId[it.id]?.unit] ?? 'pcs'}`),
    '',
    `Our best price: *${inr(d.quote || est)}* (incl. GST)`,
    `Delivery: within ${settings.shipping.dispatchDays + 2} working days to ${d.city}.`,
    '',
    'Shall we go ahead?',
  ].join('\n');

  const [converting, setConverting] = useState(false);
  const convert = async () => {
    setConverting(true);
    try {
      // the order needs a customer record — create one from the enquiry if this is a new buyer
      let c = customers.find((x) => x.phone === d.phone);
      if (!c) c = await saveCustomer({ name: d.name, phone: d.phone, email: d.email, company: d.company, gstin: '', type: d.company ? 'Business' : 'Retail', address: { line: '', city: d.city, state: 'West Bengal', pin: '' }, status: 'Active', notes: `From enquiry ${d.id}`, tags: [] });
      // quoted price is spread across lines in proportion to tier prices
      const scale = d.quote && est ? d.quote / est : 1;
      const items = d.items.map((it) => ({ id: it.id, option: it.option ?? null, qty: it.qty, price: Math.round(optionPrice(byId[it.id], it.option) * (1 - tierFor(settings.tiers, it.qty).off / 100) * scale) }));
      const order = await createOrder({ customerId: c.id, items, pay: 'net', payStatus: 'Pending', source: d.source === 'WhatsApp' ? 'WhatsApp' : 'Phone', enquiryId: d.id });
      toast(`Order ${order.id} created`, 'success', { label: 'Open', onClick: () => nav(`/orders?open=${order.id}`) });
      onClose();
    } catch {
      /* error already shown */
    } finally {
      setConverting(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={600}
      title={d.company || d.name}
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          {d.id} · {fmtDateTime(d.createdAt)} · via {d.source} <StatusBadge status={e.status} />
        </span>
      }
      footer={
        <>
          {!['Won', 'Lost'].includes(d.status) && (
            <Button variant="ghost" size="sm" onClick={() => save({ status: 'Lost' }, 'Marked lost').then(onClose).catch(() => {})}>
              <ThumbsDown /> Lost
            </Button>
          )}
          <Button variant="whatsapp" size="sm" onClick={() => window.open(`https://wa.me/91${d.phone}?text=${encodeURIComponent(waText)}`, '_blank')}>
            <MessageCircle /> Send quote
          </Button>
          {d.orderId ? (
            <Button size="sm" onClick={() => nav(`/orders?open=${d.orderId}`)}>
              Open order {d.orderId}
            </Button>
          ) : (
            <Button size="sm" variant="success" onClick={convert} disabled={converting}>
              <ShoppingCart /> Convert to order
            </Button>
          )}
          {dirty && (
            <Button size="sm" onClick={() => save().catch(() => {})}>
              Save
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        <section className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
          <Avatar name={d.name} size={44} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{d.name}</p>
            <p className="text-sm text-ink-muted">
              {d.company} · {d.city}
            </p>
          </div>
          <a href={`tel:+91${d.phone}`} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold hover:border-accent hover:text-accent">
            <Phone className="h-3.5 w-3.5" /> Call
          </a>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Stage">
            <Select value={d.status} onChange={(ev) => set({ status: ev.target.value })}>
              {ENQUIRY_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Follow-up on">
            <Input type="date" value={d.followUp ? d.followUp.slice(0, 10) : ''} onChange={(ev) => set({ followUp: ev.target.value ? new Date(ev.target.value).toISOString() : null })} />
          </Field>
        </div>

        <Field label="Requested items" hint="Edit quantities if the customer changes the request.">
          <LineItems lines={d.items} onChange={(items) => set({ items })} unitPrice={(p, l) => Math.round(optionPrice(p, l.option) * (1 - tierFor(settings.tiers, l.qty).off / 100))} />
        </Field>

        <div className="grid gap-4 rounded-2xl border border-border bg-surface-2 p-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-ink-muted">Tier-price estimate</p>
            <p className="tabular font-display text-xl font-semibold">{inr(est)}</p>
            <button type="button" onClick={() => set({ quote: est })} className="mt-1 text-xs font-semibold text-accent hover:underline">
              Use as quote
            </button>
          </div>
          <Field label="Your quote (incl. GST)" hint={d.quote && est ? `${Math.round((1 - d.quote / est) * 100)}% below tier price` : undefined}>
            <AffixInput prefix="₹" type="number" value={d.quote || ''} onChange={(ev) => set({ quote: Number(ev.target.value) })} />
          </Field>
        </div>

        <Field label="Notes">
          <Textarea rows={3} value={d.notes} onChange={(ev) => set({ notes: ev.target.value })} placeholder="Delivery lots, payment terms, decision maker…" />
        </Field>

        <section>
          <h3 className="mb-2 font-sans text-xs font-bold tracking-wider text-ink-muted uppercase">History</h3>
          <ol className="space-y-2">
            {[...(e.history ?? [])].reverse().map((h, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />
                <span className="flex-1">{h.text}</span>
                <span className="text-xs text-ink-muted">{timeAgo(h.at)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Drawer>
  );
}

function NewEnquiryModal({ open, onClose, onCreated }) {
  const addEnquiry = useDB((s) => s.addEnquiry);
  const empty = { name: '', company: '', phone: '', email: '', city: 'Kolkata', source: 'Phone', items: [] };
  const [f, setF] = useState(empty);
  useEffect(() => {
    if (open) setF(empty);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const valid = f.name.trim() && /^\d{10}$/.test(f.phone) && f.items.length;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Log bulk enquiry"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!valid}
            onClick={() =>
              addEnquiry({ ...f, items: f.items.map(({ id, option, qty }) => ({ id, option: option ?? null, qty })) })
                .then((e) => {
                  toast(`${e.id} added`);
                  onCreated(e.id);
                })
                .catch(() => {})
            }
          >
            Add enquiry
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Contact name" required>
          <Input value={f.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Company">
          <Input value={f.company} onChange={(e) => set({ company: e.target.value })} />
        </Field>
        <Field label="Mobile" required hint="10 digits">
          <Input inputMode="numeric" value={f.phone} onChange={(e) => set({ phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
        </Field>
        <Field label="City">
          <Input value={f.city} onChange={(e) => set({ city: e.target.value })} />
        </Field>
        <Field label="Source" className="sm:col-span-2">
          <Segmented options={ENQUIRY_SOURCES} value={f.source} onChange={(source) => set({ source })} />
        </Field>
        <Field label="Items" className="sm:col-span-2">
          <LineItems lines={f.items} onChange={(items) => set({ items })} />
        </Field>
      </div>
    </Modal>
  );
}

export default function Enquiries() {
  const enquiries = useDB((s) => s.enquiries);
  const moveEnquiry = useDB((s) => s.moveEnquiry);
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState(params.get('status') ? 'table' : 'board');
  const [over, setOver] = useState(null);
  const [adding, setAdding] = useState(false);
  const openId = params.get('open');
  const status = params.get('status') ?? 'All';
  const current = enquiries.find((e) => e.id === openId);
  const setOpen = (id) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (id) n.set('open', id);
        else n.delete('open');
        return n;
      },
      { replace: true },
    );

  const cols = useMemo(() => ENQUIRY_STATUSES.map((s) => ({ s, list: enquiries.filter((e) => e.status === s) })), [enquiries]);
  const open = enquiries.filter((e) => ['New', 'Contacted', 'Quoted'].includes(e.status));

  const onDrop = (ev, s) => {
    ev.preventDefault();
    setOver(null);
    const id = ev.dataTransfer.getData('text/plain');
    const e = enquiries.find((x) => x.id === id);
    if (e && e.status !== s) {
      moveEnquiry(e, s);
      toast(`${e.id} → ${s}`);
    }
  };

  const columns = [
    {
      key: 'id',
      header: 'Enquiry',
      sort: (e) => e.createdAt,
      cell: (e) => (
        <div>
          <p className="font-bold">{e.id}</p>
          <p className="text-xs text-ink-muted">{fmtDate(e.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'who',
      header: 'Company',
      sort: (e) => e.company,
      cell: (e) => (
        <div>
          <p className="font-semibold">{e.company || e.name}</p>
          <p className="text-xs text-ink-muted">
            {e.name} · {e.city}
          </p>
        </div>
      ),
    },
    { key: 'src', header: 'Source', hideOnMobile: true, cell: (e) => <Badge>{e.source}</Badge> },
    { key: 'items', header: 'Units', align: 'right', hideOnMobile: true, sort: (e) => e.items.reduce((s, i) => s + i.qty, 0), cell: (e) => <span className="tabular">{e.items.reduce((s, i) => s + i.qty, 0)}</span> },
    { key: 'val', header: 'Value', align: 'right', sort: (e) => e.quote || e.estValue, cell: (e) => <b className="tabular">{inr(e.quote || e.estValue)}</b> },
    { key: 'st', header: 'Stage', sort: (e) => e.status, cell: (e) => <StatusBadge status={e.status} /> },
  ];

  return (
    <Page>
      <PageHeader
        title="Bulk Enquiries"
        subtitle={`${open.length} open · ${compactINR(open.reduce((s, e) => s + (e.quote || e.estValue), 0))} in pipeline — from WhatsApp, the Bulk page and calls`}
        actions={
          <>
            <Segmented
              options={[
                ['board', <><Columns3 /> Board</>],
                ['table', <><List /> List</>],
              ]}
              value={view}
              onChange={setView}
            />
            <Button onClick={() => setAdding(true)}>
              <Plus /> Log enquiry
            </Button>
          </>
        }
      />

      {view === 'board' ? (
        <div className="thin-scroll -mx-4 flex gap-4 overflow-x-auto px-4 pb-4 md:mx-0 md:px-0">
          {cols.map(({ s, list }) => (
            <div
              key={s}
              onDragOver={(ev) => (ev.preventDefault(), setOver(s))}
              onDragLeave={() => setOver((o) => (o === s ? null : o))}
              onDrop={(ev) => onDrop(ev, s)}
              className={cn('flex w-[17.5rem] shrink-0 flex-col rounded-2xl border border-t-4 border-border bg-surface-2/70 transition-colors', COL_TONE[s], over === s && 'bg-accent-soft/60 ring-2 ring-accent/30')}
            >
              <div className="flex items-center justify-between px-3.5 pt-3 pb-2">
                <p className="text-sm font-bold">
                  {s} <span className="ml-1 text-xs font-semibold text-ink-muted">{list.length}</span>
                </p>
                <span className="tabular text-xs font-semibold text-ink-muted">{compactINR(list.reduce((a, e) => a + (e.quote || e.estValue), 0))}</span>
              </div>
              <div className="thin-scroll flex max-h-[calc(100dvh-15rem)] min-h-28 flex-col gap-2.5 overflow-y-auto px-2.5 pb-3">
                <AnimatePresence initial={false}>
                  {list.map((e) => (
                    <EnquiryCard key={e.id} e={e} onOpen={setOpen} onDragStart={(ev, id) => ev.dataTransfer.setData('text/plain', id)} />
                  ))}
                </AnimatePresence>
                {!list.length && <p className="py-6 text-center text-xs text-ink-muted">Drop here</p>}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <DataTable
          rows={status === 'All' ? enquiries : enquiries.filter((e) => e.status === status)}
          columns={columns}
          search={(e) => `${e.id} ${e.name} ${e.company} ${e.phone} ${e.city}`}
          onRowClick={(e) => setOpen(e.id)}
          defaultSort={['id', -1]}
          filters={<Segmented options={['All', ...ENQUIRY_STATUSES]} value={status} onChange={(v) => setParams(v === 'All' ? {} : { status: v }, { replace: true })} />}
        />
      )}

      <EnquiryDrawer e={current} open={!!current} onClose={() => setOpen(null)} />
      <NewEnquiryModal
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(id) => {
          setAdding(false);
          setOpen(id);
        }}
      />
    </Page>
  );
}
