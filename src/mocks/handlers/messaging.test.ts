import type { Channel, Message, RealtimeEvent } from '@/types/api';
import { getDb } from '../db';
import { addSocket } from '../realtime';
import { call, loginAs, resetMock } from '../test-utils';

beforeEach(resetMock);
const login = (who: string) => loginAs(`${who}@taskflow.test`);
const userId = (who: string) => getDb().users.find((u) => u.email === `${who}@taskflow.test`)!.id;
const channelNamed = (name: string) => getDb().channels.find((c) => c.name === name)!;
const flush = () => new Promise((r) => setTimeout(r, 5));

describe('channels (4.11)', () => {
  it('seeds 10+ channels with 20–60 messages each', () => {
    const db = getDb();
    expect(db.channels.length).toBeGreaterThanOrEqual(10);
    for (const c of db.channels) {
      const n = db.messages.filter((m) => m.channelId === c.id).length;
      expect(n).toBeGreaterThanOrEqual(20);
      expect(n).toBeLessThanOrEqual(60);
    }
  });

  it('lists my channels by last activity with unread counts and DM names', async () => {
    const { tokens } = await login('member');
    const res = await call<Channel[]>('GET', '/channels', { token: tokens.accessToken });
    const list = res.body.data;
    expect(list.every((c) => c.members.some((m) => m.id === userId('member')))).toBe(true);
    const times = list.map((c) => c.lastMessage?.createdAt ?? '');
    expect(times).toEqual([...times].sort().reverse());
    const dm = list.find(
      (c) => c.type === 'DIRECT' && c.members.some((m) => m.id === userId('manager')),
    )!;
    expect(dm.name).toBe('Priya Shah');
    const groups = await call<Channel[]>('GET', '/channels', {
      token: tokens.accessToken,
      query: { type: 'GROUP' },
    });
    expect(groups.body.data.every((c) => c.type === 'GROUP')).toBe(true);
  });

  it('DIRECT returns the existing conversation; GROUP needs a name', async () => {
    const t = (await login('member')).tokens.accessToken;
    const first = await call<Channel>('POST', '/channels', {
      token: t,
      body: { type: 'DIRECT', memberIds: [userId('manager')] },
    });
    expect(first.status).toBe(200); // seeded DM already exists
    const fresh = await call<Channel>('POST', '/channels', {
      token: t,
      body: { type: 'DIRECT', memberIds: [userId('noah.becker')] },
    });
    expect(fresh.status).toBe(201);
    const again = await call<Channel>('POST', '/channels', {
      token: t,
      body: { type: 'DIRECT', memberIds: [userId('noah.becker')] },
    });
    expect(again.body.data.id).toBe(fresh.body.data.id);
    expect(
      (await call('POST', '/channels', { token: t, body: { type: 'GROUP', memberIds: [] } }))
        .status,
    ).toBe(422);
  });

  it('only group channels accept member changes', async () => {
    const t = (await login('manager')).tokens.accessToken;
    const eng = channelNamed('Engineering');
    const added = await call<Channel>('POST', `/channels/${eng.id}/members`, {
      token: t,
      body: { userId: userId('hana.suzuki') },
    });
    expect(added.body.data.members.some((m) => m.id === userId('hana.suzuki'))).toBe(true);
    const removed = await call<Channel>(
      'DELETE',
      `/channels/${eng.id}/members/${userId('hana.suzuki')}`,
      { token: t },
    );
    expect(removed.body.data.members.some((m) => m.id === userId('hana.suzuki'))).toBe(false);
    const project = getDb().channels.find(
      (c) => c.type === 'PROJECT' && c.memberIds.includes(userId('manager')),
    )!;
    expect(
      (
        await call('POST', `/channels/${project.id}/members`, {
          token: t,
          body: { userId: userId('hana.suzuki') },
        })
      ).status,
    ).toBe(409);
  });
});

