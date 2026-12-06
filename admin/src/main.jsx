import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/manrope';
import '@fontsource-variable/bricolage-grotesque';
import './index.css';
import { AdminLayout, Toasts } from './components/layout/AdminLayout';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';

const Reports = lazy(() => import('./pages/Reports'));
const Orders = lazy(() => import('./pages/Orders'));
const Enquiries = lazy(() => import('./pages/Enquiries'));
const Customers = lazy(() => import('./pages/Customers'));
const ProductList = lazy(() => import('./pages/products/ProductList'));
const ProductEditor = lazy(() => import('./pages/products/ProductEditor'));
const Categories = lazy(() => import('./pages/Categories'));
const Kits = lazy(() => import('./pages/Kits'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Coupons = lazy(() => import('./pages/Coupons'));
const Reviews = lazy(() => import('./pages/Reviews'));
const Storefront = lazy(() => import('./pages/Storefront'));
const Activity = lazy(() => import('./pages/Activity'));
const Settings = lazy(() => import('./pages/Settings'));
const NotFound = lazy(() => import('./pages/NotFound'));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/+$/, '') || '/'}>
      <Routes>
        <Route
          path="/login"
          element={
            <>
              <Login />
              <Toasts />
            </>
          }
        />
        <Route element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="reports" element={<Reports />} />
          <Route path="orders" element={<Orders />} />
          <Route path="enquiries" element={<Enquiries />} />
          <Route path="customers" element={<Customers />} />
          <Route path="products" element={<ProductList />} />
          <Route path="products/:id" element={<ProductEditor />} />
          <Route path="categories" element={<Categories />} />
          <Route path="kits" element={<Kits />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="coupons" element={<Coupons />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="storefront" element={<Storefront />} />
          <Route path="activity" element={<Activity />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);

export { Suspense };
