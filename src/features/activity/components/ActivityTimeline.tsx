import type { InfiniteData } from '@tanstack/react-query';
import { ArrowRight, History } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/PageHeader';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { enumLabel, formatDate, formatRelative } from '@/lib/formatters';
import type { Page } from '@/lib/apiClient';
import type { ActivityAction, ActivityChange, ActivityLog } from '@/types/api';

const VERB: Record<ActivityAction, string> = {
  CREATED: 'created',
  UPDATED: 'updated',
  DELETED: 'deleted',
  MOVED: 'moved',
  ASSIGNED: 'changed assignees on',
  COMMENTED: 'commented on',
  UPLOADED: 'uploaded',
  STATUS_CHANGED: 'changed the status of',
};

const FIELD: Record<string, string> = {
  startDate: 'start date',
  dueDate: 'due date',
  estimateMinutes: 'estimate (min)',
  storyPoints: 'story points',
  wipLimit: 'WIP limit',
  tasksMovedTo: 'tasks moved to',
};

/** Activity `from`/`to` are untyped in the spec (`any`): render anything readably. */
function show(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (Array.isArray(v)) return v.length ? v.map(show).join(', ') : 'none';
  if (typeof v === 'string' && /^[A-Z_]+$/.test(v)) return enumLabel(v);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return formatDate(v);
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'string' && v.length > 80) return `${v.slice(0, 80)}…`;
  return String(v);
}

function ChangeDiff({ changes }: { changes: ActivityChange[] }) {
  return (
    <ul className="mt-1.5 space-y-1">
      {changes.map((c, i) => (
        <li key={i} className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">{FIELD[c.field] ?? c.field}:</span>
          {c.from !== null && c.from !== undefined && (
            <>
              <del className="rounded bg-destructive/10 px-1.5 py-0.5 text-destructive decoration-destructive/40">
                {show(c.from)}
              </del>
              <ArrowRight className="size-3 text-muted-foreground" aria-label="changed to" />
            </>
          )}
          <ins className="rounded bg-health-on-track/10 px-1.5 py-0.5 text-health-on-track no-underline">
            {show(c.to)}
          </ins>
        </li>
      ))}
    </ul>
  );
}

export function ActivityItem({ entry: a }: { entry: ActivityLog }) {
  return (
    <li className="flex gap-3 py-3">
      <UserAvatar user={a.actor} size="sm" className="mt-0.5" decorative />
      <div className="min-w-0 flex-1 text-sm">
        <p>
          <span className="font-medium">{a.actor.name}</span> {VERB[a.action]}{' '}
          <span className="text-muted-foreground">{enumLabel(a.entityType).toLowerCase()}</span>{' '}
          <span className="font-medium">{a.entityName}</span>
        </p>
        {a.changes && a.changes.length > 0 && <ChangeDiff changes={a.changes} />}
        <time
          dateTime={a.createdAt}
          title={formatDate(a.createdAt, 'PPpp')}
          className="mt-1 block text-xs text-muted-foreground"
        >
          {formatRelative(a.createdAt)}
        </time>
      </div>
    </li>
  );
}

interface Props {
  data?: InfiniteData<Page<ActivityLog>>;
  isLoading: boolean;
  error: unknown;
  refetch: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
}

export function ActivityTimeline({
  data,
  isLoading,
  error,
  refetch,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: Props) {
  if (error) return <ErrorState message="Could not load activity." onRetry={refetch} />;
  if (isLoading || !data) return <Skeleton className="h-64" />;
  const rows = data.pages.flatMap((p) => p.data);
  if (!rows.length)
    return (
      <EmptyState
        icon={History}
        title="No activity"
        description="Nothing matches these filters yet."
      />
    );
  return (
    <>
      <ol className="divide-y" aria-label="Activity">
        {rows.map((a) => (
          <ActivityItem key={a.id} entry={a} />
        ))}
      </ol>
      {hasNextPage && (
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          disabled={isFetchingNextPage}
          onClick={fetchNextPage}
        >
          {isFetchingNextPage ? 'Loading…' : 'Load older activity'}
        </Button>
      )}
    </>
  );
}