describe('messages (4.11)', () => {
  it('pages with a cursor, oldest → newest', async () => {
    const t = (await login('manager')).tokens.accessToken;
    const eng = channelNamed('Engineering');
    const page1 = (
      await call<Message[]>('GET', `/channels/${eng.id}/messages`, {
        token: t,
        query: { limit: 10 },
      })
    ).body.data;
    expect(page1).toHaveLength(10);
    expect(page1.map((m) => m.createdAt)).toEqual([...page1.map((m) => m.createdAt)].sort());
    const page2 = (
      await call<Message[]>('GET', `/channels/${eng.id}/messages`, {
        token: t,
        query: { limit: 10, before: page1[0]!.id },
      })
    ).body.data;
    expect(page2.at(-1)!.createdAt <= page1[0]!.createdAt).toBe(true);
    expect(page2.some((m) => page1.some((x) => x.id === m.id))).toBe(false);
  });

  it('sends with realtime fan-out and mention notification; guests are read-only', async () => {
    const t = (await login('member')).tokens.accessToken;
    const eng = channelNamed('Engineering');
    const received: RealtimeEvent[] = [];
    const off = addSocket(userId('manager'), (e) => received.push(e));
    const res = await call<Message>('POST', `/channels/${eng.id}/messages`, {
      token: t,
      body: { body: '@Priya Shah ping', mentions: [userId('manager')] },
    });
    await flush();
    off();
    expect(res.status).toBe(201);
    expect(received.map((e) => e.type)).toEqual(
      expect.arrayContaining(['message.created', 'notification.created']),
    );
    expect(getDb().notifications.at(-1)).toMatchObject({
      userId: userId('manager'),
      type: 'MESSAGE',
    });

    const dm = getDb().channels.find(
      (c) => c.type === 'DIRECT' && c.memberIds.includes(userId('guest')),
    )!;
    const guest = (await login('guest')).tokens.accessToken;
    expect(
      (await call('POST', `/channels/${dm.id}/messages`, { token: guest, body: { body: 'hi' } }))
        .status,
    ).toBe(403);
    expect((await call('GET', `/channels/${eng.id}/messages`, { token: guest })).status).toBe(403); // not a member
  });

  it('edit by sender only; delete leaves a tombstone; managers moderate project channels', async () => {
    const member = (await login('member')).tokens.accessToken;
    const web = getDb().channels.find((c) => c.name === 'Website Redesign')!;
    const msg = (
      await call<Message>('POST', `/channels/${web.id}/messages`, {
        token: member,
        body: { body: 'draft' },
      })
    ).body.data;
    const owner = (await login('manager')).tokens.accessToken; // OWNER of Website Redesign
    expect(
      (await call('PATCH', `/messages/${msg.id}`, { token: owner, body: { body: 'x' } })).status,
    ).toBe(403);
    const edited = await call<Message>('PATCH', `/messages/${msg.id}`, {
      token: member,
      body: { body: 'final' },
    });
    expect(edited.body.data).toMatchObject({ body: 'final', editedAt: expect.any(String) });
    const diego = (await login('diego.alvarez')).tokens.accessToken; // contributor
    expect((await call('DELETE', `/messages/${msg.id}`, { token: diego })).status).toBe(403);
    expect((await call('DELETE', `/messages/${msg.id}`, { token: owner })).status).toBe(200);
    const page = (await call<Message[]>('GET', `/channels/${web.id}/messages`, { token: member }))
      .body.data;
    expect(page.find((m) => m.id === msg.id)).toMatchObject({
      body: '',
      deletedAt: expect.any(String),
    });
  });

  it('read pointer clears unread; reactions toggle; mute is per user', async () => {
    const t = (await login('member')).tokens.accessToken;
    const eng = channelNamed('Engineering');
    const msgs = (await call<Message[]>('GET', `/channels/${eng.id}/messages`, { token: t })).body
      .data;
    await call('POST', `/channels/${eng.id}/read`, {
      token: t,
      body: { lastReadMessageId: msgs.at(-1)!.id },
    });
    expect(
      (await call<Channel>('GET', `/channels/${eng.id}`, { token: t })).body.data.unreadCount,
    ).toBe(0);
    const on = await call<Message>('POST', `/messages/${msgs.at(-1)!.id}/reactions`, {
      token: t,
      body: { emoji: '🧪' },
    });
    expect(on.body.data.reactions.find((r) => r.emoji === '🧪')?.userIds).toEqual([
      userId('member'),
    ]);
    const muted = await call<Channel>('PATCH', `/channels/${eng.id}`, {
      token: t,
      body: { isMuted: true },
    });
    expect(muted.body.data.isMuted).toBe(true);
    const other = (await login('manager')).tokens.accessToken;
    expect(
      (await call<Channel>('GET', `/channels/${eng.id}`, { token: other })).body.data.isMuted,
    ).toBe(false);
  });
});
