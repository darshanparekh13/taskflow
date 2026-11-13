import { created, fail, ok } from '@/mocks/http';
import { router } from '@/mocks/server';
import { useSession } from '@/stores/session';
import type { User } from '@/types/api';
import { api, ApiError, toSearchParams } from './apiClient';

const user = { id: 'u1', name: 'Ada' } as User;

describe('apiClient (mock transport)', () => {
  beforeEach(() => useSession.getState().clear());

  it('unwraps data and keeps pagination meta', async () => {
    router.add('GET /__t/items', ({ query }) =>
      ok([query.get('q')], { page: 1, pageSize: 20, total: 1, totalPages: 1 }),
    );
    const page = await api.getPage<string>('/__t/items', { q: 'hi', status: undefined });
    expect(page).toEqual({
      data: ['hi'],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
  });

  it('sends JSON bodies across the wire as copies', async () => {
    const seen: unknown[] = [];
    router.add('POST /__t/echo', ({ body }) => {
      seen.push(body);
      return created(body);
    });
    const input = { a: 1 };
    const out = await api.post<{ a: number }>('/__t/echo', input);
    expect(out).toEqual(input);
    expect(seen[0]).not.toBe(input);
  });

  it('throws a typed ApiError with spec code, status and details', async () => {
    router.add('POST /__t/invalid', () =>
      fail('VALIDATION_ERROR', 'Invalid', [{ field: 'name', message: 'Required' }]),
    );
    const err = await api.post('/__t/invalid', {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      code: 'VALIDATION_ERROR',
      status: 422,
      details: [{ field: 'name', message: 'Required' }],
    });
  });

  it('returns NOT_FOUND for unknown routes', async () => {
    await expect(api.get('/__t/nope')).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });

  it('refreshes once on 401 and retries with the new token', async () => {
    useSession
      .getState()
      .setSession(user, { accessToken: 'old', refreshToken: 'r1', expiresIn: 900 });
    let refreshCalls = 0;
    router.add('POST /auth/refresh', () => {
      refreshCalls++;
      return ok({ accessToken: 'new', refreshToken: 'r2', expiresIn: 900 });
    });
    router.add('GET /__t/secure', ({ req }) =>
      req.headers.Authorization === 'Bearer new' ? ok('yes') : fail('UNAUTHENTICATED', 'expired'),
    );
    const results = await Promise.all([api.get('/__t/secure'), api.get('/__t/secure')]);
    expect(results).toEqual(['yes', 'yes']);
    expect(refreshCalls).toBe(1);
    expect(useSession.getState().tokens?.refreshToken).toBe('r2');
  });

  it('logs out when refresh fails', async () => {
    useSession
      .getState()
      .setSession(user, { accessToken: 'old', refreshToken: 'bad', expiresIn: 900 });
    router.add('POST /auth/refresh', () => fail('UNAUTHENTICATED', 'Refresh token expired'));
    router.add('GET /__t/secure2', () => fail('UNAUTHENTICATED', 'expired'));
    await expect(api.get('/__t/secure2')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(useSession.getState().user).toBeNull();
  });

  it('serialises query params, skipping empty values', () => {
    expect(
      toSearchParams({ a: 1, b: '', c: null, d: undefined, e: false, f: ['x', 'y'] }).toString(),
    ).toBe('a=1&e=false&f=x%2Cy');
  });
});
