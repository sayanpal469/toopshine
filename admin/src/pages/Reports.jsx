import { BadgePercent, Download, FileSpreadsheet, IndianRupee, Landmark, Percent, ReceiptText, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Donut, Legend, OrdersBars, RevenueArea } from '@/components/charts';
import { Button, Card, Page, PageHeader, Progress, Segmented, Stat } from '@/components/ui';
import { COUNTED, byCategory, series, topProducts, totals, windows } from '@/lib/analytics';
import { PAY_METHODS } from '@/lib/constants';
import { compactINR, delta, downloadCSV, fmtDate, inr, num } from '@/lib/utils';
import { useDB, useProductMap } from '@/store/db';
import { toast } from '@/store/ui';

const PAY_COLORS = { upi: '#1d78c8', card: '#0b2a4a', net: '#7cb53b', cod: '#c9822b' };

export default function Reports() {
  const orders = useDB((s) => s.orders);
  const products = useDB((s) => s.products);
  const categories = useDB((s) => s.categories);
  const settings = useDB((s) => s.settings);
  const byId = useProductMap();
  const [range, setRange] = useState('30');
  const days = Number(range);

  const r = useMemo(() => {
    const { cur, prev } = windows(orders, days);
    const ok = cur.filter(COUNTED);
    const t = totals(cur);
    const p = totals(prev);
    const refunds = cur.reduce((s, o) => s + (o.payStatus === 'Refunded' ? (o.refund ?? o.total) : 0), 0);
    const discounts = ok.reduce((s, o) => s + o.discount, 0);
    const gst = ok.reduce((s, o) => s + Math.round((o.total * settings.tax.defaultGst) / (100 + settings.tax.defaultGst)), 0);
    const cost = ok.reduce((s, o) => s + o.items.reduce((a, l) => a + (byId[l.id]?.cost ?? l.price * 0.6) * l.qty, 0), 0);
    const pay = Object.entries(ok.reduce((m, o) => ((m[o.pay] = (m[o.pay] ?? 0) + o.total), m), {})).map(([k, v]) => ({ name: PAY_METHODS[k], value: v, color: PAY_COLORS[k] }));
    const cities = Object.entries(ok.reduce((m, o) => ((m[o.address.city] = (m[o.address.city] ?? 0) + o.total), m), {}))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const b2b = ok.filter((o) => o.gstin).reduce((s, o) => s + o.total, 0);
    return { cur, ok, t, p, refunds, discounts, gst, cost, margin: t.revenue - gst - cost, pay, cities, b2b, s: series(orders, days), cats: byCategory(cur, products, categories), top: topProducts(cur, 50) };
  }, [orders, days, products, categories, settings, byId]);

  const cityMax = Math.max(1, ...r.cities.map((c) => c[1]));
  const done = (n) => toast(`${n} downloaded`, 'info');

  const salesCSV = () => {
    downloadCSV(
      `sales-${range}d.csv`,
      r.cur.map((o) => ({ date: fmtDate(o.createdAt), order: o.id, customer: o.name, company: o.company, city: o.address.city, items: o.items.length, subtotal: o.subtotal, discount: o.discount, shipping: o.shipping, total: o.total, payment: PAY_METHODS[o.pay], payment_status: o.payStatus, status: o.status })),
    );
    done('Sales report');
  };
  const gstCSV = () => {
    const rate = settings.tax.defaultGst;
    downloadCSV(
      `gst-${range}d.csv`,
      r.ok.map((o) => {
        const taxable = Math.round((o.total * 100) / (100 + rate));
        const tax = o.total - taxable;
        const intra = o.address.state === 'West Bengal';
        return { invoice: settings.tax.invoicePrefix + o.id.slice(-6), date: fmtDate(o.createdAt), customer: o.company || o.name, gstin: o.gstin || 'B2C', place_of_supply: o.address.state, taxable_value: taxable, cgst: intra ? tax / 2 : 0, sgst: intra ? tax / 2 : 0, igst: intra ? 0 : tax, invoice_value: o.total };
      }),
    );
    done('GST report');
  };
  const productCSV = () => {
    downloadCSV(`product-sales-${range}d.csv`, r.top.map((p) => ({ sku: p.code, product: p.name, units: p.qty, revenue: p.revenue })));
    done('Product sales');
  };

  return (
    <Page>
      <PageHeader
        title="Reports"
        subtitle={`Last ${days} days compared with the ${days} days before.`}
        actions={
          <Segmented
            options={[
              ['7', '7 days'],
              ['30', '30 days'],
              ['90', '90 days'],
            ]}
            value={range}
            onChange={setRange}
          />
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Gross sales" value={compactINR(r.t.revenue)} change={delta(r.t.revenue, r.p.revenue)} icon={IndianRupee} />
        <Stat label="Est. gross margin" value={compactINR(r.margin)} icon={TrendingUp} accent="green" hint={`${r.t.revenue ? Math.round((r.margin / r.t.revenue) * 100) : 0}% after GST & cost`} delay={0.05} />
        <Stat label="GST collected" value={compactINR(r.gst)} icon={Landmark} accent="blue" hint="output tax, incl. in prices" delay={0.1} />
        <Stat label="Discounts & refunds" value={compactINR(r.discounts + r.refunds)} icon={BadgePercent} accent="red" hint={`${compactINR(r.discounts)} coupons · ${compactINR(r.refunds)} refunds`} delay={0.15} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title="Sales trend"
          action={
            <Legend
              items={[
                ['This period', '#1d78c8'],
                ['Previous', 'var(--ink-muted)', true],
              ]}
            />
          }
        >
          <RevenueArea data={r.s} />
        </Card>
        <Card title="Payment mix" subtitle="Share of sales by method">
          <Donut data={r.pay} money />
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Orders per day" subtitle={`${num(r.t.orders)} orders · ${num(r.t.units)} units`}>
          <OrdersBars data={r.s} />
        </Card>
        <Card title="Sales by category">
          <Donut data={r.cats.filter((c) => c.value > 0)} money />
        </Card>
        <Card title="Top cities" subtitle={`${compactINR(r.b2b)} (${r.t.revenue ? Math.round((r.b2b / r.t.revenue) * 100) : 0}%) from business buyers`}>
          <ul className="space-y-3.5">
            {r.cities.map(([city, v]) => (
              <li key={city}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-medium">{city}</span>
                  <b className="tabular">{compactINR(v)}</b>
                </div>
                <Progress value={(v / cityMax) * 100} tone="info" />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Downloads" subtitle="CSV files open directly in Excel or Google Sheets." className="mt-5">
        <div className="grid gap-3 md:grid-cols-3">
          {[
            [FileSpreadsheet, 'Sales report', 'Every order with totals, payment and status.', salesCSV],
            [ReceiptText, 'GST report (GSTR-1 ready)', 'Taxable value with CGST / SGST / IGST split by place of supply.', gstCSV],
            [Percent, 'Product sales', 'Units and revenue per SKU for the period.', productCSV],
          ].map(([I, t, d, fn]) => (
            <div key={t} className="flex flex-col rounded-xl border border-border bg-surface-2 p-4">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-primary">
                <I className="h-5 w-5" />
              </span>
              <p className="mt-3 font-semibold">{t}</p>
              <p className="mt-0.5 flex-1 text-xs text-ink-muted">{d}</p>
              <Button variant="secondary" size="sm" className="mt-3 self-start" onClick={fn}>
                <Download /> Download CSV
              </Button>
            </div>
          ))}
        </div>
      </Card>

      <p className="mt-4 text-xs text-ink-muted">Average order value {inr(r.t.aov)} · margin uses each product’s cost price (set in the product editor).</p>
    </Page>
  );
}
