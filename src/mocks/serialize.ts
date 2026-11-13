import type {
  ActivityLog,
  Channel,
  Comment,
  FileItem,
  Label,
  Message,
  Notification,
  Project,
  ProjectMember,
  Stage,
  StatusUpdate,
  StatusUpdateComment,
  Subtask,
  Task,
  TimeEntry,
  User,
  UserSummary,
} from '@/types/api';
import type {
  ActivityRecord,
  ChannelRecord,
  CommentRecord,
  Db,
  FileRecord,
  LabelRecord,
  MemberRecord,
  MessageRecord,
  NotificationRecord,
  ProjectRecord,
  StageRecord,
  StatusUpdateCommentRecord,
  StatusUpdateRecord,
  SubtaskRecord,
  TaskRecord,
  TimeEntryRecord,
  UserRecord,
} from './db';

export const toUser = ({ password: _p, deletedAt: _d, ...user }: UserRecord): User => user;

export const toUserSummary = (u: UserRecord): UserSummary => ({
  id: u.id,
  name: u.name,
  avatarUrl: u.avatarUrl,
  email: u.email,
});

/** Summary for any user id, including deleted users (history keeps their name). */
export function summaryOf(db: Db, id: string): UserSummary {
  const u = db.users.find((x) => x.id === id);
  return u ? toUserSummary(u) : { id, name: 'Unknown user', avatarUrl: null, email: '' };
}

export function toProject(db: Db, p: ProjectRecord, viewerId: string): Project {
  const { ownerId, taskSeq: _s, deletedAt: _d, ...rest } = p;
  const tasks = db.tasks.filter((t) => t.projectId === p.id && !t.deletedAt);
  const completed = tasks.filter((t) => t.completedAt).length;
  return {
    ...rest,
    owner: summaryOf(db, ownerId),
    memberCount: db.members.filter((m) => m.projectId === p.id && !m.deletedAt).length,
    taskCount: tasks.length,
    completedTaskCount: completed,
    // rule 7
    progress: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
    isFavorite: db.favorites.some((f) => f.projectId === p.id && f.userId === viewerId),
  };
}

export const toMember = (db: Db, m: MemberRecord): ProjectMember => ({
  id: m.id,
  user: summaryOf(db, m.userId),
  role: m.role,
  joinedAt: m.joinedAt,
});

export function toStage(db: Db, { deletedAt: _d, ...s }: StageRecord): Stage {
  return { ...s, taskCount: db.tasks.filter((t) => t.stageId === s.id && !t.deletedAt).length };
}

export const toLabel = ({ deletedAt: _d, ...l }: LabelRecord): Label => l;

export function toTask(db: Db, t: TaskRecord): Task {
  const { assigneeIds, reporterId, labelIds, deletedAt: _d, ...rest } = t;
  const subtasks = db.subtasks.filter((s) => s.taskId === t.id && !s.deletedAt);
  return {
    ...rest,
    assignees: assigneeIds.map((id) => summaryOf(db, id)),
    reporter: summaryOf(db, reporterId),
    labels: db.labels.filter((l) => labelIds.includes(l.id) && !l.deletedAt).map(toLabel),
    // rule 6
    loggedMinutes: db.timeEntries
      .filter((e) => e.taskId === t.id && !e.deletedAt)
      .reduce((n, e) => n + e.durationMinutes, 0),
    subtaskCount: subtasks.length,
    completedSubtaskCount: subtasks.filter((s) => s.isDone).length,
    commentCount: db.comments.filter((c) => c.taskId === t.id && !c.deletedAt).length,
    attachmentCount: db.files.filter((f) => f.taskId === t.id && !f.deletedAt).length,
  };
}

export const toSubtask = (db: Db, { assigneeId, deletedAt: _d, ...s }: SubtaskRecord): Subtask => ({
  ...s,
  assignee: assigneeId ? summaryOf(db, assigneeId) : null,
});

export const toComment = (db: Db, { authorId, deletedAt: _d, ...c }: CommentRecord): Comment => ({
  ...c,
  author: summaryOf(db, authorId),
});

export const toStatusUpdate = (
  db: Db,
  { authorId, deletedAt: _d, ...u }: StatusUpdateRecord,
): StatusUpdate => ({
  ...u,
  author: summaryOf(db, authorId),
  commentCount: db.statusUpdateComments.filter((c) => c.statusUpdateId === u.id && !c.deletedAt)
    .length,
});

export const toStatusUpdateComment = (
  db: Db,
  { authorId, deletedAt: _d, ...c }: StatusUpdateCommentRecord,
): StatusUpdateComment => ({
  ...c,
  author: summaryOf(db, authorId),
});

export const toNotification = (
  db: Db,
  { userId: _u, actorId, deletedAt: _d, ...n }: NotificationRecord,
): Notification => ({
  ...n,
  actor: actorId ? summaryOf(db, actorId) : null,
});

export const toActivity = (db: Db, { actorId, ...a }: ActivityRecord): ActivityLog => ({
  ...a,
  actor: summaryOf(db, actorId),
});

export function toMessage(db: Db, { senderId, attachmentIds, ...m }: MessageRecord): Message {
  const attachments = attachmentIds
    .map((id) => db.files.find((f) => f.id === id && !f.deletedAt))
    .filter((f): f is FileRecord => !!f)
    .map((f) => toFile(db, f));
  return { ...m, sender: summaryOf(db, senderId), attachments };
}

/** `url` is the API download path (auth required), exactly as a real backend would return it. */
export function toFile(db: Db, f: FileRecord): FileItem {
  const current = f.versions.at(-1)!;
  return {
    id: f.id,
    projectId: f.projectId,
    taskId: f.taskId,
    messageId: f.messageId,
    name: f.name,
    mimeType: current.mimeType,
    sizeBytes: current.sizeBytes,
    url: `/api/v1/files/${f.id}/download`,
    thumbnailUrl: null,
    uploadedBy: summaryOf(db, current.uploadedById),
    version: current.version,
    createdAt: f.createdAt,
  };
}

export const toTimeEntry = (
  db: Db,
  { userId, deletedAt: _d, ...e }: TimeEntryRecord,
): TimeEntry => ({
  ...e,
  user: summaryOf(db, userId),
});

export function toChannel(db: Db, c: ChannelRecord, viewerId: string): Channel {
  const msgs = db.messages.filter((m) => m.channelId === c.id);
  const last = msgs.reduce<MessageRecord | null>(
    (a, m) => (!a || m.createdAt > a.createdAt ? m : a),
    null,
  );
  const state = db.channelStates.find((s) => s.channelId === c.id && s.userId === viewerId);
  const unread = msgs.filter(
    (m) =>
      !m.deletedAt &&
      m.senderId !== viewerId &&
      (!state?.lastReadAt || m.createdAt > state.lastReadAt),
  ).length;
  // DMs have no name: show the other person
  const name =
    c.type === 'DIRECT'
      ? summaryOf(db, c.memberIds.find((id) => id !== viewerId) ?? viewerId).name
      : c.name;
  return {
    id: c.id,
    type: c.type,
    name,
    projectId: c.projectId,
    members: c.memberIds.map((id) => summaryOf(db, id)),
    lastMessage: last && toMessage(db, last),
    unreadCount: unread,
    isMuted: state?.isMuted ?? false,
    createdAt: c.createdAt,
  };
}
