import { z } from 'zod';
import type { ActivityChange, Board } from '@/types/api';
import { alive, diff, projectAccess } from '../access';
import { requireUser } from '../auth';
import { getDb, nowIso, type TaskRecord } from '../db';
import { created, fail, ok, success } from '../http';
import { list } from '../paging';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { summaryOf, toStage, toTask } from '../serialize';
import {
  checkRefs,
  datesIssue,
  emitTask,
  datesOk,
  filterTasks,
  loadStageIn,
  loadTask,
  logTask,
  notifyAssigned,
  placeTask,
  taskFields,
  wipWarning,
} from '../task-ops';
import { parseBody } from '../validate';

const PRIORITY_RANK = { LOW: 0, MEDIUM: 1, HIGH: 2, URGENT: 3 };
const TRACKED = [
  'title',
  'description',
  'type',
  'priority',
  'startDate',
  'dueDate',
  'estimateMinutes',
  'storyPoints',
  'parentTaskId',
  'dependsOnTaskIds',
  'labelIds',
] as const;

/** Activity diffs store display values (names, keys), not ids, so history stays readable. */
const names = (ids: string[]) => ids.map((id) => summaryOf(getDb(), id).name);
function readable(c: ActivityChange): ActivityChange {
  const db = getDb();
  const map = (ids: string[], f: (id: string) => string | undefined) =>
    ids.map((id) => f(id) ?? 'deleted');
  if (c.field === 'labelIds') {
    const label = (id: string) => db.labels.find((l) => l.id === id)?.name;
    return {
      field: 'labels',
      from: map(c.from as string[], label),
      to: map(c.to as string[], label),
    };
  }
  if (c.field === 'dependsOnTaskIds') {
    const key = (id: string) => db.tasks.find((t) => t.id === id)?.key;
    return {
      field: 'dependencies',
      from: map(c.from as string[], key),
      to: map(c.to as string[], key),
    };
  }
  if (c.field === 'parentTaskId') {
    const key = (id: string | null) =>
      id ? (db.tasks.find((t) => t.id === id)?.key ?? 'deleted') : null;
    return { field: 'parent', from: key(c.from as string | null), to: key(c.to as string | null) };
  }
  return c;
}

const createSchema = z
  .object(taskFields)
  .partial()
  .required({ title: true, stageId: true })
  .refine(datesOk, datesIssue);

const updateSchema = z.object(taskFields).partial().refine(datesOk, datesIssue);

