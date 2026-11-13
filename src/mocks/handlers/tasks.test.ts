import type { Board, Comment, Subtask, Task } from '@/types/api';
import { getDb } from '../db';
import { call, loginAs, resetMock } from '../test-utils';

beforeEach(resetMock);
const tokenOf = async (who: string) => (await loginAs(`${who}@taskflow.test`)).tokens.accessToken;
const project = (key: string) => getDb().projects.find((p) => p.key === key)!;
const stages = (key: string) =>
  getDb()
    .stages.filter((s) => s.projectId === project(key).id && !s.deletedAt)
    .sort((a, b) => a.order - b.order);
const userId = (email: string) => getDb().users.find((u) => u.email === email)!.id;

describe('tasks (4.7)', () => {
  it('creates tasks with sequential, never-reused keys (rule 2) and notifies assignees (rule 9)', async () => {
    const t = await tokenOf('manager');
    const web = project('WEB');
    const member = userId('member@taskflow.test');
    const a = await call<Task>('POST', `/projects/${web.id}/tasks`, {
      token: t,
      body: { title: 'First', stageId: stages('WEB')[0]!.id, assigneeIds: [member] },
    });
    expect(a.status).toBe(201);
    expect(a.body.data.key).toBe('WEB-23');
    expect(a.body.data.reporter.email).toBe('manager@taskflow.test');
    expect(getDb().notifications.at(-1)).toMatchObject({
      userId: member,
      type: 'TASK_ASSIGNED',
      entityId: a.body.data.id,
    });
    await call('DELETE', `/tasks/${a.body.data.id}`, { token: t });
    const b = await call<Task>('POST', `/projects/${web.id}/tasks`, {
      token: t,
      body: { title: 'Second', stageId: stages('WEB')[0]!.id },
    });
    expect(b.body.data.key).toBe('WEB-24');
  });

  it('validates references and permissions', async () => {
    const web = project('WEB');
    const t = await tokenOf('member');
    const outsider = userId('hana.suzuki@taskflow.test');
    const bad = await call('POST', `/projects/${web.id}/tasks`, {
      token: t,
      body: { title: 'X', stageId: stages('WEB')[0]!.id, assigneeIds: [outsider] },
    });
    expect(bad.body.error?.code).toBe('VALIDATION_ERROR');
    const otherStage = await call('POST', `/projects/${web.id}/tasks`, {
      token: t,
      body: { title: 'X', stageId: stages('MOB')[0]!.id },
    });
    expect(otherStage.status).toBe(422);
    const guest = await call('POST', `/projects/${web.id}/tasks`, {
      token: await tokenOf('guest'),
      body: { title: 'X', stageId: stages('WEB')[0]!.id },
    });
    expect(guest.status).toBe(403);
    const task = getDb().tasks.find((x) => x.projectId === web.id)!;
    expect((await call('DELETE', `/tasks/${task.id}`, { token: t })).status).toBe(403); // CONTRIBUTOR cannot delete
  });

  it('moves tasks, re-orders siblings and sets/clears completedAt (rule 3) with WIP warning (rule 4)', async () => {
    const t = await tokenOf('manager');
    const [, todo, inProgress, , , done] = stages('WEB');
    const task = getDb().tasks.find((x) => x.stageId === todo!.id)!;
    const moved = await call<Task>('PATCH', `/tasks/${task.id}/move`, {
      token: t,
      body: { stageId: done!.id, order: 0 },
    });
    expect(moved.body.data.completedAt).not.toBeNull();
    const doneOrders = getDb()
      .tasks.filter((x) => x.stageId === done!.id && !x.deletedAt)
      .map((x) => x.order)
      .sort((a, b) => a - b);
    expect(doneOrders).toEqual(doneOrders.map((_, i) => i));
    expect(moved.body.data.order).toBe(0);

    inProgress!.wipLimit = 1; // make the target stage full regardless of seed counts
    const back = await call<Task>('PATCH', `/tasks/${task.id}/move`, {
      token: t,
      body: { stageId: inProgress!.id, order: 0 },
    });
    expect(back.body.data.completedAt).toBeNull();
    expect(back.body.meta?.warning).toMatch(/WIP limit/);
    expect(getDb().activity.at(-1)).toMatchObject({
      action: 'MOVED',
      changes: [{ field: 'stage', from: 'Done', to: 'In Progress' }],
    });
  });

  it('filters the list and builds the board', async () => {
    const t = await tokenOf('manager');
    const web = project('WEB');
    const overdue = await call<Task[]>('GET', `/projects/${web.id}/tasks`, {
      token: t,
      query: { overdue: true, pageSize: 100 },
    });
    const today = new Date().toISOString().slice(0, 10);
    expect(overdue.body.data.every((x) => x.dueDate! < today && !x.completedAt)).toBe(true);
    const urgent = await call<Task[]>('GET', `/projects/${web.id}/tasks`, {
      token: t,
      query: { priority: 'URGENT', sort: 'key:asc' },
    });
    expect(urgent.body.data.every((x) => x.priority === 'URGENT')).toBe(true);
    const board = await call<Board>('GET', `/projects/${web.id}/board`, { token: t });
    expect(board.body.data.stages).toHaveLength(6);
    expect(board.body.data.stages.reduce((n, s) => n + s.tasks.length, 0)).toBe(22);
  });

  it('bulk actions are all-or-nothing and update counts', async () => {
    const t = await tokenOf('manager');
    const web = project('WEB');
    const ids = getDb()
      .tasks.filter((x) => x.projectId === web.id)
      .slice(0, 3)
      .map((x) => x.id);
    const res = await call('POST', '/tasks/bulk', {
      token: t,
      body: { taskIds: ids, action: 'SET_PRIORITY', payload: { priority: 'URGENT' } },
    });
    expect(res.body.data).toEqual({ updated: 3 });
    expect(
      getDb()
        .tasks.filter((x) => ids.includes(x.id))
        .every((x) => x.priority === 'URGENT'),
    ).toBe(true);
    // includes a task from a project the member cannot write to → nothing changes
    const member = await tokenOf('member');
    const mkt = getDb().tasks.find((x) => x.projectId === project('MKT').id)!;
    const denied = await call('POST', '/tasks/bulk', {
      token: member,
      body: { taskIds: [ids[0], mkt.id], action: 'SET_PRIORITY', payload: { priority: 'LOW' } },
    });
    expect(denied.status).toBe(403);
    expect(getDb().tasks.find((x) => x.id === ids[0])!.priority).toBe('URGENT');
  });

  it('lists my tasks across projects', async () => {
    const t = await tokenOf('member');
    const me = userId('member@taskflow.test');
    const res = await call<Task[]>('GET', '/me/tasks', {
      token: t,
      query: { status: 'open', pageSize: 100 },
    });
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((x) => x.assignees.some((a) => a.id === me) && !x.completedAt)).toBe(
      true,
    );
  });
});

