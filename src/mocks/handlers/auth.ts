import { z } from 'zod';
import type { AuthResult, AuthTokens } from '@/types/api';
import { activeUser, issueTokens, requireUser } from '../auth';
import { getDb, nowIso, type UserRecord } from '../db';
import { created, fail, ok, success } from '../http';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { toUser } from '../serialize';
import { parseBody } from '../validate';

const email = z.string().trim().toLowerCase().email('Enter a valid email');
const password = z.string().min(8, 'Password must be at least 8 characters');

/** Mock mode has no mailbox: the app listens for this event and shows the "email" as a toast. */
export const MOCK_EMAIL_EVENT = 'taskflow:mock-email';
function sendMockEmail(to: string, subject: string, link: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(MOCK_EMAIL_EVENT, { detail: { to, subject, link } }));
  }
}

export function registerAuth(router: MockRouter) {
  router.add('POST /auth/register', ({ body }) => {
    const input = parseBody(
      z.object({ name: z.string().trim().min(1, 'Required'), email, password }),
      body,
    );
    const db = getDb();
    if (db.users.some((u) => u.email === input.email && !u.deletedAt)) {
      fail('CONFLICT', 'An account with this email already exists', [
        { field: 'email', message: 'Email already registered' },
      ]);
    }
    const now = nowIso();
    const user: UserRecord = {
      id: newId(),
      email: input.email,
      name: input.name,
      avatarUrl: null,
      jobTitle: null,
      role: 'MEMBER',
      isActive: true,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      lastSeenAt: now,
      createdAt: now,
      updatedAt: now,
      password: input.password,
      deletedAt: null,
    };
    db.users.push(user);
    return created<AuthResult>({ user: toUser(user), tokens: issueTokens(db, user.id) });
  });

  router.add('POST /auth/login', ({ body }) => {
    const input = parseBody(z.object({ email, password: z.string().min(1, 'Required') }), body);
    const db = getDb();
    const user = db.users.find((u) => u.email === input.email && !u.deletedAt);
    if (!user || user.password !== input.password)
      fail('UNAUTHENTICATED', 'Invalid email or password');
    if (!user!.isActive) fail('FORBIDDEN', 'This account has been deactivated');
    user!.lastSeenAt = nowIso();
    return ok<AuthResult>({ user: toUser(user!), tokens: issueTokens(db, user!.id) });
  });

  router.add('POST /auth/refresh', ({ body }) => {
    const { refreshToken } = parseBody(z.object({ refreshToken: z.string().min(1) }), body);
    const db = getDb();
    const session = db.sessions.find((s) => s.refreshToken === refreshToken);
    if (!session || session.expiresAt < Date.now() || !activeUser(db, session.userId)) {
      fail('UNAUTHENTICATED', 'Refresh token is invalid or expired');
    }
    // rotate: the old refresh token can't be reused
    db.sessions = db.sessions.filter((s) => s !== session);
    return ok<AuthTokens>(issueTokens(db, session!.userId));
  });

  router.add('POST /auth/logout', (ctx) => {
    requireUser(ctx);
    const { refreshToken } = parseBody(z.object({ refreshToken: z.string() }), ctx.body);
    const db = getDb();
    db.sessions = db.sessions.filter((s) => s.refreshToken !== refreshToken);
    return success();
  });

  router.add('POST /auth/forgot-password', ({ body }) => {
    const input = parseBody(z.object({ email }), body);
    const db = getDb();
    const user = db.users.find((u) => u.email === input.email && !u.deletedAt && u.isActive);
    // Same response whether or not the account exists (no user enumeration).
    if (user) {
      const token = newId();
      db.resetTokens.push({ token, userId: user.id, expiresAt: Date.now() + 3_600_000 });
      sendMockEmail(user.email, 'Reset your TaskFlow password', `/reset-password?token=${token}`);
    }
    return success();
  });

  router.add('POST /auth/reset-password', ({ body }) => {
    const input = parseBody(z.object({ token: z.string().min(1), newPassword: password }), body);
    const db = getDb();
    const rec = db.resetTokens.find((t) => t.token === input.token && t.expiresAt > Date.now());
    const user = rec && activeUser(db, rec.userId);
    if (!user) return fail('VALIDATION_ERROR', 'This reset link is invalid or has expired');
    user.password = input.newPassword;
    user.updatedAt = nowIso();
    db.resetTokens = db.resetTokens.filter((t) => t.userId !== user.id);
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
    return success();
  });

  router.add('GET /auth/me', (ctx) => ok(toUser(requireUser(ctx))));

  router.add('PATCH /auth/me', (ctx) => {
    const user = requireUser(ctx);
    const input = parseBody(
      z.object({
        name: z.string().trim().min(1, 'Required').optional(),
        avatarUrl: z.string().url().nullable().optional(),
        jobTitle: z.string().trim().max(80).nullable().optional(),
        timezone: z.string().min(1).optional(),
      }),
      ctx.body,
    );
    Object.assign(user, input, { updatedAt: nowIso() });
    return ok(toUser(user));
  });

  router.add('POST /auth/change-password', (ctx) => {
    const user = requireUser(ctx);
    const input = parseBody(
      z.object({ currentPassword: z.string().min(1, 'Required'), newPassword: password }),
      ctx.body,
    );
    if (input.currentPassword !== user.password) {
      fail('VALIDATION_ERROR', 'Current password is incorrect', [
        { field: 'currentPassword', message: 'Current password is incorrect' },
      ]);
    }
    user.password = input.newPassword;
    user.updatedAt = nowIso();
    return success();
  });
}
