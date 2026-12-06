import { SearchX } from 'lucide-react';
import { Button, Empty } from '../components/ui';

export default function NotFound() {
  return (
    <div className="wrap pb-16">
      <Empty icon={SearchX} title="Page swept away" text="We couldn’t find that page. It may have moved — let’s get you back to the shelves." cta={<Button to="/shop" arrow>Go to Shop</Button>} />
    </div>
  );
}
