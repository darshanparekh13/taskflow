import { z } from 'zod';
import { can } from '@/lib/permissions';
import { PROJECT_ROLES, type ProjectRole } from '@/types/api';
import { addProjectMember, alive, logActivity, projectAccess } from '../access';
import { requireUser, rolePermissions } from '../auth';
import { getDb, nowIso, type MemberRecord, type UserRecord } from '../db';
import { created, fail, forbidden, notFound, ok, success } from '../http';
import type { MockRouter } from '../router';
import { summaryOf, toMember } from '../serialize';
import { parseBody } from '../validate';

const RANK: Record<ProjectRole, number> = { OWNER: 0, MANAGER: 1, CONTRIBUTOR: 2, VIEWER: 3 };
const role = z.enum(PROJECT_ROLES);

/** Only an OWNER (or an admin acting as owner) may grant, change or remove OWNER. */
function guardOwnerChange(
  user: UserRecord,
  callerRole: ProjectRole | null,
  involvesOwner: boolean,
) {
  const ownerLevel =
    callerRole === 'OWNER' ||
    can('project.viewAll', { user, rolePermissions: rolePermissions(getDb()) });
  if (involvesOwner && !ownerLevel) forbidden('Only a project owner can change owners');
}

function findMember(projectId: string, memberId: string): MemberRecord {
  return (
    getDb().members.find((m) => m.id === memberId && m.projectId === projectId && !m.deletedAt) ??
    notFound('Member')
  );
}

const ownerCount = (projectId: string) =>
  alive(getDb().members).filter((m) => m.projectId === projectId && m.role === 'OWNER').length;

export function registerMembers(router: MockRouter) {
  router.add('GET /projects/:projectId/members', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!);
    const db = getDb();
    const rows = alive(db.members)
      .filter((m) => m.projectId === project.id)
      .map((m) => toMember(db, m))
      .sort((a, b) => RANK[a.role] - RANK[b.role] || a.user.name.localeCompare(b.user.name));
    return ok(rows);
  });

  router.add('POST /projects/:projectId/members', (ctx) => {
    const user = requireUser(ctx);
    const { project, role: callerRole } = projectAccess(
      user,
      ctx.params.projectId!,
      'member.manage',
    );
    const input = parseBody(z.object({ userId: z.string().min(1), role }), ctx.body);
    guardOwnerChange(user, callerRole, input.role === 'OWNER');
    const db = getDb();
    const target = db.users.find((u) => u.id === input.userId && !u.deletedAt);
    if (!target?.isActive)
      fail('VALIDATION_ERROR', 'User not found or inactive', [
        { field: 'userId', message: 'Pick an active user' },
      ]);
    if (
      db.members.some(
        (m) => m.projectId === project.id && m.userId === input.userId && !m.deletedAt,
      )
    ) {
      fail('CONFLICT', `${target!.name} is already a member`, [
        { field: 'userId', message: 'Already a member' },
      ]);
    }
    const member = addProjectMember(db, project.id, input.userId, input.role);
    logActivity({
      projectId: project.id,
      actor: user,
      action: 'CREATED',
      entityType: 'MEMBER',
      entityId: member.id,
      entityName: target!.name,
      changes: [{ field: 'role', from: null, to: input.role }],
    });
    return created(toMember(db, member));
  });

  router.add('PATCH /projects/:projectId/members/:memberId', (ctx) => {
    const user = requireUser(ctx);
    const { project, role: callerRole } = projectAccess(
      user,
      ctx.params.projectId!,
      'member.manage',
    );
    const input = parseBody(z.object({ role }), ctx.body);
    const member = findMember(project.id, ctx.params.memberId!);
    guardOwnerChange(user, callerRole, member.role === 'OWNER' || input.role === 'OWNER');
    if (member.role === 'OWNER' && input.role !== 'OWNER' && ownerCount(project.id) === 1) {
      fail('CONFLICT', 'A project needs at least one owner');
    }
    const from = member.role;
    member.role = input.role;
    if (input.role === 'OWNER') project.ownerId = member.userId;
    project.updatedAt = nowIso();
    const db = getDb();
    if (from !== input.role) {
      logActivity({
        projectId: project.id,
        actor: user,
        action: 'UPDATED',
        entityType: 'MEMBER',
        entityId: member.id,
        entityName: summaryOf(db, member.userId).name,
        changes: [{ field: 'role', from, to: input.role }],
      });
    }
    return ok(toMember(db, member));
  });

  router.add('DELETE /projects/:projectId/members/:memberId', (ctx) => {
    const user = requireUser(ctx);
    const { project, role: callerRole } = projectAccess(
      user,
      ctx.params.projectId!,
      'member.manage',
    );
    const member = findMember(project.id, ctx.params.memberId!);
    guardOwnerChange(user, callerRole, member.role === 'OWNER');
    if (member.role === 'OWNER' && ownerCount(project.id) === 1)
      fail('CONFLICT', 'A project needs at least one owner');
    const db = getDb();
    member.deletedAt = nowIso();
    const channel = db.channels.find((c) => c.projectId === project.id && c.type === 'PROJECT');
    if (channel) channel.memberIds = channel.memberIds.filter((id) => id !== member.userId);
    logActivity({
      projectId: project.id,
      actor: user,
      action: 'DELETED',
      entityType: 'MEMBER',
      entityId: member.id,
      entityName: summaryOf(db, member.userId).name,
    });
    return success();
  });
}
