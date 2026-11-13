import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { AlertTriangle, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCreateTask } from '@/features/tasks/hooks';
import { cn } from '@/lib/utils';
import type { Stage, Task } from '@/types/api';
import { SortableTaskCard } from './TaskCard';

function QuickAdd({
  projectId,
  stageId,
  stageName,
}: {
  projectId: string;
  stageId: string;
  stageName: string;
}) {
  const create = useCreateTask(projectId);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  if (!open) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start text-muted-foreground"
        onClick={() => setOpen(true)}
      >
        <Plus /> Add task
      </Button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim())
          create.mutate({ title: title.trim(), stageId }, { onSuccess: () => setTitle('') });
      }}
    >
      <Input
        autoFocus
        value={title}
        maxLength={200}
        disabled={create.isPending}
        aria-label={`New task in ${stageName}`}
        placeholder="Task title, then Enter"
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        onBlur={() => !title.trim() && setOpen(false)}
      />
    </form>
  );
}

interface Props {
  projectId: string;
  stage: Stage;
  tasks: Task[];
  /** Unique droppable id (stage id, or lane:stage in swimlane mode). */
  droppableId: string;
  editable: boolean;
  showHeader?: boolean;
  /** Total tasks in the stage (all lanes) for the WIP indicator. */
  stageTotal: number;
  onOpen: (id: string) => void;
}

export function BoardColumn({
  projectId,
  stage,
  tasks,
  droppableId,
  editable,
  showHeader = true,
  stageTotal,
  onOpen,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: droppableId, data: { stageId: stage.id } });
  const overWip = stage.wipLimit !== null && stageTotal > stage.wipLimit;
  return (
    <section
      aria-label={`${stage.name} column`}
      className="flex w-72 shrink-0 flex-col rounded-lg bg-muted/50"
    >
      {showHeader && (
        <header className="flex items-center gap-2 px-3 pb-2 pt-3">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: stage.color }}
            aria-hidden
          />
          <h2 className="truncate text-sm font-semibold">{stage.name}</h2>
          <span
            className={cn(
              'rounded-full px-1.5 text-xs tabular-nums',
              overWip ? 'bg-destructive/10 font-medium text-destructive' : 'text-muted-foreground',
            )}
          >
            {stageTotal}
            {stage.wipLimit !== null && ` / ${stage.wipLimit}`}
          </span>
          {overWip && (
            <span title="Over WIP limit" className="text-destructive">
              <AlertTriangle className="size-3.5" aria-label="Over WIP limit" />
            </span>
          )}
        </header>
      )}
      <SortableContext
        id={droppableId}
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <ul
          ref={setNodeRef}
          className={cn(
            'flex min-h-16 flex-1 flex-col gap-2 rounded-md px-2 pb-2 transition-colors',
            isOver && 'bg-primary/5',
          )}
        >
          {tasks.map((t) => (
            <SortableTaskCard key={t.id} task={t} disabled={!editable} onOpen={onOpen} />
          ))}
        </ul>
      </SortableContext>
      {editable && showHeader && (
        <div className="px-2 pb-2">
          <QuickAdd projectId={projectId} stageId={stage.id} stageName={stage.name} />
        </div>
      )}
    </section>
  );
}
