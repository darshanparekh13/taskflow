import type { Label, Project, ProjectMember, Stage, User, UserSummary } from '@/types/api';
import type { Db, LabelRecord, MemberRecord, ProjectRecord, StageRecord, UserRecord } from './db';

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
