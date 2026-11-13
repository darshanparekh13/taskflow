import { can } from './permissions';

const u = (role: 'ADMIN' | 'MANAGER' | 'MEMBER' | 'GUEST', id = 'me') => ({ id, role });

describe('can()', () => {
  it('follows the default system matrix (§5)', () => {
    expect(can('user.create', { user: u('ADMIN') })).toBe(true);
    expect(can('user.create', { user: u('MANAGER') })).toBe(false);
    expect(can('role.read', { user: u('MANAGER') })).toBe(true);
    expect(can('project.create', { user: u('MEMBER') })).toBe(true);
    expect(can('project.create', { user: u('GUEST') })).toBe(false);
    expect(can('report.view', { user: u('MEMBER') })).toBe(false);
    expect(can('message.send', { user: u('GUEST') })).toBe(false);
    expect(can('user.create', { user: null })).toBe(false);
  });

  it('uses project role rank for project permissions', () => {
    const member = u('MEMBER');
    expect(can('task.write', { user: member, projectRole: 'CONTRIBUTOR' })).toBe(true);
    expect(can('task.write', { user: member, projectRole: 'VIEWER' })).toBe(false);
    expect(can('task.delete', { user: member, projectRole: 'CONTRIBUTOR' })).toBe(false);
    expect(can('project.delete', { user: member, projectRole: 'MANAGER' })).toBe(false);
    expect(can('project.delete', { user: member, projectRole: 'OWNER' })).toBe(true);
    expect(can('project.read', { user: member, projectRole: null })).toBe(false);
  });

  it('admins act as owner on every project', () => {
    expect(can('project.delete', { user: u('ADMIN'), projectRole: null })).toBe(true);
  });

  it('handles author rules', () => {
    const me = u('MEMBER');
    expect(can('comment.edit', { user: me, authorId: 'me' })).toBe(true);
    expect(can('comment.edit', { user: u('ADMIN'), authorId: 'other' })).toBe(false);
    expect(can('comment.delete', { user: me, projectRole: 'VIEWER', authorId: 'me' })).toBe(true);
    expect(can('comment.delete', { user: me, projectRole: 'MANAGER', authorId: 'other' })).toBe(
      true,
    );
    expect(can('comment.delete', { user: me, projectRole: 'CONTRIBUTOR', authorId: 'other' })).toBe(
      false,
    );
  });

  it('honours server-side role overrides', () => {
    const rolePermissions = { ADMIN: [], MANAGER: [], MEMBER: [], GUEST: ['message.send'] };
    expect(can('message.send', { user: u('GUEST'), rolePermissions })).toBe(true);
    expect(can('project.create', { user: u('MEMBER'), rolePermissions })).toBe(false);
  });
});
