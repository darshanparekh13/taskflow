import { z } from 'zod';
import { SYSTEM_PERMISSIONS } from '@/lib/permissions';
import { SYSTEM_ROLES, type Role } from '@/types/api';
import { authorize, requireUser } from '../auth';
import { getDb, nowIso, type RoleRecord, type UserRecord } from '../db';
import { created, fail, notFound, ok, success } from '../http';
import { boolParam, list } from '../paging';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { DEMO_PASSWORD } from '../seed/users';
import { toUser } from '../serialize';
import { parseBody } from '../validate';

const findUser = (id: string) =>
  getDb().users.find((u) => u.id === id && !u.deletedAt) ?? notFound('User');
const findRole = (id: string) =>
  getDb().roles.find((r) => r.id === id && !r.deletedAt) ?? notFound('Role');
const toRole = ({ deletedAt: _d, ...role }: RoleRecord): Role => role;

const permissionKeys = z
  .array(z.string())
  .refine(
    (keys) => keys.every((k) => SYSTEM_PERMISSIONS.some((p) => p.key === k)),
    'Unknown permission',
  );

export function registerUsers(router: MockRouter) {
  router.add('GET /users', (ctx) => {
    requireUser(ctx);
    const role = ctx.query.get('role');
    const isActive = boolParam(ctx.query, 'isActive');
    const rows = getDb().users.filter(
      (u) =>
        !u.deletedAt &&
        (!role || u.role === role) &&
        (isActive === undefined || u.isActive === isActive),
    );
    const { data, meta } = list(rows, ctx.query, {
      search: (u) => [u.name, u.email, u.jobTitle],
      sortBy: {
        name: (u) => u.name,
        email: (u) => u.email,
        role: (u) => u.role,
        createdAt: (u) => u.createdAt,
      },
      defaultSort: 'name:asc',
    });
    return ok(data.map(toUser), meta);
  });

  router.add('POST /users', (ctx) => {
    authorize(requireUser(ctx), 'user.create');
    const input = parseBody(
      z.object({
        name: z.string().trim().min(1, 'Required'),
        email: z.string().trim().toLowerCase().email('Enter a valid email'),
        role: z.enum(SYSTEM_ROLES),
        jobTitle: z.string().trim().nullable().optional(),
      }),
      ctx.body,
    );
    const db = getDb();
    if (db.users.some((u) => u.email === input.email && !u.deletedAt)) {
      fail('CONFLICT', 'A user with this email already exists', [
        { field: 'email', message: 'Email already in use' },
      ]);
    }
    const now = nowIso();
    const user: UserRecord = {
      id: newId(),
      ...input,
      jobTitle: input.jobTitle ?? null,
      avatarUrl: null,
      isActive: true,
      timezone: 'UTC',
      lastSeenAt: null,
      createdAt: now,
      updatedAt: now,
      // shortcut: invited users get the demo password; a real backend would email an invite link
      password: DEMO_PASSWORD,
      deletedAt: null,
    };
    db.users.push(user);
    return created(toUser(user));
  });

  router.add('GET /users/:id', (ctx) => {
    requireUser(ctx);
    return ok(toUser(findUser(ctx.params.id!)));
  });

  router.add('PATCH /users/:id', (ctx) => {
    const me = requireUser(ctx);
    authorize(me, 'user.update');
    const input = parseBody(
      z.object({
        name: z.string().trim().min(1, 'Required').optional(),
        role: z.enum(SYSTEM_ROLES).optional(),
        jobTitle: z.string().trim().nullable().optional(),
        isActive: z.boolean().optional(),
      }),
      ctx.body,
    );
    const user = findUser(ctx.params.id!);
    if (user.id === me.id && (input.isActive === false || (input.role && input.role !== me.role))) {
      fail('CONFLICT', 'You cannot deactivate yourself or change your own role');
    }
    Object.assign(user, input, { updatedAt: nowIso() });
    if (input.isActive === false)
      getDb().sessions = getDb().sessions.filter((s) => s.userId !== user.id);
    return ok(toUser(user));
  });

  router.add('DELETE /users/:id', (ctx) => {
    const me = requireUser(ctx);
    authorize(me, 'user.delete');
    const user = findUser(ctx.params.id!);
    if (user.id === me.id) fail('CONFLICT', 'You cannot delete your own account');
    user.deletedAt = nowIso();
    getDb().sessions = getDb().sessions.filter((s) => s.userId !== user.id);
    return success();
  });

  // ── roles & permissions ──

  router.add('GET /roles', (ctx) => {
    authorize(requireUser(ctx), 'role.read');
    return ok(
      getDb()
        .roles.filter((r) => !r.deletedAt)
        .map(toRole),
    );
  });

  router.add('POST /roles', (ctx) => {
    authorize(requireUser(ctx), 'role.manage');
    const input = parseBody(
      z.object({
        name: z.string().trim().min(1, 'Required'),
        description: z.string().trim(),
        permissions: permissionKeys,
      }),
      ctx.body,
    );
    const db = getDb();
    if (db.roles.some((r) => !r.deletedAt && r.name.toLowerCase() === input.name.toLowerCase())) {
      fail('CONFLICT', 'A role with this name already exists', [
        { field: 'name', message: 'Name taken' },
      ]);
    }
    const role: RoleRecord = { id: newId(), ...input, isSystem: false, deletedAt: null };
    db.roles.push(role);
    return created(toRole(role));
  });

  router.add('PATCH /roles/:id', (ctx) => {
    authorize(requireUser(ctx), 'role.manage');
    const input = parseBody(
      z.object({
        name: z.string().trim().min(1).optional(),
        description: z.string().trim().optional(),
        permissions: permissionKeys.optional(),
      }),
      ctx.body,
    );
    const role = findRole(ctx.params.id!);
    if (role.isSystem && input.name && input.name !== role.name) {
      fail('CONFLICT', 'System roles cannot be renamed');
    }
    if (role.name === 'ADMIN' && input.permissions && !input.permissions.includes('role.manage')) {
      fail('CONFLICT', 'ADMIN must keep role.manage, or nobody could edit roles again');
    }
    Object.assign(role, input);
    return ok(toRole(role));
  });

  router.add('DELETE /roles/:id', (ctx) => {
    authorize(requireUser(ctx), 'role.manage');
    const role = findRole(ctx.params.id!);
    if (role.isSystem) fail('CONFLICT', 'System roles cannot be deleted');
    role.deletedAt = nowIso();
    return success();
  });

  router.add('GET /permissions', (ctx) => {
    authorize(requireUser(ctx), 'role.read');
    return ok(SYSTEM_PERMISSIONS);
  });
}
