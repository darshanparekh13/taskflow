import { z } from 'zod';
import { NOTIFICATION_TYPES, type NotificationPreferences, type UpdatedCount } from '@/types/api';
import { alive, projectAccess, visibleProjects } from '../access';
import { requireUser } from '../auth';
import { getDb } from '../db';
import { notFound, ok, success } from '../http';
import { prefsOf } from '../notify';
import { boolParam, list } from '../paging';
import type { MockRouter } from '../router';
import { toActivity, toNotification } from '../serialize';
import { loadTask } from '../task-ops';
import { parseBody } from '../validate';

const prefsSchema = z.object(
  Object.fromEntries(
    NOTIFICATION_TYPES.map((t) => [t, z.object({ inApp: z.boolean(), email: z.boolean() })]),
  ) as Record<
    (typeof NOTIFICATION_TYPES)[number],
    z.ZodObject<{ inApp: z.ZodBoolean; email: z.ZodBoolean }>
  >,
);

export function registerNotifications(router: MockRouter) {
  // ── 4.12 Notifications (always scoped to the caller) ──
  const mine = (userId: string) => alive(getDb().notifications).filter((n) => n.userId === userId);
  const findMine = (userId: string, id: string) =>
    mine(userId).find((n) => n.id === id) ?? notFound('Notification');

  router.add('GET /notifications', (ctx) => {
    const user = requireUser(ctx);
    const isRead = boolParam(ctx.query, 'isRead');
    const type = ctx.query.get('type');
    const rows = mine(user.id).filter(
      (n) => (isRead === undefined || n.isRead === isRead) && (!type || n.type === type),
    );
    const { data, meta } = list(rows, ctx.query, {
      sortBy: { createdAt: (n) => n.createdAt },
      defaultSort: 'createdAt:desc',
    });
    return ok(
      data.map((n) => toNotification(getDb(), n)),
      meta,
    );
  });

  router.add('GET /notifications/unread-count', (ctx) =>
    ok({ count: mine(requireUser(ctx).id).filter((n) => !n.isRead).length }),
  );

  router.add('PATCH /notifications/:id/read', (ctx) => {
    const n = findMine(requireUser(ctx).id, ctx.params.id!);
    n.isRead = true;
    return ok(toNotification(getDb(), n));
  });

  router.add('POST /notifications/read-all', (ctx) => {
    const unread = mine(requireUser(ctx).id).filter((n) => !n.isRead);
    for (const n of unread) n.isRead = true;
    return ok<UpdatedCount>({ updated: unread.length });
  });

  router.add('DELETE /notifications/:id', (ctx) => {
    findMine(requireUser(ctx).id, ctx.params.id!).deletedAt = new Date().toISOString();
    return success();
  });

  router.add('GET /notifications/preferences', (ctx) => ok(prefsOf(getDb(), requireUser(ctx).id)));

  router.add('PUT /notifications/preferences', (ctx) => {
    const user = requireUser(ctx);
    const prefs: NotificationPreferences = parseBody(prefsSchema, ctx.body);
    getDb().notificationPrefs[user.id] = prefs;
    return ok(prefs);
  });

  // ── 4.13 Activity (newest first) ──
  const newestFirst = {
    sortBy: { createdAt: (a: { createdAt: string }) => a.createdAt },
    defaultSort: 'createdAt:desc',
  };

  router.add('GET /projects/:projectId/activity', (ctx) => {
    const { project } = projectAccess(requireUser(ctx), ctx.params.projectId!);
    const q = ctx.query;
    const rows = getDb().activity.filter(
      (a) =>
        a.projectId === project.id &&
        (!q.get('actorId') || a.actorId === q.get('actorId')) &&
        (!q.get('entityType') || a.entityType === q.get('entityType')) &&
        (!q.get('action') || a.action === q.get('action')) &&
        (!q.get('from') || a.createdAt >= q.get('from')!) &&
        // `to` is a date: include the whole day
        (!q.get('to') || a.createdAt.slice(0, 10) <= q.get('to')!.slice(0, 10)),
    );
    const { data, meta } = list(rows, q, newestFirst);
    return ok(
      data.map((a) => toActivity(getDb(), a)),
      meta,
    );
  });

  router.add('GET /tasks/:taskId/activity', (ctx) => {
    const task = loadTask(ctx.params.taskId!);
    projectAccess(requireUser(ctx), task.projectId);
    const rows = getDb().activity.filter((a) => a.entityType === 'TASK' && a.entityId === task.id);
    const { data, meta } = list(rows, ctx.query, newestFirst);
    return ok(
      data.map((a) => toActivity(getDb(), a)),
      meta,
    );
  });

  router.add('GET /activity', (ctx) => {
    const projects = new Set(visibleProjects(requireUser(ctx)).map((p) => p.id));
    const rows = getDb().activity.filter((a) => a.projectId && projects.has(a.projectId));
    const { data, meta } = list(rows, ctx.query, newestFirst);
    return ok(
      data.map((a) => toActivity(getDb(), a)),
      meta,
    );
  });
}
