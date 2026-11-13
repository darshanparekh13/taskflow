import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CheckSquare, MessageSquare, Paperclip } from 'lucide-react';
import { memo } from 'react';
import { PriorityBadge } from '@/components/Badges';
import { AvatarStack } from '@/components/UserAvatar';
import { DueDate, LabelChip, TypeIcon } from '@/features/tasks/components/TaskBits';
import { cn } from '@/lib/utils';
import type { Task } from '@/types/api';

/** Presentational card (also used inside the DragOverlay). Memoized: boards render many. */
export const TaskCardBody = memo(function TaskCardBody({
  task,
  dragging,
}: {
  task: Task;
  dragging?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-md border bg-card p-3 text-left shadow-card transition-shadow hover:shadow-raised',
        dragging && 'rotate-1 shadow-raised ring-2 ring-primary/40',
        task.completedAt && 'opacity-80',
      )}
    >
      <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
        <TypeIcon type={task.type} />
        <span className="font-mono">{task.key}</span>
        <span className="flex-1" />
        <PriorityBadge priority={task.priority} compact />
      </div>
      <p
        className={cn(
          'line-clamp-3 text-sm font-medium leading-snug',
          task.completedAt && 'text-muted-foreground',
        )}
      >
        {task.title}
      </p>
      {task.labels.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.labels.map((l) => (
            <LabelChip key={l.id} label={l} />
          ))}
        </div>
      )}
      <div className="mt-2.5 flex items-center gap-3 text-xs text-muted-foreground">
        <DueDate task={task} />
        {task.subtaskCount > 0 && (
          <span className="inline-flex items-center gap-1" title="Subtasks">
            <CheckSquare className="size-3.5" aria-hidden />
            {task.completedSubtaskCount}/{task.subtaskCount}
          </span>
        )}
        {task.commentCount > 0 && (
          <span className="inline-flex items-center gap-1" title="Comments">
            <MessageSquare className="size-3.5" aria-hidden />
            {task.commentCount}
          </span>
        )}
        {task.attachmentCount > 0 && (
          <span className="inline-flex items-center gap-1" title="Attachments">
            <Paperclip className="size-3.5" aria-hidden />
            {task.attachmentCount}
          </span>
        )}
        <span className="flex-1" />
        {task.assignees.length > 0 && <AvatarStack users={task.assignees} max={3} size="xs" />}
      </div>
    </div>
  );
});

interface Props {
  task: Task;
  disabled: boolean;
  onOpen: (id: string) => void;
}

export const SortableTaskCard = memo(function SortableTaskCard({ task, disabled, onOpen }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { stageId: task.stageId },
    disabled,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(isDragging && 'opacity-40')}
    >
      {/* the whole card is the drag handle; click/Enter opens it (dnd-kit needs 6px movement to start a drag) */}
      <button
        type="button"
        className="w-full rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        // read-only users: no dnd attributes (they would mark the card aria-disabled)
        {...(disabled
          ? {}
          : { ...attributes, ...listeners, 'aria-roledescription': 'draggable task' })}
        aria-label={`${task.key} ${task.title}.${disabled ? '' : ' Press space to move,'} Enter to open.`}
        onClick={() => onOpen(task.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onOpen(task.id);
          else if (!disabled) listeners?.onKeyDown?.(e);
        }}
      >
        <TaskCardBody task={task} />
      </button>
    </li>
  );
});
