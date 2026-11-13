import { can, type AnyPermission, type PermissionContext } from '@/lib/permissions';
import type { AuthTokens, SystemRole } from '@/types/api';
import { getDb, type Db, type UserRecord } from './db';
import { fail, forbidden } from './http';
import { newId } from './seed/rng';
import type { MockContext } from './router';

export const ACCESS_TTL_S = 15 * 60;
const REFRESH_TTL_MS = 7 * 86_400_000;

/** Access tokens are stateless: `at.<userId>.<expiresAtMs>.<nonce>`. Refresh tokens live in the DB. */
export function issueTokens(db: Db, userId: string): AuthTokens {
  const refreshToken = `rt.${newId()}`;
  db.sessions.push({ refreshToken, userId, expiresAt: Date.now() + REFRESH_TTL_MS });
  return {
    accessToken: `at.${userId}.${Date.now() + ACCESS_TTL_S * 1000}.${newId().slice(0, 8)}`,
    refreshToken,
    expiresIn: ACCESS_TTL_S,
  };
}

export const activeUser = (db: Db, id: string) =>
  db.users.find((u) => u.id === id && !u.deletedAt && u.isActive);

/** 🔒 – resolves the bearer token to an active user or throws UNAUTHENTICATED. */
export function requireUser(ctx: MockContext): UserRecord {
  const header = ctx.req.headers.Authorization ?? ctx.req.headers.authorization ?? '';
  return userFromToken(header.replace(/^Bearer /, ''));
}

/** Also used by the realtime socket handshake. */
export function userFromToken(token: string): UserRecord {
  const [, userId, exp] = token.split('.');
  if (!userId || !exp) return fail('UNAUTHENTICATED', 'Missing or invalid access token');
  if (Number(exp) < Date.now()) return fail('UNAUTHENTICATED', 'Access token expired');
  return activeUser(getDb(), userId) ?? fail('UNAUTHENTICATED', 'User no longer has access');
}

export function rolePermissions(db: Db): Record<SystemRole, readonly string[]> {
  const out = { ADMIN: [], MANAGER: [], MEMBER: [], GUEST: [] } as Record<
    SystemRole,
    readonly string[]
  >;
  for (const r of db.roles)
    if (r.isSystem && !r.deletedAt) out[r.name as SystemRole] = r.permissions;
  return out;
}

/** 🛡 – same `can()` the UI uses, but with the server's (editable) role definitions. */
export function authorize(
  user: UserRecord,
  permission: AnyPermission,
  ctx: Omit<PermissionContext, 'user' | 'rolePermissions'> = {},
) {
  if (!can(permission, { ...ctx, user, rolePermissions: rolePermissions(getDb()) })) forbidden();
}
