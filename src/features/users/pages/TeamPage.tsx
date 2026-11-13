import { Users } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import { Pagination } from '@/components/DataTable';
import { EmptyState, PageHeader } from '@/components/PageHeader';
import { UserAvatar } from '@/components/UserAvatar';
import { Card } from '@/components/ui/card';
import { Badge, Skeleton } from '@/components/ui/misc';
import { enumLabel, formatRelative } from '@/lib/formatters';
import { useListParams } from '@/lib/url-state';
import type { SystemRole } from '@/types/api';
import { UserFilters } from '../components/UserFilters';
import { useUsers } from '../hooks';

const KEYS = ['role'] as const;

export function Component() {
  const { params, page, set } = useListParams(KEYS);
  const { data, isLoading, error, refetch } = useUsers({
    q: params.q,
    role: params.role as SystemRole | undefined,
    page,
    pageSize: 12,
  });

  return (
    <>
      <PageHeader title="Team" description="Everyone in your workspace." />
      <UserFilters q={params.q} role={params.role} onChange={set} />
      {error ? (
        <ErrorState message="Could not load the team." onRetry={() => void refetch()} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {isLoading
            ? Array.from({ length: 8 }, (_, i) => (
                <li key={i}>
                  <Skeleton className="h-[92px]" />
                </li>
              ))
            : data?.data.map((u) => (
                <li key={u.id}>
                  <Card className="flex items-center gap-3 p-4">
                    <UserAvatar user={u} size="lg" decorative />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{u.name}</p>
                      <p className="truncate text-sm text-muted-foreground">{u.jobTitle ?? '—'}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="secondary">{enumLabel(u.role)}</Badge>
                        {u.isActive ? `Seen ${formatRelative(u.lastSeenAt)}` : 'Deactivated'}
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
        </ul>
      )}
      {data?.data.length === 0 && (
        <EmptyState
          icon={Users}
          title="No people match"
          description="Try a different search or role."
        />
      )}
      <Pagination meta={data?.meta} onPageChange={(p) => set({ page: p })} />
    </>
  );
}
