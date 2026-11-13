import type {
  ActivityLog,
  Notification,
  NotificationPreferences,
  Project,
  SearchResult,
  StatusUpdate,
} from '@/types/api';
import { getDb } from '../db';
import { call, loginAs, resetMock } from '../test-utils';

beforeEach(resetMock);
const tokenOf = async (who: string) => (await loginAs(`${who}@taskflow.test`)).tokens.accessToken;
const project = (key: string) => getDb().projects.find((p) => p.key === key)!;

describe('seed volumes (prompt §4)', () => {
  it('has 40+ notifications and 150+ activity rows', () => {
    expect(getDb().notifications.length).toBeGreaterThanOrEqual(40);
    expect(getDb().activity.length).toBeGreaterThanOrEqual(150);
    expect(
      getDb().statusUpdates.filter((u) => u.projectId === project('WEB').id).length,
    ).toBeGreaterThanOrEqual(3);
  });
});

describe('status updates (4.10)', () => {
  it('posting updates project health (rule 8) and notifies members', async () => {
    const web = project('WEB');
    const t = await tokenOf('member'); // contributor
    const res = await call<StatusUpdate>('POST', `/projects/${web.id}/status-updates`, {
      token: t,
      body: {
        health: 'OFF_TRACK',
        title: 'Slipping',
        summary: 'Vendor delay',
        blockers: ['Vendor'],
      },
    });
    expect(res.status).toBe(201);
    const p = await call<Project>('GET', `/projects/${web.id}`, { token: t });
    expect(p.body.data.health).toBe('OFF_TRACK');
    expect(
      getDb().notifications.some(
        (n) => n.entityId === res.body.data.id && n.type === 'STATUS_UPDATE',
      ),
    ).toBe(true);

    // author can edit; deleting it restores the previous update's health
    expect(
      (
        await call('PATCH', `/status-updates/${res.body.data.id}`, {
          token: t,
          body: { title: 'Edited' },
        })
      ).status,
    ).toBe(200);
    expect((await call('DELETE', `/status-updates/${res.body.data.id}`, { token: t })).status).toBe(
      200,
    );
    expect(getDb().projects.find((x) => x.id === web.id)!.health).toBe('AT_RISK');
  });

  it('lists newest first; reactions toggle; viewers may comment but not post', async () => {
    const web = project('WEB');
    const guest = await tokenOf('guest');
    const list = await call<StatusUpdate[]>('GET', `/projects/${web.id}/status-updates`, {
      token: guest,
    });
    const dates = list.body.data.map((u) => u.createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
    const id = list.body.data[0]!.id;
    const on = await call<StatusUpdate>('POST', `/status-updates/${id}/reactions`, {
      token: guest,
      body: { emoji: '🧪' },
    });
    expect(on.body.data.reactions.find((r) => r.emoji === '🧪')?.userIds).toHaveLength(1);
    const off = await call<StatusUpdate>('POST', `/status-updates/${id}/reactions`, {
      token: guest,
      body: { emoji: '🧪' },
    });
    expect(off.body.data.reactions.find((r) => r.emoji === '🧪')).toBeUndefined();
    expect(
      (
        await call('POST', `/status-updates/${id}/comments`, {
          token: guest,
          body: { body: 'nice' },
        })
      ).status,
    ).toBe(201);
    expect(
      (
        await call('POST', `/projects/${web.id}/status-updates`, {
          token: guest,
          body: { health: 'ON_TRACK', title: 'x', summary: 'y' },
        })
      ).status,
    ).toBe(403);
  });
});

describe('notifications (4.12)', () => {
  it('lists, counts, marks read and deletes only my notifications', async () => {
    const t = await tokenOf('member');
    const unread = (
      await call<{ count: number }>('GET', '/notifications/unread-count', { token: t })
    ).body.data.count;
    expect(unread).toBeGreaterThan(0);
    const page = await call<Notification[]>('GET', '/notifications', {
      token: t,
      query: { isRead: false },
    });
    expect(page.body.data.every((n) => !n.isRead)).toBe(true);
    await call('PATCH', `/notifications/${page.body.data[0]!.id}/read`, { token: t });
    expect(
      (await call<{ count: number }>('GET', '/notifications/unread-count', { token: t })).body.data
        .count,
    ).toBe(unread - 1);
    const all = await call<{ updated: number }>('POST', '/notifications/read-all', { token: t });
    expect(all.body.data.updated).toBe(unread - 1);
    const other = getDb().notifications.find(
      (n) => n.userId !== getDb().users.find((u) => u.email === 'member@taskflow.test')!.id,
    )!;
    expect((await call('DELETE', `/notifications/${other.id}`, { token: t })).status).toBe(404);
  });

  it('respects in-app preferences', async () => {
    const t = await tokenOf('member');
    const prefs = (
      await call<NotificationPreferences>('GET', '/notifications/preferences', { token: t })
    ).body.data;
    await call('PUT', '/notifications/preferences', {
      token: t,
      body: { ...prefs, TASK_ASSIGNED: { inApp: false, email: false } },
    });
    const before = getDb().notifications.length;
    const web = project('WEB');
    const me = getDb().users.find((u) => u.email === 'member@taskflow.test')!.id;
    const stage = getDb().stages.find((s) => s.projectId === web.id)!;
    await call('POST', `/projects/${web.id}/tasks`, {
      token: await tokenOf('manager'),
      body: { title: 'x', stageId: stage.id, assigneeIds: [me] },
    });
    expect(getDb().notifications.length).toBe(before);
  });
});

describe('activity (4.13) & search (4.17)', () => {
  it('filters project activity and scopes /activity to visible projects', async () => {
    const t = await tokenOf('manager');
    const web = project('WEB');
    const moved = await call<ActivityLog[]>('GET', `/projects/${web.id}/activity`, {
      token: t,
      query: { action: 'MOVED', entityType: 'TASK' },
    });
    expect(moved.body.data.length).toBeGreaterThan(0);
    expect(
      moved.body.data.every((a) => a.action === 'MOVED' && a.changes?.[0]?.field === 'stage'),
    ).toBe(true);
    const guestFeed = await call<ActivityLog[]>('GET', '/activity', {
      token: await tokenOf('guest'),
      query: { pageSize: 100 },
    });
    const allowed = new Set([project('WEB').id, project('MKT').id]);
    expect(guestFeed.body.data.every((a) => allowed.has(a.projectId!))).toBe(true);
  });

  it('searches visible projects/tasks/users, max 5 each', async () => {
    const guest = await tokenOf('guest');
    const res = await call<SearchResult>('GET', '/search', { token: guest, query: { q: 'a' } });
    expect(res.body.data.tasks.length).toBeLessThanOrEqual(5);
    expect(
      res.body.data.tasks.every((t) =>
        [project('WEB').id, project('MKT').id].includes(t.projectId),
      ),
    ).toBe(true);
    const mob = await call<SearchResult>('GET', '/search', {
      token: guest,
      query: { q: 'Mobile App' },
    }); // guest cannot see MOB
    expect(mob.body.data.projects).toHaveLength(0);
    const typed = await call<SearchResult>('GET', '/search', {
      token: guest,
      query: { q: 'Priya', types: 'user' },
    });
    expect(typed.body.data.users.map((u) => u.name)).toEqual(['Priya Shah']);
    expect(typed.body.data.tasks).toHaveLength(0);
    expect((await call('GET', '/search', { token: guest })).status).toBe(422);
    const msgs = await call<SearchResult>('GET', '/search', {
      token: guest,
      query: { q: 'the', types: 'message' },
    });
    const guestId = getDb().users.find((u) => u.email === 'guest@taskflow.test')!.id;
    const mine = new Set(
      getDb()
        .channels.filter((c) => c.memberIds.includes(guestId))
        .map((c) => c.id),
    );
    expect(msgs.body.data.messages.length).toBeGreaterThan(0);
    expect(msgs.body.data.messages.every((m) => mine.has(m.channelId))).toBe(true);
  });
});
