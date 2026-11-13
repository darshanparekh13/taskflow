import { CheckCircle2 } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import { PriorityBadge } from '@/components/Badges';
import { Pagination } from '@/components/DataTable';
import { EmptyState, PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { useProjects } from '@/features/projects/hooks';
import { useListParams } from '@/lib/url-state';
import { cn } from '@/lib/utils';
import { DueDate, TypeIcon } from '../components/TaskBits';
import { TaskDrawer } from '../components/TaskDrawer';
import { useMyTasks } from '../hooks';
import { useOpenTask } from '../useOpenTask';
import { DUE_GROUPS, groupByDue } from '../utils';

const KEYS = ['status'] as const;

export function Component() {
  const { params, page, set } = useListParams(KEYS);
  const status = params.status === 'done' ? 'done' : 'open';
  const openTask = useOpenTask();
  const { data, isLoading, error, refetch } = useMyTasks({ status, page, pageSize: 100 });
  const projects = useProjects({ pageSize: 100 });
  const projectOf = (id: string) => projects.data?.data.find((p) => p.id === id);
  const groups = groupByDue(data?.data ?? []);

  return (
    <>
      <PageHeader
        title="My Tasks"
        description="Everything assigned to you, across projects."
        actions={
          <div className="flex rounded-md border p-0.5" role="group" aria-label="Task status">
            {(['open', 'done'] as const).map((s) => (
              <Button
                key={s}
                size="sm"
                variant={status === s ? 'secondary' : 'ghost'}
                aria-pressed={status === s}
                onClick={() => set({ status: s === 'open' ? undefined : s })}
              >
                {s === 'open' ? 'Open' : 'Completed'}
              </Button>
            ))}
          </div>
        }
      />
      {error ? (
        <ErrorState message="Could not load your tasks." onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton className="h-96" />
      ) : !data?.data.length ? (
        <EmptyState
          icon={CheckCircle2}
          title={status === 'open' ? 'You are all caught up' : 'Nothing completed yet'}
          description={status === 'open' ? 'No open tasks are assigned to you.' : undefined}
        />
      ) : (
        <div className="space-y-6">
          {DUE_GROUPS.filter((g) => groups.get(g)!.length).map((g) => (
            <section key={g} aria-labelledby={`group-${g}`}>
              <h2
                id={`group-${g}`}
                className={cn(
                  'mb-2 text-sm font-semibold',
                  g === 'Overdue' && status === 'open' && 'text-destructive',
                )}
              >
                {g}{' '}
                <span className="font-normal text-muted-foreground">({groups.get(g)!.length})</span>
              </h2>
              <Card>
                <ul className="divide-y">
                  {groups.get(g)!.map((t) => {
                    const p = projectOf(t.projectId);
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => openTask(t.id)}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                        >
                          <TypeIcon type={t.type} />
                          <span className="w-20 shrink-0 font-mono text-xs text-muted-foreground">
                            {t.key}
                          </span>
                          <span
                            className={cn(
                              'min-w-0 flex-1 truncate text-sm font-medium',
                              t.completedAt && 'text-muted-foreground line-through',
                            )}
                          >
                            {t.title}
                          </span>
                          {p && (
                            <span className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex">
                              <span
                                className="size-2 rounded-full"
                                style={{ backgroundColor: p.color }}
                                aria-hidden
                              />
                              {p.name}
                            </span>
                          )}
                          <PriorityBadge priority={t.priority} compact />
                          <DueDate task={t} className="w-16 justify-end" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}
      <Pagination meta={data?.meta} onPageChange={(p) => set({ page: p })} />
      <TaskDrawer />
    </>
  );
}
