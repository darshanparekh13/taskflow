import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { FormField } from '@/components/FormField';
import { OptionPicker } from '@/components/OptionPicker';
import { RichTextEditor } from '@/components/RichTextEditor';
import { UserPicker } from '@/components/UserPicker';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/misc';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useProjectMembers } from '@/features/members/hooks';
import { useLabels, useStages } from '@/features/stages/hooks';
import { enumLabel } from '@/lib/formatters';
import { applyServerErrors } from '@/lib/forms';
import { PRIORITIES, TASK_TYPES } from '@/types/api';
import { useCreateTask } from '../hooks';
import { emptyTaskForm, taskFormSchema, toTaskBody, type TaskForm } from '../schemas';
import { LabelChip } from './TaskBits';

interface Props {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pre-selected stage (e.g. the column it was opened from). */
  stageId?: string;
  onCreated?: (taskId: string) => void;
}

function EnumSelect<T extends string>({
  value,
  onChange,
  options,
  id,
}: {
  value: T;
  onChange: (v: T) => void;
  options: readonly T[];
  id?: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {enumLabel(o)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function TaskFormBody({ projectId, onOpenChange, stageId, onCreated }: Omit<Props, 'open'>) {
  const stages = useStages(projectId);
  const labels = useLabels(projectId);
  const members = useProjectMembers(projectId);
  const create = useCreateTask(projectId);
  const firstStage = stageId ?? stages.data?.[0]?.id ?? '';
  const form = useForm<TaskForm>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: emptyTaskForm(firstStage),
  });
  const { errors } = form.formState;

  const submit = (v: TaskForm) =>
    create.mutate(toTaskBody(v), {
      onSuccess: (t) => {
        onOpenChange(false);
        onCreated?.(t.id);
      },
      onError: (e) =>
        applyServerErrors(e, form.setError, [
          'title',
          'stageId',
          'dueDate',
          'assigneeIds',
          'labelIds',
        ]),
    });

  const people = (members.data ?? []).filter((m) => m.role !== 'VIEWER').map((m) => m.user);

  return (
    <>
      <DialogHeader>
        <DialogTitle>New task</DialogTitle>
      </DialogHeader>
      <form
        id="task-form"
        onSubmit={form.handleSubmit(submit)}
        className="grid gap-4 sm:grid-cols-2"
        noValidate
      >
        <FormField label="Title" error={errors.title} className="sm:col-span-2">
          <Input autoFocus {...form.register('title')} />
        </FormField>
        <Controller
          control={form.control}
          name="stageId"
          render={({ field }) => (
            <FormField label="Stage" error={errors.stageId}>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Pick a stage" />
                </SelectTrigger>
                <SelectContent>
                  {stages.data?.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          )}
        />
        <div className="grid grid-cols-2 gap-4">
          <Controller
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormField label="Type">
                <EnumSelect value={field.value} onChange={field.onChange} options={TASK_TYPES} />
              </FormField>
            )}
          />
          <Controller
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormField label="Priority">
                <EnumSelect value={field.value} onChange={field.onChange} options={PRIORITIES} />
              </FormField>
            )}
          />
        </div>
        <Controller
          control={form.control}
          name="assigneeIds"
          render={({ field }) => (
            <FormField label="Assignees" error={errors.assigneeIds}>
              <UserPicker
                users={people}
                value={field.value}
                onChange={field.onChange}
                placeholder="Unassigned"
              />
            </FormField>
          )}
        />
        <Controller
          control={form.control}
          name="labelIds"
          render={({ field }) => (
            <FormField label="Labels" error={errors.labelIds}>
              <OptionPicker
                placeholder="No labels"
                options={(labels.data ?? []).map((l) => ({
                  value: l.id,
                  label: l.name,
                  render: <LabelChip label={l} />,
                }))}
                value={field.value}
                onChange={field.onChange}
              />
            </FormField>
          )}
        />
        <FormField label="Start date" error={errors.startDate}>
          <Input type="date" {...form.register('startDate')} />
        </FormField>
        <FormField label="Due date" error={errors.dueDate}>
          <Input type="date" {...form.register('dueDate')} />
        </FormField>
        <FormField label="Estimate (hours)" error={errors.estimateHours}>
          <Input inputMode="decimal" {...form.register('estimateHours')} />
        </FormField>
        <FormField label="Story points" error={errors.storyPoints}>
          <Input inputMode="numeric" {...form.register('storyPoints')} />
        </FormField>
        <Controller
          control={form.control}
          name="description"
          render={({ field }) => (
            <div className="grid gap-1.5 sm:col-span-2">
              <span className="text-sm font-medium">Description</span>
              <RichTextEditor
                label="Description"
                value={field.value}
                onChange={field.onChange}
                rows={4}
              />
            </div>
          )}
        />
      </form>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" form="task-form" disabled={create.isPending}>
          {create.isPending ? 'Creating…' : 'Create task'}
        </Button>
      </DialogFooter>
    </>
  );
}

/** The form lives inside DialogContent, which Radix mounts fresh on every open: defaults are
 * correct from the first render (no reset-in-effect race that could wipe typed input). */
export function TaskFormDialog({ open, ...props }: Props) {
  // mount the form only once stages are known, so the default stage is right from the start
  const stages = useStages(props.projectId);
  return (
    <Dialog open={open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-2xl">
        {stages.data ? (
          <TaskFormBody {...props} />
        ) : (
          <>
            <DialogTitle>New task</DialogTitle>
            <Skeleton className="h-80" />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
