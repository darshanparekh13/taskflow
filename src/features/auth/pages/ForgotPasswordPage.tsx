import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { API_MODE } from '@/lib/apiClient';
import { errorMessage } from '@/lib/queryClient';
import { AuthLayout } from '../components/AuthLayout';
import { useForgotPassword } from '../hooks';
import { forgotSchema, type ForgotForm } from '../schemas';

export function Component() {
  const forgot = useForgotPassword();
  const form = useForm<ForgotForm>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });
  const backToLogin = (
    <Link to="/login" className="font-medium text-primary hover:underline">
      Back to sign in
    </Link>
  );

  if (forgot.isSuccess) {
    return (
      <AuthLayout title="Check your inbox" footer={backToLogin}>
        <div className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
          <MailCheck className="size-8 text-primary" aria-hidden />
          <p>
            If an account exists for{' '}
            <strong className="text-foreground">{form.getValues('email')}</strong>, we sent a link
            to reset the password.
          </p>
          {API_MODE === 'mock' && (
            <p>Mock mode: the “email” is shown as a notification with the reset link.</p>
          )}
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset your password"
      description="We will email you a reset link."
      footer={backToLogin}
    >
      <form onSubmit={form.handleSubmit((v) => forgot.mutate(v))} className="grid gap-4" noValidate>
        {forgot.isError && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(forgot.error)}
          </p>
        )}
        <FormField label="Email" error={form.formState.errors.email}>
          <Input type="email" autoComplete="email" autoFocus {...form.register('email')} />
        </FormField>
        <Button type="submit" disabled={forgot.isPending}>
          {forgot.isPending ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>
    </AuthLayout>
  );
}
