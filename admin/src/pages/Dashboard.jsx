import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Boxes, Download, IndianRupee, MessagesSquare, Package, PackageCheck, ShoppingCart, Star, Truck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Donut, Legend, RevenueArea, Sparkline } from '@/components/charts';
import { Avatar, Badge, ButtonLink, Card, EASE, Page, Progress, Segmented, Stat, StatusBadge, Thumb } from '@/components/ui';
import { COUNTED, byCategory, series, topProducts, totals, windows } from '@/lib/analytics';
import { cn, compactINR, delta, downloadCSV, fmtDate, inr, num, timeAgo } from '@/lib/utils';
import { useDB } from '@/store/db';
import { useAuth } from '@/store/ui';

const RANGES = [
  ['7', '7 days'],
  ['30', '30 days'],
  ['90', '90 days'],
];
const STATUS_COLORS = { Placed: '#1d78c8', Packed: '#c9822b', Shipped: '#e0a43a', 'Out for delivery': '#7c5cc4', Delivered: '#7cb53b', Cancelled: '#e0262d', Returned: '#8f9bab' };
const ACT_ICON = { order: Package, enquiry: MessagesSquare, stock: Boxes, product: ShoppingCart, review: Star, coupon: IndianRupee, customer: Package, content: Package, settings: Package };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Dashboard() {
  const user = useAuth((s) => s.user);
  const orders = useDB((s) => s.orders);
  const products = useDB((s) => s.products);
  const categories = useDB((s) => s.categories);
  const enquiries = useDB((s) => s.enquiries);
  const reviews = useDB((s) => s.reviews);
  const activity = useDB((s) => s.activity);
  const [range, setRange] = useState('30');
  const days = Number(range);

  const d = useMemo(() => {
    const { cur, prev } = windows(orders, days);
    const t = totals(cur);
    const p = totals(prev);
    const s = series(orders, days);
    const enqCur = windows(enquiries, days);
    const statusMix = Object.entries(cur.reduce((m, o) => ((m[o.status] = (m[o.status] ?? 0) + 1), m), {})).map(([name, value]) => ({ name, value, color: STATUS_COLORS[name] }));
    return {
      t,
      p,
      s,
      statusMix,
      cats: byCategory(cur, products, categories),
      top: topProducts(cur, 6),
      enq: { cur: enqCur.cur.length, prev: enqCur.prev.length },
      b2b: cur.filter((o) => o.gstin).filter(COUNTED).reduce((a, o) => a + o.total, 0),
    };
  }, [orders, products, categories, enquiries, days]);

  const toPack = orders.filter((o) => o.status === 'Placed').length;
  const toShip = orders.filter((o) => o.status === 'Packed').length;
  const lowStock = products.filter((p) => p.status === 'Active' && p.stock <= p.lowStockAt).length;
  const pendingReviews = reviews.filter((r) => r.status === 'Pending').length;
  const pipeline = ['New', 'Contacted', 'Quoted', 'Won'].map((st) => {
    const list = enquiries.filter((e) => e.status === st);
    return { st, count: list.length, value: list.reduce((s, e) => s + (e.quote || e.estValue), 0) };
  });
  const pipeMax = Math.max(...pipeline.map((p) => p.value), 1);
  const topMax = Math.max(...d.top.map((p) => p.revenue), 1);
  const catMax = Math.max(...d.cats.map((c) => c.value), 1);

  const exportCSV = () =>
    downloadCSV(
      `teamgenix-summary-${range}d.csv`,
      d.s.map((r) => ({ period: r.label, revenue: r.revenue, orders: r.orders, previous_period_revenue: r.prev })),
    );

  return (
    <Page>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm text-ink-muted">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="mt-0.5 text-2xl font-semibold md:text-[1.9rem]">
            {greeting()}, {user?.name?.split(' ')[0]} 👋
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented options={RANGES} value={range} onChange={setRange} />
          <button onClick={exportCSV} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink-muted transition hover:text-ink">
            <Download className="h-3.5 w-3.5" /> Export
          </button>
        </div>
      </div>

      {/* needs attention */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { to: '/orders?status=Placed', icon: PackageCheck, label: 'To pack', value: toPack, tone: 'text-info bg-info-soft' },
          { to: '/orders?status=Packed', icon: Truck, label: 'Ready to ship', value: toShip, tone: 'text-warning bg-warning-soft' },
          { to: '/inventory?filter=low', icon: AlertTriangle, label: 'Low / out of stock', value: lowStock, tone: 'text-danger bg-danger-soft' },
          { to: '/reviews', icon: Star, label: 'Reviews to approve', value: pendingReviews, tone: 'text-success bg-success-soft' },
        ].map((a, i) => (
          <motion.div key={a.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, ease: EASE }}>
            <Link to={a.to} className="group flex items-center gap-3 rounded-2xl border border-border bg-surface p-3.5 transition hover:border-accent/40 hover:shadow-(--shadow-soft)">
              <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', a.tone)}>
                <a.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="tabular block font-display text-xl leading-none font-semibold">{a.value}</span>
                <span className="mt-1 block truncate text-xs text-ink-muted">{a.label}</span>
              </span>
              <ArrowRight className="h-4 w-4 text-ink-muted opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
            </Link>
          </motion.div>
        ))}
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Revenue" value={compactINR(d.t.revenue)} change={delta(d.t.revenue, d.p.revenue)} icon={IndianRupee} delay={0.05} to="/reports">
          <Sparkline data={d.s.map((x) => ({ v: x.revenue }))} />
        </Stat>
        <Stat label="Orders" value={num(d.t.orders)} change={delta(d.t.orders, d.p.orders)} icon={ShoppingCart} accent="blue" delay={0.1} to="/orders">
          <Sparkline data={d.s.map((x) => ({ v: x.orders }))} color="var(--primary)" />
        </Stat>
        <Stat label="Avg. order value" value={inr(d.t.aov)} change={delta(d.t.aov, d.p.aov)} icon={Package} accent="green" delay={0.15}>
          <p className="mt-3 text-xs text-ink-muted">
            <b className="text-ink">{compactINR(d.b2b)}</b> from GST (business) orders
          </p>
        </Stat>
        <Stat label="Bulk enquiries" value={num(d.enq.cur)} change={delta(d.enq.cur, d.enq.prev)} icon={MessagesSquare} accent="red" delay={0.2} to="/enquiries">
          <p className="mt-3 text-xs text-ink-muted">
            <b className="text-ink">{compactINR(pipeline.slice(0, 3).reduce((s, p) => s + p.value, 0))}</b> open pipeline
          </p>
        </Stat>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title="Revenue"
          subtitle={`${inr(d.t.revenue)} in the last ${days} days`}
          action={
            <Legend
              items={[
                ['This period', '#1d78c8'],
                ['Previous', 'var(--ink-muted)', true],
              ]}
            />
          }
        >
          <RevenueArea data={d.s} />
        </Card>
        <Card title="Order status" subtitle={`All orders placed in the last ${days} days`}>
          <Donut
            data={d.statusMix}
            center={
              <div>
                <p className="tabular font-display text-2xl font-semibold">{d.statusMix.reduce((s, x) => s + x.value, 0)}</p>
                <p className="text-[0.7rem] text-ink-muted">orders</p>
              </div>
            }
          />
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title="Recent orders"
          padded={false}
          action={
            <ButtonLink to="/orders" variant="ghost" size="sm">
              View all <ArrowRight />
            </ButtonLink>
          }
        >
          <ul className="divide-y divide-border">
            {orders.slice(0, 7).map((o, i) => (
              <motion.li key={o.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}>
                <Link to={`/orders?open=${o.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-surface-2">
                  <Avatar name={o.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {o.name} {o.company && <span className="font-normal text-ink-muted">· {o.company}</span>}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {o.id} · {o.items.length} item{o.items.length > 1 ? 's' : ''} · {timeAgo(o.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={o.status} className="hidden sm:inline-flex" />
                  <span className="tabular w-24 text-right text-sm font-bold">{inr(o.total)}</span>
                </Link>
              </motion.li>
            ))}
          </ul>
        </Card>

        <Card title="Bulk quote pipeline" subtitle="All open & won enquiries" action={<ButtonLink to="/enquiries" variant="ghost" size="sm">Open <ArrowRight /></ButtonLink>}>
          <div className="space-y-4">
            {pipeline.map((p) => (
              <Link key={p.st} to={`/enquiries?status=${p.st}`} className="block">
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-semibold">
                    <StatusBadge status={p.st} /> <span className="text-xs text-ink-muted">{p.count}</span>
                  </span>
                  <b className="tabular">{compactINR(p.value)}</b>
                </div>
                <Progress value={(p.value / pipeMax) * 100} tone={p.st === 'Won' ? 'success' : p.st === 'Quoted' ? 'warning' : 'info'} />
              </Link>
            ))}
          </div>
          <div className="mt-5 rounded-xl bg-surface-2 p-3 text-xs text-ink-muted">
            Win rate{' '}
            <b className="text-ink">
              {Math.round((enquiries.filter((e) => e.status === 'Won').length / Math.max(1, enquiries.filter((e) => ['Won', 'Lost'].includes(e.status)).length)) * 100)}%
            </b>{' '}
            on closed enquiries.
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Top products" subtitle={`By revenue · ${days} days`} padded={false}>
          <ul className="divide-y divide-border">
            {d.top.map((p, i) => (
              <li key={p.id}>
                <Link to={`/products/${p.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-surface-2">
                  <span className="w-4 text-xs font-bold text-ink-muted">{i + 1}</span>
                  <Thumb src={p.image} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{p.name}</p>
                    <Progress value={(p.revenue / topMax) * 100} tone="info" className="mt-1.5" />
                  </div>
                  <div className="text-right">
                    <p className="tabular text-sm font-bold">{compactINR(p.revenue)}</p>
                    <p className="text-[0.7rem] text-ink-muted">{num(p.qty)} units</p>
                  </div>
                </Link>
              </li>
            ))}
            {!d.top.length && <li className="px-5 py-10 text-center text-sm text-ink-muted">No sales in this period yet.</li>}
          </ul>
        </Card>

        <Card title="Sales by category" subtitle={`${days} days`}>
          <ul className="space-y-3.5">
            {d.cats.map((c, i) => (
              <li key={c.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-medium">{c.name}</span>
                  <b className="tabular">{compactINR(c.value)}</b>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-sand">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: ['#0b2a4a', '#1d78c8', '#7cb53b', '#e0262d', '#c9822b', '#5aa7ec', '#8f9bab'][i % 7] }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(c.value / catMax) * 100}%` }}
                    transition={{ duration: 0.9, delay: i * 0.05, ease: EASE }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Activity" padded={false} action={<ButtonLink to="/activity" variant="ghost" size="sm">All <ArrowRight /></ButtonLink>} className="lg:col-span-2 xl:col-span-1">
          <ol className="relative px-5 py-4">
            <span className="absolute top-6 bottom-6 left-[1.85rem] w-px bg-border" />
            {activity.slice(0, 7).map((a) => {
              const I = ACT_ICON[a.type] ?? Package;
              return (
                <li key={a.id} className="relative flex gap-3 py-2">
                  <span className="relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-border bg-surface text-ink-muted">
                    <I className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <p className="text-sm leading-snug">{a.text}</p>
                    <p className="mt-0.5 text-[0.7rem] text-ink-muted" title={fmtDate(a.at)}>
                      {timeAgo(a.at)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>
    </Page>
  );
}
