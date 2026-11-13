import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ColorSwatches } from '@/components/ColorSwatches';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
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
import { enumLabel } from '@/lib/formatters';
import { applyServerErrors } from '@/lib/forms';
import { STAGE_CATEGORIES, type Stage } from '@/types/api';
import { useCreateStage, useUpdateStage } from '../hooks';

const stageSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
  color: z.string(),
  category: z.enum(STAGE_CATEGORIES),
  wipLimit: z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) >= 1), 'Whole number, 1 or more'),
});
type StageForm = z.infer<typeof stageSchema>;

const empty: StageForm = { name: '', color: '#64748b', category: 'TODO', wipLimit: '' };

interface Props {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stage?: Stage | null;
}

export function StageFormDialog({ projectId, open, onOpenChange, stage }: Props) {
  const create = useCreateStage(projectId);
  const update = useUpdateStage(projectId);
  const form = useForm<StageForm>({ resolver: zodResolver(stageSchema), defaultValues: empty });
  const { errors } = form.formState;
  const { reset } = form;
  useEffect(() => {
    if (open)
      reset(
        stage
          ? {
              name: stage.name,
              color: stage.color,
              category: stage.category,
              wipLimit: stage.wipLimit?.toString() ?? '',
            }
          : empty,
      );
  }, [open, stage, reset]);

  const submit = (v: StageForm) => {
    const body = { ...v, wipLimit: v.wipLimit ? Number(v.wipLimit) : null };
    const done = {
      onSuccess: () => onOpenChange(false),
      onError: (e: unknown) => applyServerErrors(e, form.setError, ['name', 'wipLimit']),
    };
    if (stage) update.mutate({ id: stage.id, body }, done);
    else create.mutate(body, done);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{stage ? 'Edit stage' : 'Add stage'}</DialogTitle>
        </DialogHeader>
        <form
          id="stage-form"
          onSubmit={form.handleSubmit(submit)}
          className="grid gap-4"
          noValidate
        >
          <FormField label="Name" error={errors.name}>
            <Input autoFocus {...form.register('name')} />
          </FormField>
          <Controller
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormField
                label="Category"
                error={errors.category}
                hint="Used for reports; Done sets the completion date"
              >
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STAGE_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {enumLabel(c)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            )}
          />
          <FormField
            label="WIP limit"
            error={errors.wipLimit}
            hint="Advisory: the board warns when exceeded"
          >
            <Input inputMode="numeric" placeholder="No limit" {...form.register('wipLimit')} />
          </FormField>
          <Controller
            control={form.control}
            name="color"
            render={({ field }) => (
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Colour</legend>
                <ColorSwatches label="Stage colour" value={field.value} onChange={field.onChange} />
              </fieldset>
            )}
          />
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="stage-form" disabled={create.isPending || update.isPending}>
            {stage ? 'Save stage' : 'Add stage'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
