import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { configureApi } from '@/lib/api';

export const useUi = create(
  persist(
    (set, get) => ({
      theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
      toggleTheme: () => {
        const theme = get().theme === 'dark' ? 'light' : 'dark';
        document.documentElement.classList.toggle('dark', theme === 'dark');
        set({ theme });
      },
      collapsed: false,
      toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })),
      toasts: [],
      toast: (text, tone = 'success', action) => {
        const id = Date.now() + Math.random();
        set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone, action }] }));
        setTimeout(() => get().dismiss(id), action ? 5200 : tone === 'error' ? 5000 : 3200);
      },
      dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    { name: 'tg-admin-ui', partialize: (s) => ({ theme: s.theme, collapsed: s.collapsed }) },
  ),
);

/** Fire a toast from anywhere. tone: success | error | info */
export const toast = (text, tone, action) => useUi.getState().toast(text, tone, action);

/**
 * Admin session: JWT from POST /admin/auth/login (8 h). Kept in sessionStorage, so closing the
 * browser signs out; any 401 signs out immediately.
 */
export const useAuth = create(
  persist(
    (set) => ({
      token: null,
      user: null,
      signIn: (token, user) => set({ token, user }),
      setToken: (token) => set({ token }),
      updateUser: (user) => set({ user }),
      signOut: () => set({ token: null, user: null }),
    }),
    { name: 'tg-admin-session', storage: { getItem: (k) => JSON.parse(sessionStorage.getItem(k) ?? 'null'), setItem: (k, v) => sessionStorage.setItem(k, JSON.stringify(v)), removeItem: (k) => sessionStorage.removeItem(k) } },
  ),
);

configureApi({
  getToken: () => useAuth.getState().token,
  onUnauthorized: (msg) => {
    if (!useAuth.getState().token) return;
    useAuth.getState().signOut();
    toast(msg || 'Your session expired. Please sign in again.', 'info');
  },
});
