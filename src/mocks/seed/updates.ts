import { format, parseISO } from 'date-fns';
import type { HealthStatus } from '@/types/api';
import type { Db, StatusUpdateRecord } from '../db';
import type { Rng } from './rng';

const DAY = 86_400_000;

const SUMMARIES: Record<HealthStatus, string[]> = {
  ON_TRACK: [
    'Steady week. The team closed the planned scope and the next milestone looks safe.',
    'Good momentum: reviews are fast and nothing is blocking the critical path.',
  ],
  AT_RISK: [
    'We are slipping on two items. Dependencies on another team may push the milestone by a few days.',
    'Scope grew after stakeholder feedback; we need a decision on what to cut.',
  ],
  OFF_TRACK: [
    'The milestone will be missed. Vendor delays and two sick days hit the critical path.',
    'Budget and timeline are both at risk. Escalating to leadership for a re-plan.',
  ],
};
const WINS = [
  'Shipped the first iteration to staging',
  'Closed 6 bugs from QA',
  'Design review signed off',
  'Customer demo went well',
  'Automated the release checklist',
  'Performance budget met on key pages',
];
const BLOCKERS = [
  'Waiting on API changes from the platform team',
  'Legal review of copy is pending',
  'Test environment is unstable',
  'Vendor contract not signed yet',
];
const NEXT = [
  'Finish remaining review items',
  'Start QA on the new flows',
  'Prepare launch communication',
  'Plan next sprint with the team',
  'Run accessibility audit',
];
const COMMENTS = [
  'Thanks for the clear update!',
  'Can we get a call to discuss the blockers?',
  'Great progress 🎉',
  'Let me know if you need help with the vendor.',
  'Agree with the plan.',
];
const EMOJIS = ['👍', '🎉', '👀', '🚀', '❤️'];

const HEALTH_PATH: Record<HealthStatus, HealthStatus[]> = {
  ON_TRACK: ['ON_TRACK', 'ON_TRACK', 'AT_RISK', 'ON_TRACK'],
  AT_RISK: ['ON_TRACK', 'ON_TRACK', 'AT_RISK', 'AT_RISK'],
  OFF_TRACK: ['ON_TRACK', 'AT_RISK', 'AT_RISK', 'OFF_TRACK'],
};

type Out = Pick<Db, 'statusUpdates' | 'statusUpdateComments' | 'notifications' | 'activity'>;

