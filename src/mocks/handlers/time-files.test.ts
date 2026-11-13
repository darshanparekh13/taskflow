import type { FileItem, Message, Task, TimeEntry } from '@/types/api';
import { getDb } from '../db';
import { handle } from '../server';
import { call, loginAs, resetMock } from '../test-utils';

beforeEach(resetMock);
const tokenOf = async (who: string) => (await loginAs(`${who}@taskflow.test`)).tokens.accessToken;
const project = (key: string) => getDb().projects.find((p) => p.key === key)!;
const webTask = () =>
  getDb().tasks.find((t) => t.projectId === project('WEB').id && !t.completedAt)!;

/** multipart upload straight through the mock (FormData is passed untouched). */
async function upload(
  token: string,
  file: File,
  extra: Record<string, string> = {},
  path = '/files',
) {
  const form = new FormData();
  form.set('file', file);
  for (const [k, v] of Object.entries(extra)) form.set(k, v);
  return handle({
    method: 'POST',
    path,
    query: new URLSearchParams(),
    body: form,
    headers: { Authorization: `Bearer ${token}` },
  }) as Promise<{
    status: number;
    body: { data: FileItem; error?: { code: string } };
  }>;
}

describe('time tracking (4.14)', () => {
  it('seeds ~3 months of entries and sums them into loggedMinutes (rule 6)', async () => {
    const entries = getDb().timeEntries;
    expect(entries.length).toBeGreaterThan(300);
    const oldest = entries.reduce(
      (a, e) => (e.startedAt < a ? e.startedAt : a),
      entries[0]!.startedAt,
    );
    expect(Date.parse('2026-11-13') - Date.parse(oldest)).toBeGreaterThan(80 * 86_400_000);
    const task = getDb().tasks.find((t) => entries.some((e) => e.taskId === t.id))!;
    const sum = entries
      .filter((e) => e.taskId === task.id)
      .reduce((n, e) => n + e.durationMinutes, 0);
    const res = await call<Task>('GET', `/tasks/${task.id}`, { token: await tokenOf('admin') });
    expect(res.body.data.loggedMinutes).toBe(sum);
  });

  it('only one timer runs per user (rule 10); stop records the duration', async () => {
    const t = await tokenOf('member');
    const [a, b] = getDb()
      .tasks.filter((x) => x.projectId === project('WEB').id)
      .slice(0, 2);
    const first = await call<TimeEntry>('POST', `/tasks/${a!.id}/timer/start`, { token: t });
    expect(first.body.data).toMatchObject({ endedAt: null, durationMinutes: 0 });
    await call('POST', `/tasks/${b!.id}/timer/start`, { token: t });
    const firstNow = getDb().timeEntries.find((e) => e.id === first.body.data.id)!;
    expect(firstNow.endedAt).not.toBeNull();
    expect(firstNow.durationMinutes).toBeGreaterThanOrEqual(1);
    expect((await call<TimeEntry>('GET', '/me/timer', { token: t })).body.data.taskId).toBe(b!.id);
    expect((await call('POST', `/tasks/${a!.id}/timer/stop`, { token: t })).status).toBe(409);
    await call('POST', `/tasks/${b!.id}/timer/stop`, { token: t });
    expect((await call('GET', '/me/timer', { token: t })).body.data).toBeNull();
  });

  it('manual entries derive end/duration; owner or manager may edit; viewers cannot log', async () => {
    const t = await tokenOf('member');
    const task = webTask();
    const bad = await call('POST', `/tasks/${task.id}/time-entries`, {
      token: t,
      body: { startedAt: '2026-11-10T09:00:00Z' },
    });
    expect(bad.status).toBe(422);
    const res = await call<TimeEntry>('POST', `/tasks/${task.id}/time-entries`, {
      token: t,
      body: { startedAt: '2026-11-10T09:00:00Z', durationMinutes: 90, isBillable: false },
    });
    expect(res.body.data).toMatchObject({
      endedAt: '2026-11-10T10:30:00.000Z',
      durationMinutes: 90,
      isBillable: false,
    });
    const id = res.body.data.id;
    const diego = await tokenOf('diego.alvarez');
    expect(
      (await call('PATCH', `/time-entries/${id}`, { token: diego, body: { durationMinutes: 30 } }))
        .status,
    ).toBe(403);
    const edited = await call<TimeEntry>('PATCH', `/time-entries/${id}`, {
      token: await tokenOf('manager'),
      body: { durationMinutes: 30 },
    });
    expect(edited.body.data).toMatchObject({
      durationMinutes: 30,
      endedAt: '2026-11-10T09:30:00.000Z',
    });
    expect(
      (await call('POST', `/tasks/${task.id}/timer/start`, { token: await tokenOf('guest') }))
        .status,
    ).toBe(403);
    const mine = await call<TimeEntry[]>('GET', '/time-entries', {
      token: t,
      query: {
        userId: getDb().users.find((u) => u.email === 'member@taskflow.test')!.id,
        from: '2026-11-10',
        to: '2026-11-10',
      },
    });
    expect(mine.body.data.some((e) => e.id === id)).toBe(true);
  });
});

