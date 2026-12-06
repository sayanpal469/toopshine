import { Ban, Building2, Download, IndianRupee, Mail, MapPin, MessageCircle, Phone, Plus, ShoppingBag, UserCheck, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable } from '@/components/DataTable';
import { Drawer } from '@/components/overlay';
import { Avatar, Badge, Button, Field, Input, Page, PageHeader, Segmented, Select, Stat, StatusBadge, TagInput, Textarea } from '@/components/ui';
import { STATES } from '@/lib/constants';
import { compactINR, downloadCSV, fmtDate, inr, timeAgo } from '@/lib/utils';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';

const blank = () => ({ id: '', name: '', phone: '', email: '', type: 'Retail', company: '', gstin: '', address: { line: '', city: 'Kolkata', state: 'West Bengal', pin: '' }, createdAt: new Date().toISOString(), status: 'Active', notes: '', tags: [] });

function CustomerDrawer({ customer, stats, open, onClose }) {
  const saveCustomer = useDB((s) => s.saveCustomer);
  const orders = useDB((s) => s.orders);
  const [c, setC] = useState(customer);
  const [tab, setTab] = useState('overview');
  useEffect(() => {
    setC(customer);
    setTab(customer?.id ? 'overview' : 'edit');
  }, [customer]);
  if (!c) return null;
  const isNew = !c.id;
  const set = (patch) => setC((x) => ({ ...x, ...patch }));
  const setAddr = (patch) => setC((x) => ({ ...x, address: { ...x.address, ...patch } }));
  const history = orders.filter((o) => o.customerId === c.id);
  const st = stats ?? { orders: 0, spent: 0, last: null };

  const save = () => {
    if (!c.name.trim() || !/^\d{10}$/.test(c.phone)) return toast('Name and a 10-digit mobile are required', 'error');
    if (c.gstin && !/^[0-9A-Z]{15}$/.test(c.gstin)) return toast('GSTIN must be 15 characters', 'error');
    saveCustomer({ ...c, type: c.gstin || c.company ? 'Business' : c.type })
      .then(() => {
        toast(isNew ? 'Customer added' : 'Customer saved');
        if (isNew) onClose();
      })
      .catch(() => {});
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={600}
      title={isNew ? 'New customer' : c.name}
      subtitle={!isNew && (c.company || `Customer since ${fmtDate(c.createdAt)}`)}
      headerExtra={
        !isNew && (
          <div className="mt-3 flex gap-1">
            {[
              ['overview', 'Overview'],
              ['orders', `Orders (${history.length})`],
              ['edit', 'Edit details'],
            ].map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${tab === k ? 'bg-primary text-primary-fg' : 'text-ink-muted hover:bg-sand/60'}`}>
                {l}
              </button>
            ))}
          </div>
        )
      }
      footer={
        tab === 'edit' ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={save}>{isNew ? 'Add customer' : 'Save'}</Button>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              className={c.status === 'Blocked' ? '' : 'text-danger'}
              onClick={() => {
                const status = c.status === 'Blocked' ? 'Active' : 'Blocked';
                saveCustomer({ ...c, status })
                  .then(() => toast(status === 'Blocked' ? `${c.name} blocked from checkout` : `${c.name} unblocked`, 'info'))
                  .catch(() => {});
              }}
            >
              {c.status === 'Blocked' ? <UserCheck /> : <Ban />} {c.status === 'Blocked' ? 'Unblock' : 'Block'}
            </Button>
            <Button variant="whatsapp" size="sm" onClick={() => window.open(`https://wa.me/91${c.phone}`, '_blank')}>
              <MessageCircle /> WhatsApp
            </Button>
            <Link to={`/orders?new=1`} className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-fg">
              <Plus className="h-4 w-4" /> New order
            </Link>
          </>
        )
      }
    >
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar name={c.name} size={56} />
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
                {c.name} <StatusBadge status={c.type} /> {c.status === 'Blocked' && <StatusBadge status="Blocked" />}
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {c.tags.map((t) => (
                  <Badge key={t} tone="leaf">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              ['Orders', st.orders],
              ['Lifetime value', compactINR(st.spent)],
              ['Avg. order', st.orders ? compactINR(st.spent / st.orders) : '—'],
            ].map(([l, v]) => (
              <div key={l} className="rounded-xl border border-border bg-surface p-3">
                <p className="text-xs text-ink-muted">{l}</p>
                <p className="tabular font-display text-lg font-semibold">{v}</p>
              </div>
            ))}
          </div>
          <section className="space-y-2.5 rounded-2xl border border-border bg-surface p-4 text-sm">
            <p className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-ink-muted" />
              <a href={`tel:+91${c.phone}`} className="hover:text-accent">
                +91 {c.phone}
              </a>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-ink-muted" />
              <a href={`mailto:${c.email}`} className="truncate hover:text-accent">
                {c.email || '—'}
              </a>
            </p>
            <p className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
              {c.address.line}, {c.address.city}, {c.address.state} {c.address.pin}
            </p>
            {c.company && (
              <p className="flex items-center gap-2.5">
                <Building2 className="h-4 w-4 text-ink-muted" />
                {c.company} {c.gstin && <span className="font-mono text-xs text-ink-muted">· {c.gstin}</span>}
              </p>
            )}
          </section>
          {c.notes && <p className="rounded-xl bg-warning-soft/60 p-3 text-sm">{c.notes}</p>}
          <p className="text-xs text-ink-muted">
            Customer since {fmtDate(c.createdAt)}
            {st.last && ` · last order ${timeAgo(st.last)}`}
          </p>
        </div>
      )}

      {tab === 'orders' && (
        <ul className="space-y-2">
          {history.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">No orders yet.</p>}
          {history.map((o) => (
            <li key={o.id}>
              <Link to={`/orders?open=${o.id}`} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3 transition hover:border-accent/40">
                <ShoppingBag className="h-4 w-4 text-ink-muted" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{o.id}</p>
                  <p className="text-xs text-ink-muted">
                    {fmtDate(o.createdAt)} · {o.items.length} items
                  </p>
                </div>
                <StatusBadge status={o.status} />
                <b className="tabular w-20 text-right text-sm">{inr(o.total)}</b>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {tab === 'edit' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required>
            <Input value={c.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Mobile" required>
            <Input inputMode="numeric" value={c.phone} onChange={(e) => set({ phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
          </Field>
          <Field label="Email" className="sm:col-span-2">
            <Input type="email" value={c.email} onChange={(e) => set({ email: e.target.value })} />
          </Field>
          <Field label="Company">
            <Input value={c.company} onChange={(e) => set({ company: e.target.value })} />
          </Field>
          <Field label="GSTIN" hint="Enables GST invoices">
            <Input value={c.gstin} onChange={(e) => set({ gstin: e.target.value.toUpperCase().slice(0, 15) })} className="font-mono" />
          </Field>
          <Field label="Address" className="sm:col-span-2">
            <Input value={c.address.line} onChange={(e) => setAddr({ line: e.target.value })} />
          </Field>
          <Field label="City">
            <Input value={c.address.city} onChange={(e) => setAddr({ city: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="State">
              <Select value={c.address.state} onChange={(e) => setAddr({ state: e.target.value })}>
                {STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
            <Field label="Pincode">
              <Input inputMode="numeric" value={c.address.pin} onChange={(e) => setAddr({ pin: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
            </Field>
          </div>
          <Field label="Tags" className="sm:col-span-2">
            <TagInput value={c.tags} onChange={(tags) => set({ tags })} placeholder="Key account, Net-30…" />
          </Field>
          <Field label="Internal notes" className="sm:col-span-2">
            <Textarea rows={3} value={c.notes} onChange={(e) => set({ notes: e.target.value })} />
          </Field>
        </div>
      )}
    </Drawer>
  );
}

export default function Customers() {
  const customers = useDB((s) => s.customers);
  const orders = useDB((s) => s.orders);
  const [params, setParams] = useSearchParams();
  const [type, setType] = useState('All');
  const [creating, setCreating] = useState(null);
  const openId = params.get('open');

  const stats = useMemo(() => {
    const m = {};
    orders.forEach((o) => {
      if (o.status === 'Cancelled') return;
      m[o.customerId] ??= { orders: 0, spent: 0, last: null };
      m[o.customerId].orders++;
      m[o.customerId].spent += o.total;
      if (!m[o.customerId].last || o.createdAt > m[o.customerId].last) m[o.customerId].last = o.createdAt;
    });
    return m;
  }, [orders]);

  const rows = customers.filter((c) => type === 'All' || c.type === type);
  const business = customers.filter((c) => c.type === 'Business').length;
  const repeat = customers.filter((c) => (stats[c.id]?.orders ?? 0) > 1).length;
  const ltv = Object.values(stats).reduce((s, x) => s + x.spent, 0) / Math.max(1, Object.keys(stats).length);
  const current = creating ?? customers.find((c) => c.id === openId);

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      sort: (c) => c.name,
      cell: (c) => (
        <div className="flex items-center gap-3">
          <Avatar name={c.name} size={36} />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-semibold">
              {c.name} {c.status === 'Blocked' && <StatusBadge status="Blocked" />}
            </p>
            <p className="max-w-[16rem] truncate text-xs text-ink-muted">{c.company || c.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'type', header: 'Type', hideOnMobile: true, sort: (c) => c.type, cell: (c) => <StatusBadge status={c.type} /> },
    { key: 'city', header: 'City', hideOnMobile: true, sort: (c) => c.address.city, cell: (c) => <span className="text-ink-muted">{c.address.city}</span> },
    { key: 'orders', header: 'Orders', align: 'right', sort: (c) => stats[c.id]?.orders ?? 0, cell: (c) => <span className="tabular">{stats[c.id]?.orders ?? 0}</span> },
    { key: 'spent', header: 'Spent', align: 'right', sort: (c) => stats[c.id]?.spent ?? 0, cell: (c) => <b className="tabular">{inr(stats[c.id]?.spent ?? 0)}</b> },
    { key: 'last', header: 'Last order', hideOnMobile: true, sort: (c) => stats[c.id]?.last ?? '', cell: (c) => <span className="text-ink-muted">{stats[c.id]?.last ? timeAgo(stats[c.id].last) : '—'}</span> },
  ];

  const setOpen = (id) => setParams(id ? { open: id } : {}, { replace: true });

  return (
    <Page>
      <PageHeader
        title="Customers"
        subtitle="Retail buyers and business accounts."
        actions={
          <>
            <Button variant="secondary" onClick={() => downloadCSV('customers.csv', customers.map((c) => ({ name: c.name, phone: c.phone, email: c.email, type: c.type, company: c.company, gstin: c.gstin, city: c.address.city, orders: stats[c.id]?.orders ?? 0, spent: stats[c.id]?.spent ?? 0 })))}>
              <Download /> Export
            </Button>
            <Button onClick={() => setCreating(blank())}>
              <Plus /> Add customer
            </Button>
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Customers" value={customers.length} icon={Users} hint="all time" />
        <Stat label="Business accounts" value={business} icon={Building2} accent="blue" hint={`${Math.round((business / Math.max(1, customers.length)) * 100)}% of base`} delay={0.05} />
        <Stat label="Repeat buyers" value={repeat} icon={UserCheck} accent="green" hint="2+ orders" delay={0.1} />
        <Stat label="Avg. lifetime value" value={compactINR(ltv)} icon={IndianRupee} accent="amber" hint="per ordering customer" delay={0.15} />
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        search={(c) => `${c.name} ${c.company} ${c.phone} ${c.email} ${c.gstin} ${c.address.city}`}
        searchPlaceholder="Name, company, phone, GSTIN…"
        onRowClick={(c) => setOpen(c.id)}
        defaultSort={['spent', -1]}
        filters={<Segmented options={['All', 'Business', 'Retail']} value={type} onChange={setType} />}
      />
      <CustomerDrawer
        customer={current}
        stats={current ? stats[current.id] : null}
        open={!!current}
        onClose={() => {
          setCreating(null);
          setOpen(null);
        }}
      />
    </Page>
  );
}
