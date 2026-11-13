import { Controller, type UseFormReturn } from 'react-hook-form';
import { ColorSwatches } from '@/components/ColorSwatches';
import { FormField } from '@/components/FormField';
import { UserPicker } from '@/components/UserPicker';
import { Input, Textarea } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAllUsers } from '@/features/users/hooks';
import { useCurrentUser } from '@/features/auth/hooks';
import { enumLabel } from '@/lib/formatters';
import { PRIORITIES, PROJECT_STATUSES } from '@/types/api';
import { PROJECT_COLORS, suggestKey, type ProjectForm } from '../schemas';

interface Props {
  form: UseFormReturn<ProjectForm>;
  mode: 'create' | 'edit';
}

export function ProjectFormFields({ form, mode }: Props) {
  const { errors } = form.formState;
  const me = useCurrentUser();
  const users = useAllUsers();
  const { onChange: onNameChange, ...nameField } = form.register('name');

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label="Name" error={errors.name} className="sm:col-span-2">
        <Input
          autoFocus
          {...nameField}
          onChange={(e) => {
            void onNameChange(e);
            // keep suggesting a key until the user edits it themselves
            if (mode === 'create' && !form.getFieldState('key').isDirty) {
              form.setValue('key', suggestKey(e.target.value));
            }
          }}
        />
      </FormField>
      <FormField
        label="Key"
        error={errors.key}
        hint={mode === 'edit' ? 'Keys cannot change' : 'Prefix for task keys, e.g. WEB-42'}
      >
        <Input className="uppercase" disabled={mode === 'edit'} {...form.register('key')} />
      </FormField>
      <Controller
        control={form.control}
        name="priority"
        render={({ field }) => (
          <FormField label="Priority" error={errors.priority}>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p}>
                    {enumLabel(p)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        )}
      />
      <FormField label="Description" error={errors.description} className="sm:col-span-2">
        <Textarea rows={3} {...form.register('description')} />
      </FormField>
      <Controller
        control={form.control}
        name="status"
        render={({ field }) => (
          <FormField label="Status" error={errors.status}>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {enumLabel(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        )}
      />
      <Controller
        control={form.control}
        name="color"
        render={({ field }) => (
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-sm font-medium">Colour</legend>
            <ColorSwatches
              label="Project colour"
              value={field.value}
              onChange={field.onChange}
              colors={PROJECT_COLORS}
            />
          </fieldset>
        )}
      />
      <FormField label="Start date" error={errors.startDate}>
        <Input type="date" {...form.register('startDate')} />
      </FormField>
      <FormField label="Due date" error={errors.dueDate}>
        <Input type="date" {...form.register('dueDate')} />
      </FormField>
      <FormField label="Budget" error={errors.budget}>
        <Input inputMode="decimal" placeholder="Optional" {...form.register('budget')} />
      </FormField>
      <FormField label="Currency" error={errors.currency}>
        <Input className="uppercase" maxLength={3} {...form.register('currency')} />
      </FormField>
      {mode === 'create' && (
        <Controller
          control={form.control}
          name="memberIds"
          render={({ field }) => (
            <FormField
              label="Members"
              error={errors.memberIds}
              hint="Added as contributors; you are the owner"
              className="sm:col-span-2"
            >
              <UserPicker
                users={(users.data ?? []).filter((u) => u.id !== me?.id)}
                value={field.value}
                onChange={field.onChange}
              />
            </FormField>
          )}
        />
      )}
    </div>
  );
}
