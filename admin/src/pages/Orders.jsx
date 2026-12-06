import { Building2, Check, Download, MoreHorizontal, Package, Plus, Printer, Truck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DataTable, FilterSelect } from '@/components/DataTable';
import { OrderDrawer, ShipModal } from '@/components/OrderDrawer';
import { LineItems } from '@/components/ProductPicker';
import { Menu, MenuDivider, MenuItem, Modal } from '@/components/overlay';
import { Button, EmptyState, Field, Page, PageHeader, Segmented, Select, StatusBadge, Tabs, Thumb } from '@/components/ui';
import { optionPrice, tierFor } from '@/lib/pricing';
import { PAY_METHODS } from '@/lib/constants';
import { printInvoice, printPackingSlips } from '@/lib/invoice';
import { daysAgo, downloadCSV, fmtDate, inr, timeAgo } from '@/lib/utils';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';

const TABS = ['All', 'Placed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered', 'Cancelled', 'Returned'];

function NewOrderModal({ open, onClose, onCreated }) {
  const customers = useDB((s) => s.customers);
  const products = useDB((s) => s.products);
  const settings = useDB((s) => s.settings);
  const createOrder = useDB((s) => s.createOrder);
  const [custId, setCustId] = useState('');
  const [lines, setLines] = useState([]);
  const [pay, setPay] = useState('upi');
  const [paid, setPaid] = useState('Pending');

  useEffect(() => {
    if (open) {
      setCustId(customers[0]?.id ?? '');
      setLines([]);
      setPay('upi');
      setPaid('Pending');
    }
  }, [open, customers]);

  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const unit = (p, l) => Math.round(optionPrice(p, l.option) * (1 - tierFor(settings.tiers, l.qty).off / 100));
  const subtotal = lines.reduce((s, l) => s + unit(byId[l.id], l) * l.qty, 0);
  const shipping = subtotal === 0 || subtotal >= settings.shipping.freeAbove ? 0 : settings.shipping.flatRate;
  const c = customers.find((x) => x.id === custId);

  const [busy, setBusy] = useState(false);
  const create = () => {
    setBusy(true);
    // the server prices the order from the database (bulk tiers included)
    createOrder({ customerId: c.id, items: lines.map((l) => ({ id: l.id, option: l.option ?? null, qty: l.qty })), pay, payStatus: paid, source: 'Phone' })
      .then((order) => {
        toast(`Order ${order.id} created`);
        onCreated(order.id);
      })
      .catch(() => {})
      .finally(() => setBusy(false));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create manual order"
      size="lg"
      footer={
        <>
          <div className="mr-auto text-sm">
            <span className="text-ink-muted">Total </span>
            <b className="tabular text-base">{inr(subtotal + shipping)}</b>
            <span className="ml-2 text-xs text-ink-muted">{shipping ? `incl. ${inr(shipping)} shipping` : subtotal ? 'free shipping' : ''}</span>
          </div>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!c || !lines.length || busy} onClick={create}>
            <Check /> Create order
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Customer" className="sm:col-span-3">
            <Select value={custId} onChange={(e) => setCustId(e.target.value)}>
              {customers.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                  {x.company ? ` — ${x.company}` : ''} · {x.phone}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Payment method">
            <Select value={pay} onChange={(e) => setPay(e.target.value)}>
              {Object.entries(PAY_METHODS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Payment status">
            <Select value={paid} onChange={(e) => setPaid(e.target.value)}>
              <option>Pending</option>
              <option>Paid</option>
            </Select>
          </Field>
          {c && (
            <div className="rounded-xl bg-surface-2 p-3 text-xs text-ink-muted">
              Ships to <b className="text-ink">{c.address.city}</b>
              {c.gstin && (
                <>
                  <br />
                  GSTIN {c.gstin}
                </>
              )}
            </div>
          )}
        </div>
        <Field label="Products" hint="Bulk tier discounts apply automatically by quantity.">
          <LineItems lines={lines} onChange={setLines} unitPrice={unit} />
        </Field>
      </div>
    </Modal>
  );
}

export default function Orders() {
  const orders = useDB((s) => s.orders);
  const settings = useDB((s) => s.settings);
  const setOrderStatus = useDB((s) => s.setOrderStatus);
  const [params, setParams] = useSearchParams();
  const tab = params.get('status') ?? 'All';
  const openId = params.get('open');
  const [pay, setPay] = useState('all');
  const [period, setPeriod] = useState('all');
  const [kind, setKind] = useState('all');
  const [shipFor, setShipFor] = useState(null);

  const setParam = (k, v) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (v == null || v === '' || v === 'All') n.delete(k);
        else n.set(k, v);
        return n;
      },
      { replace: true },
    );

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t, t === 'All' ? orders.length : orders.filter((o) => o.status === t).length])), [orders]);

  const rows = useMemo(() => {
    const since = period === 'all' ? null : daysAgo(Number(period) - 1);
    return orders.filter(
      (o) =>
        (tab === 'All' || o.status === tab) &&
        (pay === 'all' || o.pay === pay) &&
        (kind === 'all' || (kind === 'b2b' ? !!o.gstin : !o.gstin)) &&
        (!since || new Date(o.createdAt) >= since),
    );
  }, [orders, tab, pay, period, kind]);

  const current = orders.find((o) => o.id === openId);

  const exportRows = (list) =>
    downloadCSV(
      `orders-${new Date().toISOString().slice(0, 10)}.csv`,
      list.map((o) => ({
        order: o.id,
        date: fmtDate(o.createdAt),
        customer: o.name,
        company: o.company,
        gstin: o.gstin,
        phone: o.phone,
        city: o.address.city,
        items: o.items.map((l) => `${l.code}×${l.qty}`).join(' '),
        subtotal: o.subtotal,
        discount: o.discount,
        shipping: o.shipping,
        total: o.total,
        payment: PAY_METHODS[o.pay],
        payment_status: o.payStatus,
        status: o.status,
        courier: o.courier,
        awb: o.awb,
      })),
    );

  const columns = [
    {
      key: 'id',
      header: 'Order',
      sort: (o) => o.createdAt,
      cell: (o) => (
        <div>
          <p className="font-bold">{o.id}</p>
          <p className="text-xs text-ink-muted" title={fmtDate(o.createdAt)}>
            {timeAgo(o.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      sort: (o) => o.name,
      cell: (o) => (
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold">
            {o.name}
            {o.gstin && <Building2 className="h-3.5 w-3.5 text-info" title="GST invoice" />}
          </p>
          <p className="max-w-[14rem] truncate text-xs text-ink-muted">{o.company || o.address.city}</p>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Items',
      hideOnMobile: true,
      cell: (o) => (
        <div className="flex items-center">
          <div className="flex -space-x-2">
            {o.items.slice(0, 3).map((l) => (
              <Thumb key={l.id} src={l.image} size={30} className="rounded-lg ring-2 ring-surface" />
            ))}
          </div>
          <span className="ml-2 text-xs text-ink-muted">{o.items.reduce((s, l) => s + l.qty, 0)} units</span>
        </div>
      ),
    },
    { key: 'total', header: 'Total', align: 'right', sort: (o) => o.total, cell: (o) => <b className="tabular">{inr(o.total)}</b> },
    {
      key: 'pay',
      header: 'Payment',
      hideOnMobile: true,
      cell: (o) => (
        <div>
          <StatusBadge status={o.payStatus} />
          <p className="mt-0.5 text-[0.7rem] text-ink-muted">{PAY_METHODS[o.pay]}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', sort: (o) => o.status, cell: (o) => <StatusBadge status={o.status} /> },
    {
      key: 'act',
      header: '',
      align: 'right',
      cell: (o) => (
        <Menu
          trigger={() => (
            <button className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-sand/60 hover:text-ink" aria-label="Order actions">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          )}
        >
          {(close) => (
            <>
              <MenuItem icon={<Package />} onClick={() => (close(), setParam('open', o.id))}>
                View details
              </MenuItem>
              {o.status === 'Placed' && (
                <MenuItem icon={<Check />} onClick={() => (close(), setOrderStatus(o.id, 'Packed').then(() => toast(`${o.id} packed`)).catch(() => {}))}>
                  Mark packed
                </MenuItem>
              )}
              {o.status === 'Packed' && (
                <MenuItem icon={<Truck />} onClick={() => (close(), setShipFor(o))}>
                  Ship…
                </MenuItem>
              )}
              <MenuDivider />
              <MenuItem icon={<Printer />} onClick={() => (close(), printInvoice(o, settings))}>
                Print invoice
              </MenuItem>
              <MenuItem icon={<Printer />} onClick={() => (close(), printPackingSlips([o]))}>
                Packing slip
              </MenuItem>
            </>
          )}
        </Menu>
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Orders"
        subtitle={`${counts.Placed} to pack · ${counts.Packed} ready to ship`}
        actions={
          <>
            <Button variant="secondary" onClick={() => exportRows(rows)}>
              <Download /> Export
            </Button>
            <Button onClick={() => setParam('new', '1')}>
              <Plus /> New order
            </Button>
          </>
        }
      />

      <Tabs className="mb-4" tabs={TABS.map((t) => [t, t, counts[t]])} value={tab} onChange={(v) => setParam('status', v)} />

      <DataTable
        rows={rows}
        columns={columns}
        search={(o) => `${o.id} ${o.name} ${o.company} ${o.phone} ${o.address.city} ${o.awb}`}
        searchPlaceholder="Order ID, name, phone, AWB…"
        onRowClick={(o) => setParam('open', o.id)}
        selectable
        defaultSort={['id', -1]}
        filters={
          <>
            <FilterSelect label="Period" value={period} onChange={setPeriod} options={[['all', 'All time'], ['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']]} />
            <FilterSelect label="Payment" value={pay} onChange={setPay} options={[['all', 'All payments'], ...Object.entries(PAY_METHODS)]} />
            <Segmented options={[['all', 'All'], ['b2b', 'Business'], ['b2c', 'Retail']]} value={kind} onChange={setKind} />
          </>
        }
        bulkActions={(sel, clear) => (
          <>
            {sel.some((o) => o.status === 'Placed') && (
              <Button
                size="sm"
                onClick={() => {
                  const ids = sel.filter((o) => o.status === 'Placed').map((o) => o.id);
                  setOrderStatus(ids, 'Packed').then(() => toast(`${ids.length} orders marked packed`)).catch(() => {});
                  clear();
                }}
              >
                <Check /> Mark packed
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={() => printPackingSlips(sel)}>
              <Printer /> Packing slips
            </Button>
            <Button size="sm" variant="secondary" onClick={() => exportRows(sel)}>
              <Download /> Export
            </Button>
          </>
        )}
        empty={<EmptyState icon={Package} title="No orders here" text={tab === 'All' ? 'Orders from the store will appear here.' : `No orders are “${tab}” right now.`} />}
      />

      <OrderDrawer order={current} open={!!current} onClose={() => setParam('open', null)} />
      <ShipModal order={shipFor} open={!!shipFor} onClose={() => setShipFor(null)} />
      <NewOrderModal
        open={params.get('new') === '1'}
        onClose={() => setParam('new', null)}
        onCreated={(id) =>
          setParams(
            (p) => {
              const n = new URLSearchParams(p);
              n.delete('new');
              n.set('open', id);
              return n;
            },
            { replace: true },
          )
        }
      />
    </Page>
  );
}
