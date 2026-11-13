import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { applyServerErrors } from '@/lib/forms';
import { AuthLayout } from '../components/AuthLayout';
import { useRegister } from '../hooks';
import { registerSchema, type RegisterForm } from '../schemas';

export function Component() {
  const register = useRegister();
  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirm: '' },
  });
  const { errors } = form.formState;

  const submit = ({ confirm: _c, ...body }: RegisterForm) =>
    register.mutate(body, {
      onError: (e) => applyServerErrors(e, form.setError, ['name', 'email', 'password']),
    });

  return (
    <AuthLayout
      title="Create your account"
      description="Start organising your team's work in minutes."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={form.handleSubmit(submit)} className="grid gap-4" noValidate>
        <FormField label="Full name" error={errors.name}>
          <Input autoComplete="name" autoFocus {...form.register('name')} />
        </FormField>
        <FormField label="Work email" error={errors.email}>
          <Input type="email" autoComplete="email" {...form.register('email')} />
        </FormField>
        <FormField
          label="Password"
          error={errors.password}
          hint="8+ characters with a letter and a number"
        >
          <Input type="password" autoComplete="new-password" {...form.register('password')} />
        </FormField>
        <FormField label="Confirm password" error={errors.confirm}>
          <Input type="password" autoComplete="new-password" {...form.register('confirm')} />
        </FormField>
        <Button type="submit" disabled={register.isPending}>
          {register.isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  );
}
