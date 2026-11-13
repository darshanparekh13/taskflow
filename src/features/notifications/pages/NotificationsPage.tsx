import { BellOff, CheckCheck } from 'lucide-react';
import { Pagination } from '@/components/DataTable';
import { ErrorState } from '@/components/ErrorState';
import { FilterSelect } from '@/components/FilterSelect';
import { EmptyState, PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { enumLabel } from '@/lib/formatters';
import { useListParams } from '@/lib/url-state';
import { NOTIFICATION_TYPES, type NotificationType } from '@/types/api';
import { NotificationItem } from '../components/NotificationItem';
import { useNotificationActions, useNotifications, useUnreadCount } from '../hooks';

const KEYS = ['type', 'unread'] as const;

export function Component() {
  const { params, page, set } = useListParams(KEYS);
  const unreadOnly = params.unread === 'true';
  const { data, isLoading, error, refetch } = useNotifications({
    type: params.type as NotificationType | undefined,
    isRead: unreadOnly ? false : undefined,
    page,
    pageSize: 20,
  });
  const { data: unread = 0 } = useUnreadCount();
  const { readAll } = useNotificationActions();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        description={unread ? `${unread} unread` : 'You are all caught up.'}
        actions={
          <Button
            variant="outline"
            disabled={!unread || readAll.isPending}
            onClick={() => readAll.mutate()}
          >
            <CheckCheck /> Mark all read
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="flex rounded-md border p-0.5" role="group" aria-label="Read state">
          <Button
            size="sm"
            variant={unreadOnly ? 'ghost' : 'secondary'}
            aria-pressed={!unreadOnly}
            onClick={() => set({ unread: undefined })}
          >
            All
          </Button>
          <Button
            size="sm"
            variant={unreadOnly ? 'secondary' : 'ghost'}
            aria-pressed={unreadOnly}
            onClick={() => set({ unread: 'true' })}
          >
            Unread
          </Button>
        </div>
        <FilterSelect
          label="Types"
          value={params.type}
          options={NOTIFICATION_TYPES.map((t) => [t, enumLabel(t)])}
          onChange={(type) => set({ type })}
        />
      </div>
      {error ? (
        <ErrorState message="Could not load notifications." onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton className="h-96" />
      ) : !data?.data.length ? (
        <EmptyState
          icon={BellOff}
          title={unreadOnly ? 'No unread notifications' : 'No notifications'}
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y" aria-label="Notifications">
            {data.data.map((n) => (
              <NotificationItem key={n.id} n={n} />
            ))}
          </ul>
        </Card>
      )}
      <Pagination meta={data?.meta} onPageChange={(p) => set({ page: p })} />
    </div>
  );
}
