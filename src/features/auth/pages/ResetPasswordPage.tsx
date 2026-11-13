import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/queryClient';
import { AuthLayout } from '../components/AuthLayout';
import { useResetPassword } from '../hooks';
import { resetSchema, type ResetForm } from '../schemas';

export function Component() {
  const navigate = useNavigate();
  const token = useSearchParams()[0].get('token');
  const reset = useResetPassword();
  const form = useForm<ResetForm>({
    resolver: zodResolver(resetSchema),
    defaultValues: { newPassword: '', confirm: '' },
  });
  const { errors } = form.formState;
  const footer = (
    <Link to="/forgot-password" className="font-medium text-primary hover:underline">
      Request a new link
    </Link>
  );

  if (!token) {
    return (
      <AuthLayout title="Invalid reset link" footer={footer}>
        <p className="text-sm text-muted-foreground">
          This link is missing its token. Request a new one.
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password" footer={footer}>
      <form
        onSubmit={form.handleSubmit(({ newPassword }) =>
          reset.mutate(
            { token, newPassword },
            { onSuccess: () => navigate('/login', { replace: true }) },
          ),
        )}
        className="grid gap-4"
        noValidate
      >
        {reset.isError && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(reset.error)}
          </p>
        )}
        <FormField
          label="New password"
          error={errors.newPassword}
          hint="8+ characters with a letter and a number"
        >
          <Input
            type="password"
            autoComplete="new-password"
            autoFocus
            {...form.register('newPassword')}
          />
        </FormField>
        <FormField label="Confirm password" error={errors.confirm}>
          <Input type="password" autoComplete="new-password" {...form.register('confirm')} />
        </FormField>
        <Button type="submit" disabled={reset.isPending}>
          {reset.isPending ? 'Saving…' : 'Set new password'}
        </Button>
      </form>
    </AuthLayout>
  );
}
