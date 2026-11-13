import type { Label, Project, ProjectMember, Stage } from '@/types/api';
import { getDb } from '../db';
import { call, loginAs, resetMock } from '../test-utils';

beforeEach(resetMock);
const tokenOf = async (who: string) => (await loginAs(`${who}@taskflow.test`)).tokens.accessToken;
const projectByKey = (key: string) => getDb().projects.find((p) => p.key === key)!;

describe('projects (4.3)', () => {
  it('seeds 6 projects with tasks, stages and computed progress', async () => {
    const admin = await tokenOf('admin');
    const res = await call<Project[]>('GET', '/projects', {
      token: admin,
      query: { pageSize: 50 },
    });
    expect(res.body.meta?.total).toBe(6);
    const int = res.body.data.find((p) => p.key === 'INT')!;
    expect(int).toMatchObject({ status: 'COMPLETED', progress: 100 });
    const web = res.body.data.find((p) => p.key === 'WEB')!;
    expect(web.taskCount).toBe(22);
    expect(web.progress).toBe(Math.round((web.completedTaskCount / web.taskCount) * 100));
  });

  it('only shows member projects to non-admins, with filters and favorites', async () => {
    const guest = await tokenOf('guest');
    const res = await call<Project[]>('GET', '/projects', { token: guest });
    expect(res.body.data.map((p) => p.key).sort()).toEqual(['MKT', 'WEB']);
    const forbidden = await call('GET', `/projects/${projectByKey('MOB').id}`, { token: guest });
    expect(forbidden.body.error?.code).toBe('FORBIDDEN');

    const manager = await tokenOf('manager');
    const favs = await call<Project[]>('GET', '/projects', {
      token: manager,
      query: { favorite: true },
    });
    expect(favs.body.data.map((p) => p.key).sort()).toEqual(['MOB', 'WEB']);
    const onHold = await call<Project[]>('GET', '/projects', {
      token: manager,
      query: { status: 'ON_HOLD' },
    });
    expect(onHold.body.data.map((p) => p.key)).toEqual(['DMG']);
  });

  it('creates default stages, owner membership and a project channel (rule 1)', async () => {
    const member = await tokenOf('member');
    const res = await call<Project>('POST', '/projects', {
      token: member,
      body: { name: 'Docs Hub', key: 'doc', memberIds: [getDb().users[5]!.id] },
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      key: 'DOC',
      memberCount: 2,
      progress: 0,
      health: 'ON_TRACK',
    });
    const id = res.body.data.id;
    const stages = await call<Stage[]>('GET', `/projects/${id}/stages`, { token: member });
    expect(stages.body.data.map((s) => [s.name, s.category])).toEqual([
      ['To Do', 'TODO'],
      ['In Progress', 'IN_PROGRESS'],
      ['Review', 'REVIEW'],
      ['Done', 'DONE'],
    ]);
    expect(getDb().channels.find((c) => c.projectId === id)?.type).toBe('PROJECT');
    expect(getDb().activity.some((a) => a.entityId === id && a.action === 'CREATED')).toBe(true);

    const dup = await call('POST', '/projects', { token: member, body: { name: 'X', key: 'DOC' } });
    expect(dup.status).toBe(409);
    const guest = await call('POST', '/projects', {
      token: await tokenOf('guest'),
      body: { name: 'X', key: 'GST' },
    });
    expect(guest.status).toBe(403);
  });

  it('enforces project roles on update, archive and delete', async () => {
    const web = projectByKey('WEB');
    const contributor = await tokenOf('member');
    expect(
      (await call('PATCH', `/projects/${web.id}`, { token: contributor, body: { name: 'x' } }))
        .status,
    ).toBe(403);
    const manager = await tokenOf('maya.chen'); // project MANAGER on WEB
    const patched = await call<Project>('PATCH', `/projects/${web.id}`, {
      token: manager,
      body: { status: 'ON_HOLD' },
    });
    expect(patched.body.data.status).toBe('ON_HOLD');
    expect(getDb().activity.at(-1)).toMatchObject({
      action: 'STATUS_CHANGED',
      changes: [{ field: 'status', from: 'ACTIVE', to: 'ON_HOLD' }],
    });
    expect((await call('DELETE', `/projects/${web.id}`, { token: manager })).status).toBe(403);
    const archived = await call<Project>('POST', `/projects/${web.id}/archive`, { token: manager });
    expect(archived.body.data.status).toBe('ARCHIVED');
    const owner = await tokenOf('manager');
    expect((await call('DELETE', `/projects/${web.id}`, { token: owner })).status).toBe(200);
    expect((await call('GET', `/projects/${web.id}`, { token: owner })).status).toBe(404);
  });

  it('toggles favorites and duplicates with tasks under a new key', async () => {
    const t = await tokenOf('member');
    const mob = projectByKey('MOB');
    expect((await call('POST', `/projects/${mob.id}/favorite`, { token: t })).body.data).toEqual({
      isFavorite: true,
    });
    expect(
      (await call<Project>('GET', `/projects/${mob.id}`, { token: t })).body.data.isFavorite,
    ).toBe(true);
    await call('DELETE', `/projects/${mob.id}/favorite`, { token: t });
    expect(
      (await call<Project>('GET', `/projects/${mob.id}`, { token: t })).body.data.isFavorite,
    ).toBe(false);

    const copy = await call<Project>('POST', `/projects/${mob.id}/duplicate`, {
      token: t,
      body: { name: 'Mobile v3', includeTasks: true },
    });
    expect(copy.body.data).toMatchObject({ key: 'MOB2', name: 'Mobile v3', taskCount: 20 });
    const tasks = getDb().tasks.filter((x) => x.projectId === copy.body.data.id);
    expect(tasks.map((x) => x.key)).toContain('MOB2-20');
  });
});

