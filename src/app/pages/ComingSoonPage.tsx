// Temporary stand-in for screens built in later phases; each route is replaced as its phase lands.
import { Construction } from 'lucide-react';
import { useMatches } from 'react-router-dom';
import { EmptyState, PageHeader } from '@/components/PageHeader';

interface Handle {
  title: string;
  phase: number;
}

export function Component() {
  const handle = useMatches().at(-1)?.handle as Handle | undefined;
  return (
    <>
      <PageHeader title={handle?.title ?? 'Coming soon'} />
      <EmptyState
        icon={Construction}
        title="Not built yet"
        description={`This screen arrives in Phase ${handle?.phase ?? '?'} of the build.`}
      />
    </>
  );
}
