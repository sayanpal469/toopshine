import {
  BarChart3,
  Boxes,
  FolderTree,
  History,
  LayoutDashboard,
  MessagesSquare,
  Package,
  PackageOpen,
  Settings,
  ShoppingBag,
  Star,
  Store,
  Tag,
  Users,
  Warehouse,
} from 'lucide-react';

/** badge = key from useNavCounts() */
export const navGroups = [
  {
    title: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    title: 'Sales',
    items: [
      { to: '/orders', label: 'Orders', icon: Package, badge: 'orders' },
      { to: '/enquiries', label: 'Bulk Enquiries', icon: MessagesSquare, badge: 'enquiries' },
      { to: '/customers', label: 'Customers', icon: Users },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { to: '/products', label: 'Products', icon: ShoppingBag },
      { to: '/categories', label: 'Categories', icon: FolderTree },
      { to: '/kits', label: 'Kits & Bundles', icon: PackageOpen },
      { to: '/inventory', label: 'Inventory', icon: Warehouse, badge: 'stock', tone: 'warning' },
    ],
  },
  {
    title: 'Marketing',
    items: [
      { to: '/coupons', label: 'Coupons', icon: Tag },
      { to: '/reviews', label: 'Reviews', icon: Star, badge: 'reviews' },
      { to: '/storefront', label: 'Storefront', icon: Store },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/activity', label: 'Activity Log', icon: History },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const allNavItems = navGroups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));
export const BoxesIcon = Boxes;
