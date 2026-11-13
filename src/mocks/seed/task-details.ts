import type {
  CommentRecord,
  Db,
  NotificationRecord,
  SubtaskRecord,
  TaskRecord,
  UserRecord,
} from '../db';
import type { Rng } from './rng';

const SUBTASKS = [
  'Write acceptance criteria',
  'Draft implementation plan',
  'Implement core changes',
  'Add unit tests',
  'Update documentation',
  'Peer review',
  'QA on staging',
  'Get sign-off from stakeholders',
];

const COMMENTS = [
  'I picked this up – first pass should be ready by Thursday.',
  'Can we split this into two smaller tasks? The scope feels big.',
  'Blocked on the API change; I will ping the backend team.',
  'Looks good to me. Left a couple of small notes on the PR.',
  'Customer feedback confirms this is a priority for the next release.',
  'Moved the due date – waiting on design assets.',
  'Pushed a fix, please re-test when you have a minute.',
  'Do we have analytics on how many users hit this path?',
  'Agreed. Let us keep it simple for v1 and iterate.',
  'Added screenshots of the current behaviour in the description.',
];

const REPLIES = [
  'Thanks, on it!',
  'Makes sense 👍',
  'Good catch, updating now.',
  'Let us discuss in stand-up.',
];

type Detail = Pick<Db, 'subtasks' | 'comments' | 'notifications'>;

/** Subtasks, comments (with replies and @mentions) and the notifications they would trigger. */
export function seedTaskDetails(
  rng: Rng,
  now: Date,
  tasks: TaskRecord[],
  users: UserRecord[],
  membersOf: (projectId: string) => string[],
): Detail {
  const out: Detail = { subtasks: [], comments: [], notifications: [] };
  const name = (id: string) => users.find((u) => u.id === id)!.name;
  const after = (iso: string, maxHours: number) =>
    new Date(
      Math.min(now.getTime() - 60_000, Date.parse(iso) + rng.int(1, maxHours) * 3_600_000),
    ).toISOString();

  for (const task of tasks) {
    const members = membersOf(task.projectId);
    const done = !!task.completedAt;

    if (rng.chance(0.45)) {
      rng.sample(SUBTASKS, rng.int(2, 5)).forEach((title, order) =>
        out.subtasks.push({
          id: rng.uuid(),
          taskId: task.id,
          title,
          isDone: done || rng.chance(0.4),
          assigneeId: rng.chance(0.5)
            ? rng.pick(task.assigneeIds.length ? task.assigneeIds : members)
            : null,
          order,
          deletedAt: null,
        } satisfies SubtaskRecord),
      );
    }

    for (const assigneeId of task.assigneeIds) {
      if (assigneeId === task.reporterId) continue;
      out.notifications.push(
        notification(rng, {
          userId: assigneeId,
          type: 'TASK_ASSIGNED',
          title: `${name(task.reporterId)} assigned you ${task.key}`,
          body: task.title,
          entityType: 'TASK',
          entityId: task.id,
          projectId: task.projectId,
          actorId: task.reporterId,
          isRead: rng.chance(0.6),
          createdAt: task.createdAt,
        }),
      );
    }

    if (!rng.chance(0.5)) continue;
    let last = task.createdAt;
    for (let i = rng.int(1, 3); i > 0; i--) {
      const authorId = rng.pick(members);
      const mention = rng.chance(0.3) ? rng.pick(members.filter((m) => m !== authorId)) : undefined;
      const body = mention ? `@${name(mention)} ${rng.pick(COMMENTS)}` : rng.pick(COMMENTS);
      last = after(last, 30);
      const comment: CommentRecord = {
        id: rng.uuid(),
        taskId: task.id,
        authorId,
        body,
        mentions: mention ? [mention] : [],
        parentCommentId: null,
        editedAt: null,
        createdAt: last,
        deletedAt: null,
      };
      out.comments.push(comment);
      if (mention) {
        out.notifications.push(
          notification(rng, {
            userId: mention,
            type: 'COMMENT_MENTION',
            title: `${name(authorId)} mentioned you on ${task.key}`,
            body: body.slice(0, 140),
            entityType: 'TASK',
            entityId: task.id,
            projectId: task.projectId,
            actorId: authorId,
            isRead: rng.chance(0.5),
            createdAt: last,
          }),
        );
      }
      if (rng.chance(0.35)) {
        last = after(last, 6);
        out.comments.push({
          ...comment,
          id: rng.uuid(),
          authorId: rng.pick(members),
          body: rng.pick(REPLIES),
          mentions: [],
          parentCommentId: comment.id,
          createdAt: last,
        });
      }
    }
  }
  return out;
}

function notification(
  rng: Rng,
  n: Omit<NotificationRecord, 'id' | 'deletedAt'>,
): NotificationRecord {
  return { id: rng.uuid(), deletedAt: null, ...n };
}
