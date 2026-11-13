/**
 * Shared permission model – used by the UI (hide/disable actions) and by the mock backend
 * (return FORBIDDEN). Two layers, per API_SPEC §5:
 *  - system permissions: granted by the user's SystemRole (editable via /roles)
 *  - project permissions: granted by the user's ProjectRole rank in that project
 */
import type { Permission, ProjectRole, SystemRole, User } from '@/types/api';

export const SYSTEM_PERMISSIONS = [
  { key: 'user.create', description: 'Create users' },
  { key: 'user.update', description: 'Edit users, change roles, deactivate' },
  { key: 'user.delete', description: 'Delete users' },
  { key: 'role.read', description: 'View roles and permissions' },
  { key: 'role.manage', description: 'Create, edit and delete roles' },
  { key: 'project.create', description: 'Create and duplicate projects' },
  { key: 'project.viewAll', description: 'Access all projects (acts as owner everywhere)' },
  { key: 'report.view', description: 'View workload and time reports, export data' },
  { key: 'message.send', description: 'Send chat messages' },
] as const satisfies readonly Permission[];

export type SystemPermission = (typeof SYSTEM_PERMISSIONS)[number]['key'];

export const DEFAULT_ROLE_PERMISSIONS: Record<SystemRole, SystemPermission[]> = {
  ADMIN: SYSTEM_PERMISSIONS.map((p) => p.key),
  MANAGER: ['role.read', 'project.create', 'report.view', 'message.send'],
  MEMBER: ['project.create', 'message.send'],
  GUEST: [],
};

const RANK: Record<ProjectRole, number> = { VIEWER: 0, CONTRIBUTOR: 1, MANAGER: 2, OWNER: 3 };

export const hasProjectRole = (role: ProjectRole | null | undefined, min: ProjectRole) =>
  role != null && RANK[role] >= RANK[min];

/**
 * `min`: lowest project role allowed. `author`: the resource's author/owner is also allowed
 * (`min: null` means author only).
 */
const PROJECT_RULES = {
  'project.read': { min: 'VIEWER' },
  'project.update': { min: 'MANAGER' },
  'project.delete': { min: 'OWNER' },
  'member.manage': { min: 'MANAGER' },
  'stage.manage': { min: 'MANAGER' },
  'label.write': { min: 'CONTRIBUTOR' },
  'label.delete': { min: 'MANAGER' },
  'task.write': { min: 'CONTRIBUTOR' },
  'task.delete': { min: 'MANAGER' },
  'comment.create': { min: 'CONTRIBUTOR' },
  'comment.edit': { min: null, author: true },
  'comment.delete': { min: 'MANAGER', author: true },
  'statusUpdate.create': { min: 'CONTRIBUTOR' },
  'statusUpdate.manage': { min: 'MANAGER', author: true },
  'statusUpdate.comment': { min: 'VIEWER' },
  'statusUpdateComment.delete': { min: 'MANAGER', author: true },
  'time.log': { min: 'CONTRIBUTOR' },
  'time.manage': { min: 'MANAGER', author: true },
  'file.upload': { min: 'CONTRIBUTOR' },
  'file.manage': { min: 'MANAGER', author: true },
  'message.edit': { min: null, author: true },
  'message.delete': { min: 'MANAGER', author: true },
} as const satisfies Record<string, { min: ProjectRole | null; author?: boolean }>;

export type ProjectPermission = keyof typeof PROJECT_RULES;
export type AnyPermission = SystemPermission | ProjectPermission;

export interface PermissionContext {
  user: Pick<User, 'id' | 'role'> | null;
  /** The user's role in the project the action targets. */
  projectRole?: ProjectRole | null;
  /** Author/owner of the targeted resource (comment, file, time entry…). */
  authorId?: string | null;
  /** Server-side role definitions; the UI uses the defaults. */
  rolePermissions?: Record<SystemRole, readonly string[]>;
}

const isProjectPermission = (p: AnyPermission): p is ProjectPermission => p in PROJECT_RULES;

export function systemPermissionsOf(
  role: SystemRole,
  rolePermissions: Record<SystemRole, readonly string[]> = DEFAULT_ROLE_PERMISSIONS,
): readonly string[] {
  return rolePermissions[role] ?? [];
}

export function can(permission: AnyPermission, ctx: PermissionContext): boolean {
  const { user } = ctx;
  if (!user) return false;
  const granted = systemPermissionsOf(user.role, ctx.rolePermissions);
  if (!isProjectPermission(permission)) return granted.includes(permission);

  const rule: { min: ProjectRole | null; author?: boolean } = PROJECT_RULES[permission];
  if (rule.author && ctx.authorId === user.id) return true;
  if (rule.min === null) return false;
  if (granted.includes('project.viewAll')) return true;
  return hasProjectRole(ctx.projectRole, rule.min);
}
