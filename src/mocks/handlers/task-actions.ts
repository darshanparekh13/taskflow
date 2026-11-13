import { z } from 'zod';
import { BULK_ACTIONS, PRIORITIES, type UpdatedCount } from '@/types/api';
import { alive, projectAccess, visibleProjects } from '../access';
import { requireUser } from '../auth';
import { getDb, nowIso, type TaskRecord, type UserRecord } from '../db';
import { created, fail, ok } from '../http';
import { list } from '../paging';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { summaryOf, toTask } from '../serialize';
import {
  checkRefs,
  emitTask,
  loadStageIn,
  loadTask,
  logTask,
  notifyAssigned,
  placeTask,
  wipWarning,
} from '../task-ops';
import { parseBody } from '../validate';

function move(user: UserRecord, task: TaskRecord, stageId: string, order?: number) {
  const from = loadStageIn(task.projectId, task.stageId);
  const to = loadStageIn(task.projectId, stageId);
  placeTask(task, to, order);
  if (from.id !== to.id)
    logTask(user, task, 'MOVED', [{ field: 'stage', from: from.name, to: to.name }]);
  return to;
}

function assign(user: UserRecord, task: TaskRecord, userId: string) {
  if (task.assigneeIds.includes(userId)) return;
  checkRefs(task.projectId, { assigneeIds: [userId] });
  task.assigneeIds = [...task.assigneeIds, userId];
  task.updatedAt = nowIso();
  logTask(user, task, 'ASSIGNED', [
    { field: 'assignees', from: null, to: summaryOf(getDb(), userId).name },
  ]);
  notifyAssigned(task, [userId], user);
}

export function registerTaskActions(router: MockRouter) {
  router.add('PATCH /tasks/:taskId/move', (ctx) => {
    const user = requireUser(ctx);
    const task = loadTask(ctx.params.taskId!);
    projectAccess(user, task.projectId, 'task.write');
    const input = parseBody(
      z.object({ stageId: z.string().min(1), order: z.number().int().nonnegative() }),
      ctx.body,
    );
    const stage = move(user, task, input.stageId, input.order);
    emitTask(task, 'task.moved', user.id);
    const warning = wipWarning(stage);
    return ok(toTask(getDb(), task), warning ? { warning } : undefined);
  });

  router.add('POST /tasks/:taskId/assignees', (ctx) => {
    const user = requireUser(ctx);
    const task = loadTask(ctx.params.taskId!);
    projectAccess(user, task.projectId, 'task.write');
    assign(user, task, parseBody(z.object({ userId: z.string().min(1) }), ctx.body).userId);
    return ok(toTask(getDb(), task));
  });

  router.add('DELETE /tasks/:taskId/assignees/:userId', (ctx) => {
    const user = requireUser(ctx);
    const task = loadTask(ctx.params.taskId!);
    projectAccess(user, task.projectId, 'task.write');
    if (task.assigneeIds.includes(ctx.params.userId!)) {
      task.assigneeIds = task.assigneeIds.filter((id) => id !== ctx.params.userId);
      task.updatedAt = nowIso();
      logTask(user, task, 'ASSIGNED', [
        { field: 'assignees', from: summaryOf(getDb(), ctx.params.userId!).name, to: null },
      ]);
    }
    return ok(toTask(getDb(), task));
  });

  router.add('POST /tasks/:taskId/duplicate', (ctx) => {
    const user = requireUser(ctx);
    const src = loadTask(ctx.params.taskId!);
    const { project } = projectAccess(user, src.projectId, 'task.write');
    const db = getDb();
    const now = nowIso();
    project.taskSeq += 1;
    const copy: TaskRecord = {
      ...src,
      id: newId(),
      key: `${project.key}-${project.taskSeq}`,
      title: `${src.title} (copy)`,
      reporterId: user.id,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    db.tasks.push(copy);
    placeTask(copy, loadStageIn(project.id, src.stageId));
    for (const s of alive(db.subtasks).filter((s) => s.taskId === src.id))
      db.subtasks.push({ ...s, id: newId(), taskId: copy.id, isDone: false });
    logTask(user, copy, 'CREATED', [{ field: 'duplicatedFrom', from: null, to: src.key }]);
    return created(toTask(db, copy));
  });

  router.add('POST /tasks/bulk', (ctx) => {
    const user = requireUser(ctx);
    const input = parseBody(
      z.object({
        taskIds: z.array(z.string()).min(1, 'Select at least one task').max(200),
        action: z.enum(BULK_ACTIONS),
        payload: z.record(z.unknown()).default({}),
      }),
      ctx.body,
    );
    const payload = parseBody(
      {
        MOVE: z.object({ stageId: z.string().min(1) }),
        ASSIGN: z.object({ userId: z.string().min(1) }),
        SET_PRIORITY: z.object({ priority: z.enum(PRIORITIES) }),
        DELETE: z.object({}),
      }[input.action],
      input.payload,
    ) as { stageId?: string; userId?: string; priority?: (typeof PRIORITIES)[number] };
    const tasks = input.taskIds.map(loadTask);
    // all-or-nothing: check every task before changing any
    for (const t of tasks)
      projectAccess(user, t.projectId, input.action === 'DELETE' ? 'task.delete' : 'task.write');
    if (input.action === 'MOVE') for (const t of tasks) loadStageIn(t.projectId, payload.stageId!);
    if (input.action === 'ASSIGN')
      for (const t of tasks) checkRefs(t.projectId, { assigneeIds: [payload.userId!] });
    const now = nowIso();
    for (const t of tasks) {
      if (input.action === 'MOVE') move(user, t, payload.stageId!);
      if (input.action === 'ASSIGN') assign(user, t, payload.userId!);
      if (input.action === 'SET_PRIORITY' && t.priority !== payload.priority) {
        logTask(user, t, 'UPDATED', [
          { field: 'priority', from: t.priority, to: payload.priority },
        ]);
        Object.assign(t, { priority: payload.priority, updatedAt: now });
      }
      if (input.action === 'DELETE') {
        t.deletedAt = now;
        logTask(user, t, 'DELETED');
      }
    }
    return ok<UpdatedCount>({ updated: tasks.length });
  });

  router.add('GET /me/tasks', (ctx) => {
    const user = requireUser(ctx);
    const db = getDb();
    const q = ctx.query;
    const status = q.get('status');
    if (status && status !== 'open' && status !== 'done')
      fail('VALIDATION_ERROR', 'status must be open or done');
    const projects = new Set(visibleProjects(user).map((p) => p.id));
    const rows = alive(db.tasks).filter(
      (t) =>
        projects.has(t.projectId) &&
        t.assigneeIds.includes(user.id) &&
        (!status || (status === 'done') === !!t.completedAt) &&
        (!q.get('dueFrom') || (!!t.dueDate && t.dueDate >= q.get('dueFrom')!)) &&
        (!q.get('dueTo') || (!!t.dueDate && t.dueDate <= q.get('dueTo')!)),
    );
    // due soonest first, undated last
    const { data, meta } = list(rows, q, {
      sortBy: { dueDate: (t) => t.dueDate ?? '9999' },
      defaultSort: 'dueDate:asc',
    });
    return ok(
      data.map((t) => toTask(db, t)),
      meta,
    );
  });
}
