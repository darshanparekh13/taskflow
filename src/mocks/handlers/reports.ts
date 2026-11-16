import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns';
import { PRIORITIES, STAGE_CATEGORIES, TIME_GROUP_BY } from '@/types/api';
import type { TimeGroupBy } from '@/types/api';
import { alive, projectAccess, visibleProjects } from '../access';
import { authorize, requireUser } from '../auth';
import { getDb, type TaskRecord, type TimeEntryRecord, type UserRecord } from '../db';
import { fail, ok } from '../http';
import type { MockRouter } from '../router';
import { summaryOf, toActivity, toTask } from '../serialize';
import { taskName } from '../task-ops';

const day = (d: Date) => format(d, 'yyyy-MM-dd');
const today = () => day(new Date());
const isDateParam = (v: string | null) => !v || /^\d{4}-\d{2}-\d{2}/.test(v);

function range(q: URLSearchParams) {
  const from = q.get('from');
  const to = q.get('to');
  if (!isDateParam(from) || !isDateParam(to)) fail('VALIDATION_ERROR', 'from/to must be dates');
  if (from && to && from.slice(0, 10) > to.slice(0, 10))
    fail('VALIDATION_ERROR', 'from must be before to');
  return { from: from?.slice(0, 10), to: to?.slice(0, 10) };
}

const inRange = (iso: string, { from, to }: { from?: string; to?: string }) =>
  (!from || iso.slice(0, 10) >= from) && (!to || iso.slice(0, 10) <= to);

const isOverdue = (t: TaskRecord, now = today()) =>
  !t.completedAt && !!t.dueDate && t.dueDate < now;
const projectTasks = (projectId: string) =>
  alive(getDb().tasks).filter((t) => t.projectId === projectId);

/** Projects in scope for MANAGER+ reports: visible ones, optionally narrowed to one. */
function reportScope(user: UserRecord, q: URLSearchParams) {
  authorize(user, 'report.view');
  const projectId = q.get('projectId');
  if (projectId) return new Set([projectAccess(user, projectId).project.id]);
  return new Set(visibleProjects(user).map((p) => p.id));
}

function workload(user: UserRecord, q: URLSearchParams) {
  const db = getDb();
  const scope = reportScope(user, q);
  const r = range(q);
  const userIds = new Set(
    db.members.filter((m) => !m.deletedAt && scope.has(m.projectId)).map((m) => m.userId),
  );
  const open = alive(db.tasks).filter((t) => scope.has(t.projectId) && !t.completedAt);
  const entries = alive(db.timeEntries).filter(
    (e) => scope.has(e.projectId) && e.endedAt && inRange(e.startedAt, r),
  );
  return [...userIds]
    .filter((id) => db.users.some((u) => u.id === id && !u.deletedAt))
    .map((id) => {
      const mine = open.filter((t) => t.assigneeIds.includes(id));
      return {
        user: summaryOf(db, id),
        openTasks: mine.length,
        estimateMinutes: mine.reduce((n, t) => n + (t.estimateMinutes ?? 0), 0),
        loggedMinutes: entries
          .filter((e) => e.userId === id)
          .reduce((n, e) => n + e.durationMinutes, 0),
      };
    })
    .sort((a, b) => b.openTasks - a.openTasks || a.user.name.localeCompare(b.user.name));
}

function timeReport(user: UserRecord, q: URLSearchParams) {
  const db = getDb();
  const scope = reportScope(user, q);
  const r = range(q);
  const groupBy = (q.get('groupBy') ?? 'user') as TimeGroupBy;
  if (!TIME_GROUP_BY.includes(groupBy))
    fail('VALIDATION_ERROR', `groupBy must be one of ${TIME_GROUP_BY.join(', ')}`);
  const entries = alive(db.timeEntries).filter(
    (e) =>
      scope.has(e.projectId) &&
      e.endedAt &&
      (!q.get('userId') || e.userId === q.get('userId')) &&
      inRange(e.startedAt, r),
  );
  const keyOf = (e: TimeEntryRecord) =>
    groupBy === 'user'
      ? e.userId
      : groupBy === 'project'
        ? e.projectId
        : groupBy === 'task'
          ? e.taskId
          : e.startedAt.slice(0, 10);
  const labelOf = (key: string) => {
    if (groupBy === 'user') return summaryOf(db, key).name;
    if (groupBy === 'project') return db.projects.find((p) => p.id === key)?.name ?? 'Unknown';
    if (groupBy === 'task') {
      const t = db.tasks.find((x) => x.id === key);
      return t ? taskName(t) : 'Unknown';
    }
    return key;
  };
  const rows = new Map<string, { totalMinutes: number; billableMinutes: number }>();
  for (const e of entries) {
    const row = rows.get(keyOf(e)) ?? { totalMinutes: 0, billableMinutes: 0 };
    row.totalMinutes += e.durationMinutes;
    if (e.isBillable) row.billableMinutes += e.durationMinutes;
    rows.set(keyOf(e), row);
  }
  return [...rows]
    .map(([key, v]) => ({ key, label: labelOf(key), ...v }))
    .sort((a, b) =>
      groupBy === 'day' ? a.key.localeCompare(b.key) : b.totalMinutes - a.totalMinutes,
    );
}

