import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Building2, CreditCard, KeyRound, Layers, LogOut, Plus, ReceiptText, ShieldCheck, Trash2, Truck, UserRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Confirm } from '@/components/overlay';
import { AffixInput, Avatar, Badge, Button, Card, Field, IconButton, Input, Page, PageHeader, SaveBar, Segmented, TagInput, Textarea, ToggleRow } from '@/components/ui';
import { api } from '@/lib/api';
import { cn, inr } from '@/lib/utils';
import { useDB } from '@/store/db';
import { toast, useAuth } from '@/store/ui';

const SECTIONS = [
  ['store', 'Store details', Building2],
  ['shipping', 'Shipping & delivery', Truck],
  ['pricing', 'Bulk pricing', Layers],
  ['tax', 'Tax & invoices', ReceiptText],
  ['payments', 'Payments', CreditCard],
  ['notifications', 'Notifications', Bell],
  ['account', 'My account', UserRound],
];

/** Draft state for one settings section with dirty tracking. */
function useSection(key) {
  const value = useDB((s) => s.settings[key]);
  const saveSettings = useDB((s) => s.saveSettings);
  const [d, setD] = useState(value);
  const [saving, setSaving] = useState(false);
  useEffect(() => setD(value), [value]);
  const dirty = JSON.stringify(d) !== JSON.stringify(value);
  return { d, set: (patch) => setD((x) => (Array.isArray(x) ? patch : { ...x, ...patch })), dirty, reset: () => setD(value), saving, save: () => { setSaving(true); return saveSettings(key, d).then(() => toast('Settings saved')).catch(() => {}).finally(() => setSaving(false)); } };
}

