import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/misc';
import { API_MODE } from '@/lib/apiClient';
import { errorMessage } from '@/lib/queryClient';
import { AuthLayout } from '../components/AuthLayout';
import { useLogin } from '../hooks';
import { loginSchema, type LoginForm } from '../schemas';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@taskflow.test' },
  { role: 'Manager', email: 'manager@taskflow.test' },
  { role: 'Member', email: 'member@taskflow.test' },
  { role: 'Guest', email: 'guest@taskflow.test' },
];
const DEMO_PASSWORD = 'Password123!';

export function Component() {
  const login = useLogin();
  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  // RequireGuest redirects once the session exists
  const submit = (values: LoginForm) => login.mutate(values);

  return (
    <AuthLayout
      title="Sign in"
      description="Welcome back. Sign in to your workspace."
      footer={
        <>
          No account?{' '}
          <Link to="/register" className="font-medium text-primary hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={form.handleSubmit(submit)} className="grid gap-4" noValidate>
        {login.isError && (
          <p
            role="alert"
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {errorMessage(login.error)}
          </p>
        )}
        <FormField label="Email" error={form.formState.errors.email}>
          <Input type="email" autoComplete="email" autoFocus {...form.register('email')} />
        </FormField>
        <FormField label="Password" error={form.formState.errors.password}>
          <Input type="password" autoComplete="current-password" {...form.register('password')} />
        </FormField>
        <div className="-mt-2 text-right">
          <Link
            to="/forgot-password"
            className="text-xs text-muted-foreground hover:text-foreground hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Button type="submit" disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      {API_MODE === 'mock' && (
        <div className="mt-6">
          <div className="mb-3 flex items-center gap-3 text-xs text-muted-foreground">
            <Separator className="flex-1" /> Demo accounts <Separator className="flex-1" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((a) => (
              <Button
                key={a.email}
                variant="outline"
                size="sm"
                disabled={login.isPending}
                onClick={() => submit({ email: a.email, password: DEMO_PASSWORD })}
              >
                {a.role}
              </Button>
            ))}
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Password: {DEMO_PASSWORD}
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