export function registerTasks(router: MockRouter) {
  router.add('GET /projects/:projectId/tasks', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!);
    const db = getDb();
    const rows = filterTasks(
      alive(db.tasks).filter((t) => t.projectId === project.id),
      ctx.query,
    );
    const stageOrder = new Map(alive(db.stages).map((s) => [s.id, s.order]));
    const { data, meta } = list(rows, ctx.query, {
      sortBy: {
        key: (t) => Number(t.key.split('-').pop()),
        title: (t) => t.title,
        priority: (t) => PRIORITY_RANK[t.priority],
        dueDate: (t) => t.dueDate,
        createdAt: (t) => t.createdAt,
        updatedAt: (t) => t.updatedAt,
        stage: (t) => (stageOrder.get(t.stageId) ?? 0) * 10_000 + t.order,
      },
      defaultSort: 'stage:asc',
    });
    return ok(
      data.map((t) => toTask(db, t)),
      meta,
    );
  });

  router.add('GET /projects/:projectId/board', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!);
    const db = getDb();
    const tasks = filterTasks(
      alive(db.tasks).filter((t) => t.projectId === project.id),
      ctx.query,
    );
    const stages = alive(db.stages)
      .filter((s) => s.projectId === project.id)
      .sort((a, b) => a.order - b.order)
      .map((s) => ({
        ...toStage(db, s),
        tasks: tasks
          .filter((t) => t.stageId === s.id)
          .sort((a, b) => a.order - b.order)
          .map((t) => toTask(db, t)),
      }));
    return ok<Board>({ stages });
  });

  router.add('POST /projects/:projectId/tasks', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!, 'task.write');
    const input = parseBody(createSchema, ctx.body);
    const stage = loadStageIn(project.id, input.stageId);
    checkRefs(project.id, input);
    const now = nowIso();
    project.taskSeq += 1; // rule 2: keys are never reused
    const task: TaskRecord = {
      id: newId(),
      projectId: project.id,
      stageId: stage.id,
      parentTaskId: input.parentTaskId ?? null,
      key: `${project.key}-${project.taskSeq}`,
      title: input.title,
      description: input.description ?? null,
      type: input.type ?? 'TASK',
      priority: input.priority ?? 'MEDIUM',
      order: 0,
      assigneeIds: [...new Set(input.assigneeIds ?? [])],
      reporterId: user.id,
      labelIds: input.labelIds ?? [],
      startDate: input.startDate ?? null,
      dueDate: input.dueDate ?? null,
      estimateMinutes: input.estimateMinutes ?? null,
      storyPoints: input.storyPoints ?? null,
      dependsOnTaskIds: input.dependsOnTaskIds ?? [],
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    getDb().tasks.push(task);
    placeTask(task, stage);
    project.updatedAt = now;
    logTask(user, task, 'CREATED');
    notifyAssigned(task, task.assigneeIds, user);
    const warning = wipWarning(stage);
    return created(toTask(getDb(), task), warning ? { warning } : undefined);
  });

  router.add('GET /tasks/:taskId', (ctx) => {
    const user = requireUser(ctx);
    const task = loadTask(ctx.params.taskId!);
    projectAccess(user, task.projectId);
    return ok(toTask(getDb(), task));
  });

  router.add('PATCH /tasks/:taskId', (ctx) => {
    const user = requireUser(ctx);
    const task = loadTask(ctx.params.taskId!);
    projectAccess(user, task.projectId, 'task.write');
    const { stageId, assigneeIds, ...input } = parseBody(updateSchema, ctx.body);
    checkRefs(task.projectId, { ...input, assigneeIds }, task.id);
    // dates are validated against the stored values too (e.g. only dueDate sent)
    if (!datesOk({ startDate: task.startDate, dueDate: task.dueDate, ...input })) {
      fail('VALIDATION_ERROR', datesIssue.message, [
        { field: 'dueDate', message: datesIssue.message },
      ]);
    }
    const before = { ...task };
    Object.assign(task, input, { updatedAt: nowIso() });
    const changes = diff(before, task, [...TRACKED]).map(readable);
    if (changes.length) logTask(user, task, 'UPDATED', changes);

    if (assigneeIds) {
      const next = [...new Set(assigneeIds)];
      const added = next.filter((id) => !before.assigneeIds.includes(id));
      task.assigneeIds = next;
      if (added.length || next.length !== before.assigneeIds.length) {
        logTask(user, task, 'ASSIGNED', [
          { field: 'assignees', from: names(before.assigneeIds), to: names(next) },
        ]);
      }
      notifyAssigned(task, added, user);
    }
    let warning: string | undefined;
    if (stageId && stageId !== task.stageId) {
      const from = loadStageIn(task.projectId, task.stageId);
      const to = loadStageIn(task.projectId, stageId);
      placeTask(task, to);
      logTask(user, task, 'MOVED', [{ field: 'stage', from: from.name, to: to.name }]);
      warning = wipWarning(to);
    }
    emitTask(task, 'task.updated', user.id);
    return ok(toTask(getDb(), task), warning ? { warning } : undefined);
  });

  router.add('DELETE /tasks/:taskId', (ctx) => {
    const user = requireUser(ctx);
    const task = loadTask(ctx.params.taskId!);
    projectAccess(user, task.projectId, 'task.delete');
    const db = getDb();
    const now = nowIso();
    task.deletedAt = now;
    for (const s of db.subtasks) if (s.taskId === task.id) s.deletedAt ??= now;
    for (const t of db.tasks) {
      t.dependsOnTaskIds = t.dependsOnTaskIds.filter((id) => id !== task.id);
      if (t.parentTaskId === task.id) t.parentTaskId = null;
    }
    logTask(user, task, 'DELETED');
    return success();
  });
}
