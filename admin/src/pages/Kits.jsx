import { motion } from 'framer-motion';
import { PackageOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ImageField } from '@/components/ImageField';
import { LineItems } from '@/components/ProductPicker';
import { Confirm, Drawer } from '@/components/overlay';
import { Badge, Button, EASE, EmptyState, Field, IconButton, Input, Page, PageHeader, Thumb, Toggle } from '@/components/ui';
import { cn, inr, slugify } from '@/lib/utils';
import { useDB, useProductMap } from '@/store/db';
import { toast } from '@/store/ui';

const kitTotals = (kit, byId) => {
  const mrp = kit.items.reduce((s, it) => s + (byId[it.id]?.price ?? 0) * it.qty, 0);
  return { mrp, price: Math.round(mrp * (1 - kit.off / 100)), count: kit.items.reduce((s, it) => s + it.qty, 0) };
};

function KitDrawer({ kit, open, onClose }) {
  const saveKit = useDB((s) => s.saveKit);
  const byId = useProductMap();
  const [k, setK] = useState(kit);
  useEffect(() => setK(kit), [kit]);
  if (!k) return null;
  const isNew = !k.id;
  const set = (patch) => setK((x) => ({ ...x, ...patch }));
  const t = kitTotals(k, byId);
  const save = () => {
    if (!k.name.trim()) return toast('Name the kit', 'error');
    if (!k.items.length) return toast('Add at least one product', 'error');
    saveKit({ ...k, id: k.id || slugify(k.name) })
      .then(() => {
        toast(isNew ? 'Kit created' : 'Kit saved');
        onClose();
      })
      .catch(() => {});
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={640}
      title={isNew ? 'New kit' : k.name}
      subtitle="Bundle products at a single discounted price."
      footer={
        <>
          <div className="mr-auto text-sm">
            <s className="tabular text-ink-muted">{inr(t.mrp)}</s> <b className="tabular ml-1 text-base">{inr(t.price)}</b>
            <span className="ml-2 text-xs font-semibold text-success">save {inr(t.mrp - t.price)}</span>
          </div>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>{isNew ? 'Create kit' : 'Save'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Cover image">
          <ImageField value={k.image} onChange={(image) => set({ image })} />
        </Field>
        <Field label="Kit name" required>
          <Input value={k.name} onChange={(e) => set({ name: e.target.value })} placeholder="School Housekeeping Kit" />
        </Field>
        <Field label="Tagline">
          <Input value={k.tagline} onChange={(e) => set({ tagline: e.target.value })} placeholder="Everything a 5,000 sq ft office needs for a week." />
        </Field>
        <Field label={`Kit discount · ${k.off}%`} hint="Applied on top of the sum of item prices.">
          <input type="range" min="0" max="40" value={k.off} onChange={(e) => set({ off: Number(e.target.value) })} className="w-full accent-[#1d78c8]" />
        </Field>
        <Field label={`Products in the kit · ${t.count} units`}>
          <LineItems lines={k.items} onChange={(items) => set({ items })} unitPrice={(p) => p.price} />
        </Field>
      </div>
    </Drawer>
  );
}

export default function Kits() {
  const kits = useDB((s) => s.kits);
  const toggleKit = useDB((s) => s.toggleKit);
  const deleteKit = useDB((s) => s.deleteKit);
  const byId = useProductMap();
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const list = useMemo(() => kits.map((k) => ({ ...k, t: kitTotals(k, byId) })), [kits, byId]);

  return (
    <Page>
      <PageHeader
        title="Kits & Bundles"
        subtitle="Ready-made boxes shown in the “Kits” section of the store."
        actions={
          <Button onClick={() => setEdit({ id: '', name: '', tagline: '', image: '', items: [], off: 10, active: true })}>
            <Plus /> New kit
          </Button>
        }
      />
      {list.length === 0 ? (
        <EmptyState icon={PackageOpen} title="No kits yet" text="Bundle your best-sellers for offices, hospitals and washrooms." />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((k, i) => (
            <motion.article
              key={k.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06, ease: EASE }}
              className={cn('group overflow-hidden rounded-2xl border border-border bg-surface shadow-(--shadow-soft) transition hover:shadow-(--shadow-lift)', !k.active && 'opacity-70')}
            >
              <div className="relative aspect-[16/9] overflow-hidden bg-sand">
                {k.image && <img src={k.image} alt="" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />}
                <div className="absolute inset-0 bg-linear-to-t from-[#06121f]/75 via-transparent" />
                <span className="absolute top-3 left-3 rounded-lg bg-[#e0262d] px-2 py-1 text-xs font-bold text-white">−{k.off}%</span>
                {!k.active && <Badge className="absolute top-3 right-3">Hidden</Badge>}
                <div className="absolute inset-x-4 bottom-3 text-white">
                  <h3 className="font-display text-lg font-semibold text-white">{k.name}</h3>
                  <p className="line-clamp-1 text-xs text-white/75">{k.tagline}</p>
                </div>
              </div>
              <div className="p-4">
                <div className="flex -space-x-2">
                  {k.items.slice(0, 6).map((it) => (
                    <span key={it.id} className="relative">
                      <Thumb src={byId[it.id]?.images[0]} size={40} className="ring-2 ring-surface" />
                      <span className="absolute -right-1 -bottom-1 rounded-full bg-primary px-1 text-[0.6rem] font-bold text-primary-fg">×{it.qty}</span>
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <p className="text-xs text-ink-muted">
                      {k.items.length} products · {k.t.count} units
                    </p>
                    <p className="mt-0.5">
                      <b className="tabular text-lg">{inr(k.t.price)}</b> <s className="tabular text-sm text-ink-muted">{inr(k.t.mrp)}</s>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Toggle size="sm" checked={k.active} label="Show on store" onChange={(active) => (toggleKit(k, active), toast(active ? 'Kit visible' : 'Kit hidden', 'info'))} />
                    <IconButton label="Edit" onClick={() => setEdit(k)}>
                      <Pencil />
                    </IconButton>
                    <IconButton label="Delete" className="hover:bg-danger-soft hover:text-danger" onClick={() => setDel(k)}>
                      <Trash2 />
                    </IconButton>
                  </div>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      )}
      <KitDrawer kit={edit} open={!!edit} onClose={() => setEdit(null)} />
      <Confirm open={!!del} onClose={() => setDel(null)} danger title={`Delete ${del?.name}?`} confirmLabel="Delete" text="The kit is removed from the store. Products in it are not affected." onConfirm={() => (deleteKit(del.id), toast('Kit deleted', 'info'))} />
    </Page>
  );
}
