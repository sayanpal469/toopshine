import { create } from 'zustand';
import { api, uploadImages } from '@/lib/api';
import { toast } from './ui';

/* ------------------------------------------------------------------
   Admin data store backed by the API.
   - load(): one bootstrap request after sign-in.
   - Quick toggles update the screen first, then the server; if the server
     refuses, the error is shown and data is re-synced.
   - Form saves return a promise and resolve only after the server accepted
     the change (pages wait before closing drawers / showing success).
------------------------------------------------------------------- */

const EMPTY = {
  products: [],
  categories: [],
  kits: [],
  customers: [],
  orders: [],
  enquiries: [],
  reviews: [],
  coupons: [],
  inventoryLog: [],
  activity: [],
  gateway: null,
  storefront: { announcements: [], heroSlides: [], industries: [], stats: [] },
  settings: {
    store: { name: '', tagline: '', phone: '', whatsapp: '', email: '', address: '', gstin: '', legalName: '', catalogue: '' },
    shipping: { freeAbove: 0, flatRate: 0, codEnabled: false, codLimit: 0, codFee: 0, sameDayCutoff: '14:00', sameDayCities: [], dispatchDays: 2 },
    tax: { inclusive: true, defaultGst: 18, invoicePrefix: '', showHsn: true },
    tiers: [{ min: 1, off: 0 }],
    payments: { upi: true, card: true, net: true, cod: true, gateway: '', mode: 'Test' },
    notifications: { newOrder: true, lowStock: true, newEnquiry: true, newReview: true, dailySummary: false, email: '', whatsappAlerts: false },
  },
};

const replace = (list, item) => {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [item, ...list];
  const next = [...list];
  next[i] = item;
  return next;
};
const replaceMany = (list, items) => items.reduce((l, it) => replace(l, it), list);