describe('files (4.15)', () => {
  it('uploads to a task, enforces 25 MB and types (rule 11), downloads the bytes', async () => {
    const t = await tokenOf('member');
    const task = webTask();
    const ok = await upload(t, new File(['hello'], 'notes.txt', { type: 'text/plain' }), {
      taskId: task.id,
    });
    expect(ok.status).toBe(201);
    expect(ok.body.data).toMatchObject({
      name: 'notes.txt',
      taskId: task.id,
      projectId: task.projectId,
      version: 1,
      sizeBytes: 5,
    });
    const big = new File([new Uint8Array(25 * 1024 * 1024 + 1)], 'big.pdf', {
      type: 'application/pdf',
    });
    expect((await upload(t, big)).body.error?.code).toBe('VALIDATION_ERROR');
    expect(
      (await upload(t, new File(['x'], 'a.exe', { type: 'application/x-msdownload' }))).status,
    ).toBe(422);

    const dl = await handle({
      method: 'GET',
      path: `/files/${ok.body.data.id}/download`,
      query: new URLSearchParams(),
      body: undefined,
      headers: { Authorization: `Bearer ${t}` },
    });
    // jsdom's Blob has no .text(); FileReader works everywhere
    const text = await new Promise((r) => {
      const fr = new FileReader();
      fr.onload = () => r(fr.result);
      fr.readAsText(dl.blob!);
    });
    expect(text).toBe('hello');
    expect(
      (await call<Task>('GET', `/tasks/${task.id}`, { token: t })).body.data.attachmentCount,
    ).toBeGreaterThanOrEqual(1);
  });

  it('versions, rename and delete follow uploader / MANAGER+ rules', async () => {
    const member = await tokenOf('member');
    const web = project('WEB');
    const f = (
      await upload(member, new File(['v1'], 'spec.txt', { type: 'text/plain' }), {
        projectId: web.id,
      })
    ).body.data;
    const v2 = await upload(
      member,
      new File(['v2!'], 'spec.txt', { type: 'text/plain' }),
      {},
      `/files/${f.id}/versions`,
    );
    expect(v2.body.data).toMatchObject({ version: 2, sizeBytes: 3 });
    const diego = await tokenOf('diego.alvarez');
    expect(
      (await call('PATCH', `/files/${f.id}`, { token: diego, body: { name: 'x' } })).status,
    ).toBe(403);
    expect(
      (
        await call<FileItem>('PATCH', `/files/${f.id}`, {
          token: member,
          body: { name: 'Spec v2.txt' },
        })
      ).body.data.name,
    ).toBe('Spec v2.txt');
    expect(
      (await call('DELETE', `/files/${f.id}`, { token: await tokenOf('manager') })).status,
    ).toBe(200);
    const list = await call<FileItem[]>('GET', `/projects/${web.id}/files`, {
      token: member,
      query: { pageSize: 100 },
    });
    expect(list.body.data.some((x) => x.id === f.id)).toBe(false);
    expect(
      (await call('GET', `/projects/${project('MOB').id}/files`, { token: await tokenOf('guest') }))
        .status,
    ).toBe(403);
  });

  it('attaches own uploads to chat messages once', async () => {
    const t = await tokenOf('member');
    const eng = getDb().channels.find((c) => c.name === 'Engineering')!;
    const f = (await upload(t, new File(['img'], 'shot.png', { type: 'image/png' }))).body.data;
    const msg = await call<Message>('POST', `/channels/${eng.id}/messages`, {
      token: t,
      body: { body: 'see attached', attachmentIds: [f.id] },
    });
    expect(msg.body.data.attachments.map((a) => a.id)).toEqual([f.id]);
    const again = await call('POST', `/channels/${eng.id}/messages`, {
      token: t,
      body: { body: 'again', attachmentIds: [f.id] },
    });
    expect(again.status).toBe(422);
    // other channel members can now open it
    expect((await call('GET', `/files/${f.id}`, { token: await tokenOf('manager') })).status).toBe(
      200,
    );
  });
});
