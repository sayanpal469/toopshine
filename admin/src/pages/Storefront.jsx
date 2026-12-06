import { AnimatePresence, Reorder, motion, useDragControls } from 'framer-motion';
import { ArrowRight, ExternalLink, GripVertical, Megaphone, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ImageField } from '@/components/ImageField';
import { Button, Card, Field, IconButton, Input, Page, PageHeader, SaveBar, TagInput, Tabs, Textarea, Toggle } from '@/components/ui';
import { CLIENT_SITE_URL } from '@/config';
import { cn, uid } from '@/lib/utils';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';

/** Mirrors the store's HeroSlider look. */
function HeroPreview({ s }) {
  return (
    <div className="relative aspect-[21/9] min-h-56 overflow-hidden rounded-2xl bg-[#0b2a4a]">
      {s.image && <img src={s.image} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      <div className="absolute inset-0 bg-linear-to-r from-[#071c33]/90 via-[#071c33]/55 to-transparent" />
      <AnimatePresence mode="wait">
        <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="relative flex h-full max-w-md flex-col justify-center p-6 text-[#f8f7f3] md:p-8">
          <p className="text-[10px] font-bold tracking-[0.26em] text-[#f8f7f3]/80 uppercase">{s.eyebrow}</p>
          <p className="mt-2 font-display text-3xl leading-none font-semibold text-white md:text-4xl">{s.title}</p>
          <p className="mt-1 text-2xl text-[#7cb53b] italic md:text-3xl" style={{ fontFamily: "'Caveat Brush', 'Segoe Script', cursive" }}>
            {s.script}
          </p>
          <p className="mt-3 line-clamp-2 text-xs text-[#f8f7f3]/80 md:text-sm">{s.body}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {s.tags.map((t) => (
              <span key={t} className="rounded-full border border-white/25 px-2 py-0.5 text-[10px] font-semibold">
                {t}
              </span>
            ))}
          </div>
          <span className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-md bg-[#f8f7f3] px-4 py-2 text-xs font-bold text-[#0b2a4a]">
            {s.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function HeroTab({ slides, onChange }) {
  const [sel, setSel] = useState(slides[0]?.id);
  const cur = slides.find((s) => s.id === sel) ?? slides[0];
  const set = (patch) => onChange(slides.map((s) => (s.id === cur.id ? { ...s, ...patch } : s)));
  const add = () => {
    const s = { id: uid('hs'), eyebrow: 'New collection', title: 'Headline', script: 'Accent line', body: 'Short supporting copy.', tags: [], ctaLabel: 'Shop Now', ctaLink: '/shop', image: '/images/worker_cleaning.png', active: false };
    onChange([...slides, s]);
    setSel(s.id);
  };
  return (
    <div className="grid gap-5 xl:grid-cols-[280px_1fr]">
      <div>
        <Reorder.Group axis="y" values={slides} onReorder={onChange} className="space-y-2">
          {slides.map((s, i) => (
            <Reorder.Item key={s.id} value={s} className={cn('flex cursor-grab items-center gap-2.5 rounded-xl border bg-surface p-2 active:cursor-grabbing', s.id === cur?.id ? 'border-accent ring-4 ring-accent/10' : 'border-border')} onClick={() => setSel(s.id)}>
              <GripVertical className="h-4 w-4 shrink-0 text-ink-muted/60" />
              <img src={s.image} alt="" draggable={false} className="h-11 w-16 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{s.title}</p>
                <p className="text-xs text-ink-muted">
                  Slide {i + 1} · {s.active ? 'Live' : 'Hidden'}
                </p>
              </div>
            </Reorder.Item>
          ))}
        </Reorder.Group>
        <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={add}>
          <Plus /> Add slide
        </Button>
      </div>
      {cur && (
        <div className="min-w-0 space-y-5">
          <HeroPreview s={cur} />
          <Card
            title="Slide content"
            action={
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-ink-muted">{cur.active ? 'Live' : 'Hidden'}</span>
                <Toggle checked={cur.active} onChange={(active) => set({ active })} />
                <IconButton
                  label="Delete slide"
                  className="hover:bg-danger-soft hover:text-danger"
                  onClick={() => {
                    if (slides.length === 1) return toast('Keep at least one slide', 'error');
                    onChange(slides.filter((s) => s.id !== cur.id));
                    setSel(slides.find((s) => s.id !== cur.id)?.id);
                  }}
                >
                  <Trash2 />
                </IconButton>
              </div>
            }
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-4">
                <Field label="Eyebrow">
                  <Input value={cur.eyebrow} onChange={(e) => set({ eyebrow: e.target.value })} />
                </Field>
                <Field label="Headline">
                  <Input value={cur.title} onChange={(e) => set({ title: e.target.value })} />
                </Field>
                <Field label="Script accent" hint="Hand-lettered line under the headline">
                  <Input value={cur.script} onChange={(e) => set({ script: e.target.value })} />
                </Field>
                <Field label="Body">
                  <Textarea rows={3} value={cur.body} onChange={(e) => set({ body: e.target.value })} />
                </Field>
              </div>
              <div className="space-y-4">
                <Field label="Background image">
                  <ImageField value={cur.image} onChange={(image) => set({ image })} />
                </Field>
                <Field label="Chips">
                  <TagInput value={cur.tags} onChange={(tags) => set({ tags })} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Button label">
                    <Input value={cur.ctaLabel} onChange={(e) => set({ ctaLabel: e.target.value })} />
                  </Field>
                  <Field label="Button link">
                    <Input value={cur.ctaLink} onChange={(e) => set({ ctaLink: e.target.value })} />
                  </Field>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function AnnouncementRow({ a, items, onChange }) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={a} dragListener={false} dragControls={controls} className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-2 pl-2">
      <button type="button" onPointerDown={(e) => controls.start(e)} className="grid h-8 w-6 shrink-0 cursor-grab touch-none place-items-center text-ink-muted/60 hover:text-ink active:cursor-grabbing" aria-label="Drag to reorder">
        <GripVertical className="h-4 w-4" />
      </button>
      <Input value={a.text} onChange={(e) => onChange(items.map((x) => (x.id === a.id ? { ...x, text: e.target.value } : x)))} className="h-9 bg-surface" />
      <Toggle size="sm" checked={a.active} onChange={(active) => onChange(items.map((x) => (x.id === a.id ? { ...x, active } : x)))} />
      <IconButton label="Remove" className="hover:bg-danger-soft hover:text-danger" onClick={() => onChange(items.filter((x) => x.id !== a.id))}>
        <Trash2 />
      </IconButton>
    </Reorder.Item>
  );
}

function AnnouncementsTab({ items, onChange }) {
  const live = items.filter((a) => a.active);
  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl bg-[#0b2a4a] py-2.5 text-[#f8f7f3]">
        <motion.div className="flex w-max gap-12 px-6 text-xs font-semibold tracking-wide" animate={{ x: ['0%', '-50%'] }} transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}>
          {[...live, ...live].map((a, i) => (
            <span key={i} className="flex items-center gap-3 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rotate-45 bg-[#7cb53b]" /> {a.text}
            </span>
          ))}
          {!live.length && <span className="opacity-60">No active announcements — the bar is hidden on the store.</span>}
        </motion.div>
      </div>
      <Card title="Announcement bar" subtitle="Scrolls across the top of every store page. Drag to reorder.">
        <Reorder.Group axis="y" values={items} onReorder={onChange} className="space-y-2">
          {items.map((a) => (
            <AnnouncementRow key={a.id} a={a} items={items} onChange={onChange} />
          ))}
        </Reorder.Group>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => onChange([...items, { id: uid('a'), text: 'New announcement', active: true }])}>
          <Plus /> Add message
        </Button>
      </Card>
    </div>
  );
}

function IndustriesTab({ items, onChange, categories }) {
  const set = (id, patch) => onChange(items.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((it) => (
        <Card key={it.id} padded={false} className="overflow-hidden">
          <div className="relative">
            <ImageField value={it.image} onChange={(image) => set(it.id, { image })} aspect="aspect-[4/3]" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-[#06121f]/80 p-3 text-white">
              <p className="text-lg italic" style={{ fontFamily: "'Caveat Brush', cursive" }}>
                {it.script}
              </p>
              <p className="font-display text-lg font-semibold text-white">{it.name}</p>
            </div>
          </div>
          <div className="space-y-3 p-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Name">
                <Input value={it.name} onChange={(e) => set(it.id, { name: e.target.value })} />
              </Field>
              <Field label="Script word">
                <Input value={it.script} onChange={(e) => set(it.id, { script: e.target.value })} />
              </Field>
            </div>
            <Field label="Links to categories">
              <div className="flex flex-wrap gap-1.5">
                {categories.map((c) => {
                  const on = it.cats.includes(c.id);
                  return (
                    <button key={c.id} type="button" onClick={() => set(it.id, { cats: on ? it.cats.filter((x) => x !== c.id) : [...it.cats, c.id] })} className={cn('rounded-lg border px-2 py-1 text-xs font-semibold transition', on ? 'border-primary bg-primary text-primary-fg' : 'border-border text-ink-muted hover:border-primary/40')}>
                      {c.short}
                    </button>
                  );
                })}
              </div>
            </Field>
          </div>
        </Card>
      ))}
    </div>
  );
}

function StatsTab({ items, onChange }) {
  return (
    <Card title="Trust stats" subtitle="The big numbers band on the home page.">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((s) => (
          <div key={s.id} className="rounded-2xl border border-border bg-surface-2 p-4">
            <input value={s.value} onChange={(e) => onChange(items.map((x) => (x.id === s.id ? { ...x, value: e.target.value } : x)))} className="w-full bg-transparent font-display text-3xl font-semibold outline-none" aria-label="Value" />
            <input value={s.label} onChange={(e) => onChange(items.map((x) => (x.id === s.id ? { ...x, label: e.target.value } : x)))} className="mt-1 w-full bg-transparent text-sm text-ink-muted outline-none" aria-label="Label" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function Storefront() {
  const storefront = useDB((s) => s.storefront);
  const categories = useDB((s) => s.categories);
  const saveStorefront = useDB((s) => s.saveStorefront);
  const [tab, setTab] = useState('hero');
  const [draft, setDraft] = useState(storefront);
  useEffect(() => setDraft(storefront), [storefront]);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(storefront), [draft, storefront]);
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <Page>
      <PageHeader
        title="Storefront"
        subtitle="Edit what customers see on the home page. Changes go live when you save."
        actions={
          <>
            <Button variant="secondary" onClick={() => window.open(CLIENT_SITE_URL, '_blank')}>
              <ExternalLink /> Open store
            </Button>
            <Button
              disabled={!dirty}
              onClick={() => {
                const changed = Object.keys(draft).filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(storefront[k]));
                saveStorefront(Object.fromEntries(changed.map((k) => [k, draft[k]]))).then(() => toast('Storefront published')).catch(() => {});
              }}
            >
              <Megaphone /> Publish
            </Button>
          </>
        }
      />
      <Tabs
        className="mb-5"
        tabs={[
          ['hero', 'Hero slides', draft.heroSlides.length],
          ['bar', 'Announcement bar', draft.announcements.filter((a) => a.active).length],
          ['industries', 'Industries', draft.industries.length],
          ['stats', 'Stats band'],
        ]}
        value={tab}
        onChange={setTab}
      />
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2 }}>
          {tab === 'hero' && <HeroTab slides={draft.heroSlides} onChange={set('heroSlides')} />}
          {tab === 'bar' && <AnnouncementsTab items={draft.announcements} onChange={set('announcements')} />}
          {tab === 'industries' && <IndustriesTab items={draft.industries} onChange={set('industries')} categories={categories} />}
          {tab === 'stats' && <StatsTab items={draft.stats} onChange={set('stats')} />}
        </motion.div>
      </AnimatePresence>
      <SaveBar
        dirty={dirty}
        label="Unpublished storefront changes"
        onReset={() => setDraft(storefront)}
        onSave={() => {
          saveStorefront(draft).then(() => toast('Storefront published')).catch(() => {});
        }}
      />
    </Page>
  );
}
