import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useChangePassword } from '@/features/auth/hooks';
import { changePasswordSchema, type ChangePasswordForm as Values } from '@/features/auth/schemas';
import { applyServerErrors } from '@/lib/forms';

const empty: Values = { currentPassword: '', newPassword: '', confirm: '' };

export function ChangePasswordForm() {
  const change = useChangePassword();
  const form = useForm<Values>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: empty,
  });
  const { errors } = form.formState;

  const submit = ({ currentPassword, newPassword }: Values) =>
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => form.reset(empty),
        onError: (e) => applyServerErrors(e, form.setError, ['currentPassword', 'newPassword']),
      },
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>Use at least 8 characters with a letter and a number.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(submit)} className="grid max-w-sm gap-4" noValidate>
          <FormField label="Current password" error={errors.currentPassword}>
            <Input
              type="password"
              autoComplete="current-password"
              {...form.register('currentPassword')}
            />
          </FormField>
          <FormField label="New password" error={errors.newPassword}>
            <Input type="password" autoComplete="new-password" {...form.register('newPassword')} />
          </FormField>
          <FormField label="Confirm new password" error={errors.confirm}>
            <Input type="password" autoComplete="new-password" {...form.register('confirm')} />
          </FormField>
          <div>
            <Button type="submit" disabled={change.isPending}>
              {change.isPending ? 'Updating…' : 'Change password'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
