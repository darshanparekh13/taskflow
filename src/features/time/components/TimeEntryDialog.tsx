import { zodResolver } from '@hookform/resolvers/zod';
import { format, parseISO } from 'date-fns';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useProjects } from '@/features/projects/hooks';
import { useProjectTasks } from '@/features/tasks/hooks';
import { applyServerErrors } from '@/lib/forms';
import type { TimeEntry } from '@/types/api';
import { useTimeEntryMutations } from '../hooks';

const schema = z
  .object({
    projectId: z.string().min(1, 'Pick a project'),
    taskId: z.string().min(1, 'Pick a task'),
    date: z.string().min(1, 'Pick a date'),
    start: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM'),
    hours: z.coerce.number().int().min(0).max(24),
    minutes: z.coerce.number().int().min(0).max(59),
    description: z.string().max(500),
    isBillable: z.boolean(),
  })
  .refine((v) => v.hours * 60 + v.minutes >= 1, { path: ['minutes'], message: 'At least 1 minute' })
  .refine((v) => v.hours * 60 + v.minutes <= 24 * 60, {
    path: ['hours'],
    message: 'At most 24 hours',
  });
type Form = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit an existing entry. */
  entry?: TimeEntry | null;
  /** Fixed task (task Time tab); otherwise the user picks project + task. */
  task?: { id: string; projectId: string } | null;
  defaultDate?: string;
}

function defaults(entry: Props['entry'], task: Props['task'], defaultDate?: string): Form {
  if (entry) {
    const d = parseISO(entry.startedAt);
    return {
      projectId: entry.projectId,
      taskId: entry.taskId,
      date: format(d, 'yyyy-MM-dd'),
      start: format(d, 'HH:mm'),
      hours: Math.floor(entry.durationMinutes / 60),
      minutes: entry.durationMinutes % 60,
      description: entry.description ?? '',
      isBillable: entry.isBillable,
    };
  }
  return {
    projectId: task?.projectId ?? '',
    taskId: task?.id ?? '',
    date: defaultDate ?? format(new Date(), 'yyyy-MM-dd'),
    start: '09:00',
    hours: 1,
    minutes: 0,
    description: '',
    isBillable: true,
  };
}

function TimeEntryForm({ entry, task, defaultDate, onOpenChange }: Omit<Props, 'open'>) {
  const { create, update } = useTimeEntryMutations();
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: defaults(entry, task, defaultDate),
  });
  const { errors } = form.formState;
  const projectId = form.watch('projectId');
  const projects = useProjects({ pageSize: 100, sort: 'name:asc' });
  const tasks = useProjectTasks(projectId, { pageSize: 100, sort: 'key:asc' });
  const pickTask = !task && !entry;

  const submit = (v: Form) => {
    const startedAt = new Date(`${v.date}T${v.start}`).toISOString();
    const body = {
      startedAt,
      durationMinutes: v.hours * 60 + v.minutes,
      description: v.description.trim() || null,
      isBillable: v.isBillable,
    };
    const done = {
      onSuccess: () => onOpenChange(false),
      onError: (e: unknown) => applyServerErrors(e, form.setError, ['description']),
    };
    if (entry) update.mutate({ id: entry.id, body }, done);
    else create.mutate({ taskId: v.taskId, body }, done);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{entry ? 'Edit time entry' : 'Log time'}</DialogTitle>
      </DialogHeader>
      <form
        id="time-form"
        onSubmit={form.handleSubmit(submit)}
        className="grid gap-4 sm:grid-cols-2"
        noValidate
      >
        {pickTask && (
          <>
            <Controller
              control={form.control}
              name="projectId"
              render={({ field }) => (
                <FormField label="Project" error={errors.projectId}>
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      field.onChange(v);
                      form.setValue('taskId', '');
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a project" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.data?.data.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              )}
            />
            <Controller
              control={form.control}
              name="taskId"
              render={({ field }) => (
                <FormField label="Task" error={errors.taskId}>
                  <Select value={field.value} onValueChange={field.onChange} disabled={!projectId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a task" />
                    </SelectTrigger>
                    <SelectContent>
                      {tasks.data?.data.map((t) => (
                        <SelectItem key={t.id} value={t.id}>{`${t.key} ${t.title}`}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              )}
            />
          </>
        )}
        <FormField label="Date" error={errors.date}>
          <Input type="date" {...form.register('date')} />
        </FormField>
        <FormField label="Start time" error={errors.start}>
          <Input type="time" {...form.register('start')} />
        </FormField>
        <FormField label="Hours" error={errors.hours}>
          <Input type="number" min={0} max={24} {...form.register('hours')} />
        </FormField>
        <FormField label="Minutes" error={errors.minutes}>
          <Input type="number" min={0} max={59} step={5} {...form.register('minutes')} />
        </FormField>
        <FormField label="Description" error={errors.description} className="sm:col-span-2">
          <Input placeholder="What did you work on?" {...form.register('description')} />
        </FormField>
        <Controller
          control={form.control}
          name="isBillable"
          render={({ field }) => (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <Switch checked={field.value} onCheckedChange={field.onChange} /> Billable
            </label>
          )}
        />
      </form>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" form="time-form" disabled={create.isPending || update.isPending}>
          {entry ? 'Save' : 'Log time'}
        </Button>
      </DialogFooter>
    </>
  );
}

export function TimeEntryDialog({ open, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-xl">
        <TimeEntryForm {...props} />
      </DialogContent>
    </Dialog>
  );
}
