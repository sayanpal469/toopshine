import { useState } from 'react';
import { motion } from 'framer-motion';
import { BadgePercent, Building2, Check, ClipboardList, Clock, CreditCard, Download, FileText, Headphones, Truck } from 'lucide-react';
import { Button, Crumbs, EASE, Field, Reveal, Social } from '../components/ui';
import { BULK_TIERS, CATEGORIES } from '../data/catalog';
import { INDUSTRIES, SITE, waLink } from '../data/site';

const STEPS = [
  { icon: ClipboardList, t: 'Share your list', d: 'Products, sizes and monthly quantity — or just your site type and area.' },
  { icon: FileText, t: 'Get a quote in 2 hrs', d: 'Itemised quote with trade pricing, GST and delivery schedule.' },
  { icon: Truck, t: 'Scheduled delivery', d: 'One-time or recurring monthly restock straight to your site.' },
];

const PERKS = [
  { icon: BadgePercent, t: 'Trade pricing', d: 'Beyond the 15% tier for 500+ units' },
  { icon: CreditCard, t: 'Credit terms', d: '15–30 day credit for verified businesses' },
  { icon: Headphones, t: 'Account manager', d: 'One contact for all your sites' },
  { icon: Clock, t: 'Restock reminders', d: 'Never run out mid-month' },
];

const FAQ = [
  ['What is the minimum order for bulk pricing?', 'Bulk discounts start at just 12 units of a single product (5% off) and apply automatically in the cart. Custom trade pricing kicks in for larger, recurring orders.'],
  ['Do you deliver outside Kolkata?', 'Yes — we ship pan-India. Kolkata and nearby districts get same/next-day delivery; other cities usually take 3–5 working days.'],
  ['Can I get products branded or colour-coded?', 'Many mops, buckets and caddies are available in colour-coded sets for zone hygiene. Ask us for custom branding on large orders.'],
  ['Do you also provide housekeeping staff?', 'Yes. Toopshine is a full facility-management company — we can supply manpower, supervision and consumables together.'],
];

