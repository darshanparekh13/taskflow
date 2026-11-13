import { useQueries } from '@tanstack/react-query';
import { addDays, addWeeks, format, isSameDay, parseISO, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/ErrorState';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { useCurrentUser } from '@/features/auth/hooks';
import { tasksApi } from '@/features/tasks/api';
import { taskKeys } from '@/features/tasks/hooks';
import { formatMinutes } from '@/lib/formatters';
import { useListParams } from '@/lib/url-state';
import { cn } from '@/lib/utils';
import { TimeEntryDialog } from '../components/TimeEntryDialog';
import { TimeEntryList } from '../components/TimeEntryList';
import { useTimeEntries } from '../hooks';

const KEYS = ['week'] as const;

/** Week view of my time: tasks × days grid, totals, and the entries below. */
export function Component() {
  const me = useCurrentUser();
  const { params, set } = useListParams(KEYS);
  const [adding, setAdding] = useState(false);
  const monday = startOfWeek(params.week ? parseISO(params.week) : new Date(), { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  // shortcut: one page of 100 entries covers a week comfortably; page if someone logs more
  const { data, isLoading, error, refetch } = useTimeEntries(
    {
      userId: me?.id,
      from: format(monday, 'yyyy-MM-dd'),
      to: format(days[6]!, 'yyyy-MM-dd'),
      pageSize: 100,
    },
    !!me,
  );
  const entries = (data?.data ?? []).filter((e) => e.endedAt);
  const taskIds = [...new Set(entries.map((e) => e.taskId))];
  const tasks = useQueries({
    queries: taskIds.map((id) => ({
      queryKey: taskKeys.detail(id),
      queryFn: () => tasksApi.get(id),
      staleTime: 60_000,
    })),
  });
  const taskOf = (id: string) => tasks.find((q) => q.data?.id === id)?.data;
  const sum = (filter: (e: (typeof entries)[number]) => boolean) =>
    entries.filter(filter).reduce((n, e) => n + e.durationMinutes, 0);
  const total = sum(() => true);
  const go = (w: Date) => set({ week: format(w, 'yyyy-MM-dd') });

  return (
    <>
      <PageHeader
        title="Timesheet"
        description={`Week of ${format(monday, 'MMM d')} – ${format(days[6]!, 'MMM d, yyyy')}`}
        actions={
          <>
            <div className="flex items-center rounded-md border">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Previous week"
                onClick={() => go(addWeeks(monday, -1))}
              >
                <ChevronLeft />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => set({ week: undefined })}>
                This week
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next week"
                onClick={() => go(addWeeks(monday, 1))}
              >
                <ChevronRight />
              </Button>
            </div>
            {me?.role !== 'GUEST' && (
              <Button onClick={() => setAdding(true)}>
                <Plus /> Log time
              </Button>
            )}
          </>
        }
      />
      {error ? (
        <ErrorState message="Could not load your time." onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton className="h-72" />
      ) : (
        <div className="space-y-6">
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <caption className="sr-only">Hours per task and day</caption>
              <thead>
                <tr className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="p-3 text-left font-medium">Task</th>
                  {days.map((d) => (
                    <th
                      key={d.toISOString()}
                      className={cn(
                        'p-3 text-right font-medium',
                        isSameDay(d, new Date()) && 'text-primary',
                      )}
                    >
                      {format(d, 'EEE d')}
                    </th>
                  ))}
                  <th className="p-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {taskIds.length === 0 && (
                  <tr>
                    <td colSpan={9} className="p-6 text-center text-muted-foreground">
                      No time logged this week.
                    </td>
                  </tr>
                )}
                {taskIds.map((id) => {
                  const t = taskOf(id);
                  return (
                    <tr key={id}>
                      <th scope="row" className="max-w-64 truncate p-3 text-left font-normal">
                        {t ? (
                          <Link
                            to={`/projects/${t.projectId}/board?task=${t.id}`}
                            className="hover:underline"
                          >
                            <span className="mr-2 font-mono text-xs text-muted-foreground">
                              {t.key}
                            </span>
                            {t.title}
                          </Link>
                        ) : (
                          '…'
                        )}
                      </th>
                      {days.map((d) => {
                        const m = sum(
                          (e) => e.taskId === id && isSameDay(parseISO(e.startedAt), d),
                        );
                        return (
                          <td
                            key={d.toISOString()}
                            className={cn(
                              'p-3 text-right tabular-nums',
                              !m && 'text-muted-foreground/50',
                            )}
                          >
                            {m ? formatMinutes(m) : '–'}
                          </td>
                        );
                      })}
                      <td className="p-3 text-right font-medium tabular-nums">
                        {formatMinutes(sum((e) => e.taskId === id))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t bg-muted/40 font-medium">
                  <th scope="row" className="p-3 text-left">
                    Total{' '}
                    <span className="font-normal text-muted-foreground">
                      ({formatMinutes(sum((e) => e.isBillable))} billable)
                    </span>
                  </th>
                  {days.map((d) => (
                    <td key={d.toISOString()} className="p-3 text-right tabular-nums">
                      {formatMinutes(sum((e) => isSameDay(parseISO(e.startedAt), d)))}
                    </td>
                  ))}
                  <td className="p-3 text-right tabular-nums">{formatMinutes(total)}</td>
                </tr>
              </tfoot>
            </table>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Entries</CardTitle>
            </CardHeader>
            <CardContent>
              <TimeEntryList
                entries={entries}
                roleOf={() => null}
                label={(e) => {
                  const t = taskOf(e.taskId);
                  return t ? `${t.key} ${t.title}` : '…';
                }}
              />
            </CardContent>
          </Card>
        </div>
      )}
      <TimeEntryDialog
        open={adding}
        onOpenChange={setAdding}
        defaultDate={format(
          isSameDay(monday, startOfWeek(new Date(), { weekStartsOn: 1 })) ? new Date() : monday,
          'yyyy-MM-dd',
        )}
      />
    </>
  );
}
