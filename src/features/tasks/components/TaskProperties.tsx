import type { ReactNode } from 'react';
import { OptionPicker } from '@/components/OptionPicker';
import { UserPicker } from '@/components/UserPicker';
import { UserAvatar } from '@/components/UserAvatar';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useProjectMembers } from '@/features/members/hooks';
import { useLabels, useStages } from '@/features/stages/hooks';
import { enumLabel, formatDate } from '@/lib/formatters';
import { PRIORITIES, TASK_TYPES, type Task, type UpdateTaskBody } from '@/types/api';
import { useAssignee, useProjectTasks, useUpdateTask } from '../hooks';
import { LabelChip } from './TaskBits';

function Row({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-2 py-1.5 text-sm">
      <label htmlFor={htmlFor} className="text-muted-foreground">
        {label}
      </label>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Commits on blur/Enter so typing does not fire one request per keystroke. */
function NumberField({
  id,
  value,
  onCommit,
  disabled,
  step,
}: {
  id: string;
  value: number | null;
  onCommit: (v: number | null) => void;
  disabled: boolean;
  step?: string;
}) {
  return (
    <Input
      id={id}
      key={value ?? 'empty'}
      type="number"
      min={0}
      step={step}
      defaultValue={value ?? ''}
      disabled={disabled}
      className="h-8"
      onBlur={(e) => {
        const v = e.target.value === '' ? null : Number(e.target.value);
        if (v !== value && (v === null || (Number.isFinite(v) && v >= 0))) onCommit(v);
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

export function TaskProperties({ task, editable }: { task: Task; editable: boolean }) {
  const stages = useStages(task.projectId);
  const labels = useLabels(task.projectId);
  const members = useProjectMembers(task.projectId);
  const siblings = useProjectTasks(task.projectId, { pageSize: 100, sort: 'key:asc' });
  const update = useUpdateTask(task);
  const assignee = useAssignee(task);
  const save = (body: UpdateTaskBody) => update.mutate(body);
  const ro = !editable;
  const people = (members.data ?? []).filter((m) => m.role !== 'VIEWER').map((m) => m.user);
  const assigneeIds = task.assignees.map((a) => a.id);

  const select = (
    id: string,
    value: string,
    options: [string, string][],
    onChange: (v: string) => void,
  ) => (
    <Select value={value} onValueChange={onChange} disabled={ro}>
      <SelectTrigger id={id} className="h-8">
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

  return (
    <div className="divide-y">
      <Row label="Stage" htmlFor="tp-stage">
        {select(
          'tp-stage',
          task.stageId,
          (stages.data ?? []).map((s) => [s.id, s.name]),
          (stageId) => save({ stageId }),
        )}
      </Row>
      <Row label="Priority" htmlFor="tp-priority">
        {select(
          'tp-priority',
          task.priority,
          PRIORITIES.map((p) => [p, enumLabel(p)]),
          (v) => save({ priority: v as Task['priority'] }),
        )}
      </Row>
      <Row label="Type" htmlFor="tp-type">
        {select(
          'tp-type',
          task.type,
          TASK_TYPES.map((t) => [t, enumLabel(t)]),
          (v) => save({ type: v as Task['type'] }),
        )}
      </Row>
      <Row label="Assignees" htmlFor="tp-assignees">
        <UserPicker
          id="tp-assignees"
          users={people}
          value={assigneeIds}
          disabled={ro}
          placeholder="Unassigned"
          onChange={(next) => {
            next
              .filter((id) => !assigneeIds.includes(id))
              .forEach((userId) => assignee.mutate({ userId, on: true }));
            assigneeIds
              .filter((id) => !next.includes(id))
              .forEach((userId) => assignee.mutate({ userId, on: false }));
          }}
        />
      </Row>
      <Row label="Labels" htmlFor="tp-labels">
        <OptionPicker
          id="tp-labels"
          placeholder="No labels"
          disabled={ro}
          options={(labels.data ?? []).map((l) => ({
            value: l.id,
            label: l.name,
            render: <LabelChip label={l} />,
          }))}
          value={task.labels.map((l) => l.id)}
          onChange={(labelIds) => save({ labelIds })}
        />
      </Row>
      <Row label="Start date" htmlFor="tp-start">
        <Input
          id="tp-start"
          type="date"
          className="h-8"
          disabled={ro}
          value={task.startDate ?? ''}
          onChange={(e) => save({ startDate: e.target.value || null })}
        />
      </Row>
      <Row label="Due date" htmlFor="tp-due">
        <Input
          id="tp-due"
          type="date"
          className="h-8"
          disabled={ro}
          value={task.dueDate ?? ''}
          onChange={(e) => save({ dueDate: e.target.value || null })}
        />
      </Row>
      <Row label="Estimate (h)" htmlFor="tp-estimate">
        <NumberField
          id="tp-estimate"
          step="0.25"
          disabled={ro}
          value={task.estimateMinutes === null ? null : task.estimateMinutes / 60}
          onCommit={(h) => save({ estimateMinutes: h === null ? null : Math.round(h * 60) })}
        />
      </Row>
      <Row label="Story points" htmlFor="tp-points">
        <NumberField
          id="tp-points"
          disabled={ro}
          value={task.storyPoints}
          onCommit={(storyPoints) =>
            save({ storyPoints: storyPoints === null ? null : Math.round(storyPoints) })
          }
        />
      </Row>
      <Row label="Depends on" htmlFor="tp-deps">
        <OptionPicker
          id="tp-deps"
          placeholder="None"
          disabled={ro}
          searchPlaceholder="Search tasks…"
          options={(siblings.data?.data ?? [])
            .filter((t) => t.id !== task.id)
            .map((t) => ({
              value: t.id,
              label: `${t.key} ${t.title}`,
              render: <span className="text-xs">{t.key}</span>,
            }))}
          value={task.dependsOnTaskIds}
          onChange={(dependsOnTaskIds) => save({ dependsOnTaskIds })}
        />
      </Row>
      <Row label="Reporter">
        <span className="flex items-center gap-2">
          <UserAvatar user={task.reporter} size="xs" decorative /> {task.reporter.name}
        </span>
      </Row>
      <Row label="Created">{formatDate(task.createdAt, 'MMM d, yyyy HH:mm')}</Row>
      {task.completedAt && (
        <Row label="Completed">{formatDate(task.completedAt, 'MMM d, yyyy HH:mm')}</Row>
      )}
    </div>
  );
}
