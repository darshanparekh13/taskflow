import { z } from 'zod';
import { PRIORITIES, TASK_TYPES } from '@/types/api';
import { alive, logActivity } from './access';
import { getDb, nowIso, type StageRecord, type TaskRecord, type UserRecord } from './db';
import { fail, notFound } from './http';
import { notify } from './notify';
import { emit } from './realtime';
import { toTask } from './serialize';
import { dateOnly } from './handlers/project-schemas';

export const taskName = (t: TaskRecord) => `${t.key} ${t.title}`;

export const loadTask = (id: string) =>
  getDb().tasks.find((t) => t.id === id && !t.deletedAt) ?? notFound('Task');

export function loadStageIn(projectId: string, stageId: string): StageRecord {
  return (
    alive(getDb().stages).find((s) => s.id === stageId && s.projectId === projectId) ??
    fail('VALIDATION_ERROR', 'Stage does not belong to this project', [
      { field: 'stageId', message: 'Unknown stage' },
    ])
  );
}

const stageTasks = (stageId: string, exceptId?: string) =>
  alive(getDb().tasks)
    .filter((t) => t.stageId === stageId && t.id !== exceptId)
    .sort((a, b) => a.order - b.order);

/**
 * Puts a task at `order` in a stage and renumbers siblings in both stages (server-side reorder,
 * §4.7). Applies rule 3: entering a DONE stage sets completedAt, leaving it clears it.
 */
export function placeTask(task: TaskRecord, stage: StageRecord, order = Number.MAX_SAFE_INTEGER) {
  const from = task.stageId;
  const target = stageTasks(stage.id, task.id);
  target.splice(Math.max(0, Math.min(order, target.length)), 0, task);
  target.forEach((t, i) => (t.order = i));
  if (from !== stage.id) stageTasks(from, task.id).forEach((t, i) => (t.order = i));
  task.stageId = stage.id;
  task.completedAt = stage.category === 'DONE' ? (task.completedAt ?? nowIso()) : null;
  task.updatedAt = nowIso();
}

/** Rule 4: advisory only – returned in `meta.warning`, never blocks. */
export function wipWarning(stage: StageRecord): string | undefined {
  const count = stageTasks(stage.id).length;
  return stage.wipLimit && count > stage.wipLimit
    ? `“${stage.name}” is over its WIP limit (${count}/${stage.wipLimit})`
    : undefined;
}

/** Assignees must be project members; labels, parent and dependencies must be in the project. */
export function checkRefs(
  projectId: string,
  refs: {
    assigneeIds?: string[];
    labelIds?: string[];
    dependsOnTaskIds?: string[];
    parentTaskId?: string | null;
  },
  selfId?: string,
) {
  const db = getDb();
  const members = new Set(
    alive(db.members)
      .filter((m) => m.projectId === projectId)
      .map((m) => m.userId),
  );
  const bad = (field: string, message: string) =>
    fail('VALIDATION_ERROR', message, [{ field, message }]);
  if (refs.assigneeIds?.some((id) => !members.has(id)))
    bad('assigneeIds', 'Assignees must be project members');
  const labels = new Set(
    alive(db.labels)
      .filter((l) => l.projectId === projectId)
      .map((l) => l.id),
  );
  if (refs.labelIds?.some((id) => !labels.has(id))) bad('labelIds', 'Unknown label');
  const tasks = new Set(
    alive(db.tasks)
      .filter((t) => t.projectId === projectId)
      .map((t) => t.id),
  );
  if (refs.dependsOnTaskIds?.some((id) => id === selfId || !tasks.has(id)))
    bad('dependsOnTaskIds', 'Dependencies must be other tasks in this project');
  if (refs.parentTaskId && (refs.parentTaskId === selfId || !tasks.has(refs.parentTaskId)))
    bad('parentTaskId', 'Parent must be another task in this project');
}

export function notifyAssigned(task: TaskRecord, userIds: string[], actor: UserRecord) {
  notify({
    userIds,
    type: 'TASK_ASSIGNED',
    title: `${actor.name} assigned you ${task.key}`,
    body: task.title,
    entityType: 'TASK',
    entityId: task.id,
    projectId: task.projectId,
    actor,
  });
}

export function logTask(
  actor: UserRecord,
  task: TaskRecord,
  action: Parameters<typeof logActivity>[0]['action'],
  changes: Parameters<typeof logActivity>[0]['changes'] = null,
) {
  logActivity({
    projectId: task.projectId,
    actor,
    action,
    entityType: 'TASK',
    entityId: task.id,
    entityName: taskName(task),
    changes,
  });
}

const nullableInt = z.number().int().nonnegative().nullable();
export const taskFields = {
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().max(20000).nullable(),
  type: z.enum(TASK_TYPES),
  priority: z.enum(PRIORITIES),
  stageId: z.string().min(1),
  assigneeIds: z.array(z.string()),
  labelIds: z.array(z.string()),
  startDate: dateOnly.nullable(),
  dueDate: dateOnly.nullable(),
  estimateMinutes: nullableInt,
  storyPoints: nullableInt,
  parentTaskId: z.string().nullable(),
  dependsOnTaskIds: z.array(z.string()),
};

export const datesOk = (v: { startDate?: string | null; dueDate?: string | null }) =>
  !v.startDate || !v.dueDate || v.startDate <= v.dueDate;
export const datesIssue = {
  path: ['dueDate'],
  message: 'Due date must be on or after the start date',
};

/** Shared by the project task list and the board (§4.7 filters). */
export function filterTasks(tasks: TaskRecord[], q: URLSearchParams): TaskRecord[] {
  const today = new Date().toISOString().slice(0, 10);
  const text = q.get('q')?.trim().toLowerCase();
  return tasks.filter(
    (t) =>
      (!text || `${t.key} ${t.title} ${t.description ?? ''}`.toLowerCase().includes(text)) &&
      (!q.get('stageId') || t.stageId === q.get('stageId')) &&
      (!q.get('assigneeId') || t.assigneeIds.includes(q.get('assigneeId')!)) &&
      (!q.get('priority') || t.priority === q.get('priority')) &&
      (!q.get('type') || t.type === q.get('type')) &&
      (!q.get('labelId') || t.labelIds.includes(q.get('labelId')!)) &&
      (!q.get('dueFrom') || (!!t.dueDate && t.dueDate >= q.get('dueFrom')!)) &&
      (!q.get('dueTo') || (!!t.dueDate && t.dueDate <= q.get('dueTo')!)) &&
      (q.get('overdue') !== 'true' || (!!t.dueDate && t.dueDate < today && !t.completedAt)),
  );
}

/** Realtime fan-out of a task change to the other project members. */
export function emitTask(task: TaskRecord, type: 'task.updated' | 'task.moved', actorId: string) {
  const db = getDb();
  const members = alive(db.members)
    .filter((m) => m.projectId === task.projectId && m.userId !== actorId)
    .map((m) => m.userId);
  emit(members, { type, data: toTask(db, task) });
}
