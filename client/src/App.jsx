import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Home from './pages/Home';

const Shop = lazy(() => import('./pages/Shop'));
const Product = lazy(() => import('./pages/Product'));
const Cart = lazy(() => import('./pages/Cart'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const Checkout = lazy(() => import('./pages/Checkout'));
const OrderSuccess = lazy(() => import('./pages/OrderSuccess'));
const Bulk = lazy(() => import('./pages/Bulk'));
const Account = lazy(() => import('./pages/Account'));
const NotFound = lazy(() => import('./pages/NotFound'));

function PageLoader() {
  return (
    <div className="wrap grid grid-cols-2 gap-4 py-10 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="aspect-[4/5] animate-pulse rounded-md bg-tile" />
      ))}
    </div>
  );
}

const page = (C) => (
  <Suspense fallback={<PageLoader />}>
    <C />
  </Suspense>
);

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="shop" element={page(Shop)} />
        <Route path="product/:id" element={page(Product)} />
        <Route path="cart" element={page(Cart)} />
        <Route path="wishlist" element={page(Wishlist)} />
        <Route path="checkout" element={page(Checkout)} />
        <Route path="order/success" element={page(OrderSuccess)} />
        <Route path="bulk" element={page(Bulk)} />
        <Route path="account" element={page(Account)} />
        <Route path="*" element={page(NotFound)} />
      </Route>
    </Routes>
  );
}
