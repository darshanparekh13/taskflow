import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { SYSTEM_ROLES, type User } from '@/types/api';
import { useCreateUser, useUpdateUser } from '../hooks';
import { userFormSchema, type UserForm } from '../schemas';

interface UserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit mode when set. */
  user?: User | null;
}

const empty: UserForm = { name: '', email: '', role: 'MEMBER', jobTitle: '' };

export function UserFormDialog({ open, onOpenChange, user }: UserFormDialogProps) {
  const create = useCreateUser();
  const update = useUpdateUser();
  const form = useForm<UserForm>({ resolver: zodResolver(userFormSchema), defaultValues: empty });
  const { errors } = form.formState;

  // Depend on `reset` (stable), not `form`: RHF returns a new `form` object whenever formState
  // changes, which re-ran this effect on the first keystroke and wiped the input.
  const { reset } = form;
  useEffect(() => {
    if (open)
      reset(
        user
          ? { name: user.name, email: user.email, role: user.role, jobTitle: user.jobTitle ?? '' }
          : empty,
      );
  }, [open, user, reset]);

  const onError = (e: unknown) =>
    applyServerErrors(e, form.setError, ['name', 'email', 'role', 'jobTitle']);
  const submit = (v: UserForm) => {
    const jobTitle = v.jobTitle || null;
    const done = { onSuccess: () => onOpenChange(false), onError };
    if (user) update.mutate({ id: user.id, body: { name: v.name, role: v.role, jobTitle } }, done);
    else create.mutate({ ...v, jobTitle }, done);
  };
  const pending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{user ? 'Edit user' : 'Add user'}</DialogTitle>
          <DialogDescription>
            {user
              ? 'Change name, title or system role.'
              : 'New users can sign in with the demo password.'}
          </DialogDescription>
        </DialogHeader>
        <form id="user-form" onSubmit={form.handleSubmit(submit)} className="grid gap-4" noValidate>
          <FormField label="Name" error={errors.name}>
            <Input autoFocus {...form.register('name')} />
          </FormField>
          <FormField
            label="Email"
            error={errors.email}
            hint={user ? 'Email cannot be changed' : undefined}
          >
            <Input type="email" disabled={!!user} {...form.register('email')} />
          </FormField>
          <FormField label="Job title" error={errors.jobTitle}>
            <Input {...form.register('jobTitle')} />
          </FormField>
          <Controller
            control={form.control}
            name="role"
            render={({ field }) => (
              <FormField label="System role" error={errors.role}>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SYSTEM_ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {enumLabel(r)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            )}
          />
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" disabled={pending}>
            {pending ? 'Saving…' : user ? 'Save changes' : 'Add user'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