describe('subtasks & comments (4.8, 4.9)', () => {
  it('adds, reorders and toggles subtasks', async () => {
    const t = await tokenOf('manager');
    const task = getDb().tasks.find((x) => x.projectId === project('WEB').id)!;
    const add = (title: string) =>
      call<Subtask>('POST', `/tasks/${task.id}/subtasks`, { token: t, body: { title } });
    const before = getDb().subtasks.filter((s) => s.taskId === task.id && !s.deletedAt).length;
    const a = (await add('A')).body.data;
    await add('B');
    await call('PATCH', `/subtasks/${a.id}`, {
      token: t,
      body: { order: before + 1, isDone: true },
    });
    const list = (await call<Subtask[]>('GET', `/tasks/${task.id}/subtasks`, { token: t })).body
      .data;
    expect(list.at(-1)).toMatchObject({ title: 'A', isDone: true });
    expect(list.map((s) => s.order)).toEqual(list.map((_, i) => i));
    const detail = (await call<Task>('GET', `/tasks/${task.id}`, { token: t })).body.data;
    expect(detail.subtaskCount).toBe(before + 2);
  });

  it('comments notify mentions; only authors edit; managers can delete', async () => {
    const task = getDb().tasks.find((x) => x.projectId === project('WEB').id)!;
    const member = await tokenOf('member');
    const aisha = userId('aisha.okafor@taskflow.test');
    const c = await call<Comment>('POST', `/tasks/${task.id}/comments`, {
      token: member,
      body: { body: '@Aisha Okafor please review', mentions: [aisha] },
    });
    expect(c.status).toBe(201);
    expect(getDb().notifications.at(-1)).toMatchObject({ userId: aisha, type: 'COMMENT_MENTION' });
    const reply = await call<Comment>('POST', `/tasks/${task.id}/comments`, {
      token: member,
      body: { body: 'reply', parentCommentId: c.body.data.id },
    });
    expect(reply.body.data.parentCommentId).toBe(c.body.data.id);

    const manager = await tokenOf('manager');
    expect(
      (await call('PATCH', `/comments/${c.body.data.id}`, { token: manager, body: { body: 'x' } }))
        .status,
    ).toBe(403);
    const edited = await call<Comment>('PATCH', `/comments/${c.body.data.id}`, {
      token: member,
      body: { body: 'edited' },
    });
    expect(edited.body.data.editedAt).not.toBeNull();
    const diego = await tokenOf('diego.alvarez'); // contributor, not author
    expect((await call('DELETE', `/comments/${c.body.data.id}`, { token: diego })).status).toBe(
      403,
    );
    expect((await call('DELETE', `/comments/${c.body.data.id}`, { token: manager })).status).toBe(
      200,
    );
    expect(
      (
        await call('POST', `/tasks/${task.id}/comments`, {
          token: await tokenOf('guest'),
          body: { body: 'hi' },
        })
      ).status,
    ).toBe(403);
  });
});
