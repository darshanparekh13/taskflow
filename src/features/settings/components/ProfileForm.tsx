import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { FormField } from '@/components/FormField';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/misc';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useUpdateMe } from '@/features/auth/hooks';
import { profileSchema, type ProfileForm as Values } from '@/features/auth/schemas';
import { enumLabel } from '@/lib/formatters';
import { applyServerErrors } from '@/lib/forms';
import type { User } from '@/types/api';

const TIMEZONES = Intl.supportedValuesOf('timeZone');

export function ProfileForm({ user }: { user: User }) {
  const update = useUpdateMe();
  const form = useForm<Values>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name,
      jobTitle: user.jobTitle ?? '',
      timezone: user.timezone,
      avatarUrl: user.avatarUrl ?? '',
    },
  });
  const { errors, isDirty } = form.formState;

  const submit = (v: Values) =>
    update.mutate(
      {
        name: v.name,
        jobTitle: v.jobTitle || null,
        timezone: v.timezone,
        avatarUrl: v.avatarUrl || null,
      },
      {
        onSuccess: (u) =>
          form.reset({
            name: u.name,
            jobTitle: u.jobTitle ?? '',
            timezone: u.timezone,
            avatarUrl: u.avatarUrl ?? '',
          }),
        onError: (e) =>
          applyServerErrors(e, form.setError, ['name', 'jobTitle', 'timezone', 'avatarUrl']),
      },
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>How you appear to your teammates.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-6 flex items-center gap-4">
          <UserAvatar user={user} size="lg" decorative />
          <div>
            <p className="font-medium">{user.email}</p>
            <Badge variant="secondary" className="mt-1">
              {enumLabel(user.role)}
            </Badge>
          </div>
        </div>
        <form onSubmit={form.handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
          <FormField label="Name" error={errors.name}>
            <Input autoComplete="name" {...form.register('name')} />
          </FormField>
          <FormField label="Job title" error={errors.jobTitle}>
            <Input {...form.register('jobTitle')} />
          </FormField>
          <Controller
            control={form.control}
            name="timezone"
            render={({ field }) => (
              <FormField label="Timezone" error={errors.timezone}>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIMEZONES.map((tz) => (
                      <SelectItem key={tz} value={tz}>
                        {tz.replace(/_/g, ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            )}
          />
          <FormField
            label="Avatar URL"
            error={errors.avatarUrl}
            hint="Leave empty to use your initials"
          >
            <Input type="url" placeholder="https://…" {...form.register('avatarUrl')} />
          </FormField>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={!isDirty || update.isPending}>
              {update.isPending ? 'Saving…' : 'Save profile'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
