import { can, type AnyPermission } from '@/lib/permissions';
import type { ActivityAction, ActivityChange, EntityType, ProjectRole } from '@/types/api';
import { authorize, rolePermissions } from './auth';
import { getDb, nowIso, type Db, type ProjectRecord, type UserRecord } from './db';
import { notFound } from './http';
import { newId } from './seed/rng';

export const alive = <T extends { deletedAt: string | null }>(rows: T[]) =>
  rows.filter((r) => !r.deletedAt);

export function memberRole(db: Db, projectId: string, userId: string): ProjectRole | null {
  return (
    db.members.find((m) => m.projectId === projectId && m.userId === userId && !m.deletedAt)
      ?.role ?? null
  );
}

export const findProject = (id: string) =>
  getDb().projects.find((p) => p.id === id && !p.deletedAt) ?? notFound('Project');

/** Loads a project and checks the caller's permission on it (member read by default). */
export function projectAccess(
  user: UserRecord,
  projectId: string,
  permission: AnyPermission = 'project.read',
) {
  const project = findProject(projectId);
  const role = memberRole(getDb(), project.id, user.id);
  authorize(user, permission, { projectRole: role });
  return { project, role };
}

/** Projects the user may see: members, plus everything for `project.viewAll` (ADMIN). */
export function visibleProjects(user: UserRecord): ProjectRecord[] {
  const db = getDb();
  const all = alive(db.projects);
  if (can('project.viewAll', { user, rolePermissions: rolePermissions(db) })) return all;
  const mine = new Set(
    db.members.filter((m) => m.userId === user.id && !m.deletedAt).map((m) => m.projectId),
  );
  return all.filter((p) => mine.has(p.id));
}

/** Field-level diff for ActivityLog.changes. */
export function diff<T extends object>(
  before: T,
  after: T,
  fields: (keyof T & string)[],
): ActivityChange[] {
  return fields
    .filter((f) => JSON.stringify(before[f]) !== JSON.stringify(after[f]))
    .map((f) => ({ field: f, from: before[f] ?? null, to: after[f] ?? null }));
}

interface LogInput {
  projectId: string | null;
  actor: UserRecord;
  action: ActivityAction;
  entityType: EntityType;
  entityId: string;
  entityName: string;
  changes?: ActivityChange[] | null;
}

/** Audit rule (§1): every create/update/delete on projects, stages, tasks, members, files. */
export function logActivity({ actor, changes = null, ...rest }: LogInput) {
  getDb().activity.push({ id: newId(), actorId: actor.id, changes, createdAt: nowIso(), ...rest });
}

/** Adds a member (idempotent) and keeps the PROJECT channel membership in sync. */
export function addProjectMember(db: Db, projectId: string, userId: string, role: ProjectRole) {
  const existing = db.members.find(
    (m) => m.projectId === projectId && m.userId === userId && !m.deletedAt,
  );
  if (existing) return existing;
  const member = { id: newId(), projectId, userId, role, joinedAt: nowIso(), deletedAt: null };
  db.members.push(member);
  const channel = db.channels.find((c) => c.projectId === projectId && c.type === 'PROJECT');
  if (channel && !channel.memberIds.includes(userId)) channel.memberIds.push(userId);
  return member;
}
