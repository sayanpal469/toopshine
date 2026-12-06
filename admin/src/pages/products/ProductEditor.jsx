import { motion } from 'framer-motion';
import { ArrowLeft, Copy, ExternalLink, Heart, Star, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { GalleryField } from '@/components/ImageField';
import { Confirm } from '@/components/overlay';
import { AffixInput, Badge, Button, Card, EmptyState, Field, Input, Page, PageHeader, SaveBar, Segmented, Select, TagInput, Textarea, Toggle } from '@/components/ui';
import { CLIENT_SITE_URL } from '@/config';
import { optionPrice } from '@/lib/pricing';
import { BADGES, PRODUCT_STATUSES, UNITS } from '@/lib/constants';
import { cn, inr, pctOff, slugify } from '@/lib/utils';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';

const blank = (category) => ({
  id: '',
  code: '',
  name: '',
  desc: '',
  category,
  images: [],
  price: 0,
  mrp: 0,
  cost: 0,
  stock: 0,
  lowStockAt: 20,
  unit: 'pc',
  badges: [],
  option: null,
  features: [],
  idealFor: [],
  hsn: '9603',
  gst: 18,
  weight: 0.5,
  status: 'Draft',
  featured: false,
  rating: 0,
  reviews: 0,
  seoTitle: '',
  seoDescription: '',
});

/** Mirrors the storefront product card. */
function StorePreview({ p, catName }) {
  const off = pctOff(p.price, p.mrp);
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-[#f8f7f3] text-[#2a2d33]">
      <div className="photo-tile relative aspect-[4/5]">
        {p.images[0] ? <img src={p.images[0]} alt="" className="h-full w-full object-contain p-6" /> : <div className="grid h-full place-items-center text-xs text-[#868a90]">No image yet</div>}
        <div className="absolute top-2.5 left-2.5 flex flex-col items-start gap-1">
          {p.badges.slice(0, 2).map((b) => (
            <span key={b} className={cn('rounded-sm px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-white', b === 'NEW' ? 'bg-[#7cb53b]' : 'bg-[#0b2a4a]')}>
              {b}
            </span>
          ))}
        </div>
        {off > 0 && <span className="absolute top-2.5 right-2.5 rounded-sm bg-[#e0262d] px-1.5 py-0.5 text-[10px] font-bold text-white">-{off}%</span>}
        <span className="absolute right-2.5 bottom-2.5 grid h-8 w-8 place-items-center rounded-full bg-white shadow">
          <Heart className="h-4 w-4" />
        </span>
      </div>
      <div className="p-3.5">
        <p className="text-[10px] font-bold tracking-[0.2em] text-[#868a90] uppercase">{catName}</p>
        <p className="mt-1 line-clamp-2 text-[14px] leading-snug font-semibold text-[#111317]">{p.name || 'Product name'}</p>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-[#646870]">
          <Star className="h-3 w-3 fill-[#c9822b] text-[#c9822b]" /> {p.rating || '—'} <span>({p.reviews})</span>
        </p>
        <p className="mt-2 flex items-baseline gap-2">
          <b className="text-[16px] text-[#111317]">{inr(p.price)}</b>
          {p.mrp > p.price && <s className="text-[12px] text-[#868a90]">{inr(p.mrp)}</s>}
        </p>
        <div className="mt-3 grid h-9 place-items-center rounded-md bg-[#0b2a4a] text-[12px] font-bold text-[#f8f7f3]">Add to cart</div>
      </div>
    </div>
  );
}

export default function ProductEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const products = useDB((s) => s.products);
  const categories = useDB((s) => s.categories);
  const tiers = useDB((s) => s.settings.tiers);
  const saveProduct = useDB((s) => s.saveProduct);
  const deleteProducts = useDB((s) => s.deleteProducts);
  const duplicateProduct = useDB((s) => s.duplicateProduct);
  const source = useMemo(() => (isNew ? blank(categories[0]?.id) : products.find((p) => p.id === id)), [isNew, id, products, categories]);
  const [p, setP] = useState(source);
  const [del, setDel] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setP(source);
    setErrors({});
  }, [source]);

  const dirty = useMemo(() => JSON.stringify(p) !== JSON.stringify(source), [p, source]);

  // warn before leaving with unsaved edits
  useEffect(() => {
    if (!dirty) return;
    const on = (e) => (e.preventDefault(), (e.returnValue = ''));
    window.addEventListener('beforeunload', on);
    return () => window.removeEventListener('beforeunload', on);
  }, [dirty]);

  if (!p)
    return (
      <EmptyState
        icon={Trash2}
        title="Product not found"
        text="It may have been deleted."
        action={
          <Button variant="secondary" onClick={() => nav('/products')}>
            Back to products
          </Button>
        }
      />
    );

  const set = (patch) => setP((x) => ({ ...x, ...patch }));
  const num = (v) => (v === '' ? 0 : Number(v));
  const catName = categories.find((c) => c.id === p.category)?.short ?? '';
  const margin = p.price ? Math.round(((p.price - p.cost) / p.price) * 100) : 0;

  const save = () => {
    const e = {};
    if (!p.name.trim()) e.name = 'Name is required';
    if (!p.code.trim()) e.code = 'SKU is required';
    else if (products.some((x) => x.code.toLowerCase() === p.code.trim().toLowerCase() && x.id !== p.id)) e.code = 'Another product uses this SKU';
    if (!p.price) e.price = 'Set a selling price';
    if (p.mrp && p.mrp < p.price) e.mrp = 'MRP should be ≥ price';
    setErrors(e);
    if (Object.keys(e).length) {
      toast('Fix the highlighted fields', 'error');
      return;
    }
    const out = { ...p, code: p.code.trim().toUpperCase(), name: p.name.trim(), mrp: p.mrp || p.price, id: p.id || slugify(p.code) || slugify(p.name) };
    setSaving(true);
    saveProduct(out)
      .then((saved) => {
        toast(isNew ? 'Product created' : 'Changes saved');
        if (isNew) nav(`/products/${saved.id}`, { replace: true });
      })
      .catch((err) => err.details?.length && setErrors(Object.fromEntries(err.details.map((d) => [d.path.split('.')[0], d.message]))))
      .finally(() => setSaving(false));
  };

  return (
    <Page>
      <PageHeader
        crumbs={[['Products', '/products'], [isNew ? 'New product' : p.code]]}
        title={isNew ? 'New product' : source.name}
        actions={
          <>
            <Button variant="ghost" onClick={() => nav('/products')}>
              <ArrowLeft /> Back
            </Button>
            {!isNew && (
              <>
                <Button variant="secondary" onClick={() => window.open(`${CLIENT_SITE_URL}/product/${p.id}`, '_blank')}>
                  <ExternalLink /> View on store
                </Button>
                <Button
                  variant="secondary"
                  onClick={() =>
                    duplicateProduct(p.id)
                      .then((nid) => {
                        toast('Duplicated as draft');
                        nav(`/products/${nid}`);
                      })
                      .catch(() => {})
                  }
                >
                  <Copy /> Duplicate
                </Button>
              </>
            )}
            <Button onClick={save} disabled={saving || (!dirty && !isNew)}>
              {saving ? 'Saving…' : isNew ? 'Create product' : 'Save'}
            </Button>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          <Card title="Basics">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Product name" required error={errors.name} className="sm:col-span-2">
                <Input value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. 24&quot; Cotton Acrylic Dry Mop Set" />
              </Field>
              <Field label="SKU / code" required error={errors.code} hint="Shown on invoices and packing slips.">
                <Input value={p.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} placeholder="TG-092" />
              </Field>
              <Field label="Category">
                <Select value={p.category} onChange={(e) => set({ category: e.target.value })}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Short description" className="sm:col-span-2" hint={`${p.desc.length}/180 · shown under the title on the product page`}>
                <Textarea rows={3} maxLength={180} value={p.desc} onChange={(e) => set({ desc: e.target.value })} />
              </Field>
            </div>
          </Card>

          <Card title="Images" subtitle="Clean product shots on a white or light background look best.">
            <GalleryField value={p.images} onChange={(images) => set({ images })} />
          </Card>

          <Card title="Pricing & tax" subtitle="Prices include GST, same as the store.">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Selling price" required error={errors.price}>
                <AffixInput prefix="₹" type="number" min="0" value={p.price || ''} onChange={(e) => set({ price: num(e.target.value) })} />
              </Field>
              <Field label="MRP" error={errors.mrp} hint={p.mrp > p.price ? `${pctOff(p.price, p.mrp)}% off shown on store` : 'Leave blank to hide the strike price'}>
                <AffixInput prefix="₹" type="number" min="0" value={p.mrp || ''} onChange={(e) => set({ mrp: num(e.target.value) })} />
              </Field>
              <Field label="Cost price" hint={p.cost ? `Margin ${margin}% · ${inr(p.price - p.cost)}/unit` : 'Private — for margin reports'}>
                <AffixInput prefix="₹" type="number" min="0" value={p.cost || ''} onChange={(e) => set({ cost: num(e.target.value) })} />
              </Field>
              <Field label="GST rate">
                <Select value={p.gst} onChange={(e) => set({ gst: Number(e.target.value) })}>
                  {[0, 5, 12, 18, 28].map((r) => (
                    <option key={r} value={r}>
                      {r}%
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="HSN code">
                <Input value={p.hsn} onChange={(e) => set({ hsn: e.target.value.replace(/\D/g, '').slice(0, 8) })} />
              </Field>
              <Field label="Shipping weight">
                <AffixInput suffix="kg" type="number" step="0.05" min="0" value={p.weight} onChange={(e) => set({ weight: num(e.target.value) })} />
              </Field>
            </div>

            {p.price > 0 && (
              <div className="mt-5 overflow-hidden rounded-xl border border-border">
                <div className="flex items-center justify-between bg-surface-2 px-4 py-2 text-xs font-semibold text-ink-muted">
                  <span>Bulk tier pricing (automatic)</span>
                  <Link to="/settings?tab=pricing" className="text-accent hover:underline">
                    Edit tiers
                  </Link>
                </div>
                <div className="grid grid-cols-2 divide-x divide-y divide-border sm:grid-cols-4 sm:divide-y-0">
                  {tiers.map((t, i) => (
                    <div key={t.min} className="px-4 py-3">
                      <p className="text-xs text-ink-muted">
                        {t.min}
                        {tiers[i + 1] ? `–${tiers[i + 1].min - 1}` : '+'} {UNITS[p.unit]}
                      </p>
                      <p className="tabular mt-0.5 font-bold">{inr(Math.round(p.price * (1 - t.off / 100)))}</p>
                      {t.off > 0 && <p className="text-[0.7rem] font-semibold text-success">{t.off}% off</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card
            title="Options"
            subtitle="One option per product (size, colour, length…). Customers pick it on the product page."
            action={
              <Toggle
                checked={!!p.option}
                label="Has options"
                onChange={(v) => set({ option: v ? { label: 'Size', values: [], flat: false } : null })}
              />
            }
          >
            {p.option ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
                  <Field label="Option name">
                    <Input value={p.option.label} onChange={(e) => set({ option: { ...p.option, label: e.target.value } })} placeholder="Size" />
                  </Field>
                  <Field label="Values" hint="Press Enter after each value. First value is the default.">
                    <TagInput value={p.option.values} onChange={(values) => set({ option: { ...p.option, values } })} placeholder='e.g. 18", 24"' />
                  </Field>
                </div>
                <label className="flex items-center gap-3 rounded-xl bg-surface-2 p-3 text-sm">
                  <Toggle size="sm" checked={!p.option.flat} onChange={(v) => set({ option: { ...p.option, flat: !v } })} />
                  <span>
                    <b>Bigger options cost more</b>
                    <span className="block text-xs text-ink-muted">Each step adds 14% — same rule as the store. Turn off for colours/messages.</span>
                  </span>
                </label>
                {p.option.values.length > 0 && p.price > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {p.option.values.map((v) => (
                      <span key={v} className="rounded-xl border border-border bg-surface px-3 py-2 text-sm">
                        <b>{v}</b> <span className="tabular ml-1 text-ink-muted">{inr(optionPrice(p, v))}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">This product is sold as a single item.</p>
            )}
          </Card>

          <Card title="Highlights">
            <div className="space-y-4">
              <Field label="Key features" hint="3 short points work best — shown as ticks on the product page.">
                <TagInput value={p.features} onChange={(features) => set({ features })} placeholder="e.g. Rust-proof powder-coated handle" />
              </Field>
              <Field label="Ideal for">
                <TagInput value={p.idealFor} onChange={(idealFor) => set({ idealFor })} placeholder="Hospitals, Offices…" />
              </Field>
            </div>
          </Card>

          <Card title="Search engine listing">
            <div className="mb-4 rounded-xl border border-border bg-surface-2 p-4">
              <p className="text-xs text-ink-muted">teamgenix.in › product › {p.id || slugify(p.code || p.name) || 'new-product'}</p>
              <p className="mt-0.5 line-clamp-1 text-[1.05rem] font-medium text-[#1a0dab] dark:text-[#8ab4f8]">{p.seoTitle || `${p.name || 'Product name'} | TeamGenix Store`}</p>
              <p className="mt-0.5 line-clamp-2 text-sm text-ink-muted">{p.seoDescription || p.desc || 'Product description will appear here.'}</p>
            </div>
            <div className="grid gap-4">
              <Field label="Page title" hint={`${(p.seoTitle || '').length}/60`}>
                <Input maxLength={70} value={p.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} placeholder={`${p.name} | TeamGenix Store`} />
              </Field>
              <Field label="Meta description" hint={`${(p.seoDescription || '').length}/160`}>
                <Textarea rows={2} maxLength={170} value={p.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} />
              </Field>
            </div>
          </Card>
        </div>

        {/* sidebar */}
        <div className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <Card title="Visibility">
            <Segmented options={PRODUCT_STATUSES} value={p.status} onChange={(status) => set({ status })} />
            <p className="mt-2 text-xs text-ink-muted">{p.status === 'Active' ? 'Visible and purchasable on the store.' : p.status === 'Draft' ? 'Hidden from the store while you work on it.' : 'Hidden and excluded from reports.'}</p>
            <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
              <span className="text-sm font-semibold">Feature on home page</span>
              <Toggle checked={p.featured} onChange={(featured) => set({ featured })} label="Featured" />
            </div>
          </Card>

          <Card title="Inventory">
            <div className="grid grid-cols-2 gap-3">
              <Field label={isNew ? 'Opening stock' : 'In stock'} hint={isNew ? undefined : 'Use Inventory to adjust'}>
                <Input type="number" min="0" value={p.stock} disabled={!isNew} onChange={(e) => set({ stock: num(e.target.value) })} />
              </Field>
              <Field label="Low-stock alert">
                <Input type="number" min="0" value={p.lowStockAt} onChange={(e) => set({ lowStockAt: num(e.target.value) })} />
              </Field>
              <Field label="Sold per" className="col-span-2">
                <Segmented options={Object.entries(UNITS).map(([k, v]) => [k, v])} value={p.unit} onChange={(unit) => set({ unit })} />
              </Field>
            </div>
            {!isNew && (
              <Link to={`/inventory?q=${p.code}`} className="mt-3 inline-block text-xs font-semibold text-accent hover:underline">
                Adjust stock & view history →
              </Link>
            )}
          </Card>

          <Card title="Badges">
            <div className="flex flex-wrap gap-2">
              {BADGES.map((b) => {
                const on = p.badges.includes(b);
                return (
                  <motion.button
                    key={b}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => set({ badges: on ? p.badges.filter((x) => x !== b) : [...p.badges, b] })}
                    className={cn('rounded-lg border px-2.5 py-1.5 text-[0.7rem] font-bold tracking-wider transition', on ? 'border-primary bg-primary text-primary-fg' : 'border-border text-ink-muted hover:border-primary/40')}
                  >
                    {b}
                  </motion.button>
                );
              })}
            </div>
          </Card>

          <div>
            <p className="mb-2 flex items-center justify-between text-xs font-bold tracking-wider text-ink-muted uppercase">
              Store preview <Badge tone="green" dot>Live</Badge>
            </p>
            <div className="mx-auto max-w-[260px]">
              <StorePreview p={p} catName={catName} />
            </div>
          </div>

          {!isNew && (
            <button onClick={() => setDel(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-danger/40 py-2.5 text-sm font-semibold text-danger transition hover:bg-danger-soft">
              <Trash2 className="h-4 w-4" /> Delete product
            </button>
          )}
        </div>
      </div>

      {!isNew && <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setP(source)} />}
      <Confirm
        open={del}
        onClose={() => setDel(false)}
        danger
        title="Delete product?"
        confirmLabel="Delete"
        text={
          <>
            <b className="text-ink">{source?.name}</b> will be removed from the store. Past orders keep their line items.
          </>
        }
        onConfirm={() => {
          deleteProducts([p.id]);
          toast('Product deleted', 'info');
          nav('/products');
        }}
      />
    </Page>
  );
}
