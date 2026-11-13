import { Plus, Rows3 } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useCan } from '@/features/auth/hooks';
import { useProjectContext } from '@/features/projects/context';
import { TaskFilters } from '@/features/tasks/components/TaskFilters';
import { TaskFormDialog } from '@/features/tasks/components/TaskFormDialog';
import { useBoard } from '@/features/tasks/hooks';
import { useOpenTask } from '@/features/tasks/useOpenTask';
import { TASK_FILTER_KEYS, toTaskFilters } from '@/features/tasks/utils';
import { useListParams } from '@/lib/url-state';
import { Board } from '../components/Board';

const KEYS = [...TASK_FILTER_KEYS, 'lanes'] as const;

export function Component() {
  const { project, role } = useProjectContext();
  const can = useCan();
  const openTask = useOpenTask();
  const { params, set } = useListParams(KEYS);
  const [creating, setCreating] = useState(false);
  const { data, isLoading, error, refetch } = useBoard(project.id, toTaskFilters(params));
  const editable = can('task.write', { projectRole: role });
  const lanes = params.lanes === 'assignee';

  return (
    <>
      <TaskFilters projectId={project.id} values={params} onChange={set}>
        <Button
          variant={lanes ? 'secondary' : 'outline'}
          aria-pressed={lanes}
          onClick={() => set({ lanes: lanes ? undefined : 'assignee' })}
        >
          <Rows3 /> Swimlanes
        </Button>
        {editable && (
          <Button onClick={() => setCreating(true)}>
            <Plus /> New task
          </Button>
        )}
      </TaskFilters>
      {error ? (
        <ErrorState message="Could not load the board." onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-96 w-72 shrink-0" />
          ))}
        </div>
      ) : (
        <Board
          projectId={project.id}
          board={data}
          editable={editable}
          swimlanes={lanes}
          onOpen={openTask}
        />
      )}
      <TaskFormDialog
        projectId={project.id}
        open={creating}
        onOpenChange={setCreating}
        onCreated={openTask}
      />
    </>
  );
}
