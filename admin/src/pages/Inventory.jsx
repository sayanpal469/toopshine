import { AlertTriangle, ArrowDownRight, ArrowUpRight, Boxes, Download, IndianRupee, PackageX, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable, FilterSelect } from '@/components/DataTable';
import { Modal } from '@/components/overlay';
import { Button, Field, Input, Page, PageHeader, Segmented, Select, Stat, StatusBadge, Tabs, Thumb } from '@/components/ui';
import { UNITS } from '@/lib/constants';
import { cn, compactINR, downloadCSV, fmtDateTime, inr, num, timeAgo } from '@/lib/utils';
import { useDB, useProductMap } from '@/store/db';
import { stockState } from '@/store/derived';
import { toast } from '@/store/ui';

const REASONS_IN = ['Purchase received', 'Restock from factory', 'Customer return', 'Stock count correction'];
const REASONS_OUT = ['Damaged in warehouse', 'Stock count correction', 'Sample to client', 'Used internally'];

function AdjustModal({ product, open, onClose }) {
  const adjustStock = useDB((s) => s.adjustStock);
  const [mode, setMode] = useState('in');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState(REASONS_IN[0]);
  useEffect(() => {
    if (open) {
      setMode('in');
      setQty('');
      setReason(REASONS_IN[0]);
    }
  }, [open]);
  if (!product) return null;
  const n = Number(qty) || 0;
  const after = mode === 'set' ? n : mode === 'in' ? product.stock + n : Math.max(0, product.stock - n);
  const d = after - product.stock;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Adjust stock"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!d}
            onClick={() => {
              adjustStock(product.id, d, mode === 'set' ? 'Stock count correction' : reason)
                .then((p) => {
                  toast(`${product.name}: ${product.stock} → ${p.stock}`);
                  onClose();
                })
                .catch(() => {});
            }}
          >
            Save adjustment
          </Button>
        </>
      }
    >
      <div className="mb-4 flex items-center gap-3 rounded-xl bg-surface-2 p-3">
        <Thumb src={product.images[0]} size={44} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{product.name}</p>
          <p className="text-xs text-ink-muted">
            {product.code} · {product.stock} {UNITS[product.unit]} in stock
          </p>
        </div>
      </div>
      <div className="space-y-4">
        <Segmented
          size="md"
          options={[
            ['in', <><ArrowUpRight /> Add</>],
            ['out', <><ArrowDownRight /> Remove</>],
            ['set', 'Set to'],
          ]}
          value={mode}
          onChange={(m) => (setMode(m), setReason(m === 'out' ? REASONS_OUT[0] : REASONS_IN[0]))}
        />
        <Field label={mode === 'set' ? 'New stock count' : 'Quantity'}>
          <Input type="number" min="0" autoFocus value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
        </Field>
        {mode !== 'set' && (
          <Field label="Reason">
            <Select value={reason} onChange={(e) => setReason(e.target.value)}>
              {(mode === 'in' ? REASONS_IN : REASONS_OUT).map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
        )}
        <div className="flex items-center justify-between rounded-xl border border-dashed border-border px-4 py-3 text-sm">
          <span className="text-ink-muted">After adjustment</span>
          <span className="tabular font-bold">
            {product.stock} → <span className={cn(d > 0 ? 'text-success' : d < 0 ? 'text-danger' : '')}>{after}</span>
          </span>
        </div>
      </div>
    </Modal>
  );
}

