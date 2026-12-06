import { escapeHtml as e, fmtDate, inr } from './utils';
import { PAY_METHODS } from './constants';

const css = `
  *{box-sizing:border-box} body{font-family:Manrope,system-ui,Segoe UI,sans-serif;color:#111317;margin:0;padding:32px;font-size:12.5px}
  .row{display:flex;justify-content:space-between;gap:24px} h1{font-size:22px;margin:0;letter-spacing:.18em}
  .muted{color:#646870} table{width:100%;border-collapse:collapse;margin-top:18px} th{background:#0b2a4a;color:#fff;text-align:left;padding:8px;font-size:11px;letter-spacing:.04em}
  td{padding:8px;border-bottom:1px solid #e8e5dc} .r{text-align:right} .tot td{border:0;padding:4px 8px} .grand td{font-weight:800;font-size:14px;border-top:2px solid #0b2a4a;padding-top:8px}
  .box{border:1px solid #e8e5dc;border-radius:10px;padding:12px;flex:1} .tag{display:inline-block;background:#e3edf7;color:#155a99;border-radius:99px;padding:2px 10px;font-weight:700;font-size:11px}
  .slip{page-break-after:always;margin-bottom:40px} @media print{body{padding:0}}
`;
const mark = `<svg viewBox="0 0 40 40" width="34" height="34"><rect x="14" y="2" width="12" height="12" rx="1.2" transform="rotate(45 20 8)" fill="#1d78c8"/><rect x="6" y="10" width="12" height="12" rx="1.2" transform="rotate(45 12 16)" fill="#e0262d"/><rect x="22" y="10" width="12" height="12" rx="1.2" transform="rotate(45 28 16)" fill="#7cb53b"/></svg>`;

function open(html, title) {
  const w = window.open('', '_blank', 'width=900,height=1000');
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${e(title)}</title><style>${css}</style></head><body>${html}<script>setTimeout(()=>print(),300)</script></body></html>`);
  w.document.close();
  return true;
}

/** GST tax invoice (prices are GST-inclusive; tax is backed out). */
export function printInvoice(o, settings) {
  const rate = settings.tax.defaultGst;
  const intra = (o.address?.state ?? '') === 'West Bengal';
  const taxable = Math.round((o.total * 100) / (100 + rate));
  const tax = o.total - taxable;
  const rows = o.items
    .map((l, i) => `<tr><td>${i + 1}</td><td><b>${e(l.name)}</b>${l.option ? `<br><span class="muted">${e(l.option)}</span>` : ''}<br><span class="muted">SKU ${e(l.code)}</span></td><td>${e(l.hsn ?? '9603')}</td><td class="r">${l.qty}</td><td class="r">${inr(l.price)}</td><td class="r">${inr(l.total)}</td></tr>`)
    .join('');
  const html = `
  <div class="row"><div style="display:flex;gap:10px;align-items:center">${mark}<div><h1>TEAMGENIX</h1><div class="muted">${e(settings.store.legalName)}</div></div></div>
  <div style="text-align:right"><div class="tag">TAX INVOICE</div><div style="margin-top:6px"><b>${e(settings.tax.invoicePrefix)}${e(o.id.slice(-6))}</b></div><div class="muted">${fmtDate(o.createdAt)} · Order ${e(o.id)}</div></div></div>
  <div class="row" style="margin-top:20px">
    <div class="box"><div class="muted">Sold by</div><b>${e(settings.store.legalName)}</b><br>${e(settings.store.address)}<br>GSTIN: <b>${e(settings.store.gstin)}</b></div>
    <div class="box"><div class="muted">Bill / ship to</div><b>${e(o.company || o.name)}</b>${o.company ? `<br>${e(o.name)}` : ''}<br>${e(o.address.line)}, ${e(o.address.city)}<br>${e(o.address.state)} ${e(o.address.pin)} · ${e(o.phone)}${o.gstin ? `<br>GSTIN: <b>${e(o.gstin)}</b>` : ''}</div>
  </div>
  <table><thead><tr><th>#</th><th>Item</th><th>HSN</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>
  <table style="width:320px;margin-left:auto"><tbody class="tot">
    <tr><td>Subtotal</td><td class="r">${inr(o.subtotal)}</td></tr>
    ${o.discount ? `<tr><td>Discount ${o.coupon ? `(${e(o.coupon)})` : ''}</td><td class="r">−${inr(o.discount)}</td></tr>` : ''}
    <tr><td>Shipping</td><td class="r">${o.shipping ? inr(o.shipping) : 'Free'}</td></tr>
    <tr><td class="muted">Taxable value</td><td class="r muted">${inr(taxable)}</td></tr>
    ${intra ? `<tr><td class="muted">CGST ${rate / 2}%</td><td class="r muted">${inr(tax / 2)}</td></tr><tr><td class="muted">SGST ${rate / 2}%</td><td class="r muted">${inr(tax / 2)}</td></tr>` : `<tr><td class="muted">IGST ${rate}%</td><td class="r muted">${inr(tax)}</td></tr>`}
    <tr class="grand"><td>Total (incl. GST)</td><td class="r">${inr(o.total)}</td></tr>
  </tbody></table>
  <p class="muted" style="margin-top:24px">Paid via ${e(PAY_METHODS[o.pay])} · ${e(o.payStatus)}. This is a computer-generated invoice.</p>`;
  return open(html, `Invoice ${o.id}`);
}

/** One packing slip per order (for bulk printing). */
export function printPackingSlips(orders) {
  const html = orders
    .map(
      (o) => `<div class="slip"><div class="row"><div style="display:flex;gap:10px;align-items:center">${mark}<h1>PACKING SLIP</h1></div><div style="text-align:right"><b style="font-size:16px">${e(o.id)}</b><div class="muted">${fmtDate(o.createdAt)}</div></div></div>
      <div class="box" style="margin-top:16px"><b>${e(o.company || o.name)}</b> · ${e(o.phone)}<br>${e(o.address.line)}, ${e(o.address.city)}, ${e(o.address.state)} ${e(o.address.pin)}</div>
      <table><thead><tr><th>✓</th><th>Item</th><th>SKU</th><th class="r">Qty</th></tr></thead><tbody>${o.items.map((l) => `<tr><td>☐</td><td>${e(l.name)}${l.option ? ` — ${e(l.option)}` : ''}</td><td>${e(l.code)}</td><td class="r"><b>${l.qty}</b></td></tr>`).join('')}</tbody></table>
      <p class="muted">${o.pay === 'cod' ? `<b>COLLECT CASH: ${inr(o.total)}</b>` : 'Prepaid'} · ${o.items.reduce((s, l) => s + l.qty, 0)} units</p></div>`,
    )
    .join('');
  return open(html, `Packing slips (${orders.length})`);
}
