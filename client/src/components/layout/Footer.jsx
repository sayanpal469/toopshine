import { Link } from 'react-router-dom';
import { BadgePercent, Headphones, Mail, MapPin, Phone, ReceiptText, Truck } from 'lucide-react';

const Icons = { BadgePercent, Headphones, Mail, MapPin, Phone, ReceiptText, Truck };
import { Logo, Social } from '../ui';
import { CATEGORIES } from '../../data/catalog';
import { SITE, TRUST, waLink } from '../../data/site';

export function TrustRow({ className = '' }) {
  return (
    <div className={`grid grid-cols-2 gap-4 lg:grid-cols-4 ${className}`}>
      {TRUST.map((t) => {
        const Icon = Icons[t.icon];
        return (
          <div key={t.title} className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-800">
              <Icon className="size-5" strokeWidth={1.8} />
            </span>
            <span className="leading-tight">
              <span className="block text-[13px] font-bold text-ink-900">{t.title}</span>
              <span className="text-[12px] text-ink-500">{t.text}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

const COLS = [
  { title: 'Shop', links: CATEGORIES.slice(0, 6).map((c) => ({ label: c.short, to: `/shop?cat=${c.id}` })) },
  {
    title: 'For Business',
    links: [
      { label: 'Bulk Orders', to: '/bulk' },
      { label: 'Ready-made Kits', to: '/#kits' },
      { label: 'Download Catalogue', href: SITE.catalogue },
      { label: 'Facility Services', href: 'https://teamgenix.in' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'Track Order', to: '/account' },
      { label: 'Shipping & Delivery', to: '/bulk' },
      { label: 'Returns & Replacement', to: '/bulk' },
      { label: 'Contact Us', href: `mailto:${SITE.email}` },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="grain border-t border-sand-200 bg-cream-100 pb-24 lg:pb-0">
      <div className="wrap border-b border-sand-200 py-8">
        <TrustRow />
      </div>
      <div className="wrap grid gap-10 py-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Logo />
          <p className="mt-4 max-w-xs text-[13.5px] text-ink-500">
            Professional housekeeping and facility-management supplies — the same tools trusted by Toopshine crews across 500+ sites.
          </p>
          <div className="mt-5 space-y-1.5 text-[13px] text-ink-700">
            <a href={SITE.phoneLink} className="flex items-center gap-2 hover:text-ink-900"><Icons.Phone className="size-4" /> {SITE.phone}</a>
            <a href={`mailto:${SITE.email}`} className="flex items-center gap-2 hover:text-ink-900"><Icons.Mail className="size-4" /> {SITE.email}</a>
            <p className="flex items-center gap-2"><Icons.MapPin className="size-4" /> Kolkata, West Bengal</p>
          </div>
          <div className="mt-5 flex gap-2">
            {[
              { I: Social.Instagram, href: '#', l: 'Instagram' },
              { I: Social.Facebook, href: '#', l: 'Facebook' },
              { I: Social.Linkedin, href: '#', l: 'LinkedIn' },
              { I: Social.WhatsApp, href: waLink('Hi Toopshine!'), l: 'WhatsApp' },
            ].map(({ I, href, l }) => (
              <a key={l} href={href} aria-label={l} target="_blank" rel="noreferrer" className="grid size-10 place-items-center rounded-full border border-sand-300 text-ink-700 transition hover:border-brand-900 hover:bg-brand-900 hover:text-cream-50">
                <I className="size-[18px]" />
              </a>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
          {COLS.map((col) => (
            <div key={col.title}>
              <p className="eyebrow mb-4 text-ink-900">{col.title}</p>
              <ul className="space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.to ? (
                      <Link to={l.to} className="text-[13.5px] text-ink-500 hover:text-ink-900">{l.label}</Link>
                    ) : (
                      <a href={l.href} target={l.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="text-[13.5px] text-ink-500 hover:text-ink-900">{l.label}</a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-sand-200">
        <div className="wrap flex flex-col items-center justify-between gap-3 py-5 text-[12px] text-ink-500 sm:flex-row">
          <p>© {new Date().getFullYear()} Toopshine. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {['UPI', 'Cards', 'Net Banking', 'COD', 'GST Invoice'].map((m) => (
              <span key={m} className="rounded-sm border border-sand-300 bg-white px-2 py-1 text-[10.5px] font-bold tracking-wide text-ink-700">{m}</span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