export const useDB = create((set, get) => {
  let activityTimer;
  const refreshActivity = () => {
    clearTimeout(activityTimer);
    activityTimer = setTimeout(async () => {
      try {
        const { data } = await api.get('/activity');
        set({ activity: data });
      } catch {
        /* non-critical */
      }
    }, 600);
  };

  /** Server call with error toast. Re-syncs everything if an optimistic change was refused. */
  async function call(fn, { optimistic = false } = {}) {
    try {
      const out = await fn();
      refreshActivity();
      return out;
    } catch (e) {
      if (e.status !== 401) toast(e.message || 'Something went wrong', 'error');
      if (optimistic) get().load({ quiet: true });
      throw e;
    }
  }
  /** Fire-and-forget version for toggles (errors are already toasted). */
  const quick = (fn) => call(fn, { optimistic: true }).catch(() => {});

  return {
    ...EMPTY,
    ready: false,
    loadError: null,

    load: async ({ quiet = false } = {}) => {
      if (!quiet) set({ loadError: null });
      try {
        const data = await api.get('/bootstrap');
        set({ ...data, ready: true, loadError: null });
      } catch (e) {
        if (!quiet) set({ loadError: e.message || 'Could not load data' });
      }
    },
    reset: () => set({ ...EMPTY, ready: false, loadError: null }),

    /* ---------- products ---------- */
    saveProduct: (p) =>
      call(async () => {
        const exists = get().products.some((x) => x.id === p.id);
        const { product } = exists ? await api.put(`/products/${p.id}`, p) : await api.post('/products', p);
        set((s) => ({ products: replace(s.products, product) }));
        return product;
      }),
    setProductsStatus: (ids, status) => {
      set((s) => ({ products: s.products.map((p) => (ids.includes(p.id) ? { ...p, status } : p)) }));
      return quick(() => api.post('/products/bulk', { action: 'status', ids, status }));
    },
    deleteProducts: (ids) => {
      set((s) => ({ products: s.products.filter((p) => !ids.includes(p.id)) }));
      return quick(() => api.post('/products/bulk', { action: 'delete', ids }));
    },
    duplicateProduct: (id) =>
      call(async () => {
        const { product } = await api.post(`/products/${id}/duplicate`);
        set((s) => ({ products: [product, ...s.products] }));
        return product.id;
      }),
    adjustStock: (id, delta, reason) =>
      call(async () => {
        const { product, entry } = await api.post(`/products/${id}/stock`, { delta, reason });
        set((s) => ({ products: replace(s.products, product), inventoryLog: [entry, ...s.inventoryLog] }));
        return product;
      }),
    uploadImages: (files) => call(() => uploadImages(files)),

    /* ---------- categories ---------- */
    saveCategory: (c) =>
      call(async () => {
        const { id, ...body } = c;
        const { category } = await api.put(`/categories/${id}`, body);
        set((s) => ({ categories: replace(s.categories, category).sort((a, b) => a.order - b.order) }));
        return category;
      }),
    toggleCategory: (c) => {
      set((s) => ({ categories: s.categories.map((x) => (x.id === c.id ? { ...x, visible: !x.visible } : x)) }));
      const { id, ...body } = c;
      return quick(() => api.put(`/categories/${id}`, { ...body, visible: !c.visible }));
    },
    reorderCategories: (ids) => {
      set((s) => ({ categories: ids.map((id, i) => ({ ...s.categories.find((c) => c.id === id), order: i + 1 })) }));
      return quick(() => api.post('/categories/reorder', { ids }));
    },
    deleteCategory: (id) => call(() => api.del(`/categories/${id}`).then(() => set((s) => ({ categories: s.categories.filter((c) => c.id !== id) })))),

    /* ---------- kits ---------- */
    saveKit: (k) =>
      call(async () => {
        const { id, ...body } = k;
        const { kit } = await api.put(`/kits/${id}`, body);
        set((s) => ({ kits: replace(s.kits, kit) }));
        return kit;
      }),
    toggleKit: (k, active) => {
      set((s) => ({ kits: s.kits.map((x) => (x.id === k.id ? { ...x, active } : x)) }));
      const { id, ...body } = k;
      return quick(() => api.put(`/kits/${id}`, { ...body, active }));
    },
    deleteKit: (id) => {
      set((s) => ({ kits: s.kits.filter((k) => k.id !== id) }));
      return quick(() => api.del(`/kits/${id}`));
    },

    /* ---------- orders ---------- */
    setOrderStatus: (ids, status, note = '') =>
      call(async () => {
        const list = Array.isArray(ids) ? ids : [ids];
        const { data } = await api.post('/orders/status', { ids: list, status, note });
        set((s) => ({ orders: replaceMany(s.orders, data) }));
        // cancelled / returned orders put stock back
        if (status === 'Cancelled' || status === 'Returned') get().load({ quiet: true });
        return data;
      }),
    shipOrder: (id, courier, awb) =>
      call(async () => {
        const { order } = await api.post(`/orders/${id}/ship`, { courier, awb });
        set((s) => ({ orders: replace(s.orders, order) }));
        return order;
      }),
    updateOrder: (id, patch) =>
      call(async () => {
        const { order } = await api.patch(`/orders/${id}`, patch);
        set((s) => ({ orders: replace(s.orders, order) }));
        return order;
      }),
    refundOrder: (id, amount) =>
      call(async () => {
        const { order } = await api.post(`/orders/${id}/refund`, { amount });
        set((s) => ({ orders: replace(s.orders, order) }));
        return order;
      }),
    /** payload: { customerId, items:[{id,option,qty,price?}], pay, payStatus, source, enquiryId? } */
    createOrder: (payload) =>
      call(async () => {
        const { order, enquiry } = await api.post('/orders', payload);
        set((s) => ({ orders: [order, ...s.orders], ...(enquiry ? { enquiries: replace(s.enquiries, enquiry) } : {}) }));
        get().load({ quiet: true }); // stock changed
        return order;
      }),

    /* ---------- enquiries ---------- */
    saveEnquiry: (e, historyText) =>
      call(async () => {
        const body = { status: e.status, items: e.items.map(({ id, option, qty }) => ({ id, option: option ?? null, qty })), quote: e.quote || 0, notes: e.notes || '', followUp: e.followUp ?? null, ...(historyText ? { historyText } : {}) };
        const { enquiry } = await api.put(`/enquiries/${e.id}`, body);
        set((s) => ({ enquiries: replace(s.enquiries, enquiry) }));
        return enquiry;
      }),
    moveEnquiry: (e, status) => {
      set((s) => ({ enquiries: s.enquiries.map((x) => (x.id === e.id ? { ...x, status } : x)) }));
      return quick(async () => {
        const { enquiry } = await api.put(`/enquiries/${e.id}`, { status, items: e.items.map(({ id, option, qty }) => ({ id, option: option ?? null, qty })), quote: e.quote || 0, notes: e.notes || '', followUp: e.followUp ?? null, historyText: `Moved to ${status}` });
        set((s) => ({ enquiries: replace(s.enquiries, enquiry) }));
      });
    },
    addEnquiry: (e) =>
      call(async () => {
        const { enquiry } = await api.post('/enquiries', e);
        set((s) => ({ enquiries: [enquiry, ...s.enquiries] }));
        return enquiry;
      }),

    /* ---------- customers ---------- */
    saveCustomer: (c) =>
      call(async () => {
        const { id, createdAt, updatedAt, ...body } = c; // eslint-disable-line no-unused-vars
        const { customer } = id ? await api.put(`/customers/${id}`, body) : await api.post('/customers', body);
        set((s) => ({ customers: replace(s.customers, customer) }));
        return customer;
      }),

    /* ---------- reviews ---------- */
    setReviewStatus: (ids, status) => {
      if (!ids.length) return Promise.resolve();
      set((s) => ({ reviews: s.reviews.map((r) => (ids.includes(r.id) ? { ...r, status, featured: status === 'Approved' ? r.featured : false } : r)) }));
      return quick(() => api.post('/reviews/bulk', { action: 'status', ids, status }));
    },
    saveReview: (r) => {
      set((s) => ({ reviews: replace(s.reviews, r) }));
      return quick(() => api.patch(`/reviews/${r.id}`, { reply: r.reply ?? '', featured: !!r.featured }));
    },
    deleteReviews: (ids) => {
      set((s) => ({ reviews: s.reviews.filter((r) => !ids.includes(r.id)) }));
      return quick(() => api.post('/reviews/bulk', { action: 'delete', ids }));
    },

    /* ---------- coupons ---------- */
    saveCoupon: (c) =>
      call(async () => {
        const { id, used, createdAt, updatedAt, ...body } = c; // eslint-disable-line no-unused-vars
        const { coupon } = id ? await api.put(`/coupons/${id}`, body) : await api.post('/coupons', body);
        set((s) => ({ coupons: replace(s.coupons, coupon) }));
        return coupon;
      }),
    toggleCoupon: (c, active) => {
      set((s) => ({ coupons: s.coupons.map((x) => (x.id === c.id ? { ...x, active } : x)) }));
      const { id, used, createdAt, updatedAt, ...body } = c; // eslint-disable-line no-unused-vars
      return quick(() => api.put(`/coupons/${id}`, { ...body, active }));
    },
    deleteCoupon: (id) => {
      set((s) => ({ coupons: s.coupons.filter((c) => c.id !== id) }));
      return quick(() => api.del(`/coupons/${id}`));
    },

    /* ---------- storefront & settings ---------- */
    saveStorefront: (patch) =>
      call(async () => {
        const { storefront } = await api.put('/storefront', patch);
        set({ storefront });
        return storefront;
      }),
    saveSettings: (section, value) =>
      call(async () => {
        const { settings } = await api.put(`/settings/${section}`, value);
        set({ settings });
        return settings;
      }),
  };
});

/* ---------- selectors ---------- */
export const useProductMap = () => {
  const products = useDB((s) => s.products);
  return Object.fromEntries(products.map((p) => [p.id, p]));
};