export default function Bulk() {
  const [sent, setSent] = useState(false);
  const [open, setOpen] = useState(0);

  return (
    <div className="pb-16">
      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-950">
        <img src="/images/janitor.jpg" alt="" className="absolute inset-0 size-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-950 via-brand-950/85 to-brand-950/30" />
        <div className="wrap relative py-12 lg:py-20">
          <div className="[&_a]:text-cream-50/70 [&_span]:text-cream-50/70">
            <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Bulk Orders' }]} />
          </div>
          <p className="eyebrow mt-6 text-leaf-500">For businesses & facility teams</p>
          <h1 className="mt-3 max-w-2xl text-[34px] font-semibold leading-[1.05] text-cream-50 lg:text-[56px]">
            Supplies for every site,
            <span className="block font-script text-[1.2em] font-normal tracking-normal text-leaf-500">priced for scale.</span>
          </h1>
          <p className="mt-4 max-w-lg text-[14.5px] text-cream-50/75 lg:text-[16px]">
            Hospitals, offices, hotels, factories and housing societies restock with Toopshine. Tell us what you need — we’ll send a
            quote within 2 working hours.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button href="#quote" variant="light" pill arrow>Request a quote</Button>
            <Button href={SITE.catalogue} target="_blank" variant="outlineLight" pill>
              <Download className="size-4" /> Download catalogue
            </Button>
          </div>
        </div>
      </section>

      {/* Tier table */}
      <section className="wrap -mt-8 relative z-10">
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-white p-4 shadow-lift sm:grid-cols-4 lg:p-6">
          {BULK_TIERS.map((t) => (
            <div key={t.min} className="rounded-lg bg-cream-50 p-4 text-center">
              <p className="text-[12px] font-semibold text-ink-500">{t.label} units</p>
              <p className="mt-1 font-display text-[28px] font-semibold text-ink-900 lg:text-[34px]">{t.off ? `${t.off}%` : '—'}</p>
              <p className="text-[12px] font-bold text-leaf-700">{t.off ? 'off per item' : 'List price'}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Steps */}
      <section className="wrap pt-14 lg:pt-20">
        <h2 className="text-center text-[24px] font-semibold lg:text-[34px]">
          How bulk ordering <span className="font-script text-[1.2em] font-normal tracking-normal text-brand-500">works</span>
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3 lg:gap-6">
          {STEPS.map((s, i) => (
            <Reveal key={s.t} delay={i * 0.08} className="relative rounded-lg bg-white p-6 shadow-card">
              <span className="absolute right-5 top-4 font-display text-[44px] font-semibold text-cream-200">0{i + 1}</span>
              <span className="grid size-12 place-items-center rounded-full bg-brand-900 text-cream-50"><s.icon className="size-5" /></span>
              <h3 className="mt-4 text-[18px] font-semibold">{s.t}</h3>
              <p className="mt-1.5 text-[13.5px] text-ink-500">{s.d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Form + perks */}
      <section id="quote" className="wrap scroll-mt-24 pt-14 lg:pt-20">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.25fr] lg:gap-14">
          <div>
            <p className="eyebrow text-brand-700">Why buy with us</p>
            <h2 className="mt-2 text-[24px] font-semibold leading-tight lg:text-[34px]">A supply partner, not just a store</h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {PERKS.map((p) => (
                <div key={p.t} className="rounded-lg bg-white p-4 shadow-card">
                  <p.icon className="size-5 text-brand-700" />
                  <p className="mt-2.5 text-[14px] font-bold text-ink-900">{p.t}</p>
                  <p className="text-[12.5px] text-ink-500">{p.d}</p>
                </div>
              ))}
            </div>
            <p className="eyebrow mb-3 mt-8 text-ink-400">Trusted across</p>
            <div className="flex flex-wrap gap-2">
              {INDUSTRIES.map((i) => (
                <span key={i.id} className="rounded-full border border-sand-300 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-ink-700">{i.name}</span>
              ))}
            </div>
            <a
              href={waLink('Hi Toopshine, I would like a bulk quote for facility supplies.')}
              target="_blank"
              rel="noreferrer"
              className="mt-8 flex items-center gap-4 rounded-lg bg-[#25D366]/10 p-4 transition hover:bg-[#25D366]/20"
            >
              <span className="grid size-12 place-items-center rounded-full bg-[#25D366] text-white"><Social.WhatsApp className="size-6" /></span>
              <span>
                <span className="block text-[14px] font-bold text-ink-900">Prefer WhatsApp?</span>
                <span className="text-[12.5px] text-ink-500">Send your list to {SITE.phone}</span>
              </span>
            </a>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-card lg:p-8">
            {sent ? (
              <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ ease: EASE }} className="flex flex-col items-center py-14 text-center">
                <span className="grid size-16 place-items-center rounded-full bg-leaf-500 text-white"><Check className="size-8" strokeWidth={3} /></span>
                <h3 className="mt-5 text-[22px] font-semibold">Request received!</h3>
                <p className="mt-2 max-w-sm text-ink-500">Our sales team will call you with a detailed quote within 2 working hours.</p>
                <Button className="mt-6" variant="secondary" onClick={() => setSent(false)}>Send another request</Button>
              </motion.div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSent(true);
                }}
              >
                <h3 className="flex items-center gap-2 text-[20px] font-semibold"><Building2 className="size-5 text-brand-700" /> Request a bulk quote</h3>
                <p className="mt-1 text-[13px] text-ink-500">Takes under a minute. No commitment.</p>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <Field label="Your name" required placeholder="Full name" />
                  <Field label="Company / organisation" required placeholder="Business name" />
                  <Field label="Mobile" required inputMode="numeric" pattern="[0-9]{10}" placeholder="10-digit mobile" />
                  <Field label="Work email" type="email" placeholder="name@company.com" />
                  <Field label="Industry">
                    <select className="h-12 w-full rounded-sm border border-sand-300 bg-white px-3 text-[14px] text-ink-900 outline-none focus:border-brand-500">
                      {INDUSTRIES.map((i) => <option key={i.id}>{i.name}</option>)}
                      <option>Other</option>
                    </select>
                  </Field>
                  <Field label="City" required placeholder="Delivery city" />
                </div>
                <p className="mb-2 mt-5 text-[12px] font-bold text-ink-700">Interested in</p>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((c) => (
                    <label key={c.id} className="cursor-pointer">
                      <input type="checkbox" className="peer sr-only" />
                      <span className="block rounded-full border border-sand-300 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-ink-700 transition peer-checked:border-brand-900 peer-checked:bg-brand-900 peer-checked:text-cream-50 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500">
                        {c.short}
                      </span>
                    </label>
                  ))}
                </div>
                <Field as="textarea" label="Requirement details" placeholder="e.g. 50 × 24&quot; microfiber dry mops, 100 × wet mop refills monthly for 3 sites…" className="mt-5" />
                <Button type="submit" size="lg" arrow className="mt-6 w-full">Get my quote</Button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="wrap max-w-3xl pt-14 lg:pt-20">
        <h2 className="text-center text-[24px] font-semibold lg:text-[32px]">Frequently asked</h2>
        <div className="mt-6 divide-y divide-sand-200 rounded-lg bg-white px-5 shadow-card">
          {FAQ.map(([q, a], i) => (
            <div key={q}>
              <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 py-4 text-left text-[14px] font-bold text-ink-900">
                {q}
                <span className={`grid size-6 shrink-0 place-items-center rounded-full bg-cream-100 text-[16px] transition-transform ${open === i ? 'rotate-45' : ''}`}>+</span>
              </button>
              {open === i && <p className="pb-4 text-[13.5px] leading-relaxed text-ink-500">{a}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
