import { Reorder, motion } from 'framer-motion';
import { Eye, EyeOff, FolderTree, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImageField } from '@/components/ImageField';
import { Confirm, Drawer } from '@/components/overlay';
import { Badge, Button, EmptyState, Field, IconButton, Input, Page, PageHeader, Textarea, Toggle } from '@/components/ui';
import { cn, compactINR, slugify } from '@/lib/utils';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';

const TINTS = ['#e3edf7', '#ecf5e1', '#fbe7e7', '#fcf0dc', '#efe8f7', '#e6f3f1', '#f1efe9'];

function CategoryDrawer({ cat, open, onClose }) {
  const categories = useDB((s) => s.categories);
  const saveCategory = useDB((s) => s.saveCategory);
  const [c, setC] = useState(cat);
  const isNew = !cat?.id;
  useEffect(() => setC(cat), [cat]);
  if (!c) return null;
  const set = (patch) => setC((x) => ({ ...x, ...patch }));
  const save = () => {
    if (!c.name.trim()) return toast('Give the category a name', 'error');
    const id = c.id || slugify(c.short || c.name);
    if (isNew && categories.some((x) => x.id === id)) return toast('A category with this URL already exists', 'error');
    saveCategory({ ...c, id, order: c.order ?? categories.length + 1 })
      .then(() => {
        toast(isNew ? 'Category created' : 'Category saved');
        onClose();
      })
      .catch(() => {});
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isNew ? 'New category' : c.name}
      subtitle={!isNew && `/shop?cat=${c.id}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>{isNew ? 'Create' : 'Save'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Cover image">
          <ImageField value={c.image} onChange={(image) => set({ image })} aspect="aspect-[4/3]" contain />
        </Field>
        <Field label="Name" required>
          <Input value={c.name} onChange={(e) => set({ name: e.target.value })} placeholder="Floor Wipers & Squeegees" />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Short name" hint="Used in menus and chips">
            <Input value={c.short} onChange={(e) => set({ short: e.target.value })} placeholder="Wipers" />
          </Field>
          <Field label="URL key" hint={isNew ? 'Auto from short name' : 'Fixed after creation'}>
            <Input value={c.id || slugify(c.short || c.name)} disabled />
          </Field>
        </div>
        <Field label="Blurb" hint="One line under the category title.">
          <Textarea rows={2} value={c.blurb} onChange={(e) => set({ blurb: e.target.value })} />
        </Field>
        <Field label="Tile colour">
          <div className="flex flex-wrap gap-2">
            {TINTS.map((t) => (
              <button key={t} type="button" onClick={() => set({ tint: t })} aria-label={t} className={cn('h-9 w-9 rounded-xl border-2 transition', c.tint === t ? 'scale-110 border-primary' : 'border-border')} style={{ background: t }} />
            ))}
          </div>
        </Field>
        <div className="flex items-center justify-between rounded-xl bg-surface-2 p-3">
          <div>
            <p className="text-sm font-semibold">Show on store</p>
            <p className="text-xs text-ink-muted">Hidden categories keep their products but drop out of menus.</p>
          </div>
          <Toggle checked={c.visible} onChange={(visible) => set({ visible })} />
        </div>
      </div>
    </Drawer>
  );
}

export default function Categories() {
  const categories = useDB((s) => s.categories);
  const products = useDB((s) => s.products);
  const orders = useDB((s) => s.orders);
  const { reorderCategories, toggleCategory, deleteCategory } = useDB.getState();
  const [editing, setEditing] = useState(null);
  const [del, setDel] = useState(null);
  const sorted = useMemo(() => [...categories].sort((a, b) => a.order - b.order), [categories]);
  const [order, setOrder] = useState(sorted.map((c) => c.id));
  useEffect(() => setOrder(sorted.map((c) => c.id)), [sorted]);

  const stats = useMemo(() => {
    const cat = Object.fromEntries(products.map((p) => [p.id, p.category]));
    const out = {};
    categories.forEach((c) => (out[c.id] = { count: products.filter((p) => p.category === c.id).length, live: products.filter((p) => p.category === c.id && p.status === 'Active').length, revenue: 0 }));
    orders.forEach((o) => o.status !== 'Cancelled' && o.items.forEach((l) => out[cat[l.id]] && (out[cat[l.id]].revenue += l.total)));
    return out;
  }, [categories, products, orders]);

  const byId = Object.fromEntries(categories.map((c) => [c.id, c]));

  return (
    <Page>
      <PageHeader
        title="Categories"
        subtitle="Drag to set the order they appear in the store menu."
        actions={
          <Button onClick={() => setEditing({ id: '', name: '', short: '', blurb: '', image: '', tint: TINTS[0], visible: true })}>
            <Plus /> New category
          </Button>
        }
      />

      {categories.length === 0 ? (
        <EmptyState icon={FolderTree} title="No categories yet" />
      ) : (
        <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-2.5">
          {order.map((id, i) => {
            const c = byId[id];
            if (!c) return null;
            const st = stats[id] ?? { count: 0, live: 0, revenue: 0 };
            return (
              <Reorder.Item
                key={id}
                value={id}
                onDragEnd={() => {
                  reorderCategories(order);
                  toast('Menu order saved', 'info');
                }}
                whileDrag={{ scale: 1.015, boxShadow: 'var(--shadow-lift)' }}
                className="group flex cursor-grab items-center gap-4 rounded-2xl border border-border bg-surface p-3 pr-4 shadow-(--shadow-soft) active:cursor-grabbing"
              >
                <GripVertical className="h-5 w-5 shrink-0 text-ink-muted/50 transition group-hover:text-ink-muted" />
                <span className="tabular w-5 text-center text-xs font-bold text-ink-muted">{i + 1}</span>
                <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl" style={{ background: c.tint }}>
                  {c.image && <img src={c.image} alt="" draggable={false} className="h-full w-full object-contain p-1.5 mix-blend-multiply" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold">
                    {c.name} {!c.visible && <Badge>Hidden</Badge>}
                  </p>
                  <p className="truncate text-sm text-ink-muted">{c.blurb}</p>
                </div>
                <div className="hidden text-right sm:block">
                  <Link to={`/products?category=${c.id}`} onPointerDown={(e) => e.stopPropagation()} className="tabular text-sm font-bold hover:text-accent">
                    {st.count} products
                  </Link>
                  <p className="text-xs text-ink-muted">{st.live} live</p>
                </div>
                <div className="hidden w-24 text-right md:block">
                  <p className="tabular text-sm font-bold">{compactINR(st.revenue)}</p>
                  <p className="text-xs text-ink-muted">all-time sales</p>
                </div>
                <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
                  <IconButton label={c.visible ? 'Hide from store' : 'Show on store'} onClick={() => (toggleCategory(c), toast(c.visible ? `${c.short} hidden` : `${c.short} visible`, 'info'))}>
                    {c.visible ? <Eye /> : <EyeOff />}
                  </IconButton>
                  <IconButton label="Edit" onClick={() => setEditing(c)}>
                    <Pencil />
                  </IconButton>
                  <IconButton label="Delete" className="hover:bg-danger-soft hover:text-danger" onClick={() => setDel(c)}>
                    <Trash2 />
                  </IconButton>
                </div>
              </Reorder.Item>
            );
          })}
        </Reorder.Group>
      )}

      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-4 text-center text-xs text-ink-muted">
        Tip: hidden categories keep their products searchable by direct link.
      </motion.p>

      <CategoryDrawer cat={editing} open={!!editing} onClose={() => setEditing(null)} />
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        danger
        title={`Delete “${del?.name}”?`}
        confirmLabel={stats[del?.id]?.count ? 'Got it' : 'Delete'}
        text={stats[del?.id]?.count ? `This category still has ${stats[del?.id].count} products. Move them to another category first (open each product → Category).` : 'This category is empty and will be removed from the store menu.'}
        onConfirm={() => {
          if (stats[del.id]?.count) return;
          deleteCategory(del.id).then(() => toast('Category deleted', 'info')).catch(() => {});
        }}
      />
    </Page>
  );
}
