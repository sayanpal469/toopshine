import { Heart } from 'lucide-react';
import { Button, Crumbs, Empty } from '../components/ui';
import { ProductGrid } from '../components/product';
import { productById } from '../data/catalog';
import { useWishlist } from '../store';

export default function Wishlist() {
  const ids = useWishlist((s) => s.ids);
  const items = ids.map((id) => productById[id]).filter(Boolean);
  return (
    <div className="wrap pb-16 pt-5 lg:pt-8">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Wishlist' }]} />
      <h1 className="mt-2 text-[26px] font-semibold lg:text-[36px]">
        Saved for <span className="font-script text-[1.2em] font-normal tracking-normal text-brand-500">later</span>
      </h1>
      {items.length ? (
        <>
          <p className="mt-1 text-[13px] text-ink-500">{items.length} item{items.length > 1 ? 's' : ''} · tap the heart to remove</p>
          <ProductGrid products={items} className="mt-8" />
        </>
      ) : (
        <Empty icon={Heart} title="No saved items yet" text="Tap the heart on any product to build your restock list." cta={<Button to="/shop" arrow>Browse Products</Button>} />
      )}
    </div>
  );
}