/** RFC 4180 quoting; leading =+-@ is prefixed so spreadsheets don't run it as a formula. */
const cell = (v: string | number) => {
  const s = String(v);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
export const toCsv = (rows: (string | number)[][]) =>
  rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';

const hours = (m: number) => (m / 60).toFixed(2);

function exportRows(user: UserRecord, q: URLSearchParams): (string | number)[][] {
  const type = q.get('type');
  if (type === 'time')
    return [
      ['Group', 'Total hours', 'Billable hours'],
      ...timeReport(user, q).map((r) => [r.label, hours(r.totalMinutes), hours(r.billableMinutes)]),
    ];
  if (type === 'workload')
    return [
      ['User', 'Open tasks', 'Estimate hours', 'Logged hours'],
      ...workload(user, q).map((r) => [
        r.user.name,
        r.openTasks,
        hours(r.estimateMinutes),
        hours(r.loggedMinutes),
      ]),
    ];
  if (type === 'tasks') {
    const projectId = q.get('projectId') ?? fail('VALIDATION_ERROR', 'projectId is required');
    reportScope(user, q);
    const db = getDb();
    return [
      ['Key', 'Title', 'Stage', 'Priority', 'Assignees', 'Due', 'Completed'],
      ...projectTasks(projectId).map((t) => [
        t.key,
        t.title,
        db.stages.find((s) => s.id === t.stageId)?.name ?? '',
        t.priority,
        t.assigneeIds.map((id) => summaryOf(db, id).name).join('; '),
        t.dueDate ?? '',
        t.completedAt?.slice(0, 10) ?? '',
      ]),
    ];
  }
  return fail('VALIDATION_ERROR', 'type must be time, workload or tasks');
}

export function registerReports(router: MockRouter) {
  router.add('GET /dashboard', (ctx) => {
    const user = requireUser(ctx);
    const db = getDb();
    const projects = visibleProjects(user);
    const ids = new Set(projects.map((p) => p.id));
    const mine = alive(db.tasks).filter(
      (t) => ids.has(t.projectId) && t.assigneeIds.includes(user.id),
    );
    const open = mine.filter((t) => !t.completedAt);
    const now = today();
    const weekEnd = day(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), 6));
    const weekStart = day(startOfWeek(new Date(), { weekStartsOn: 1 }));
    const categoryOf = (t: TaskRecord) => db.stages.find((s) => s.id === t.stageId)?.category;
    return ok({
      myOpenTasks: open.length,
      overdueTasks: open.filter((t) => isOverdue(t, now)).length,
      dueThisWeek: open.filter((t) => t.dueDate && t.dueDate >= now && t.dueDate <= weekEnd).length,
      activeProjects: projects.filter((p) => p.status === 'ACTIVE').length,
      tasksByStageCategory: STAGE_CATEGORIES.map((category) => ({
        category,
        count: mine.filter((t) => categoryOf(t) === category).length,
      })),
      recentActivity: db.activity
        .filter((a) => a.projectId && ids.has(a.projectId))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 10)
        .map((a) => toActivity(db, a)),
      upcomingDeadlines: open
        .filter((t) => t.dueDate && t.dueDate >= now)
        .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))
        .slice(0, 8)
        .map((t) => toTask(db, t)),
      hoursLoggedThisWeek:
        Math.round(
          (alive(db.timeEntries)
            .filter(
              (e) =>
                e.userId === user.id &&
                e.endedAt &&
                inRange(e.startedAt, { from: weekStart, to: weekEnd }),
            )
            .reduce((n, e) => n + e.durationMinutes, 0) /
            60) *
            10,
        ) / 10,
    });
  });

  router.add('GET /reports/project/:projectId/summary', (ctx) => {
    const { project } = projectAccess(requireUser(ctx), ctx.params.projectId!);
    const db = getDb();
    const tasks = projectTasks(project.id);
    const done = tasks.filter((t) => t.completedAt);
    const cycle = done.map((t) => (Date.parse(t.completedAt!) - Date.parse(t.createdAt)) / 864e5);
    const members = db.members.filter((m) => m.projectId === project.id && !m.deletedAt);
    return ok({
      totalTasks: tasks.length,
      completed: done.length,
      overdue: tasks.filter((t) => isOverdue(t)).length,
      avgCycleTimeDays: cycle.length
        ? Math.round((cycle.reduce((a, b) => a + b, 0) / cycle.length) * 10) / 10
        : 0,
      tasksByStage: alive(db.stages)
        .filter((s) => s.projectId === project.id)
        .sort((a, b) => a.order - b.order)
        .map((s) => ({
          stageId: s.id,
          name: s.name,
          count: tasks.filter((t) => t.stageId === s.id).length,
        })),
      tasksByPriority: PRIORITIES.map((priority) => ({
        priority,
        count: tasks.filter((t) => t.priority === priority).length,
      })),
      tasksByAssignee: members.map((m) => {
        const theirs = tasks.filter((t) => t.assigneeIds.includes(m.userId));
        const doneCount = theirs.filter((t) => t.completedAt).length;
        return { user: summaryOf(db, m.userId), open: theirs.length - doneCount, done: doneCount };
      }),
    });
  });

  router.add('GET /reports/project/:projectId/burndown', (ctx) => {
    const { project } = projectAccess(requireUser(ctx), ctx.params.projectId!);
    const r = range(ctx.query);
    const to = r.to ?? today();
    const from = r.from ?? day(addDays(parseISO(to), -29));
    const span = differenceInCalendarDays(parseISO(to), parseISO(from));
    if (span > 366) fail('VALIDATION_ERROR', 'Range is limited to one year');
    const tasks = projectTasks(project.id);
    const remainingOn = (d: string) =>
      tasks.filter(
        (t) => t.createdAt.slice(0, 10) <= d && (!t.completedAt || t.completedAt.slice(0, 10) > d),
      ).length;
    const start = remainingOn(from);
    return ok(
      Array.from({ length: span + 1 }, (_, i) => {
        const date = day(addDays(parseISO(from), i));
        const ideal = span ? Math.round(start * (1 - i / span) * 10) / 10 : 0;
        return { date, remaining: remainingOn(date), ideal };
      }),
    );
  });

  router.add('GET /reports/project/:projectId/velocity', (ctx) => {
    const { project } = projectAccess(requireUser(ctx), ctx.params.projectId!);
    const weeks = Number(ctx.query.get('weeks') ?? 8);
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52)
      fail('VALIDATION_ERROR', 'weeks must be 1–52');
    const done = projectTasks(project.id).filter((t) => t.completedAt);
    const thisWeek = startOfWeek(new Date(), { weekStartsOn: 1 });
    return ok(
      Array.from({ length: weeks }, (_, i) => {
        const weekStart = day(addDays(thisWeek, (i - weeks + 1) * 7));
        const inWeek = done.filter((t) =>
          inRange(t.completedAt!, { from: weekStart, to: day(addDays(parseISO(weekStart), 6)) }),
        );
        return {
          weekStart,
          completedTasks: inWeek.length,
          completedPoints: inWeek.reduce((n, t) => n + (t.storyPoints ?? 0), 0),
        };
      }),
    );
  });

  router.add('GET /reports/workload', (ctx) => ok(workload(requireUser(ctx), ctx.query)));
  router.add('GET /reports/time', (ctx) => ok(timeReport(requireUser(ctx), ctx.query)));

  router.add('GET /reports/export', (ctx) => {
    const user = requireUser(ctx);
    authorize(user, 'report.view');
    const fmt = ctx.query.get('format') ?? 'csv';
    if (fmt !== 'csv') fail('VALIDATION_ERROR', 'Only format=csv is supported');
    const csv = toCsv(exportRows(user, ctx.query));
    return { status: 200, body: null, blob: new Blob([csv], { type: 'text/csv' }) };
  });
}
