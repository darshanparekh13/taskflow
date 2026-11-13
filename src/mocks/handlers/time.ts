import { z } from 'zod';
import { alive, projectAccess, visibleProjects } from '../access';
import { requireUser } from '../auth';
import { getDb, nowIso, type TimeEntryRecord, type UserRecord } from '../db';
import { created, fail, notFound, ok, success } from '../http';
import { boolParam, list } from '../paging';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { toTimeEntry } from '../serialize';
import { loadTask } from '../task-ops';
import { parseBody } from '../validate';

const iso = z.string().datetime({ offset: true, message: 'Use an ISO date-time' });
const minutes = z
  .number()
  .int()
  .min(1, 'At least 1 minute')
  .max(24 * 60, 'At most 24 hours');
const between = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 60_000);

/** Fills in endedAt/duration from whichever was given; rejects inconsistent ranges. */
function resolveSpan(startedAt: string, endedAt?: string | null, durationMinutes?: number) {
  if (endedAt) {
    const d = between(startedAt, endedAt);
    if (d < 1)
      fail('VALIDATION_ERROR', 'End must be after start', [
        { field: 'endedAt', message: 'End must be after start' },
      ]);
    return { endedAt, durationMinutes: d };
  }
  if (durationMinutes)
    return {
      endedAt: new Date(Date.parse(startedAt) + durationMinutes * 60_000).toISOString(),
      durationMinutes,
    };
  return fail('VALIDATION_ERROR', 'Give an end time or a duration', [
    { field: 'durationMinutes', message: 'Required' },
  ]);
}

const running = (userId: string) =>
  alive(getDb().timeEntries).find((e) => e.userId === userId && !e.endedAt);

function stop(entry: TimeEntryRecord) {
  const now = nowIso();
  // a running timer always counts at least 1 minute
  Object.assign(entry, {
    endedAt: now,
    durationMinutes: Math.max(1, between(entry.startedAt, now)),
  });
}

function loadEntry(user: UserRecord, id: string) {
  const entry =
    getDb().timeEntries.find((e) => e.id === id && !e.deletedAt) ?? notFound('Time entry');
  // owner or MANAGER+
  projectAccess(user, entry.projectId, entry.userId === user.id ? 'project.read' : 'time.manage');
  return entry;
}

export function registerTime(router: MockRouter) {
  router.add('GET /tasks/:taskId/time-entries', (ctx) => {
    const task = loadTask(ctx.params.taskId!);
    projectAccess(requireUser(ctx), task.projectId);
    const rows = alive(getDb().timeEntries)
      .filter((e) => e.taskId === task.id)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    return ok(rows.map((e) => toTimeEntry(getDb(), e)));
  });

  router.add('POST /tasks/:taskId/time-entries', (ctx) => {
    const user = requireUser(ctx);
    const task = loadTask(ctx.params.taskId!);
    projectAccess(user, task.projectId, 'time.log');
    const input = parseBody(
      z.object({
        startedAt: iso,
        endedAt: iso.nullable().optional(),
        durationMinutes: minutes.optional(),
        description: z.string().trim().max(500).nullable().optional(),
        isBillable: z.boolean().optional(),
      }),
      ctx.body,
    );
    const entry: TimeEntryRecord = {
      id: newId(),
      taskId: task.id,
      projectId: task.projectId,
      userId: user.id,
      startedAt: input.startedAt,
      ...resolveSpan(input.startedAt, input.endedAt, input.durationMinutes),
      description: input.description || null,
      isBillable: input.isBillable ?? true,
      createdAt: nowIso(),
      deletedAt: null,
    };
    getDb().timeEntries.push(entry);
    return created(toTimeEntry(getDb(), entry));
  });

  router.add('POST /tasks/:taskId/timer/start', (ctx) => {
    const user = requireUser(ctx);
    const task = loadTask(ctx.params.taskId!);
    projectAccess(user, task.projectId, 'time.log');
    const current = running(user.id);
    if (current?.taskId === task.id) return ok(toTimeEntry(getDb(), current));
    if (current) stop(current); // rule 10: one running timer per user
    const now = nowIso();
    const entry: TimeEntryRecord = {
      id: newId(),
      taskId: task.id,
      projectId: task.projectId,
      userId: user.id,
      startedAt: now,
      endedAt: null,
      durationMinutes: 0,
      description: null,
      isBillable: true,
      createdAt: now,
      deletedAt: null,
    };
    getDb().timeEntries.push(entry);
    return created(toTimeEntry(getDb(), entry));
  });

  router.add('POST /tasks/:taskId/timer/stop', (ctx) => {
    const user = requireUser(ctx);
    const task = loadTask(ctx.params.taskId!);
    projectAccess(user, task.projectId, 'time.log');
    const current = running(user.id);
    if (!current || current.taskId !== task.id)
      return fail('CONFLICT', 'No timer is running for this task');
    stop(current);
    return ok(toTimeEntry(getDb(), current));
  });

  router.add('GET /me/timer', (ctx) => {
    const current = running(requireUser(ctx).id);
    return ok(current ? toTimeEntry(getDb(), current) : null);
  });

  router.add('PATCH /time-entries/:id', (ctx) => {
    const user = requireUser(ctx);
    const entry = loadEntry(user, ctx.params.id!);
    const input = parseBody(
      z
        .object({
          startedAt: iso,
          endedAt: iso.nullable(),
          durationMinutes: minutes,
          description: z.string().trim().max(500).nullable(),
          isBillable: z.boolean(),
        })
        .partial(),
      ctx.body,
    );
    const startedAt = input.startedAt ?? entry.startedAt;
    if (entry.endedAt || input.endedAt || input.durationMinutes) {
      // durationMinutes wins over the old end when only the duration changes
      const end = input.endedAt ?? (input.durationMinutes ? undefined : entry.endedAt);
      Object.assign(
        entry,
        resolveSpan(startedAt, end, input.durationMinutes ?? entry.durationMinutes),
      );
    }
    Object.assign(entry, {
      startedAt,
      ...(input.description !== undefined && { description: input.description || null }),
      ...(input.isBillable !== undefined && { isBillable: input.isBillable }),
    });
    return ok(toTimeEntry(getDb(), entry));
  });

  router.add('DELETE /time-entries/:id', (ctx) => {
    loadEntry(requireUser(ctx), ctx.params.id!).deletedAt = nowIso();
    return success();
  });

  router.add('GET /time-entries', (ctx) => {
    const user = requireUser(ctx);
    const q = ctx.query;
    const projects = new Set(visibleProjects(user).map((p) => p.id));
    const billable = boolParam(q, 'isBillable');
    const from = q.get('from');
    const to = q.get('to');
    const rows = alive(getDb().timeEntries).filter(
      (e) =>
        projects.has(e.projectId) &&
        (!q.get('projectId') || e.projectId === q.get('projectId')) &&
        (!q.get('userId') || e.userId === q.get('userId')) &&
        (billable === undefined || e.isBillable === billable) &&
        (!from || e.startedAt.slice(0, 10) >= from.slice(0, 10)) &&
        (!to || e.startedAt.slice(0, 10) <= to.slice(0, 10)),
    );
    const { data, meta } = list(rows, q, {
      sortBy: { startedAt: (e) => e.startedAt, durationMinutes: (e) => e.durationMinutes },
      defaultSort: 'startedAt:desc',
    });
    return ok(
      data.map((e) => toTimeEntry(getDb(), e)),
      meta,
    );
  });
}