export default function Inventory() {
  const products = useDB((s) => s.products);
  const categories = useDB((s) => s.categories);
  const log = useDB((s) => s.inventoryLog);
  const byId = useProductMap();
  const [params, setParams] = useSearchParams();
  const filter = params.get('filter') ?? 'all';
  const [tab, setTab] = useState('levels');
  const [cat, setCat] = useState('all');
  const [adjust, setAdjust] = useState(null);

  const live = products.filter((p) => p.status !== 'Archived');
  const stats = useMemo(
    () => ({
      units: live.reduce((s, p) => s + p.stock, 0),
      value: live.reduce((s, p) => s + p.stock * p.cost, 0),
      retail: live.reduce((s, p) => s + p.stock * p.price, 0),
      low: live.filter((p) => p.stock > 0 && p.stock <= p.lowStockAt).length,
      out: live.filter((p) => p.stock === 0).length,
    }),
    [live],
  );

  const rows = useMemo(
    () =>
      live.filter((p) => (cat === 'all' || p.category === cat) && (filter === 'all' || (filter === 'low' ? p.stock <= p.lowStockAt : filter === 'out' ? p.stock === 0 : p.stock > p.lowStockAt))),
    [live, cat, filter],
  );

  const columns = [
    {
      key: 'p',
      header: 'Product',
      sort: (p) => p.name,
      cell: (p) => (
        <Link to={`/products/${p.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-3 hover:text-accent">
          <Thumb src={p.images[0]} size={40} />
          <div className="min-w-0">
            <p className="line-clamp-1 max-w-[20rem] font-semibold">{p.name}</p>
            <p className="text-xs text-ink-muted">{p.code}</p>
          </div>
        </Link>
      ),
    },
    {
      key: 'level',
      header: 'Level',
      hideOnMobile: true,
      cell: (p) => {
        const pct = Math.min(100, (p.stock / Math.max(p.lowStockAt * 5, 1)) * 100);
        return (
          <div className="w-36">
            <div className="h-1.5 overflow-hidden rounded-full bg-sand">
              <div className={cn('h-full rounded-full transition-all duration-700', p.stock === 0 ? 'bg-danger' : p.stock <= p.lowStockAt ? 'bg-warning' : 'bg-success')} style={{ width: `${Math.max(pct, p.stock ? 4 : 0)}%` }} />
            </div>
            <p className="mt-1 text-[0.7rem] text-ink-muted">alert at {p.lowStockAt}</p>
          </div>
        );
      },
    },
    { key: 'stock', header: 'In stock', align: 'right', sort: (p) => p.stock, cell: (p) => <b className="tabular">{num(p.stock)}</b> },
    { key: 'value', header: 'Value (cost)', align: 'right', hideOnMobile: true, sort: (p) => p.stock * p.cost, cell: (p) => <span className="tabular text-ink-muted">{inr(p.stock * p.cost)}</span> },
    { key: 'state', header: 'Status', sort: (p) => p.stock, cell: (p) => <StatusBadge status={stockState(p)} /> },
    {
      key: 'act',
      header: '',
      align: 'right',
      cell: (p) => (
        <Button size="sm" variant="secondary" onClick={(e) => (e.stopPropagation(), setAdjust(p))}>
          <SlidersHorizontal /> Adjust
        </Button>
      ),
    },
  ];

  const logCols = [
    { key: 'at', header: 'When', sort: (l) => l.at, cell: (l) => <span title={fmtDateTime(l.at)}>{timeAgo(l.at)}</span> },
    {
      key: 'p',
      header: 'Product',
      cell: (l) => (
        <div className="flex items-center gap-2.5">
          <Thumb src={byId[l.productId]?.images[0]} size={32} />
          <span className="line-clamp-1 font-medium">{byId[l.productId]?.name ?? 'Deleted product'}</span>
        </div>
      ),
    },
    { key: 'd', header: 'Change', align: 'right', sort: (l) => l.delta, cell: (l) => <b className={cn('tabular', l.delta > 0 ? 'text-success' : 'text-danger')}>{l.delta > 0 ? `+${l.delta}` : l.delta}</b> },
    { key: 'r', header: 'Reason', cell: (l) => <span className="text-ink-muted">{l.reason}</span> },
    { key: 'by', header: 'By', hideOnMobile: true, cell: (l) => l.by },
  ];

  return (
    <Page>
      <PageHeader
        title="Inventory"
        subtitle="Every change is logged with a reason."
        actions={
          <Button variant="secondary" onClick={() => downloadCSV('stock.csv', live.map((p) => ({ sku: p.code, name: p.name, stock: p.stock, low_stock_at: p.lowStockAt, cost: p.cost, value: p.stock * p.cost, status: stockState(p) })))}>
            <Download /> Stock sheet
          </Button>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Units on hand" value={num(stats.units)} icon={Boxes} hint={`${live.length} SKUs`} />
        <Stat label="Stock value (cost)" value={compactINR(stats.value)} icon={IndianRupee} accent="green" hint={`${compactINR(stats.retail)} at retail`} delay={0.05} />
        <Stat label="Running low" value={stats.low} icon={AlertTriangle} accent="amber" hint="at or below alert level" delay={0.1} to="/inventory?filter=low" />
        <Stat label="Out of stock" value={stats.out} icon={PackageX} accent="red" hint="hidden from “in stock” filter" delay={0.15} to="/inventory?filter=out" />
      </div>

      <Tabs
        className="mb-4"
        tabs={[
          ['levels', 'Stock levels'],
          ['log', 'Movement log', log.length],
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'levels' ? (
        <DataTable
          rows={rows}
          columns={columns}
          initialQuery={params.get('q') ?? ''}
          search={(p) => `${p.name} ${p.code}`}
          searchPlaceholder="Search product or SKU…"
          defaultSort={['stock', 1]}
          onRowClick={setAdjust}
          filters={
            <>
              <Segmented
                options={[
                  ['all', 'All'],
                  ['low', 'Low'],
                  ['out', 'Out'],
                  ['ok', 'Healthy'],
                ]}
                value={filter}
                onChange={(v) => setParams(v === 'all' ? {} : { filter: v }, { replace: true })}
              />
              <FilterSelect label="Category" value={cat} onChange={setCat} options={[['all', 'All categories'], ...categories.map((c) => [c.id, c.short])]} />
            </>
          }
        />
      ) : (
        <DataTable rows={log} columns={logCols} search={(l) => `${byId[l.productId]?.name} ${l.reason}`} searchPlaceholder="Search log…" />
      )}
      <AdjustModal product={adjust} open={!!adjust} onClose={() => setAdjust(null)} />
    </Page>
  );
}
