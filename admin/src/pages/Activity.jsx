import { motion } from 'framer-motion';
import { Boxes, FileText, History, IndianRupee, MessagesSquare, Package, Settings, ShoppingBag, Star, Store, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Card, EASE, EmptyState, Page, PageHeader, Segmented } from '@/components/ui';
import { cn, fmtDateTime, timeAgo } from '@/lib/utils';
import { useDB } from '@/store/db';

const TYPES = {
  order: [Package, 'bg-info-soft text-info'],
  enquiry: [MessagesSquare, 'bg-success-soft text-success'],
  stock: [Boxes, 'bg-warning-soft text-warning'],
  product: [ShoppingBag, 'bg-primary-soft text-primary'],
  review: [Star, 'bg-warning-soft text-warning'],
  coupon: [IndianRupee, 'bg-danger-soft text-danger'],
  customer: [Users, 'bg-info-soft text-info'],
  content: [Store, 'bg-primary-soft text-primary'],
  settings: [Settings, 'bg-sand text-ink-muted'],
};
const FILTERS = [
  ['all', 'All'],
  ['order', 'Orders'],
  ['product', 'Catalogue'],
  ['stock', 'Stock'],
  ['enquiry', 'Enquiries'],
  ['settings', 'Settings'],
];

function dayLabel(d) {
  const t = new Date(d).toDateString();
  if (t === new Date().toDateString()) return 'Today';
  if (t === new Date(Date.now() - 86400000).toDateString()) return 'Yesterday';
  return new Date(d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
}

export default function Activity() {
  const activity = useDB((s) => s.activity);
  const [f, setF] = useState('all');
  const groups = useMemo(() => {
    const list = activity.filter((a) => f === 'all' || a.type === f || (f === 'settings' && ['settings', 'content'].includes(a.type)));
    const out = [];
    list.forEach((a) => {
      const k = dayLabel(a.at);
      if (out.at(-1)?.k !== k) out.push({ k, items: [] });
      out.at(-1).items.push(a);
    });
    return out;
  }, [activity, f]);

  return (
    <Page>
      <PageHeader title="Activity log" subtitle="Every change made in the admin, newest first." />
      <div className="mb-5">
        <Segmented options={FILTERS} value={f} onChange={setF} />
      </div>
      {groups.length === 0 ? (
        <EmptyState icon={History} title="Nothing logged yet" />
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.k}>
              <h2 className="mb-2 font-sans text-xs font-bold tracking-wider text-ink-muted uppercase">{g.k}</h2>
              <Card padded={false}>
                <ol className="divide-y divide-border">
                  {g.items.map((a, i) => {
                    const [I, tone] = TYPES[a.type] ?? [FileText, 'bg-sand text-ink-muted'];
                    return (
                      <motion.li key={a.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 12) * 0.02, ease: EASE }} className="flex items-center gap-3 px-5 py-3">
                        <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', tone)}>
                          <I className="h-4 w-4" />
                        </span>
                        <p className="min-w-0 flex-1 text-sm">{a.text}</p>
                        <span className="shrink-0 text-xs text-ink-muted" title={fmtDateTime(a.at)}>
                          {timeAgo(a.at)}
                        </span>
                      </motion.li>
                    );
                  })}
                </ol>
              </Card>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}
