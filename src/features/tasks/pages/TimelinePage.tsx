import { addDays, differenceInCalendarDays, eachWeekOfInterval, format, parseISO } from 'date-fns';
import { GanttChart } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/PageHeader';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { useProjectContext } from '@/features/projects/context';
import { useStages } from '@/features/stages/hooks';
import { cn } from '@/lib/utils';
import { useProjectTasks } from '../hooks';
import { useOpenTask } from '../useOpenTask';
import { isOverdue } from '../utils';

const day = (iso: string) => parseISO(iso.slice(0, 10));

/** Gantt-lite: one bar per dated task from start (or due) to due, coloured by stage. */
export function Component() {
  const { project } = useProjectContext();
  const openTask = useOpenTask();
  const stages = useStages(project.id);
  // shortcut: shows the first 100 tasks (spec max page size); page through for larger projects
  const { data, isLoading, error, refetch } = useProjectTasks(project.id, {
    pageSize: 100,
    sort: 'dueDate:asc',
  });

  if (error) return <ErrorState message="Could not load tasks." onRetry={() => void refetch()} />;
  if (isLoading || !data) return <Skeleton className="h-96" />;

  const dated = data.data.filter((t) => t.dueDate || t.startDate);
  if (!dated.length)
    return (
      <EmptyState
        icon={GanttChart}
        title="Nothing to plot yet"
        description="Give tasks a start or due date to see them on the timeline."
      />
    );

  const startOf = (t: (typeof dated)[number]) => day(t.startDate ?? t.dueDate!);
  const endOf = (t: (typeof dated)[number]) => day(t.dueDate ?? t.startDate!);
  const today = new Date();
  const min = addDays(
    new Date(Math.min(today.getTime(), ...dated.map((t) => startOf(t).getTime()))),
    -3,
  );
  const max = addDays(
    new Date(Math.max(today.getTime(), ...dated.map((t) => endOf(t).getTime()))),
    4,
  );
  const span = differenceInCalendarDays(max, min) + 1;
  const pct = (d: Date) => (differenceInCalendarDays(d, min) / span) * 100;
  const colorOf = (stageId: string) =>
    stages.data?.find((s) => s.id === stageId)?.color ?? 'hsl(var(--primary))';
  const weeks = eachWeekOfInterval({ start: min, end: max }, { weekStartsOn: 1 });

  return (
    <Card className="overflow-x-auto">
      <div className="min-w-[760px]">
        <div className="relative ml-56 h-8 border-b text-xs text-muted-foreground">
          {weeks
            .filter((w) => pct(w) >= 0)
            .map((w) => (
              <span
                key={w.toISOString()}
                className="absolute top-2 border-l pl-1"
                style={{ left: `${pct(w)}%` }}
              >
                {format(w, 'MMM d')}
              </span>
            ))}
        </div>
        <ul className="relative" aria-label="Timeline">
          <span
            className="pointer-events-none absolute inset-y-0 z-10 w-px bg-destructive/60"
            style={{ left: `calc(14rem + (100% - 14rem) * ${pct(today) / 100})` }}
            aria-hidden
            title="Today"
          />
          {dated.map((t) => {
            const left = pct(startOf(t));
            const width = Math.max(
              ((differenceInCalendarDays(endOf(t), startOf(t)) + 1) / span) * 100,
              1.2,
            );
            return (
              <li
                key={t.id}
                className="flex h-9 items-center border-b last:border-0 hover:bg-muted/40"
              >
                <button
                  type="button"
                  onClick={() => openTask(t.id)}
                  className="w-56 shrink-0 truncate px-3 text-left text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="mr-2 font-mono text-xs text-muted-foreground">{t.key}</span>
                  {t.title}
                </button>
                <div className="relative h-full flex-1">
                  <button
                    type="button"
                    onClick={() => openTask(t.id)}
                    title={`${t.key}: ${t.startDate ?? '?'} → ${t.dueDate ?? '?'}`}
                    aria-label={`${t.key} ${t.title}, ${t.startDate ?? 'no start'} to ${t.dueDate ?? 'no due date'}`}
                    className={cn(
                      'absolute top-2 h-5 rounded-sm opacity-90 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      t.completedAt && 'opacity-50',
                      isOverdue(t) && 'ring-2 ring-destructive',
                    )}
                    style={{
                      left: `${left}%`,
                      width: `${width}%`,
                      backgroundColor: colorOf(t.stageId),
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {data.data.length > dated.length && (
        <p className="border-t px-3 py-2 text-xs text-muted-foreground">
          {data.data.length - dated.length} tasks without dates are not shown.
        </p>
      )}
    </Card>
  );
}
