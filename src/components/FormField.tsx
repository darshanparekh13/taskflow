import { cloneElement, isValidElement, useId, type ReactElement } from 'react';
import type { FieldError } from 'react-hook-form';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface FormFieldProps {
  label: string;
  error?: FieldError | { message?: string };
  hint?: string;
  className?: string;
  /** A single input-like element; receives id + aria wiring. */
  children: ReactElement<Record<string, unknown>>;
}

export function FormField({ label, error, hint, className, children }: FormFieldProps) {
  const id = useId();
  const msgId = `${id}-msg`;
  const message = error?.message;
  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {isValidElement(children) &&
        cloneElement(children, {
          id,
          'aria-invalid': message ? true : undefined,
          'aria-describedby': message || hint ? msgId : undefined,
        })}
      {(message || hint) && (
        <p
          id={msgId}
          className={cn('text-xs', message ? 'text-destructive' : 'text-muted-foreground')}
        >
          {message ?? hint}
        </p>
      )}
    </div>
  );
}