function StoreSection() {
  const { d, set, dirty, reset, save, saving } = useSection('store');
  return (
    <>
      <Card title="Store details" subtitle="Shown in the store footer, emails and invoices.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Store name">
            <Input value={d.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Tagline">
            <Input value={d.tagline} onChange={(e) => set({ tagline: e.target.value })} />
          </Field>
          <Field label="Legal name" hint="Printed on GST invoices">
            <Input value={d.legalName} onChange={(e) => set({ legalName: e.target.value })} />
          </Field>
          <Field label="GSTIN">
            <Input value={d.gstin} onChange={(e) => set({ gstin: e.target.value.toUpperCase().slice(0, 15) })} className="font-mono" />
          </Field>
          <Field label="Support phone">
            <Input value={d.phone} onChange={(e) => set({ phone: e.target.value })} />
          </Field>
          <Field label="WhatsApp number" hint="With country code, digits only — used for bulk-quote buttons">
            <Input value={d.whatsapp} onChange={(e) => set({ whatsapp: e.target.value.replace(/\D/g, '') })} />
          </Field>
          <Field label="Email" className="sm:col-span-2">
            <Input type="email" value={d.email} onChange={(e) => set({ email: e.target.value })} />
          </Field>
          <Field label="Registered address" className="sm:col-span-2">
            <Textarea rows={2} value={d.address} onChange={(e) => set({ address: e.target.value })} />
          </Field>
          <Field label="Product catalogue PDF" className="sm:col-span-2" hint="Link used by the “Download catalogue” buttons">
            <Input value={d.catalogue} onChange={(e) => set({ catalogue: e.target.value })} />
          </Field>
        </div>
      </Card>
      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={reset} />
    </>
  );
}

function ShippingSection() {
  const { d, set, dirty, reset, save, saving } = useSection('shipping');
  return (
    <>
      <Card title="Delivery charges">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Free delivery above" hint="Shown in the announcement bar and cart">
            <AffixInput prefix="₹" type="number" value={d.freeAbove} onChange={(e) => set({ freeAbove: Number(e.target.value) })} />
          </Field>
          <Field label="Flat delivery fee" hint="Below the free-delivery amount">
            <AffixInput prefix="₹" type="number" value={d.flatRate} onChange={(e) => set({ flatRate: Number(e.target.value) })} />
          </Field>
          <Field label="Dispatch within">
            <AffixInput suffix="working days" type="number" value={d.dispatchDays} onChange={(e) => set({ dispatchDays: Number(e.target.value) })} />
          </Field>
        </div>
        <div className="mt-5 rounded-xl bg-surface-2 p-4 text-sm">
          A cart of {inr(d.freeAbove - 1)} pays <b>{inr(d.flatRate)}</b> delivery; {inr(d.freeAbove)} and above ships <b className="text-success">free</b>.
        </div>
      </Card>
      <Card title="Same-day dispatch" className="mt-5">
        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <Field label="Order cut-off">
            <Input type="time" value={d.sameDayCutoff} onChange={(e) => set({ sameDayCutoff: e.target.value })} />
          </Field>
          <Field label="Cities">
            <TagInput value={d.sameDayCities} onChange={(sameDayCities) => set({ sameDayCities })} />
          </Field>
        </div>
      </Card>
      <Card title="Cash on delivery" className="mt-5">
        <ToggleRow title="Offer cash on delivery" text="Shown as a payment option at checkout." checked={d.codEnabled} onChange={(codEnabled) => set({ codEnabled })} />
        {d.codEnabled && (
          <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <Field label="Maximum COD order">
              <AffixInput prefix="₹" type="number" value={d.codLimit} onChange={(e) => set({ codLimit: Number(e.target.value) })} />
            </Field>
            <Field label="COD fee" hint="0 for no fee">
              <AffixInput prefix="₹" type="number" value={d.codFee} onChange={(e) => set({ codFee: Number(e.target.value) })} />
            </Field>
          </div>
        )}
      </Card>
      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={reset} />
    </>
  );
}

function PricingSection() {
  const { d, set, dirty, reset, save, saving } = useSection('tiers');
  const [example, setExample] = useState(299);
  const sorted = [...d].sort((a, b) => a.min - b.min);
  const valid = sorted[0]?.min === 1 && sorted.every((t, i) => i === 0 || t.min > sorted[i - 1].min) && sorted.every((t) => t.off >= 0 && t.off < 60);
  return (
    <>
      <Card title="Bulk tier pricing" subtitle="Unit price drops automatically by quantity on every product — cart, checkout and bulk quotes.">
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_1fr_1fr_36px] gap-3 px-1 text-xs font-semibold text-ink-muted">
            <span>From quantity</span>
            <span>Discount</span>
            <span>Example ({inr(example)} item)</span>
            <span />
          </div>
          <AnimatePresence initial={false}>
            {d.map((t, i) => (
              <motion.div key={i} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="grid grid-cols-[1fr_1fr_1fr_36px] items-center gap-3">
                <AffixInput suffix="+" type="number" min="1" value={t.min} disabled={i === 0} onChange={(e) => set(d.map((x, k) => (k === i ? { ...x, min: Number(e.target.value) } : x)))} />
                <AffixInput suffix="%" type="number" min="0" max="60" value={t.off} disabled={i === 0} onChange={(e) => set(d.map((x, k) => (k === i ? { ...x, off: Number(e.target.value) } : x)))} />
                <span className="tabular text-sm font-semibold">
                  {inr(Math.round(example * (1 - t.off / 100)))}
                  <span className="text-xs font-normal text-ink-muted">/unit</span>
                </span>
                {i > 0 ? (
                  <IconButton label="Remove tier" className="hover:bg-danger-soft hover:text-danger" onClick={() => set(d.filter((_, k) => k !== i))}>
                    <Trash2 />
                  </IconButton>
                ) : (
                  <span />
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" size="sm" disabled={d.length >= 6} onClick={() => set([...d, { min: (sorted.at(-1)?.min ?? 1) * 2, off: (sorted.at(-1)?.off ?? 0) + 5 }])}>
            <Plus /> Add tier
          </Button>
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            Example price
            <AffixInput prefix="₹" type="number" value={example} onChange={(e) => setExample(Number(e.target.value) || 0)} className="h-8 w-28" />
          </label>
        </div>
        {!valid && <p className="mt-3 text-xs font-semibold text-danger">Tiers must start at 1, increase in quantity, and stay under 60% off.</p>}
      </Card>
      <SaveBar dirty={dirty} saving={saving} onSave={() => (valid ? save() : toast('Fix the tier table first', 'error'))} onReset={reset} />
    </>
  );
}

function TaxSection() {
  const { d, set, dirty, reset, save, saving } = useSection('tax');
  return (
    <>
      <Card title="GST" subtitle="TeamGenix prices are GST-inclusive.">
        <ToggleRow title="Prices include GST" text="Tax is backed out of the price on invoices (recommended for B2C)." checked={d.inclusive} onChange={(inclusive) => set({ inclusive })} />
        <ToggleRow title="Show HSN code on invoices" checked={d.showHsn} onChange={(showHsn) => set({ showHsn })} />
        <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <Field label="Default GST rate">
            <Segmented options={[5, 12, 18, 28].map((r) => [r, `${r}%`])} value={d.defaultGst} onChange={(defaultGst) => set({ defaultGst })} />
          </Field>
          <Field label="Invoice number prefix" hint={`Next invoice: ${d.invoicePrefix}000123`}>
            <Input value={d.invoicePrefix} onChange={(e) => set({ invoicePrefix: e.target.value })} className="font-mono" />
          </Field>
        </div>
      </Card>
      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={reset} />
    </>
  );
}

function PaymentsSection() {
  const { d, set, dirty, reset, save, saving } = useSection('payments');
  const gw = useDB((s) => s.gateway);
  return (
    <>
      <Card
        title="Payment gateway"
        action={
          gw ? (
            <Badge tone={gw.mode === 'Live' ? 'green' : 'amber'} dot>
              Razorpay · {gw.mode} mode
            </Badge>
          ) : (
            <Badge tone="gray" dot>
              Not connected
            </Badge>
          )
        }
      >
        {gw ? (
          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-2 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <div className="text-ink-muted">
                <p>
                  UPI, card and net-banking orders are paid through Razorpay. An order counts as paid only after the server verifies the payment with Razorpay. Unpaid orders are cancelled after {gw.timeoutMinutes} minutes and their stock is released.
                </p>
                <p className="mt-2">
                  Key <code className="font-mono text-ink">{gw.keyId}</code> · Webhook <code className="font-mono text-ink">{gw.webhook}</code>
                </p>
              </div>
            </div>
            {gw.mode === 'Test' && <p className="rounded-xl bg-warning-soft px-4 py-2.5 text-xs font-semibold text-warning">Test mode: no real money moves. Put live keys in the server’s .env before launch.</p>}
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-surface-2 p-4 text-sm text-ink-muted">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" />
            <p>
              No gateway keys on the server. Online orders arrive as <b className="text-ink">Pending</b>, and you confirm each payment by hand. To connect Razorpay, set <code className="font-mono">RAZORPAY_KEY_ID</code>, <code className="font-mono">RAZORPAY_KEY_SECRET</code> and <code className="font-mono">RAZORPAY_WEBHOOK_SECRET</code> in the API’s <code className="font-mono">.env</code> and restart it. Keys never go in the browser.
            </p>
          </div>
        )}
      </Card>
      <Card title="Methods at checkout" className="mt-5">
        <div className="divide-y divide-border">
          <ToggleRow title="UPI" text="GPay, PhonePe, Paytm" checked={d.upi} onChange={(upi) => set({ upi })} />
          <ToggleRow title="Credit / debit cards" text="Visa, Mastercard, RuPay" checked={d.card} onChange={(card) => set({ card })} />
          <ToggleRow title="Net banking" checked={d.net} onChange={(net) => set({ net })} />
          <ToggleRow title="Cash on delivery" text="Limits are set under Shipping & delivery" checked={d.cod} onChange={(cod) => set({ cod })} />
        </div>
      </Card>
      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={reset} />
    </>
  );
}

function NotificationsSection() {
  const { d, set, dirty, reset, save, saving } = useSection('notifications');
  return (
    <>
      <Card title="Alerts for the team">
        <div className="divide-y divide-border">
          <ToggleRow title="New order" text="Every order placed on the store" checked={d.newOrder} onChange={(newOrder) => set({ newOrder })} />
          <ToggleRow title="New bulk enquiry" text="WhatsApp clicks and Bulk-page submissions" checked={d.newEnquiry} onChange={(newEnquiry) => set({ newEnquiry })} />
          <ToggleRow title="Low stock" text="When a product drops to its alert level" checked={d.lowStock} onChange={(lowStock) => set({ lowStock })} />
          <ToggleRow title="New review" text="Reviews waiting for approval" checked={d.newReview} onChange={(newReview) => set({ newReview })} />
          <ToggleRow title="Daily summary" text="Sales, orders and stock at 9 PM" checked={d.dailySummary} onChange={(dailySummary) => set({ dailySummary })} />
          <ToggleRow title="Send alerts on WhatsApp too" checked={d.whatsappAlerts} onChange={(whatsappAlerts) => set({ whatsappAlerts })} />
        </div>
        <Field label="Send alerts to" className="mt-4">
          <Input type="email" value={d.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
      </Card>
      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={reset} />
    </>
  );
}

function AccountSection() {
  const { user, updateUser, setToken, signOut } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [pw, setPw] = useState({ cur: '', next: '', again: '' });
  const [busy, setBusy] = useState('');
  const [setup, setSetup] = useState(null); // { qr, secret }
  const [code, setCode] = useState('');
  const [disable, setDisable] = useState(null); // { password, code }
  const [logoutAll, setLogoutAll] = useState(false);
  const strength = useMemo(() => [/.{10,}/, /[a-z]/i, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw.next)).length, [pw.next]);

  const run = async (key, fn) => {
    setBusy(key);
    try {
      return await fn();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy('');
    }
  };
  /** Changing password / 2FA issues a fresh token — every other session is signed out. */
  const session = (res) => {
    setToken(res.token);
    updateUser(res.admin);
  };

  return (
    <>
      <Card title="Profile">
        <div className="mb-5 flex items-center gap-4">
          <Avatar name={name || 'Admin'} size={56} />
          <div>
            <p className="font-semibold">{user?.name}</p>
            <p className="text-sm text-ink-muted">
              {user?.role === 'owner' ? 'Owner' : 'Manager'}
              {user?.lastLoginAt && ` · last sign-in ${new Date(user.lastLoginAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`}
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Email (used to sign in)">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </div>
        <Button
          className="mt-4"
          size="sm"
          disabled={busy === 'profile' || (name === user?.name && email === user?.email)}
          onClick={() =>
            run('profile', async () => {
              const res = await api.put('/auth/me', { name: name.trim(), email: email.trim() });
              updateUser(res.admin);
              toast('Profile updated');
            })
          }
        >
          Save profile
        </Button>
      </Card>

      <Card title="Password" subtitle="At least 10 characters with letters and a number. Changing it signs out every other device." className="mt-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Current password">
            <Input type="password" value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} autoComplete="current-password" />
          </Field>
          <Field label="New password">
            <Input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
          </Field>
          <Field label="Repeat new password" error={pw.again && pw.again !== pw.next ? 'Doesn’t match' : undefined}>
            <Input type="password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} autoComplete="new-password" />
          </Field>
        </div>
        {pw.next && (
          <div className="mt-3 flex items-center gap-2">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={cn('h-1.5 flex-1 rounded-full transition-colors', i < strength ? ['bg-danger', 'bg-warning', 'bg-info', 'bg-success'][strength - 1] : 'bg-sand')} />
            ))}
            <span className="w-14 text-right text-xs text-ink-muted">{['Weak', 'Weak', 'Fair', 'Good', 'Strong'][strength]}</span>
          </div>
        )}
        <Button
          className="mt-4"
          size="sm"
          variant="secondary"
          disabled={busy === 'pw' || !pw.cur || pw.next.length < 10 || !/[a-z]/i.test(pw.next) || !/\d/.test(pw.next) || pw.next !== pw.again}
          onClick={() =>
            run('pw', async () => {
              session(await api.post('/auth/password', { current: pw.cur, next: pw.next }));
              setPw({ cur: '', next: '', again: '' });
              toast('Password changed — other devices were signed out');
            })
          }
        >
          <KeyRound /> Change password
        </Button>
      </Card>

      <Card
        title="Two-step sign-in (2FA)"
        className="mt-5"
        action={
          <Badge tone={user?.totpEnabled ? 'green' : 'gray'} dot>
            {user?.totpEnabled ? 'On' : 'Off'}
          </Badge>
        }
      >
        <p className="text-sm text-ink-muted">After your password, ask for a 6-digit code from Google Authenticator, Microsoft Authenticator or Authy. Strongly recommended.</p>
        {!user?.totpEnabled && !setup && (
          <Button className="mt-4" size="sm" disabled={busy === '2fa'} onClick={() => run('2fa', async () => setSetup(await api.post('/auth/2fa/setup')))}>
            <ShieldCheck /> Turn on 2FA
          </Button>
        )}
        {setup && (
          <div className="mt-4 flex flex-col gap-5 rounded-xl border border-border bg-surface-2 p-4 sm:flex-row">
            <img src={setup.qr} alt="Scan with your authenticator app" className="h-44 w-44 shrink-0 rounded-lg bg-white p-2" />
            <div className="min-w-0 flex-1 space-y-3 text-sm">
              <p>
                <b>1.</b> Scan the QR code in your authenticator app.
              </p>
              <p className="text-xs text-ink-muted">
                Can’t scan? Enter this key: <code className="font-mono font-bold break-all text-ink">{setup.secret}</code>
              </p>
              <p>
                <b>2.</b> Enter the 6-digit code it shows.
              </p>
              <div className="flex gap-2">
                <Input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" className="tabular w-36 font-bold tracking-[0.3em]" />
                <Button
                  disabled={code.length !== 6 || busy === '2fa'}
                  onClick={() =>
                    run('2fa', async () => {
                      session(await api.post('/auth/2fa/enable', { code }));
                      setSetup(null);
                      setCode('');
                      toast('Two-step sign-in is on');
                    })
                  }
                >
                  Confirm
                </Button>
                <Button variant="ghost" onClick={() => (setSetup(null), setCode(''))}>
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}
        {user?.totpEnabled && !disable && (
          <Button className="mt-4" size="sm" variant="danger" onClick={() => setDisable({ password: '', code: '' })}>
            Turn off 2FA
          </Button>
        )}
        {disable && (
          <div className="mt-4 grid gap-3 rounded-xl border border-border bg-surface-2 p-4 sm:grid-cols-[1fr_160px_auto]">
            <Input type="password" placeholder="Your password" value={disable.password} onChange={(e) => setDisable({ ...disable, password: e.target.value })} autoComplete="current-password" />
            <Input inputMode="numeric" placeholder="6-digit code" value={disable.code} onChange={(e) => setDisable({ ...disable, code: e.target.value.replace(/\D/g, '').slice(0, 6) })} className="tabular" />
            <div className="flex gap-2">
              <Button
                variant="danger"
                disabled={!disable.password || disable.code.length !== 6 || busy === '2fa'}
                onClick={() =>
                  run('2fa', async () => {
                    session(await api.post('/auth/2fa/disable', disable));
                    setDisable(null);
                    toast('Two-step sign-in turned off', 'info');
                  })
                }
              >
                Turn off
              </Button>
              <Button variant="ghost" onClick={() => setDisable(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card title="Sessions" className="mt-5">
        <p className="text-sm text-ink-muted">Lost a laptop or phone? Sign out every device that is signed in to this admin, including this one.</p>
        <Button className="mt-4" size="sm" variant="secondary" onClick={() => setLogoutAll(true)}>
          <LogOut /> Sign out everywhere
        </Button>
        <Confirm
          open={logoutAll}
          onClose={() => setLogoutAll(false)}
          danger
          title="Sign out everywhere?"
          confirmLabel="Sign out all"
          text="Every session, including this one, ends immediately."
          onConfirm={() => run('all', async () => {
            await api.post('/auth/logout-all');
            signOut();
          })}
        />
      </Card>
    </>
  );
}

const VIEWS = { store: StoreSection, shipping: ShippingSection, pricing: PricingSection, tax: TaxSection, payments: PaymentsSection, notifications: NotificationsSection, account: AccountSection };

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const tab = VIEWS[params.get('tab')] ? params.get('tab') : 'store';
  const View = VIEWS[tab];
  return (
    <Page>
      <PageHeader title="Settings" subtitle="Store-wide configuration." />
      <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
        <nav className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:sticky lg:top-20 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:px-0">
          {SECTIONS.map(([k, l, I]) => (
            <button key={k} onClick={() => setParams({ tab: k }, { replace: true })} className={cn('relative flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors', tab === k ? 'text-primary' : 'text-ink-muted hover:bg-sand/50 hover:text-ink')}>
              {tab === k && <motion.span layoutId="settings-active" className="absolute inset-0 rounded-xl bg-primary-soft" transition={{ type: 'spring', stiffness: 450, damping: 36 }} />}
              <I className="relative h-4 w-4" />
              <span className="relative">{l}</span>
            </button>
          ))}
        </nav>
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.22 }} className="min-w-0">
            <View />
          </motion.div>
        </AnimatePresence>
      </div>
    </Page>
  );
}
