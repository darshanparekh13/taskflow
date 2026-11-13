import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { toast } from 'sonner';
import { isApiError } from './apiClient';
import { errorMessage } from './queryClient';

/**
 * Maps a VALIDATION_ERROR/CONFLICT `details` array onto form fields; anything else becomes a
 * toast. Use as the `onError` of a mutation that has `meta.silent`.
 */
export function applyServerErrors<T extends FieldValues>(
  e: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
) {
  const details = isApiError(e) ? e.details : [];
  const mapped = details.filter((d) => (fields as readonly string[]).includes(d.field));
  for (const d of mapped) setError(d.field as Path<T>, { message: d.message });
  if (!mapped.length) toast.error(errorMessage(e));
}
