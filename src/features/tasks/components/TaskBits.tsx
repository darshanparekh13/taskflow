import {
  Bug,
  CalendarDays,
  CheckSquare,
  Flag,
  Layers,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { enumLabel, formatDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { Label, Task, TaskType } from '@/types/api';
import { isOverdue } from '../utils';

const TYPE: Record<TaskType, { icon: LucideIcon; cls: string }> = {
  TASK: { icon: CheckSquare, cls: 'text-sky-500' },
  BUG: { icon: Bug, cls: 'text-red-500' },
  FEATURE: { icon: Sparkles, cls: 'text-emerald-500' },
  EPIC: { icon: Layers, cls: 'text-violet-500' },
  MILESTONE: { icon: Flag, cls: 'text-amber-500' },
};

export function TypeIcon({ type, className }: { type: TaskType; className?: string }) {
  const { icon: Icon, cls } = TYPE[type];
  return (
    <Icon
      className={cn('size-3.5 shrink-0', cls, className)}
      aria-label={enumLabel(type)}
      role="img"
    />
  );
}

export function LabelChip({ label }: { label: Pick<Label, 'name' | 'color'> }) {
  return (
    <span
      className="inline-flex max-w-[8rem] items-center gap-1 truncate rounded px-1.5 py-0.5 text-[11px] font-medium"
      style={{ backgroundColor: `${label.color}22`, color: label.color }}
    >
      <span
        className="size-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: label.color }}
        aria-hidden
      />
      {label.name}
    </span>
  );
}

export function DueDate({
  task,
  className,
}: {
  task: Pick<Task, 'dueDate' | 'completedAt'>;
  className?: string;
}) {
  if (!task.dueDate) return null;
  const overdue = isOverdue(task);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs',
        overdue ? 'font-medium text-destructive' : 'text-muted-foreground',
        className,
      )}
    >
      <CalendarDays className="size-3.5" aria-hidden />
      {formatDate(task.dueDate, 'MMM d')}
      {overdue && <span className="sr-only">(overdue)</span>}
    </span>
  );
}
