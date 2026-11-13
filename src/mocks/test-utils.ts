import type { HttpMethod } from '@/lib/transport';
import { toSearchParams } from '@/lib/apiClient';
import type { AuthResult } from '@/types/api';
import { resetDb } from './db';
import { handle } from './server';
import { DEMO_PASSWORD } from './seed/users';

export const resetMock = () => resetDb(new Date('2026-11-13T10:00:00Z'));

interface CallOptions {
  body?: unknown;
  query?: object;
  token?: string;
}

interface CallResult<T> {
  status: number;
  body: { data: T; meta?: Record<string, unknown>; error?: { code: string; message: string } };
}

/** Calls the mock server like the apiClient would, returning status + raw envelope. */
export async function call<T = unknown>(
  method: HttpMethod,
  path: string,
  opts: CallOptions = {},
): Promise<CallResult<T>> {
  const res = await handle({
    method,
    path,
    query: toSearchParams(opts.query),
    body: opts.body,
    headers: opts.token ? { Authorization: `Bearer ${opts.token}` } : {},
  });
  return res as CallResult<T>;
}

export async function loginAs(email: string) {
  const res = await call<AuthResult>('POST', '/auth/login', {
    body: { email, password: DEMO_PASSWORD },
  });
  if (res.status !== 200) throw new Error(`login failed for ${email}`);
  return res.body.data;
}
