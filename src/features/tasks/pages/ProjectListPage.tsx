import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Pagination } from '@/components/DataTable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useCan } from '@/features/auth/hooks';
import { useProjectContext } from '@/features/projects/context';
import { useStages } from '@/features/stages/hooks';
import { useListParams } from '@/lib/url-state';
import { BulkActionBar } from '../components/BulkActionBar';
import { TaskFilters } from '../components/TaskFilters';
import { TaskFormDialog } from '../components/TaskFormDialog';
import { TaskListTable } from '../components/TaskListTable';
import { useProjectTasks } from '../hooks';
import { useOpenTask } from '../useOpenTask';
import { TASK_FILTER_KEYS, toTaskFilters } from '../utils';

export function Component() {
  const { project, role } = useProjectContext();
  const can = useCan();
  const openTask = useOpenTask();
  const { params, page, set } = useListParams(TASK_FILTER_KEYS);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const stages = useStages(project.id);
  const sort = params.sort ?? 'stage:asc';
  const { data, isLoading, error, refetch } = useProjectTasks(project.id, {
    ...toTaskFilters(params),
    sort,
    page,
    pageSize: 50,
  });
  const editable = can('task.write', { projectRole: role });

  const onSelect = (ids: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  return (
    <>
      <TaskFilters projectId={project.id} values={params} onChange={set}>
        {editable && (
          <Button onClick={() => setCreating(true)}>
            <Plus /> New task
          </Button>
        )}
      </TaskFilters>
      <Card>
        <TaskListTable
          rows={data?.data}
          stages={stages.data ?? []}
          isLoading={isLoading}
          error={error}
          onRetry={() => void refetch()}
          sort={sort}
          onSortChange={(s) => set({ sort: s })}
          editable={editable}
          selected={selected}
          onSelect={onSelect}
          onOpen={openTask}
        />
      </Card>
      <Pagination meta={data?.meta} onPageChange={(p) => set({ page: p })} />
      {selected.size > 0 && (
        <BulkActionBar
          projectId={project.id}
          selected={[...selected]}
          canDelete={can('task.delete', { projectRole: role })}
          onDone={() => setSelected(new Set())}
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
