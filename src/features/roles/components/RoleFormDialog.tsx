import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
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
import { applyServerErrors } from '@/lib/forms';
import type { Role } from '@/types/api';
import { useCreateRole } from '../hooks';

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
  description: z.string().trim().max(160),
});
type RoleForm = z.infer<typeof schema>;

interface RoleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (role: Role) => void;
}

export function RoleFormDialog({ open, onOpenChange, onCreated }: RoleFormDialogProps) {
  const create = useCreateRole();
  const form = useForm<RoleForm>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', description: '' },
  });

  // `reset` is stable; `form` is not (new object on every formState change).
  const { reset } = form;
  useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  const submit = (v: RoleForm) =>
    create.mutate(
      { ...v, permissions: [] },
      {
        onSuccess: (role) => {
          onCreated(role);
          onOpenChange(false);
        },
        onError: (e) => applyServerErrors(e, form.setError, ['name', 'description']),
      },
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New role</DialogTitle>
        </DialogHeader>
        <form id="role-form" onSubmit={form.handleSubmit(submit)} className="grid gap-4" noValidate>
          <FormField label="Name" error={form.formState.errors.name}>
            <Input autoFocus {...form.register('name')} />
          </FormField>
          <FormField label="Description" error={form.formState.errors.description}>
            <Input {...form.register('description')} />
          </FormField>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="role-form" disabled={create.isPending}>
            Create role
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
