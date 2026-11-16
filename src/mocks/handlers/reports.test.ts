import type {
  BurndownPoint,
  DashboardSummary,
  ProjectSummaryReport,
  TimeReportRow,
  VelocityPoint,
  WorkloadRow,
} from '@/types/api';
import { getDb } from '../db';
import { handle } from '../server';
import { call, loginAs, resetMock } from '../test-utils';
import { toCsv } from './reports';

const NOW = new Date('2026-11-13T10:00:00Z');
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  resetMock();
});
afterEach(() => vi.useRealTimers());

const tokenOf = async (who: string) => (await loginAs(`${who}@taskflow.test`)).tokens.accessToken;
const web = () => getDb().projects.find((p) => p.key === 'WEB')!;

describe('dashboard (4.16)', () => {
  it('summarises the caller’s own tasks', async () => {
    const token = await tokenOf('member');
    const me = getDb().users.find((u) => u.email === 'member@taskflow.test')!;
    const res = await call<DashboardSummary>('GET', '/dashboard', { token });
    expect(res.status).toBe(200);
    const d = res.body.data;
    const open = getDb().tasks.filter(
      (t) => !t.deletedAt && !t.completedAt && t.assigneeIds.includes(me.id),
    );
    expect(d.myOpenTasks).toBe(open.length);
    expect(d.overdueTasks).toBeLessThanOrEqual(d.myOpenTasks);
    expect(d.tasksByStageCategory.map((c) => c.category)).toEqual([
      'TODO',
      'IN_PROGRESS',
      'REVIEW',
      'DONE',
    ]);
    expect(d.upcomingDeadlines.every((t) => t.dueDate! >= '2026-11-13')).toBe(true);
    expect(d.recentActivity.length).toBeLessThanOrEqual(10);
  });
});

describe('project reports', () => {
  it('summary counts add up', async () => {
    const token = await tokenOf('admin');
    const res = await call<ProjectSummaryReport>('GET', `/reports/project/${web().id}/summary`, {
      token,
    });
    const s = res.body.data;
    expect(s.tasksByStage.reduce((n, x) => n + x.count, 0)).toBe(s.totalTasks);
    expect(s.tasksByPriority.reduce((n, x) => n + x.count, 0)).toBe(s.totalTasks);
    expect(s.completed).toBeLessThanOrEqual(s.totalTasks);
  });

  it('burndown has one point per day and the ideal line reaches 0', async () => {
    const token = await tokenOf('admin');
    const res = await call<BurndownPoint[]>('GET', `/reports/project/${web().id}/burndown`, {
      token,
      query: { from: '2026-11-01', to: '2026-11-10' },
    });
    expect(res.body.data).toHaveLength(10);
    expect(res.body.data.at(-1)!.ideal).toBe(0);
    expect(res.body.data[0]!.ideal).toBe(res.body.data[0]!.remaining);
    const bad = await call('GET', `/reports/project/${web().id}/burndown`, {
      token,
      query: { from: '2026-11-10', to: '2026-11-01' },
    });
    expect(bad.status).toBe(422);
  });

  it('velocity returns N Monday-based weeks ending this week', async () => {
    const token = await tokenOf('admin');
    const res = await call<VelocityPoint[]>('GET', `/reports/project/${web().id}/velocity`, {
      token,
    });
    expect(res.body.data).toHaveLength(8);
    expect(res.body.data.at(-1)!.weekStart).toBe('2026-11-09');
    const bad = await call('GET', `/reports/project/${web().id}/velocity`, {
      token,
      query: { weeks: 0 },
    });
    expect(bad.status).toBe(422);
  });
});

describe('team reports are MANAGER+ (§5)', () => {
  it('forbids members', async () => {
    const token = await tokenOf('member');
    for (const path of ['/reports/workload', '/reports/time', '/reports/export'])
      expect((await call('GET', path, { token, query: { type: 'time' } })).status).toBe(403);
  });

  it('time report totals match the entries in range', async () => {
    const token = await tokenOf('admin');
    const range = { from: '2026-10-01', to: '2026-10-31' };
    const res = await call<TimeReportRow[]>('GET', '/reports/time', {
      token,
      query: { ...range, groupBy: 'day' },
    });
    const expected = getDb()
      .timeEntries.filter(
        (e) =>
          !e.deletedAt &&
          e.endedAt &&
          e.startedAt.slice(0, 10) >= range.from &&
          e.startedAt.slice(0, 10) <= range.to,
      )
      .reduce((n, e) => n + e.durationMinutes, 0);
    expect(res.body.data.reduce((n, r) => n + r.totalMinutes, 0)).toBe(expected);
    const days = res.body.data.map((r) => r.key);
    expect(days).toEqual([...days].sort());
    const bad = await call('GET', '/reports/time', { token, query: { groupBy: 'week' } });
    expect(bad.status).toBe(422);
  });

  it('workload lists project members, busiest first', async () => {
    const token = await tokenOf('manager');
    const res = await call<WorkloadRow[]>('GET', '/reports/workload', { token });
    expect(res.status).toBe(200);
    const open = res.body.data.map((r) => r.openTasks);
    expect(open).toEqual([...open].sort((a, b) => b - a));
  });

  it('exports CSV', async () => {
    const token = await tokenOf('admin');
    const res = await handle({
      method: 'GET',
      path: '/reports/export',
      query: new URLSearchParams({ type: 'tasks', projectId: web().id }),
      body: undefined,
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    // jsdom's Blob has no .text(); FileReader works everywhere
    const text = await new Promise<string>((r) => {
      const fr = new FileReader();
      fr.onload = () => r(fr.result as string);
      fr.readAsText(res.blob!);
    });
    expect(text.split('\r\n')[0]).toBe('Key,Title,Stage,Priority,Assignees,Due,Completed');
    const xlsx = await call('GET', '/reports/export', {
      token,
      query: { type: 'time', format: 'xlsx' },
    });
    expect(xlsx.status).toBe(422);
  });

  it('quotes CSV cells and defuses formulas', () => {
    expect(toCsv([['a,b', 'say "hi"', '=SUM(A1)', 3]])).toBe('"a,b","say ""hi""",\'=SUM(A1),3\r\n');
  });
});

describe('mock dev controls', () => {
  it('are admin-only and reset reseeds the DB', async () => {
    const member = await tokenOf('member');
    expect((await call('POST', '/_mock/reset', { token: member })).status).toBe(403);
    const { tokens } = await loginAs('admin@taskflow.test');
    const admin = tokens.accessToken;
    getDb().projects[0]!.name = 'Changed';
    expect((await call('POST', '/_mock/reset', { token: admin })).status).toBe(200);
    expect(getDb().projects[0]!.name).not.toBe('Changed');
    // sessions are gone: the refresh token no longer works
    const refresh = await call('POST', '/auth/refresh', {
      body: { refreshToken: tokens.refreshToken },
    });
    expect(refresh.status).toBe(401);
  });
});
