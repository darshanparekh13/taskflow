import type { ChannelRecord, Db, MessageRecord, UserRecord } from '../db';
import type { Rng } from './rng';

const LINES = [
  'Morning! Stand-up in 10 minutes.',
  'Pushed the fix to staging, can someone sanity-check?',
  'I am blocked on the API review, any update?',
  'Design files are updated in Figma 🎨',
  'Can we move the sync to 3pm? I have a customer call.',
  'Release notes draft is in the doc, comments welcome.',
  'QA found two regressions on Safari, logging them now.',
  'Great work on the demo yesterday 🙌',
  'Heads up: the CI pipeline is flaky today.',
  'Who owns the analytics dashboard?',
  'Merged. Thanks for the quick review!',
  'I will be out tomorrow afternoon.',
  'Do we have numbers on last week’s signups?',
  'Customer feedback: they love the new onboarding.',
  'Let’s keep scope tight for this sprint.',
  'Retro notes are posted, please add your items.',
  'The vendor confirmed the delivery date.',
  'Lunch at the usual place? 🍜',
  'Updated the estimates on the board.',
  'Can someone pair with me on the flaky test?',
  'Budget approval came through ✅',
  'Reminder: code freeze on Thursday.',
  'Moving the meeting notes to the project wiki.',
  'Nice catch on that edge case!',
  'I think we should cut the export feature for v1.',
  'Prod deploy is done, monitoring now 👀',
  'Can we get a quick call about the roadmap?',
  'New mockups for the settings page are ready.',
  'Thanks everyone, have a great weekend!',
  'Ticket created, assigning to myself.',
];
const REPLIES = [
  'On it!',
  'Sounds good 👍',
  'Thanks!',
  'Agreed.',
  'Looking now.',
  'Let me check and get back to you.',
  'Done ✅',
];
const EMOJIS = ['👍', '🎉', '❤️', '😂', '🚀', '👀'];
const DAY = 86_400_000;

type Out = Pick<Db, 'channels' | 'messages' | 'channelStates'>;

/** Group/DM channels + 20–60 messages in every channel over the last two weeks. */
export function seedMessages(
  rng: Rng,
  now: Date,
  users: UserRecord[],
  projectChannels: ChannelRecord[],
): Out {
  const id = (local: string) => users.find((u) => u.email === `${local}@taskflow.test`)!.id;
  const active = users.filter((u) => u.isActive).map((u) => u.id);
  const created = new Date(now.getTime() - 60 * DAY).toISOString();
  const group = (name: string, members: string[]): ChannelRecord => ({
    id: rng.uuid(),
    type: 'GROUP',
    name,
    projectId: null,
    memberIds: members,
    createdAt: created,
  });
  const direct = (a: string, b: string): ChannelRecord => ({
    id: rng.uuid(),
    type: 'DIRECT',
    name: null,
    projectId: null,
    memberIds: [id(a), id(b)],
    createdAt: created,
  });

  const channels: ChannelRecord[] = [
    ...projectChannels,
    group(
      'Engineering',
      [
        'admin',
        'manager',
        'member',
        'diego.alvarez',
        'liam.obrien',
        'noah.becker',
        'omar.haddad',
      ].map(id),
    ),
    group('Design crit', ['aisha.okafor', 'maya.chen', 'member', 'hana.suzuki', 'manager'].map(id)),
    group('Leadership', ['admin', 'manager', 'maya.chen', 'elena.petrova'].map(id)),
    group('Random', active),
    direct('manager', 'member'),
    direct('admin', 'manager'),
    direct('member', 'aisha.okafor'),
    direct('maya.chen', 'manager'),
    direct('manager', 'guest'),
  ];
  const guest = id('guest');
  const out: Out = {
    channels: channels.slice(projectChannels.length),
    messages: [],
    channelStates: [],
  };

  for (const ch of channels) {
    const senders = ch.memberIds.filter((m) => m !== guest && active.includes(m));
    if (!senders.length) continue;
    const count = rng.int(20, 60);
    // working-hours timestamps, oldest first
    const times = Array.from(
      { length: count },
      () =>
        now.getTime() - rng.int(0, 13) * DAY - rng.int(0, 9) * 3_600_000 - rng.int(0, 59) * 60_000,
    ).sort((a, b) => a - b);
    const mine: MessageRecord[] = [];
    times.forEach((t, i) => {
      const senderId = rng.pick(senders);
      const replyTo = mine.length > 3 && rng.chance(0.12) ? rng.pick(mine.slice(-6)) : null;
      const mention =
        !replyTo && rng.chance(0.08) ? rng.pick(ch.memberIds.filter((m) => m !== senderId)) : null;
      const base = replyTo ? rng.pick(REPLIES) : rng.pick(LINES);
      const msg: MessageRecord = {
        id: rng.uuid(),
        channelId: ch.id,
        senderId,
        body: mention ? `@${users.find((u) => u.id === mention)!.name} ${base}` : base,
        attachmentIds: [],
        replyToMessageId: replyTo?.id ?? null,
        mentions: mention ? [mention] : [],
        reactions: rng.chance(0.2)
          ? rng
              .sample(EMOJIS, rng.int(1, 2))
              .map((emoji) => ({
                emoji,
                userIds: rng.sample(
                  ch.memberIds.filter((m) => m !== senderId),
                  rng.int(1, 3),
                ),
              }))
              .filter((r) => r.userIds.length)
          : [],
        editedAt: rng.chance(0.05) ? new Date(t + 120_000).toISOString() : null,
        deletedAt: i > 0 && rng.chance(0.02) ? new Date(t + 300_000).toISOString() : null,
        createdAt: new Date(t).toISOString(),
      };
      if (msg.deletedAt) Object.assign(msg, { body: '', reactions: [] });
      mine.push(msg);
    });
    out.messages.push(...mine);

    // read pointers: most people are caught up, some have a few unread
    for (const userId of ch.memberIds) {
      const behind = rng.chance(0.35) ? rng.int(1, Math.min(6, mine.length - 1)) : 0;
      out.channelStates.push({
        channelId: ch.id,
        userId,
        lastReadAt: mine[mine.length - 1 - behind]!.createdAt,
        isMuted: ch.name === 'Random' && rng.chance(0.4),
      });
    }
  }
  return out;
}
