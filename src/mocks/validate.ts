import type { z } from 'zod';
import { fail } from './http';

/** Trust boundary: request bodies are validated like a real backend would (422 + field details). */
export function parseBody<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const res = schema.safeParse(body ?? {});
  if (res.success) return res.data;
  return fail(
    'VALIDATION_ERROR',
    'Request validation failed',
    res.error.issues.map((i) => ({ field: i.path.join('.') || 'body', message: i.message })),
  );
}
