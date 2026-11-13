import type { CreateProjectBody } from '@/types/api';
import { logActivity } from '../access';
import { nowIso, type Db, type ProjectRecord, type UserRecord } from '../db';
import { newId } from '../seed/rng';
import { DEFAULT_STAGES } from '../seed/projects-data';

export const keyTaken = (db: Db, key: string) => db.projects.some((p) => p.key === key); // incl. deleted: task keys are never reused

/** Rule 1: new project = record + owner member + PROJECT channel (+ default stages unless copying). */
export function insertProject(
  db: Db,
  owner: UserRecord,
  input: Omit<CreateProjectBody, 'memberIds' | 'templateId'> & { key: string },
  withDefaultStages: boolean,
) {
  const now = nowIso();
  const project: ProjectRecord = {
    id: newId(),
    key: input.key,
    name: input.name,
    description: input.description ?? null,
    color: input.color ?? '#6366f1',
    icon: input.icon ?? null,
    status: input.status ?? 'PLANNING',
    health: 'ON_TRACK',
    priority: input.priority ?? 'MEDIUM',
    startDate: input.startDate ?? null,
    dueDate: input.dueDate ?? null,
    budget: input.budget ?? null,
    currency: input.currency ?? null,
    ownerId: owner.id,
    taskSeq: 0,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  db.projects.push(project);
  db.members.push({
    id: newId(),
    projectId: project.id,
    userId: owner.id,
    role: 'OWNER',
    joinedAt: now,
    deletedAt: null,
  });
  db.channels.push({
    id: newId(),
    type: 'PROJECT',
    name: project.name,
    projectId: project.id,
    memberIds: [owner.id],
    createdAt: now,
  });
  if (withDefaultStages) {
    DEFAULT_STAGES.forEach(([name, category, color], order) =>
      db.stages.push({
        id: newId(),
        projectId: project.id,
        name,
        color,
        category,
        order,
        wipLimit: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      }),
    );
  }
  logActivity({
    projectId: project.id,
    actor: owner,
    action: 'CREATED',
    entityType: 'PROJECT',
    entityId: project.id,
    entityName: project.name,
  });
  return project;
}

/** Short unique key for a duplicated project, e.g. WEB → WEB2. */
export function nextKey(db: Db, base: string) {
  const stem = base.slice(0, 8);
  for (let i = 2; ; i++) if (!keyTaken(db, `${stem}${i}`)) return `${stem}${i}`;
}
