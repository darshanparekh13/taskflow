import type { AuthTokens, User } from '@/types/api';
import { call, loginAs, resetMock } from '../test-utils';

beforeEach(resetMock);

describe('auth handlers', () => {
  it('logs in every demo role', async () => {
    for (const role of ['admin', 'manager', 'member', 'guest']) {
      const { user, tokens } = await loginAs(`${role}@taskflow.test`);
      expect(user.role).toBe(role.toUpperCase());
      expect(user).not.toHaveProperty('password');
      expect(tokens.expiresIn).toBe(900);
    }
  });

  it('rejects bad credentials and deactivated accounts', async () => {
    const bad = await call('POST', '/auth/login', {
      body: { email: 'admin@taskflow.test', password: 'nope' },
    });
    expect(bad.status).toBe(401);
    expect(bad.body.error?.code).toBe('UNAUTHENTICATED');
    const inactive = await call('POST', '/auth/login', {
      body: { email: 'omar.haddad@taskflow.test', password: 'Password123!' },
    });
    expect(inactive.body.error?.code).toBe('FORBIDDEN');
  });

  it('validates bodies with field details', async () => {
    const res = await call('POST', '/auth/register', {
      body: { name: '', email: 'x', password: '1' },
    });
    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('registers as MEMBER and blocks duplicate emails', async () => {
    const body = { name: 'New Person', email: 'New@Example.com', password: 'longenough' };
    const res = await call<{ user: User }>('POST', '/auth/register', { body });
    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ role: 'MEMBER', email: 'new@example.com' });
    expect((await call('POST', '/auth/register', { body })).status).toBe(409);
  });

  it('rotates refresh tokens and revokes on logout', async () => {
    const { tokens } = await loginAs('member@taskflow.test');
    const refresh = (refreshToken: string) =>
      call<AuthTokens>('POST', '/auth/refresh', { body: { refreshToken } });
    const r1 = await refresh(tokens.refreshToken);
    expect(r1.status).toBe(200);
    expect((await refresh(tokens.refreshToken)).status).toBe(401);
    const next = r1.body.data;
    await call('POST', '/auth/logout', {
      token: next.accessToken,
      body: { refreshToken: next.refreshToken },
    });
    expect((await refresh(next.refreshToken)).status).toBe(401);
  });

  it('requires a valid, unexpired access token', async () => {
    expect((await call('GET', '/auth/me')).status).toBe(401);
    const { user, tokens } = await loginAs('member@taskflow.test');
    const me = await call<User>('GET', '/auth/me', { token: tokens.accessToken });
    expect(me.body.data.id).toBe(user.id);
    const expired = `at.${user.id}.${Date.now() - 1}.x`;
    expect((await call('GET', '/auth/me', { token: expired })).status).toBe(401);
  });

  it('resets a password with the emailed token', async () => {
    let link = '';
    const listener = (e: Event) => {
      link = (e as CustomEvent<{ link: string }>).detail.link;
    };
    window.addEventListener('taskflow:mock-email', listener);
    await call('POST', '/auth/forgot-password', { body: { email: 'member@taskflow.test' } });
    window.removeEventListener('taskflow:mock-email', listener);
    const token = new URL(link, 'http://x').searchParams.get('token');
    const res = await call('POST', '/auth/reset-password', {
      body: { token, newPassword: 'BrandNew123' },
    });
    expect(res.status).toBe(200);
    const login = await call('POST', '/auth/login', {
      body: { email: 'member@taskflow.test', password: 'BrandNew123' },
    });
    expect(login.status).toBe(200);
  });
});
