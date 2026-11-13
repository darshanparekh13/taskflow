import { z } from 'zod';
import { alive, projectAccess } from '../access';
import { requireUser } from '../auth';
import { getDb, nowIso, type CommentRecord, type SubtaskRecord } from '../db';
import { created, fail, notFound, ok, success } from '../http';
import { notify } from '../notify';
import { list } from '../paging';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { toComment, toSubtask } from '../serialize';
import { checkRefs, loadTask, logTask } from '../task-ops';
import { parseBody } from '../validate';

const subtasksOf = (taskId: string) =>
  alive(getDb().subtasks)
    .filter((s) => s.taskId === taskId)
    .sort((a, b) => a.order - b.order);

function loadSubtask(id: string) {
  const subtask = getDb().subtasks.find((s) => s.id === id && !s.deletedAt) ?? notFound('Subtask');
  return { subtask, task: loadTask(subtask.taskId) };
}

function loadComment(id: string) {
  const comment = getDb().comments.find((c) => c.id === id && !c.deletedAt) ?? notFound('Comment');
  return { comment, task: loadTask(comment.taskId) };
}

export function registerTaskChildren(router: MockRouter) {
  // ── 4.8 Subtasks ──
  router.add('GET /tasks/:taskId/subtasks', (ctx) => {
    const task = loadTask(ctx.params.taskId!);
    projectAccess(requireUser(ctx), task.projectId);
    return ok(subtasksOf(task.id).map((s) => toSubtask(getDb(), s)));
  });

  router.add('POST /tasks/:taskId/subtasks', (ctx) => {
    const task = loadTask(ctx.params.taskId!);
    projectAccess(requireUser(ctx), task.projectId, 'task.write');
    const input = parseBody(
      z.object({
        title: z.string().trim().min(1, 'Title is required').max(200),
        assigneeId: z.string().nullable().optional(),
      }),
      ctx.body,
    );
    if (input.assigneeId) checkRefs(task.projectId, { assigneeIds: [input.assigneeId] });
    const subtask: SubtaskRecord = {
      id: newId(),
      taskId: task.id,
      title: input.title,
      isDone: false,
      assigneeId: input.assigneeId ?? null,
      order: subtasksOf(task.id).length,
      deletedAt: null,
    };
    getDb().subtasks.push(subtask);
    task.updatedAt = nowIso();
    return created(toSubtask(getDb(), subtask));
  });

  router.add('PATCH /subtasks/:subtaskId', (ctx) => {
    const { subtask, task } = loadSubtask(ctx.params.subtaskId!);
    projectAccess(requireUser(ctx), task.projectId, 'task.write');
    const input = parseBody(
      z
        .object({
          title: z.string().trim().min(1).max(200),
          isDone: z.boolean(),
          assigneeId: z.string().nullable(),
          order: z.number().int().nonnegative(),
        })
        .partial(),
      ctx.body,
    );
    if (input.assigneeId) checkRefs(task.projectId, { assigneeIds: [input.assigneeId] });
    const { order, ...rest } = input;
    Object.assign(subtask, rest);
    if (order !== undefined) {
      // server-side sibling reorder (docs/API_SPEC_CHANGES.md #11)
      const siblings = subtasksOf(task.id).filter((s) => s.id !== subtask.id);
      siblings.splice(Math.min(order, siblings.length), 0, subtask);
      siblings.forEach((s, i) => (s.order = i));
    }
    task.updatedAt = nowIso();
    return ok(toSubtask(getDb(), subtask));
  });

  router.add('DELETE /subtasks/:subtaskId', (ctx) => {
    const { subtask, task } = loadSubtask(ctx.params.subtaskId!);
    projectAccess(requireUser(ctx), task.projectId, 'task.write');
    subtask.deletedAt = nowIso();
    subtasksOf(task.id).forEach((s, i) => (s.order = i));
    return success();
  });

  // ── 4.9 Comments ──
  router.add('GET /tasks/:taskId/comments', (ctx) => {
    const task = loadTask(ctx.params.taskId!);
    projectAccess(requireUser(ctx), task.projectId);
    const rows = alive(getDb().comments).filter((c) => c.taskId === task.id);
    const { data, meta } = list(rows, ctx.query, {
      sortBy: { createdAt: (c) => c.createdAt },
      defaultSort: 'createdAt:asc',
    });
    return ok(
      data.map((c) => toComment(getDb(), c)),
      meta,
    );
  });

  router.add('POST /tasks/:taskId/comments', (ctx) => {
    const user = requireUser(ctx);
    const task = loadTask(ctx.params.taskId!);
    projectAccess(user, task.projectId, 'comment.create');
    const input = parseBody(
      z.object({
        body: z.string().trim().min(1, 'Comment cannot be empty').max(10000),
        mentions: z.array(z.string()).optional(),
        parentCommentId: z.string().nullable().optional(),
      }),
      ctx.body,
    );
    const mentions = [...new Set(input.mentions ?? [])];
    checkRefs(task.projectId, { assigneeIds: mentions }); // mentioned users must be members
    if (
      input.parentCommentId &&
      !alive(getDb().comments).some((c) => c.id === input.parentCommentId && c.taskId === task.id)
    ) {
      fail('VALIDATION_ERROR', 'Reply target not found on this task', [
        { field: 'parentCommentId', message: 'Unknown comment' },
      ]);
    }
    const comment: CommentRecord = {
      id: newId(),
      taskId: task.id,
      authorId: user.id,
      body: input.body,
      mentions,
      parentCommentId: input.parentCommentId ?? null,
      editedAt: null,
      createdAt: nowIso(),
      deletedAt: null,
    };
    getDb().comments.push(comment);
    logTask(user, task, 'COMMENTED');
    // rule 9
    notify({
      userIds: mentions,
      type: 'COMMENT_MENTION',
      title: `${user.name} mentioned you on ${task.key}`,
      body: input.body.slice(0, 140),
      entityType: 'TASK',
      entityId: task.id,
      projectId: task.projectId,
      actor: user,
    });
    return created(toComment(getDb(), comment));
  });

  router.add('PATCH /comments/:commentId', (ctx) => {
    const user = requireUser(ctx);
    const { comment, task } = loadComment(ctx.params.commentId!);
    projectAccess(user, task.projectId);
    if (comment.authorId !== user.id) fail('FORBIDDEN', 'Only the author can edit a comment');
    comment.body = parseBody(
      z.object({ body: z.string().trim().min(1, 'Comment cannot be empty').max(10000) }),
      ctx.body,
    ).body;
    comment.editedAt = nowIso();
    return ok(toComment(getDb(), comment));
  });

  router.add('DELETE /comments/:commentId', (ctx) => {
    const user = requireUser(ctx);
    const { comment, task } = loadComment(ctx.params.commentId!);
    // author may always delete their own comment; others need MANAGER+
    projectAccess(
      user,
      task.projectId,
      comment.authorId === user.id ? 'project.read' : 'comment.delete',
    );
    comment.deletedAt = nowIso();
    return success();
  });
}
