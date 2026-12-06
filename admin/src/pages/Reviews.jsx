import { AnimatePresence, motion } from 'framer-motion';
import { BadgeCheck, Check, MessageSquareReply, Quote, Star, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Confirm } from '@/components/overlay';
import { Avatar, Badge, Button, Card, EASE, EmptyState, IconButton, Page, PageHeader, Segmented, StatusBadge, Tabs, Textarea, Thumb } from '@/components/ui';
import { cn, timeAgo } from '@/lib/utils';
import { useDB, useProductMap } from '@/store/db';
import { toast } from '@/store/ui';

function Stars({ n, size = 'h-3.5 w-3.5' }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn(size, i <= n ? 'fill-[#c9822b] text-[#c9822b]' : 'text-sand')} />
      ))}
    </span>
  );
}

function ReviewCard({ r, i }) {
  const byId = useProductMap();
  const { setReviewStatus, saveReview } = useDB.getState();
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState(r.reply ?? '');
  const [del, setDel] = useState(false);
  const deleteReviews = useDB((s) => s.deleteReviews);
  const p = byId[r.productId];
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -30, transition: { duration: 0.2 } }}
      transition={{ delay: Math.min(i, 10) * 0.03, ease: EASE }}
      className={cn('rounded-2xl border bg-surface p-4 shadow-(--shadow-soft)', r.status === 'Pending' ? 'border-warning/40' : 'border-border')}
    >
      <div className="flex items-start gap-3">
        <Avatar name={r.name} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{r.name}</p>
            {r.verified && (
              <span className="inline-flex items-center gap-0.5 text-[0.7rem] font-semibold text-success">
                <BadgeCheck className="h-3.5 w-3.5" /> Verified buyer
              </span>
            )}
            <StatusBadge status={r.status} />
            {r.featured && <Badge tone="blue">On home page</Badge>}
          </div>
          <p className="text-xs text-ink-muted">
            {r.role} · {timeAgo(r.createdAt)}
          </p>
        </div>
        <Stars n={r.rating} />
      </div>
      <p className="mt-3 text-[0.92rem] leading-relaxed">“{r.text}”</p>
      {p && (
        <Link to={`/products/${p.id}`} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-surface-2 py-1 pr-3 pl-1 text-xs font-semibold hover:text-accent">
          <Thumb src={p.images[0]} size={28} className="rounded-lg" /> {p.name}
        </Link>
      )}
      {r.reply && !replying && (
        <div className="mt-3 rounded-xl border-l-4 border-accent bg-accent-soft/50 p-3 text-sm">
          <p className="mb-0.5 text-xs font-bold text-accent">TeamGenix replied</p>
          {r.reply}
        </div>
      )}
      <AnimatePresence>
        {replying && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-3 space-y-2">
              <Textarea rows={2} autoFocus value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Thank the customer or address their concern…" />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setReplying(false)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={() => (saveReview({ ...r, reply: reply.trim() }), setReplying(false), toast('Reply posted'))}>
                  Post reply
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
        {r.status !== 'Approved' && (
          <Button size="xs" variant="success" onClick={() => (setReviewStatus([r.id], 'Approved'), toast('Review approved — now visible on the store'))}>
            <Check /> Approve
          </Button>
        )}
        {r.status !== 'Rejected' && (
          <Button size="xs" variant="secondary" onClick={() => (setReviewStatus([r.id], 'Rejected'), toast('Review hidden', 'info'))}>
            <X /> Reject
          </Button>
        )}
        <Button size="xs" variant="ghost" onClick={() => setReplying(true)}>
          <MessageSquareReply /> {r.reply ? 'Edit reply' : 'Reply'}
        </Button>
        {r.status === 'Approved' && r.rating >= 4 && (
          <Button size="xs" variant="ghost" onClick={() => (saveReview({ ...r, featured: !r.featured }), toast(r.featured ? 'Removed from home page' : 'Featured on home page testimonials'))}>
            <Quote /> {r.featured ? 'Unfeature' : 'Feature'}
          </Button>
        )}
        <IconButton label="Delete" className="ml-auto hover:bg-danger-soft hover:text-danger" onClick={() => setDel(true)}>
          <Trash2 />
        </IconButton>
      </div>
      <Confirm open={del} onClose={() => setDel(false)} danger title="Delete review?" confirmLabel="Delete" text="This permanently removes the review." onConfirm={() => (deleteReviews([r.id]), toast('Review deleted', 'info'))} />
    </motion.article>
  );
}

export default function Reviews() {
  const reviews = useDB((s) => s.reviews);
  const setReviewStatus = useDB((s) => s.setReviewStatus);
  const [tab, setTab] = useState('Pending');
  const [stars, setStars] = useState('all');
  const counts = useMemo(() => Object.fromEntries(['Pending', 'Approved', 'Rejected', 'All'].map((s) => [s, s === 'All' ? reviews.length : reviews.filter((r) => r.status === s).length])), [reviews]);
  const list = reviews.filter((r) => (tab === 'All' || r.status === tab) && (stars === 'all' || (stars === 'low' ? r.rating <= 3 : r.rating >= 4)));
  const approved = reviews.filter((r) => r.status === 'Approved');
  const avg = approved.reduce((s, r) => s + r.rating, 0) / Math.max(1, approved.length);
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: approved.filter((r) => r.rating === n).length }));

  return (
    <Page>
      <PageHeader
        title="Reviews"
        subtitle="New reviews wait here until you approve them."
        actions={
          counts.Pending > 0 && (
            <Button variant="success" onClick={() => (setReviewStatus(reviews.filter((r) => r.status === 'Pending' && r.rating >= 4).map((r) => r.id), 'Approved'), toast('All 4★+ pending reviews approved'))}>
              <Check /> Approve all 4★ and up
            </Button>
          )
        }
      />
      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <Card className="lg:sticky lg:top-20 lg:self-start">
          <p className="text-sm text-ink-muted">Store rating</p>
          <p className="tabular mt-1 font-display text-5xl font-semibold">{avg.toFixed(1)}</p>
          <Stars n={Math.round(avg)} size="h-4 w-4" />
          <p className="mt-1 text-xs text-ink-muted">{approved.length} published reviews</p>
          <ul className="mt-5 space-y-2">
            {dist.map(({ n, c }) => (
              <li key={n} className="flex items-center gap-2 text-xs">
                <span className="w-6 font-semibold">{n}★</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand">
                  <motion.div className="h-full rounded-full bg-[#c9822b]" initial={{ width: 0 }} animate={{ width: `${(c / Math.max(1, approved.length)) * 100}%` }} transition={{ duration: 0.8, ease: EASE }} />
                </div>
                <span className="tabular w-6 text-right text-ink-muted">{c}</span>
              </li>
            ))}
          </ul>
        </Card>
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <Tabs tabs={['Pending', 'Approved', 'Rejected', 'All'].map((t) => [t, t, counts[t]])} value={tab} onChange={setTab} className="min-w-0 flex-1" />
            <Segmented
              options={[
                ['all', 'All stars'],
                ['high', '4–5★'],
                ['low', '1–3★'],
              ]}
              value={stars}
              onChange={setStars}
            />
          </div>
          {list.length === 0 ? (
            <EmptyState icon={Star} title={tab === 'Pending' ? 'All caught up' : 'No reviews here'} text={tab === 'Pending' ? 'New reviews from customers will show up here for approval.' : undefined} />
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              <AnimatePresence mode="popLayout">
                {list.map((r, i) => (
                  <ReviewCard key={r.id} r={r} i={i} />
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
