import { Compass } from 'lucide-react';
import { ButtonLink, EmptyState, Page } from '@/components/ui';

export default function NotFound() {
  return (
    <Page>
      <EmptyState icon={Compass} title="Page not found" text="That admin page doesn’t exist or has moved." action={<ButtonLink to="/">Back to dashboard</ButtonLink>} />
    </Page>
  );
}
