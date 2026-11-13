import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ProgressBar } from '@/components/Badges';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/misc';
import { useSubtaskMutations, useSubtasks } from '@/features/comments/hooks';
import { cn } from '@/lib/utils';
import type { Subtask, Task } from '@/types/api';

function Item({
  subtask,
  editable,
  onToggle,
  onDelete,
}: {
  subtask: Subtask;
  editable: boolean;
  onToggle: (done: boolean) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: subtask.id,
    disabled: !editable,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'group flex items-center gap-2 rounded-md px-1 py-1 hover:bg-muted/60',
        isDragging && 'relative z-10 bg-card shadow-raised',
      )}
    >
      {editable && (
        <button
          type="button"
          className="cursor-grab touch-none text-muted-foreground opacity-60 focus-visible:opacity-100 group-hover:opacity-100"
          aria-label={`Reorder ${subtask.title}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>
      )}
      <Checkbox
        checked={subtask.isDone}
        disabled={!editable}
        onCheckedChange={(v) => onToggle(v === true)}
        aria-label={`Mark “${subtask.title}” ${subtask.isDone ? 'not done' : 'done'}`}
      />
      <span
        className={cn('flex-1 text-sm', subtask.isDone && 'text-muted-foreground line-through')}
      >
        {subtask.title}
      </span>
      {subtask.assignee && <UserAvatar user={subtask.assignee} size="xs" />}
      {editable && (
        <Button
          variant="ghost"
          size="icon"
          className="size-7 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
          aria-label={`Delete ${subtask.title}`}
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      )}
    </li>
  );
}

export function SubtaskChecklist({ task, editable }: { task: Task; editable: boolean }) {
  const { data, isLoading } = useSubtasks(task.id);
  const { create, update, remove } = useSubtaskMutations(task);
  const [title, setTitle] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  if (isLoading || !data) return <Skeleton className="h-24" />;
  const done = data.filter((s) => s.isDone).length;

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    update.mutate({
      id: String(active.id),
      body: { order: data.findIndex((s) => s.id === over.id) },
    });
  };

  return (
    <div className="space-y-3">
      {data.length > 0 && (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <ProgressBar value={Math.round((done / data.length) * 100)} label="Subtask progress" />
          <span className="shrink-0 tabular-nums">
            {done}/{data.length}
          </span>
        </div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={data.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ul aria-label="Subtasks" className="space-y-0.5">
            {data.map((s) => (
              <Item
                key={s.id}
                subtask={s}
                editable={editable}
                onToggle={(isDone) => update.mutate({ id: s.id, body: { isDone } })}
                onDelete={() => remove.mutate(s.id)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {data.length === 0 && !editable && (
        <p className="text-sm text-muted-foreground">No subtasks.</p>
      )}
      {editable && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim())
              create.mutate({ title: title.trim() }, { onSuccess: () => setTitle('') });
          }}
        >
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a subtask…"
            aria-label="New subtask"
            maxLength={200}
            className="h-8"
          />
          <Button type="submit" size="sm" disabled={!title.trim() || create.isPending}>
            Add
          </Button>
        </form>
      )}
    </div>
  );
}
