import { z } from 'zod';
import { HEALTH_STATUSES } from '@/types/api';
import { alive, logActivity, projectAccess } from '../access';
import { requireUser } from '../auth';
import { getDb, nowIso, type ProjectRecord, type StatusUpdateRecord, type UserRecord } from '../db';
import { created, notFound, ok, success } from '../http';
import { notify } from '../notify';
import { list } from '../paging';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { toStatusUpdate, toStatusUpdateComment } from '../serialize';
import { parseBody } from '../validate';

const items = z.array(z.string().trim().min(1).max(300)).max(20);
const fields = {
  health: z.enum(HEALTH_STATUSES),
  title: z.string().trim().min(1, 'Title is required').max(120),
  summary: z.string().trim().min(1, 'Summary is required').max(10000),
  accomplishments: items,
  blockers: items,
  nextSteps: items,
  progress: z.number().int().min(0).max(100),
};

function loadUpdate(id: string) {
  return (
    getDb().statusUpdates.find((u) => u.id === id && !u.deletedAt) ?? notFound('Status update')
  );
}

const latestOf = (projectId: string) =>
  alive(getDb().statusUpdates)
    .filter((u) => u.projectId === projectId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

/** Rule 8: the newest status update drives Project.health. */
function syncHealth(user: UserRecord, project: ProjectRecord) {
  const health = latestOf(project.id)?.health ?? project.health;
  if (health === project.health) return;
  logActivity({
    projectId: project.id,
    actor: user,
    action: 'STATUS_CHANGED',
    entityType: 'PROJECT',
    entityId: project.id,
    entityName: project.name,
    changes: [{ field: 'health', from: project.health, to: health }],
  });
  Object.assign(project, { health, updatedAt: nowIso() });
}

export function registerStatusUpdates(router: MockRouter) {
  router.add('GET /projects/:projectId/status-updates', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!);
    const rows = alive(getDb().statusUpdates).filter((u) => u.projectId === project.id);
    const { data, meta } = list(rows, ctx.query, {
      sortBy: { createdAt: (u) => u.createdAt },
      defaultSort: 'createdAt:desc',
    });
    return ok(
      data.map((u) => toStatusUpdate(getDb(), u)),
      meta,
    );
  });

  router.add('POST /projects/:projectId/status-updates', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!, 'statusUpdate.create');
    const input = parseBody(
      z.object({
        health: fields.health,
        title: fields.title,
        summary: fields.summary,
        accomplishments: items.optional(),
        blockers: items.optional(),
        nextSteps: items.optional(),
        progress: fields.progress.optional(),
      }),
      ctx.body,
    );
    const now = nowIso();
    const update: StatusUpdateRecord = {
      id: newId(),
      projectId: project.id,
      authorId: user.id,
      ...input,
      accomplishments: input.accomplishments ?? [],
      blockers: input.blockers ?? [],
      nextSteps: input.nextSteps ?? [],
      progress: input.progress ?? 0,
      reactions: [],
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    getDb().statusUpdates.push(update);
    logActivity({
      projectId: project.id,
      actor: user,
      action: 'CREATED',
      entityType: 'STATUS_UPDATE',
      entityId: update.id,
      entityName: update.title,
      changes: [{ field: 'health', from: null, to: update.health }],
    });
    syncHealth(user, project);
    const members = alive(getDb().members)
      .filter((m) => m.projectId === project.id)
      .map((m) => m.userId);
    notify({
      userIds: members,
      type: 'STATUS_UPDATE',
      title: `${user.name} posted “${update.title}”`,
      body: `${project.name}: ${update.summary.slice(0, 120)}`,
      entityType: 'STATUS_UPDATE',
      entityId: update.id,
      projectId: project.id,
      actor: user,
    });
    return created(toStatusUpdate(getDb(), update));
  });

  router.add('GET /status-updates/:id', (ctx) => {
    const update = loadUpdate(ctx.params.id!);
    projectAccess(requireUser(ctx), update.projectId);
    return ok(toStatusUpdate(getDb(), update));
  });

  router.add('PATCH /status-updates/:id', (ctx) => {
    const user = requireUser(ctx);
    const update = loadUpdate(ctx.params.id!);
    // author or MANAGER+
    const { project } = projectAccess(
      user,
      update.projectId,
      update.authorId === user.id ? 'project.read' : 'statusUpdate.manage',
    );
    const input = parseBody(z.object(fields).partial(), ctx.body);
    Object.assign(update, input, { updatedAt: nowIso() });
    logActivity({
      projectId: update.projectId,
      actor: user,
      action: 'UPDATED',
      entityType: 'STATUS_UPDATE',
      entityId: update.id,
      entityName: update.title,
    });
    syncHealth(user, project);
    return ok(toStatusUpdate(getDb(), update));
  });

  router.add('DELETE /status-updates/:id', (ctx) => {
    const user = requireUser(ctx);
    const update = loadUpdate(ctx.params.id!);
    const { project } = projectAccess(
      user,
      update.projectId,
      update.authorId === user.id ? 'project.read' : 'statusUpdate.manage',
    );
    update.deletedAt = nowIso();
    logActivity({
      projectId: update.projectId,
      actor: user,
      action: 'DELETED',
      entityType: 'STATUS_UPDATE',
      entityId: update.id,
      entityName: update.title,
    });
    syncHealth(user, project);
    return success();
  });

  router.add('POST /status-updates/:id/reactions', (ctx) => {
    const user = requireUser(ctx);
    const update = loadUpdate(ctx.params.id!);
    projectAccess(user, update.projectId);
    const { emoji } = parseBody(z.object({ emoji: z.string().min(1).max(16) }), ctx.body);
    const reaction = update.reactions.find((r) => r.emoji === emoji);
    if (!reaction) update.reactions.push({ emoji, userIds: [user.id] });
    else if (reaction.userIds.includes(user.id))
      reaction.userIds = reaction.userIds.filter((id) => id !== user.id);
    else reaction.userIds.push(user.id);
    update.reactions = update.reactions.filter((r) => r.userIds.length);
    return ok(toStatusUpdate(getDb(), update));
  });

  router.add('GET /status-updates/:id/comments', (ctx) => {
    const update = loadUpdate(ctx.params.id!);
    projectAccess(requireUser(ctx), update.projectId);
    const rows = alive(getDb().statusUpdateComments)
      .filter((c) => c.statusUpdateId === update.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return ok(rows.map((c) => toStatusUpdateComment(getDb(), c)));
  });

  router.add('POST /status-updates/:id/comments', (ctx) => {
    const user = requireUser(ctx);
    const update = loadUpdate(ctx.params.id!);
    projectAccess(user, update.projectId, 'statusUpdate.comment');
    const { body } = parseBody(
      z.object({ body: z.string().trim().min(1, 'Comment cannot be empty').max(5000) }),
      ctx.body,
    );
    const comment = {
      id: newId(),
      statusUpdateId: update.id,
      authorId: user.id,
      body,
      createdAt: nowIso(),
      deletedAt: null,
    };
    getDb().statusUpdateComments.push(comment);
    return created(toStatusUpdateComment(getDb(), comment));
  });

  router.add('DELETE /status-update-comments/:id', (ctx) => {
    const user = requireUser(ctx);
    const comment =
      getDb().statusUpdateComments.find((c) => c.id === ctx.params.id && !c.deletedAt) ??
      notFound('Comment');
    const update = loadUpdate(comment.statusUpdateId);
    projectAccess(
      user,
      update.projectId,
      comment.authorId === user.id ? 'project.read' : 'statusUpdateComment.delete',
    );
    comment.deletedAt = nowIso();
    return success();
  });
}