describe('members (4.4)', () => {
  it('adds, changes and removes members with owner safeguards', async () => {
    const web = projectByKey('WEB');
    const owner = await tokenOf('manager');
    const newbie = getDb().users.find((u) => u.email === 'hana.suzuki@taskflow.test')!;
    const added = await call<ProjectMember>('POST', `/projects/${web.id}/members`, {
      token: owner,
      body: { userId: newbie.id, role: 'VIEWER' },
    });
    expect(added.status).toBe(201);
    expect(getDb().channels.find((c) => c.projectId === web.id)!.memberIds).toContain(newbie.id);
    expect(
      (
        await call('POST', `/projects/${web.id}/members`, {
          token: owner,
          body: { userId: newbie.id, role: 'VIEWER' },
        })
      ).status,
    ).toBe(409);

    const pm = await tokenOf('maya.chen');
    const promote = await call('PATCH', `/projects/${web.id}/members/${added.body.data.id}`, {
      token: pm,
      body: { role: 'OWNER' },
    });
    expect(promote.status).toBe(403);

    const members = (
      await call<ProjectMember[]>('GET', `/projects/${web.id}/members`, { token: owner })
    ).body.data;
    const ownerMember = members.find((m) => m.role === 'OWNER')!;
    const demote = await call('PATCH', `/projects/${web.id}/members/${ownerMember.id}`, {
      token: owner,
      body: { role: 'MANAGER' },
    });
    expect(demote.status).toBe(409);
    expect(
      (await call('DELETE', `/projects/${web.id}/members/${added.body.data.id}`, { token: pm }))
        .status,
    ).toBe(200);
  });
});

describe('stages & labels (4.5, 4.6)', () => {
  it('appends, reorders and validates stages', async () => {
    const web = projectByKey('WEB');
    const t = await tokenOf('manager');
    const created = await call<Stage>('POST', `/projects/${web.id}/stages`, {
      token: t,
      body: { name: 'Blocked', category: 'IN_PROGRESS', wipLimit: 2 },
    });
    expect(created.body.data).toMatchObject({ order: 6, wipLimit: 2, taskCount: 0 });
    const stages = (await call<Stage[]>('GET', `/projects/${web.id}/stages`, { token: t })).body
      .data;
    const reversed = stages.map((s) => s.id).reverse();
    const res = await call<Stage[]>('PUT', `/projects/${web.id}/stages/reorder`, {
      token: t,
      body: { stageIds: reversed },
    });
    expect(res.body.data.map((s) => s.id)).toEqual(reversed);
    const bad = await call('PUT', `/projects/${web.id}/stages/reorder`, {
      token: t,
      body: { stageIds: reversed.slice(1) },
    });
    expect(bad.status).toBe(422);
    expect(
      (
        await call('POST', `/projects/${web.id}/stages`, {
          token: await tokenOf('member'),
          body: { name: 'X', category: 'TODO' },
        })
      ).status,
    ).toBe(403);
  });

  it('requires moveTasksTo for stages with tasks and sets completedAt when moving into DONE (rules 3, 5)', async () => {
    const mob = projectByKey('MOB');
    const t = await tokenOf('manager');
    const stages = (await call<Stage[]>('GET', `/projects/${mob.id}/stages`, { token: t })).body
      .data;
    const todo = stages.find((s) => s.category === 'TODO')!;
    const done = stages.find((s) => s.category === 'DONE')!;
    expect(todo.taskCount).toBeGreaterThan(0);
    const missing = await call('DELETE', `/stages/${todo.id}`, { token: t });
    expect(missing.body.error?.code).toBe('VALIDATION_ERROR');
    expect(
      (await call('DELETE', `/stages/${todo.id}`, { token: t, query: { moveTasksTo: done.id } }))
        .status,
    ).toBe(200);
    const moved = getDb().tasks.filter((x) => x.stageId === done.id && !x.deletedAt);
    expect(moved.length).toBe(done.taskCount + todo.taskCount);
    expect(moved.every((x) => x.completedAt)).toBe(true);
  });

  it('manages labels; deleting one detaches it from tasks', async () => {
    const web = projectByKey('WEB');
    const contributor = await tokenOf('member');
    const label = await call<Label>('POST', `/projects/${web.id}/labels`, {
      token: contributor,
      body: { name: 'Perf', color: '#123456' },
    });
    expect(label.status).toBe(201);
    expect(
      (await call('DELETE', `/labels/${label.body.data.id}`, { token: contributor })).status,
    ).toBe(403);
    const used = getDb().labels.find(
      (l) => l.projectId === web.id && getDb().tasks.some((x) => x.labelIds.includes(l.id)),
    )!;
    expect(
      (await call('DELETE', `/labels/${used.id}`, { token: await tokenOf('manager') })).status,
    ).toBe(200);
    expect(getDb().tasks.some((x) => x.labelIds.includes(used.id))).toBe(false);
  });
});
