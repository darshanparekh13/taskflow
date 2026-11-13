import type { Role, User } from '@/types/api';
import { call, loginAs, resetMock } from '../test-utils';

beforeEach(resetMock);
const token = async (role: string) => (await loginAs(`${role}@taskflow.test`)).tokens.accessToken;

describe('users & roles handlers', () => {
  it('paginates, searches, filters and sorts users', async () => {
    const t = await token('member');
    const page = await call<User[]>('GET', '/users', { token: t, query: { pageSize: 5, page: 2 } });
    expect(page.body.data).toHaveLength(5);
    expect(page.body.meta).toEqual({ page: 2, pageSize: 5, total: 12, totalPages: 3 });

    const q = await call<User[]>('GET', '/users', { token: t, query: { q: 'engineer' } });
    expect(q.body.data.length).toBeGreaterThan(0);
    expect(q.body.data.every((u) => u.jobTitle?.toLowerCase().includes('engineer'))).toBe(true);

    const managers = await call<User[]>('GET', '/users', {
      token: t,
      query: { role: 'MANAGER', sort: 'name:desc' },
    });
    expect(managers.body.data.map((u) => u.name)).toEqual([
      'Priya Shah',
      'Maya Chen',
      'Elena Petrova',
    ]);
  });

  it('only admins can create, update and delete users', async () => {
    const body = { name: 'Temp', email: 'temp@taskflow.test', role: 'MEMBER' };
    const denied = await call('POST', '/users', { token: await token('manager'), body });
    expect(denied.body.error?.code).toBe('FORBIDDEN');

    const admin = await token('admin');
    const created = await call<User>('POST', '/users', { token: admin, body });
    expect(created.status).toBe(201);
    const id = created.body.data.id;
    const patched = await call<User>('PATCH', `/users/${id}`, {
      token: admin,
      body: { isActive: false },
    });
    expect(patched.body.data.isActive).toBe(false);
    expect((await call('DELETE', `/users/${id}`, { token: admin })).status).toBe(200);
    expect((await call('GET', `/users/${id}`, { token: admin })).status).toBe(404);
  });

  it('admins cannot lock themselves out', async () => {
    const { user, tokens } = await loginAs('admin@taskflow.test');
    const res = await call('DELETE', `/users/${user.id}`, { token: tokens.accessToken });
    expect(res.status).toBe(409);
  });

  it('role edits change what the server allows', async () => {
    const admin = await token('admin');
    const roles = (await call<Role[]>('GET', '/roles', { token: admin })).body.data;
    const member = roles.find((r) => r.name === 'MEMBER')!;
    await call('PATCH', `/roles/${member.id}`, {
      token: admin,
      body: { permissions: ['message.send'] },
    });
    // MEMBER lost project.create; role.read was never granted
    expect((await call('GET', '/roles', { token: await token('member') })).status).toBe(403);
    expect((await call('DELETE', `/roles/${member.id}`, { token: admin })).status).toBe(409);
  });
});
