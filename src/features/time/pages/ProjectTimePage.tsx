import { useQueries } from '@tanstack/react-query';
import { format, startOfMonth } from 'date-fns';
import { Pagination } from '@/components/DataTable';
import { ErrorState } from '@/components/ErrorState';
import { FilterSelect } from '@/components/FilterSelect';
import { UserAvatar } from '@/components/UserAvatar';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/misc';
import { useProjectMembers } from '@/features/members/hooks';
import { useProjectContext } from '@/features/projects/context';
import { tasksApi } from '@/features/tasks/api';
import { taskKeys } from '@/features/tasks/hooks';
import { formatMinutes } from '@/lib/formatters';
import { useListParams } from '@/lib/url-state';
import { TimeEntryList } from '../components/TimeEntryList';
import { useTimeEntries } from '../hooks';

const KEYS = ['userId', 'from', 'to'] as const;

export function Component() {
  const { project, role } = useProjectContext();
  const members = useProjectMembers(project.id);
  const { params, page, set } = useListParams(KEYS);
  const from = params.from ?? format(startOfMonth(new Date()), 'yyyy-MM-dd');
  const to = params.to ?? format(new Date(), 'yyyy-MM-dd');
  const { data, isLoading, error, refetch } = useTimeEntries({
    projectId: project.id,
    userId: params.userId,
    from,
    to,
    page,
    pageSize: 50,
  });
  const entries = data?.data ?? [];
  const tasks = useQueries({
    queries: [...new Set(entries.map((e) => e.taskId))].map((id) => ({
      queryKey: taskKeys.detail(id),
      queryFn: () => tasksApi.get(id),
      staleTime: 60_000,
    })),
  });
  const total = entries.reduce((n, e) => n + e.durationMinutes, 0);
  const billable = entries.filter((e) => e.isBillable).reduce((n, e) => n + e.durationMinutes, 0);
  const byUser = Object.values(
    entries.reduce<Record<string, { user: (typeof entries)[number]['user']; minutes: number }>>(
      (acc, e) => {
        acc[e.user.id] = {
          user: e.user,
          minutes: (acc[e.user.id]?.minutes ?? 0) + e.durationMinutes,
        };
        return acc;
      },
      {},
    ),
  ).sort((a, b) => b.minutes - a.minutes);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-end">
        <FilterSelect
          label="People"
          value={params.userId}
          options={(members.data ?? []).map((m) => [m.user.id, m.user.name])}
          onChange={(userId) => set({ userId })}
        />
        <div className="grid gap-1">
          <Label htmlFor="pt-from" className="text-xs text-muted-foreground">
            From
          </Label>
          <Input
            id="pt-from"
            type="date"
            className="h-9"
            value={from}
            onChange={(e) => set({ from: e.target.value })}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="pt-to" className="text-xs text-muted-foreground">
            To
          </Label>
          <Input
            id="pt-to"
            type="date"
            className="h-9"
            value={to}
            onChange={(e) => set({ to: e.target.value })}
          />
        </div>
      </div>
      {error ? (
        <ErrorState message="Could not load time entries." onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton className="h-72" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Total (this page)</p>
              <p className="text-2xl font-semibold tabular-nums">{formatMinutes(total)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Billable</p>
              <p className="text-2xl font-semibold tabular-nums">{formatMinutes(billable)}</p>
            </Card>
            <Card className="p-4">
              <p className="mb-2 text-xs text-muted-foreground">By person</p>
              <ul className="space-y-1 text-sm">
                {byUser.slice(0, 4).map((r) => (
                  <li key={r.user.id} className="flex items-center gap-2">
                    <UserAvatar user={r.user} size="xs" decorative />{' '}
                    <span className="flex-1 truncate">{r.user.name}</span>{' '}
                    <span className="tabular-nums">{formatMinutes(r.minutes)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <Card>
            <CardContent className="pt-3">
              <TimeEntryList
                entries={entries}
                roleOf={() => role}
                label={(e) => {
                  const t = tasks.find((q) => q.data?.id === e.taskId)?.data;
                  return t ? `${t.key} ${t.title}` : '…';
                }}
              />
            </CardContent>
          </Card>
          <Pagination meta={data?.meta} onPageChange={(p) => set({ page: p })} />
        </>
      )}
    </div>
  );
}
