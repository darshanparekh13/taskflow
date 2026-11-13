import { Copy, ExternalLink, FileQuestion, MoreHorizontal, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/misc';
import { TaskActivity } from '@/features/activity/components/TaskActivity';
import { CommentThread } from '@/features/comments/components/CommentThread';
import { TaskFiles } from '@/features/files/components/FileManager';
import { TaskTimePanel } from '@/features/time/components/TaskTimePanel';
import { useCan } from '@/features/auth/hooks';
import { useMyProjectRole } from '@/features/members/hooks';
import { isApiError } from '@/lib/apiClient';
import { formatMinutes } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { useDeleteTask, useDuplicateTask, useTask, useUpdateTask } from '../hooks';
import type { Task } from '@/types/api';
import { SubtaskChecklist } from './SubtaskChecklist';
import { DueDate, TypeIcon } from './TaskBits';
import { TaskDescription } from './TaskDescription';
import { TaskProperties } from './TaskProperties';

const TABS = ['Comments', 'Subtasks', 'Time', 'Files', 'Activity'] as const;

function TitleField({ task, editable }: { task: Task; editable: boolean }) {
  const update = useUpdateTask(task);
  if (!editable) return <h2 className="text-xl font-semibold">{task.title}</h2>;
  return (
    <Input
      key={task.title}
      aria-label="Task title"
      defaultValue={task.title}
      maxLength={200}
      className="h-auto border-transparent px-1 text-xl font-semibold shadow-none hover:border-input"
      onBlur={(e) => {
        const title = e.target.value.trim();
        if (title && title !== task.title) update.mutate({ title });
        else e.target.value = task.title;
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

interface Props {
  taskId: string;
  /** Full-page layout (two columns) vs drawer (single column). */
  layout?: 'drawer' | 'page';
  onDeleted?: () => void;
}

export function TaskDetail({ taskId, layout = 'drawer', onDeleted }: Props) {
  const { data: task, error, isLoading, refetch } = useTask(taskId);
  const { role } = useMyProjectRole(task?.projectId ?? '');
  const can = useCan();
  const duplicate = useDuplicateTask();
  const remove = useDeleteTask(task?.projectId ?? '');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Comments');
  const [deleting, setDeleting] = useState(false);

  if (isApiError(error) && (error.code === 'NOT_FOUND' || error.code === 'FORBIDDEN')) {
    return (
      <EmptyState
        icon={FileQuestion}
        title="Task not available"
        description="It may have been deleted, or you no longer have access."
      />
    );
  }
  if (error)
    return <ErrorState message="Could not load the task." onRetry={() => void refetch()} />;
  if (isLoading || !task)
    return (
      <div className="space-y-3 p-1">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-40" />
        <Skeleton className="h-24" />
      </div>
    );

  const editable = can('task.write', { projectRole: role });
  const tabCount = (t: (typeof TABS)[number]) =>
    ({
      Comments: task.commentCount,
      Subtasks: `${task.completedSubtaskCount}/${task.subtaskCount}`,
      Time: formatMinutes(task.loggedMinutes),
      Files: task.attachmentCount,
      Activity: '',
    })[t];
  const side = (
    <Section title="Details">
      <TaskProperties task={task} editable={editable} />
    </Section>
  );

  return (
    <article className="space-y-6" aria-label={`${task.key} ${task.title}`}>
      <header className="space-y-1">
        <div className="flex items-center gap-2 pr-8 text-sm text-muted-foreground">
          <TypeIcon type={task.type} />
          <span className="font-mono text-xs">{task.key}</span>
          <DueDate task={task} />
          {task.completedAt && (
            <span className="rounded bg-health-on-track/10 px-1.5 text-xs text-health-on-track">
              Done
            </span>
          )}
          <span className="flex-1" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" aria-label="Task actions">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {layout === 'drawer' && (
                <DropdownMenuItem asChild>
                  <Link to={`/tasks/${task.id}`}>
                    <ExternalLink /> Open full page
                  </Link>
                </DropdownMenuItem>
              )}
              {editable && (
                <DropdownMenuItem onSelect={() => duplicate.mutate(task.id)}>
                  <Copy /> Duplicate
                </DropdownMenuItem>
              )}
              {can('task.delete', { projectRole: role }) && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => setDeleting(true)}
                  >
                    <Trash2 /> Delete task
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <TitleField task={task} editable={editable} />
      </header>

      <div className={cn('grid gap-6', layout === 'page' && 'lg:grid-cols-[1fr_340px]')}>
        <div className="min-w-0 space-y-6">
          {layout === 'drawer' && side}
          <Section title="Description">
            <TaskDescription task={task} editable={editable} />
          </Section>
          <div>
            <div
              role="tablist"
              aria-label="Task sections"
              className="mb-4 flex gap-1 overflow-x-auto border-b"
            >
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  id={`tab-${t}`}
                  aria-selected={tab === t}
                  aria-controls={`panel-${t}`}
                  onClick={() => setTab(t)}
                  className={cn(
                    '-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    tab === t && 'border-primary text-foreground',
                  )}
                >
                  {t}
                  {t !== 'Activity' && (
                    <span className="ml-1.5 text-xs text-muted-foreground">{tabCount(t)}</span>
                  )}
                </button>
              ))}
            </div>
            <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
              {tab === 'Comments' && <CommentThread task={task} role={role} />}
              {tab === 'Subtasks' && <SubtaskChecklist task={task} editable={editable} />}
              {tab === 'Time' && <TaskTimePanel task={task} role={role} />}
              {tab === 'Files' && <TaskFiles task={task} role={role} />}
              {tab === 'Activity' && <TaskActivity taskId={task.id} />}
            </div>
          </div>
        </div>
        {layout === 'page' && <aside>{side}</aside>}
      </div>

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete ${task.key}?`}
        description="The task and its subtasks are removed for everyone."
        confirmLabel="Delete task"
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(task.id, {
            onSuccess: () => {
              setDeleting(false);
              onDeleted?.();
            },
          })
        }
      />
    </article>
  );
}
