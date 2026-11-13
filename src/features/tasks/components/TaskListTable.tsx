import { ListTodo } from 'lucide-react';
import { DataTable, type Column } from '@/components/DataTable';
import { EmptyState } from '@/components/PageHeader';
import { AvatarStack } from '@/components/UserAvatar';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { enumLabel } from '@/lib/formatters';
import { PRIORITIES, type Priority, type Stage, type Task } from '@/types/api';
import { useUpdateTask } from '../hooks';
import { DueDate, LabelChip, TypeIcon } from './TaskBits';

function InlineSelect({
  task,
  field,
  value,
  options,
  disabled,
}: {
  task: Task;
  field: 'stageId' | 'priority';
  value: string;
  options: [string, string][];
  disabled: boolean;
}) {
  const update = useUpdateTask(task);
  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(v) =>
        update.mutate(field === 'stageId' ? { stageId: v } : { priority: v as Priority })
      }
    >
      <SelectTrigger
        className="h-8 w-36 border-transparent shadow-none hover:border-input"
        aria-label={`${field === 'stageId' ? 'Stage' : 'Priority'} of ${task.key}`}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => (
          <SelectItem key={v} value={v}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface Props {
  rows?: Task[];
  stages: Stage[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  sort: string;
  onSortChange: (s: string) => void;
  editable: boolean;
  selected: Set<string>;
  onSelect: (ids: string[], on: boolean) => void;
  onOpen: (id: string) => void;
}

export function TaskListTable({
  rows,
  stages,
  editable,
  selected,
  onSelect,
  onOpen,
  ...table
}: Props) {
  const ids = rows?.map((t) => t.id) ?? [];
  const all = ids.length > 0 && ids.every((id) => selected.has(id));
  const columns: Column<Task>[] = [
    ...(editable
      ? [
          {
            key: 'select',
            className: 'w-10',
            header: (
              <Checkbox
                aria-label="Select all tasks on this page"
                checked={all ? true : ids.some((id) => selected.has(id)) ? 'indeterminate' : false}
                onCheckedChange={(v) => onSelect(ids, v === true)}
              />
            ),
            cell: (t: Task) => (
              <Checkbox
                aria-label={`Select ${t.key}`}
                checked={selected.has(t.id)}
                onCheckedChange={(v) => onSelect([t.id], v === true)}
              />
            ),
          },
        ]
      : []),
    {
      key: 'key',
      header: 'Key',
      sortField: 'key',
      className: 'w-24',
      cell: (t) => (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
          <TypeIcon type={t.type} />
          {t.key}
        </span>
      ),
    },
    {
      key: 'title',
      header: 'Title',
      sortField: 'title',
      cell: (t) => (
        <div className="min-w-48">
          <button
            type="button"
            className="text-left font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => onOpen(t.id)}
          >
            {t.title}
          </button>
          {t.labels.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {t.labels.map((l) => (
                <LabelChip key={l.id} label={l} />
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'stage',
      header: 'Stage',
      sortField: 'stage',
      cell: (t) => (
        <InlineSelect
          task={t}
          field="stageId"
          value={t.stageId}
          disabled={!editable}
          options={stages.map((s) => [s.id, s.name])}
        />
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortField: 'priority',
      className: 'hidden md:table-cell',
      cell: (t) => (
        <InlineSelect
          task={t}
          field="priority"
          value={t.priority}
          disabled={!editable}
          options={PRIORITIES.map((p) => [p, enumLabel(p)])}
        />
      ),
    },
    {
      key: 'assignees',
      header: 'Assignees',
      className: 'hidden lg:table-cell',
      cell: (t) =>
        t.assignees.length ? (
          <AvatarStack users={t.assignees} max={3} />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: 'due',
      header: 'Due',
      sortField: 'dueDate',
      className: 'hidden sm:table-cell',
      cell: (t) => <DueDate task={t} />,
    },
  ];
  return (
    <DataTable
      caption="Tasks"
      columns={columns}
      rows={rows}
      rowKey={(t) => t.id}
      empty={
        <EmptyState
          icon={ListTodo}
          title="No tasks match"
          description="Change the filters or add a task."
        />
      }
      {...table}
    />
  );
}
