/* Razorpay Standard Checkout in the browser.
   The popup only collects the payment; our server verifies it (signature + Razorpay lookup)
   before the order counts as paid. */
const SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let loading;

export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.async = true;
    s.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Razorpay failed to load')));
    s.onerror = () => {
      loading = null;
      reject(new Error('Could not load the payment window. Check your connection and try again.'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * Opens the popup. Resolves with Razorpay's { razorpay_payment_id, razorpay_order_id, razorpay_signature }
 * or rejects with { dismissed: true } / { failed: true, message }.
 */
export async function openRazorpay(opts) {
  const Razorpay = await loadRazorpay();
  return new Promise((resolve, reject) => {
    let failed = null;
    const rzp = new Razorpay({
      key: opts.keyId,
      order_id: opts.orderId,
      amount: opts.amount,
      currency: opts.currency,
      name: opts.name,
      description: opts.description,
      prefill: opts.prefill,
      ...(opts.method ? { config: { display: { preferences: { show_default_blocks: true } } } } : {}),
      theme: { color: '#0B2A4A' },
      modal: {
        confirm_close: true,
        ondismiss: () => reject(failed ?? { dismissed: true }),
      },
      retry: { enabled: true, max_count: 3 },
      handler: (resp) => resolve(resp),
    });
    // a failed attempt keeps the popup open for a retry; remember the reason in case they close it
    rzp.on('payment.failed', (r) => (failed = { failed: true, message: r?.error?.description || 'Payment failed' }));
    rzp.open();
  });
}