/** Weekly status updates whose health ends at the project's current health (rule 8). */
export function seedUpdates(
  rng: Rng,
  now: Date,
  db: Pick<Db, 'projects' | 'members' | 'tasks' | 'comments' | 'users'>,
): Out {
  const out: Out = { statusUpdates: [], statusUpdateComments: [], notifications: [], activity: [] };
  const name = (id: string) => db.users.find((u) => u.id === id)!.name;

  for (const p of db.projects) {
    const members = db.members.filter((m) => m.projectId === p.id).map((m) => m.userId);
    const writers = db.members
      .filter((m) => m.projectId === p.id && (m.role === 'OWNER' || m.role === 'MANAGER'))
      .map((m) => m.userId);
    const count = p.status === 'PLANNING' ? 2 : rng.int(3, 6);
    const path = HEALTH_PATH[p.health];
    const doneShare =
      db.tasks.filter((t) => t.projectId === p.id && t.completedAt).length /
      Math.max(1, db.tasks.filter((t) => t.projectId === p.id).length);

    for (let i = 0; i < count; i++) {
      const weeksAgo = count - 1 - i;
      const createdAt = new Date(
        now.getTime() - (weeksAgo * 7 + rng.int(0, 2)) * DAY - rng.int(1, 8) * 3_600_000,
      ).toISOString();
      const health = path[Math.max(0, path.length - count + i)] ?? p.health;
      const authorId = rng.pick(writers);
      const update: StatusUpdateRecord = {
        id: rng.uuid(),
        projectId: p.id,
        authorId,
        health: i === count - 1 ? p.health : health,
        title: `Week ${i + 1} update`,
        summary: rng.pick(SUMMARIES[i === count - 1 ? p.health : health]),
        accomplishments: rng.sample(WINS, rng.int(1, 3)),
        blockers: health === 'ON_TRACK' ? [] : rng.sample(BLOCKERS, rng.int(1, 2)),
        nextSteps: rng.sample(NEXT, rng.int(1, 3)),
        progress: Math.round(doneShare * 100 * ((i + 1) / count)),
        reactions: rng
          .sample(EMOJIS, rng.int(0, 3))
          .map((emoji) => ({ emoji, userIds: rng.sample(members, rng.int(1, 3)) })),
        createdAt,
        updatedAt: createdAt,
        deletedAt: null,
      };
      out.statusUpdates.push(update);
      out.activity.push({
        id: rng.uuid(),
        projectId: p.id,
        actorId: authorId,
        action: 'CREATED',
        entityType: 'STATUS_UPDATE',
        entityId: update.id,
        entityName: update.title,
        changes: [{ field: 'health', from: null, to: update.health }],
        createdAt,
      });
      for (const userId of rng.sample(
        members.filter((m) => m !== authorId),
        2,
      )) {
        out.notifications.push({
          id: rng.uuid(),
          userId,
          type: 'STATUS_UPDATE',
          title: `${name(authorId)} posted “${update.title}”`,
          body: `${p.name}: ${update.summary.slice(0, 120)}`,
          entityType: 'STATUS_UPDATE',
          entityId: update.id,
          projectId: p.id,
          actorId: authorId,
          isRead: weeksAgo > 0,
          createdAt,
          deletedAt: null,
        });
      }
      for (let c = rng.int(0, 3); c > 0; c--) {
        out.statusUpdateComments.push({
          id: rng.uuid(),
          statusUpdateId: update.id,
          authorId: rng.pick(members),
          body: rng.pick(COMMENTS),
          createdAt: new Date(Date.parse(createdAt) + rng.int(1, 30) * 3_600_000).toISOString(),
          deletedAt: null,
        });
      }
    }

    // project invites and due-soon reminders
    for (const m of db.members.filter((x) => x.projectId === p.id && x.userId !== p.ownerId)) {
      out.notifications.push({
        id: rng.uuid(),
        userId: m.userId,
        type: 'PROJECT_INVITE',
        title: `${name(p.ownerId)} added you to ${p.name}`,
        body: `You joined as ${m.role.toLowerCase()}.`,
        entityType: 'PROJECT',
        entityId: p.id,
        projectId: p.id,
        actorId: p.ownerId,
        isRead: true,
        createdAt: m.joinedAt,
        deletedAt: null,
      });
    }
  }
  const soon = new Date(now.getTime() + 3 * DAY).toISOString().slice(0, 10);
  const today = now.toISOString().slice(0, 10);
  for (const t of db.tasks.filter(
    (x) => !x.completedAt && x.dueDate && x.dueDate >= today && x.dueDate <= soon,
  )) {
    for (const userId of t.assigneeIds) {
      out.notifications.push({
        id: rng.uuid(),
        userId,
        type: 'DUE_SOON',
        title: `${t.key} is due ${format(parseISO(t.dueDate!), 'MMM d')}`,
        body: t.title,
        entityType: 'TASK',
        entityId: t.id,
        projectId: t.projectId,
        actorId: null,
        isRead: false,
        createdAt: new Date(now.getTime() - rng.int(1, 20) * 3_600_000).toISOString(),
        deletedAt: null,
      });
    }
  }
  // comments are part of the task timeline
  for (const c of db.comments) {
    const t = db.tasks.find((x) => x.id === c.taskId)!;
    out.activity.push({
      id: rng.uuid(),
      projectId: t.projectId,
      actorId: c.authorId,
      action: 'COMMENTED',
      entityType: 'TASK',
      entityId: t.id,
      entityName: `${t.key} ${t.title}`,
      changes: null,
      createdAt: c.createdAt,
    });
  }
  return out;
}
