import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { HealthBadge } from '@/components/Badges';
import { FormField } from '@/components/FormField';
import { RichTextEditor } from '@/components/RichTextEditor';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { applyServerErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';
import { HEALTH_STATUSES, type StatusUpdate } from '@/types/api';
import { useCreateStatusUpdate, useEditStatusUpdate } from '../hooks';

const lines = z.string().max(3000);
const schema = z.object({
  health: z.enum(HEALTH_STATUSES),
  title: z.string().trim().min(1, 'Title is required').max(120),
  progress: z.number().int().min(0).max(100),
  summary: z.string().trim().min(1, 'Summary is required').max(10000),
  accomplishments: lines,
  blockers: lines,
  nextSteps: lines,
});
type Form = z.infer<typeof schema>;

/** List fields are edited one item per line. */
const toList = (v: string) =>
  v
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

interface Props {
  projectId: string;
  /** Pre-fill for new updates (current project progress/health). */
  defaults: Pick<Form, 'health' | 'progress'>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  update?: StatusUpdate | null;
}

function UpdateFormBody({ projectId, defaults, onOpenChange, update }: Omit<Props, 'open'>) {
  const create = useCreateStatusUpdate(projectId);
  const edit = useEditStatusUpdate(projectId);
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: update
      ? {
          ...update,
          accomplishments: update.accomplishments.join('\n'),
          blockers: update.blockers.join('\n'),
          nextSteps: update.nextSteps.join('\n'),
        }
      : {
          ...defaults,
          title: `Update – ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
          summary: '',
          accomplishments: '',
          blockers: '',
          nextSteps: '',
        },
  });
  const { errors } = form.formState;

  const submit = (v: Form) => {
    const body = {
      ...v,
      accomplishments: toList(v.accomplishments),
      blockers: toList(v.blockers),
      nextSteps: toList(v.nextSteps),
    };
    const done = {
      onSuccess: () => onOpenChange(false),
      onError: (e: unknown) => applyServerErrors(e, form.setError, ['title', 'summary']),
    };
    if (update) edit.mutate({ id: update.id, body }, done);
    else create.mutate(body, done);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{update ? 'Edit status update' : 'Post a status update'}</DialogTitle>
        <DialogDescription>
          The newest update sets the project’s health for everyone.
        </DialogDescription>
      </DialogHeader>
      <form id="update-form" onSubmit={form.handleSubmit(submit)} className="grid gap-4" noValidate>
        <Controller
          control={form.control}
          name="health"
          render={({ field }) => (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Health</legend>
              <div role="radiogroup" className="grid grid-cols-3 gap-2">
                {HEALTH_STATUSES.map((h) => (
                  <button
                    key={h}
                    type="button"
                    role="radio"
                    aria-checked={field.value === h}
                    onClick={() => field.onChange(h)}
                    className={cn(
                      'flex justify-center rounded-md border p-2 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      field.value === h && 'border-primary bg-primary/5 ring-1 ring-primary',
                    )}
                  >
                    <HealthBadge health={h} />
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        />
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <FormField label="Title" error={errors.title}>
            <Input {...form.register('title')} />
          </FormField>
          <Controller
            control={form.control}
            name="progress"
            render={({ field }) => (
              <FormField label={`Progress: ${field.value ?? 0}%`} error={errors.progress}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={field.value ?? 0}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  className="mt-2 w-full accent-[hsl(var(--primary))]"
                />
              </FormField>
            )}
          />
        </div>
        <Controller
          control={form.control}
          name="summary"
          render={({ field }) => (
            <div className="grid gap-1.5">
              <span className="text-sm font-medium">Summary</span>
              <RichTextEditor
                label="Summary"
                value={field.value ?? ''}
                onChange={field.onChange}
                rows={4}
              />
              {errors.summary && (
                <p className="text-xs text-destructive">{errors.summary.message}</p>
              )}
            </div>
          )}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          {(['accomplishments', 'blockers', 'nextSteps'] as const).map((k) => (
            <FormField
              key={k}
              label={
                k === 'nextSteps' ? 'Next steps' : k === 'blockers' ? 'Blockers' : 'Accomplishments'
              }
              hint="One per line"
            >
              <Textarea rows={4} {...form.register(k)} />
            </FormField>
          ))}
        </div>
      </form>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" form="update-form" disabled={create.isPending || edit.isPending}>
          {update ? 'Save' : 'Post update'}
        </Button>
      </DialogFooter>
    </>
  );
}

/** The form lives inside DialogContent, which Radix mounts fresh on every open: defaults are
 * correct from the first render (no reset-in-effect race that could wipe typed input). */
export function UpdateFormDialog({ open, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-2xl">
        <UpdateFormBody {...props} />
      </DialogContent>
    </Dialog>
  );
}
