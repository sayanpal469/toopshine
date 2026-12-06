import { AnimatePresence, motion } from 'framer-motion';
import { Archive, Copy, Download, ExternalLink, Eye, EyeOff, LayoutGrid, List, MoreHorizontal, Pencil, Plus, ShoppingBag, Star, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { DataTable, FilterSelect } from '@/components/DataTable';
import { Confirm, Menu, MenuDivider, MenuItem } from '@/components/overlay';
import { Badge, Button, ButtonLink, EASE, EmptyState, Page, PageHeader, Segmented, StatusBadge, Tabs, Thumb, Toggle } from '@/components/ui';
import { CLIENT_SITE_URL } from '@/config';
import { cn, downloadCSV, inr, pctOff } from '@/lib/utils';
import { useDB } from '@/store/db';
import { stockState } from '@/store/derived';
import { toast } from '@/store/ui';

const TABS = ['All', 'Active', 'Draft', 'Archived', 'Low stock'];

function StockPill({ p }) {
  const s = stockState(p);
  return (
    <span className={cn('tabular inline-flex items-center gap-1.5 text-sm font-semibold', s === 'Out of stock' ? 'text-danger' : s === 'Low stock' ? 'text-warning' : 'text-ink')}>
      <span className={cn('h-1.5 w-1.5 rounded-full', s === 'Out of stock' ? 'bg-danger' : s === 'Low stock' ? 'bg-warning' : 'bg-success')} />
      {p.stock === 0 ? 'Out' : p.stock}
    </span>
  );
}

function RowMenu({ p, onDelete }) {
  const nav = useNavigate();
  const { duplicateProduct, setProductsStatus } = useDB.getState();
  return (
    <Menu
      trigger={() => (
        <button className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-sand/60 hover:text-ink" aria-label="Product actions">
          <MoreHorizontal className="h-4 w-4" />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuItem icon={<Pencil />} onClick={() => (close(), nav(`/products/${p.id}`))}>
            Edit
          </MenuItem>
          <MenuItem
            icon={<Copy />}
            onClick={() => {
              close();
              duplicateProduct(p.id)
                .then((id) => toast('Duplicated as draft', 'success', { label: 'Open', onClick: () => nav(`/products/${id}`) }))
                .catch(() => {});
            }}
          >
            Duplicate
          </MenuItem>
          <MenuItem icon={<ExternalLink />} onClick={() => (close(), window.open(`${CLIENT_SITE_URL}/product/${p.id}`, '_blank'))}>
            View on store
          </MenuItem>
          <MenuDivider />
          {p.status !== 'Archived' ? (
            <MenuItem icon={<Archive />} onClick={() => (close(), setProductsStatus([p.id], 'Archived'), toast(`${p.name} archived`, 'info'))}>
              Archive
            </MenuItem>
          ) : (
            <MenuItem icon={<Eye />} onClick={() => (close(), setProductsStatus([p.id], 'Active'), toast(`${p.name} restored`))}>
              Restore
            </MenuItem>
          )}
          <MenuItem danger icon={<Trash2 />} onClick={() => (close(), onDelete([p]))}>
            Delete
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

export default function ProductList() {
  const products = useDB((s) => s.products);
  const categories = useDB((s) => s.categories);
  const setProductsStatus = useDB((s) => s.setProductsStatus);
  const deleteProducts = useDB((s) => s.deleteProducts);
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState(() => localStorage.getItem('tg-products-view') ?? 'table');
  const [tab, setTab] = useState('All');
  const [cat, setCat] = useState(params.get('category') ?? 'all');
  const [q, setQ] = useState('');
  const [del, setDel] = useState(null);
  const nav = useNavigate();
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.short ?? c.name]));

  const counts = useMemo(
    () => ({
      All: products.length,
      Active: products.filter((p) => p.status === 'Active').length,
      Draft: products.filter((p) => p.status === 'Draft').length,
      Archived: products.filter((p) => p.status === 'Archived').length,
      'Low stock': products.filter((p) => p.stock <= p.lowStockAt).length,
    }),
    [products],
  );

  const rows = useMemo(
    () =>
      products.filter(
        (p) =>
          (tab === 'All' || (tab === 'Low stock' ? p.stock <= p.lowStockAt : p.status === tab)) &&
          (cat === 'all' || p.category === cat) &&
          (view === 'table' || !q || (p.name + p.code).toLowerCase().includes(q.toLowerCase())),
      ),
    [products, tab, cat, q, view],
  );

  const switchView = (v) => {
    setView(v);
    localStorage.setItem('tg-products-view', v);
  };

  const exportRows = (list) =>
    downloadCSV(
      'products.csv',
      list.map((p) => ({ sku: p.code, name: p.name, category: catName[p.category], price: p.price, mrp: p.mrp, cost: p.cost, stock: p.stock, unit: p.unit, status: p.status, hsn: p.hsn, gst: p.gst, badges: p.badges.join('|') })),
    );

  const columns = [
    {
      key: 'name',
      header: 'Product',
      sort: (p) => p.name,
      cell: (p) => (
        <div className="flex items-center gap-3">
          <Thumb src={p.images[0]} size={46} />
          <div className="min-w-0">
            <p className="line-clamp-1 max-w-[22rem] font-semibold">{p.name}</p>
            <p className="flex items-center gap-1.5 text-xs text-ink-muted">
              {p.code}
              {p.option && <span>· {p.option.values.length} {p.option.label.toLowerCase()}s</span>}
              {p.featured && <Star className="h-3 w-3 fill-warning text-warning" />}
            </p>
          </div>
        </div>
      ),
    },
    { key: 'cat', header: 'Category', hideOnMobile: true, sort: (p) => p.category, cell: (p) => <span className="text-ink-muted">{catName[p.category]}</span> },
    {
      key: 'price',
      header: 'Price',
      align: 'right',
      sort: (p) => p.price,
      cell: (p) => (
        <div>
          <b className="tabular">{inr(p.price)}</b>
          <p className="tabular text-xs text-ink-muted">
            <s>{inr(p.mrp)}</s> <span className="text-success">{pctOff(p.price, p.mrp)}%</span>
          </p>
        </div>
      ),
    },
    { key: 'stock', header: 'Stock', align: 'right', sort: (p) => p.stock, cell: (p) => <StockPill p={p} /> },
    {
      key: 'badges',
      header: 'Tags',
      hideOnMobile: true,
      cell: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.badges.map((b) => (
            <Badge key={b} tone={b === 'NEW' ? 'leaf' : 'blue'} className="text-[0.62rem]">
              {b}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Live',
      sort: (p) => p.status,
      cell: (p) =>
        p.status === 'Archived' ? (
          <StatusBadge status="Archived" />
        ) : (
          <span className="flex items-center gap-2">
            <Toggle
              size="sm"
              checked={p.status === 'Active'}
              label="Visible on store"
              onChange={(v) => {
                setProductsStatus([p.id], v ? 'Active' : 'Draft');
                toast(v ? `${p.name} is live` : `${p.name} hidden from store`, v ? 'success' : 'info');
              }}
            />
          </span>
        ),
    },
    { key: 'act', header: '', align: 'right', cell: (p) => <RowMenu p={p} onDelete={setDel} /> },
  ];

  return (
    <Page>
      <PageHeader
        title="Products"
        subtitle={`${counts.Active} live on the store · ${counts.Draft} drafts`}
        actions={
          <>
            <Button variant="secondary" onClick={() => exportRows(rows)}>
              <Download /> Export
            </Button>
            <ButtonLink to="/products/new">
              <Plus /> Add product
            </ButtonLink>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <Tabs tabs={TABS.map((t) => [t, t, counts[t]])} value={tab} onChange={setTab} className="min-w-0 flex-1" />
        <Segmented
          options={[
            ['table', <><List /> Table</>],
            ['grid', <><LayoutGrid /> Grid</>],
          ]}
          value={view}
          onChange={switchView}
        />
      </div>

      {view === 'table' ? (
        <DataTable
          rows={rows}
          columns={columns}
          search={(p) => `${p.name} ${p.code} ${p.desc}`}
          searchPlaceholder="Search name or SKU…"
          onRowClick={(p) => nav(`/products/${p.id}`)}
          selectable
          filters={
            <FilterSelect
              label="Category"
              value={cat}
              onChange={(v) => (setCat(v), setParams(v === 'all' ? {} : { category: v }, { replace: true }))}
              options={[['all', 'All categories'], ...categories.map((c) => [c.id, c.name])]}
            />
          }
          bulkActions={(sel, clear) => (
            <>
              <Button size="sm" variant="secondary" onClick={() => (setProductsStatus(sel.map((p) => p.id), 'Active'), toast(`${sel.length} products live`), clear())}>
                <Eye /> Publish
              </Button>
              <Button size="sm" variant="secondary" onClick={() => (setProductsStatus(sel.map((p) => p.id), 'Draft'), toast(`${sel.length} hidden`, 'info'), clear())}>
                <EyeOff /> Hide
              </Button>
              <Button size="sm" variant="secondary" onClick={() => exportRows(sel)}>
                <Download /> Export
              </Button>
              <Button size="sm" variant="danger" onClick={() => setDel(sel)}>
                <Trash2 /> Delete
              </Button>
            </>
          )}
          empty={<EmptyState icon={ShoppingBag} title="No products match" text="Try another tab or category." action={<ButtonLink to="/products/new" size="sm"><Plus /> Add product</ButtonLink>} />}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or SKU…" className="h-9 w-full max-w-xs rounded-xl border border-border bg-surface px-3 text-sm outline-none focus:border-accent" />
            <FilterSelect label="Category" value={cat} onChange={setCat} options={[['all', 'All categories'], ...categories.map((c) => [c.id, c.name])]} />
          </div>
          {rows.length === 0 ? (
            <EmptyState icon={ShoppingBag} title="No products match" />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
              <AnimatePresence initial={false}>
                {rows.slice(0, 60).map((p, i) => (
                  <motion.div key={p.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ delay: Math.min(i, 15) * 0.025, ease: EASE }}>
                    <Link to={`/products/${p.id}`} className="group block overflow-hidden rounded-2xl border border-border bg-surface shadow-(--shadow-soft) transition duration-300 hover:-translate-y-1 hover:shadow-(--shadow-lift)">
                      <div className="photo-tile relative aspect-square">
                        <img src={p.images[0]} alt="" loading="lazy" className="h-full w-full object-contain p-4 transition duration-500 group-hover:scale-105" />
                        <div className="absolute top-2 left-2 flex flex-col gap-1">
                          {p.status !== 'Active' && <StatusBadge status={p.status} />}
                          {p.badges.slice(0, 1).map((b) => (
                            <Badge key={b} tone="navy" className="text-[0.6rem]">
                              {b}
                            </Badge>
                          ))}
                        </div>
                        {p.stock <= p.lowStockAt && (
                          <span className={cn('absolute right-2 bottom-2 rounded-md px-1.5 py-0.5 text-[0.65rem] font-bold text-white', p.stock === 0 ? 'bg-danger' : 'bg-warning')}>{p.stock === 0 ? 'Out of stock' : `${p.stock} left`}</span>
                        )}
                      </div>
                      <div className="p-3">
                        <p className="text-[0.7rem] font-semibold tracking-wide text-ink-muted uppercase">{catName[p.category]}</p>
                        <p className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-sm leading-snug font-semibold">{p.name}</p>
                        <p className="mt-1.5 flex items-baseline gap-1.5">
                          <b className="tabular">{inr(p.price)}</b>
                          <s className="tabular text-xs text-ink-muted">{inr(p.mrp)}</s>
                        </p>
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
          {rows.length > 60 && <p className="mt-4 text-center text-xs text-ink-muted">Showing 60 of {rows.length} — refine with search or category.</p>}
        </>
      )}

      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        danger
        title={del?.length > 1 ? `Delete ${del.length} products?` : 'Delete product?'}
        confirmLabel="Delete"
        text={
          <>
            {del?.length === 1 ? <b className="text-ink">{del[0].name}</b> : `${del?.length} products`} will be removed from the store permanently. Past orders keep their line items. Consider <b>Archive</b> instead if you might sell it again.
          </>
        }
        onConfirm={() => {
          deleteProducts(del.map((p) => p.id));
          toast(`Deleted ${del.length} product${del.length > 1 ? 's' : ''}`, 'info');
        }}
      />
    </Page>
  );
}
