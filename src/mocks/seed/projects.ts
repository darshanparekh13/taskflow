import type { Priority, StageCategory, TaskType } from '@/types/api';
import type {
  ActivityRecord,
  ChannelRecord,
  Db,
  LabelRecord,
  MemberRecord,
  ProjectRecord,
  StageRecord,
  TaskRecord,
  UserRecord,
} from '../db';
import { DEFAULT_STAGES, FAVORITES, PROJECTS, type ProjectDef } from './projects-data';
import type { Rng } from './rng';

const DAY = 86_400_000;
const iso = (now: Date, days: number) => new Date(now.getTime() + days * DAY).toISOString();
const dateOnly = (now: Date, days: number) => iso(now, days).slice(0, 10);

/** Share of tasks per stage category, by project situation. */
const MIX: Record<string, Record<StageCategory, number>> = {
  COMPLETED: { TODO: 0, IN_PROGRESS: 0, REVIEW: 0, DONE: 1 },
  PLANNING: { TODO: 0.8, IN_PROGRESS: 0.2, REVIEW: 0, DONE: 0 },
  ON_HOLD: { TODO: 0.45, IN_PROGRESS: 0.25, REVIEW: 0.1, DONE: 0.2 },
  ACTIVE: { TODO: 0.3, IN_PROGRESS: 0.25, REVIEW: 0.15, DONE: 0.3 },
};

function pickCategory(rng: Rng, mix: Record<StageCategory, number>): StageCategory {
  let r = rng.next();
  for (const [cat, share] of Object.entries(mix) as [StageCategory, number][]) {
    if ((r -= share) < 0) return cat;
  }
  return 'TODO';
}

function taskType(rng: Rng, title: string): TaskType {
  if (/fix|crash|bug|duplicate/i.test(title)) return 'BUG';
  if (/launch|release|beta|go-live|cutover|sign-off/i.test(title)) return 'MILESTONE';
  return rng.chance(0.3) ? 'FEATURE' : 'TASK';
}

const PRIORITY_WEIGHTS: Priority[] = [
  'LOW',
  'MEDIUM',
  'MEDIUM',
  'MEDIUM',
  'HIGH',
  'HIGH',
  'URGENT',
];

type ProjectSeed = Pick<
  Db,
  'projects' | 'members' | 'favorites' | 'stages' | 'labels' | 'tasks' | 'channels' | 'activity'
>;

export function seedProjects(rng: Rng, now: Date, users: UserRecord[]): ProjectSeed {
  const byEmail = (email: string) => users.find((u) => u.email === email)!;
  const out: ProjectSeed = {
    projects: [],
    members: [],
    favorites: [],
    stages: [],
    labels: [],
    tasks: [],
    channels: [],
    activity: [],
  };
  const log = (
    a: Omit<ActivityRecord, 'id' | 'changes'> & Partial<Pick<ActivityRecord, 'changes'>>,
  ) => out.activity.push({ id: rng.uuid(), changes: null, ...a });

  for (const def of PROJECTS) seedProject(def);

  for (const [email, key] of FAVORITES) {
    out.favorites.push({
      userId: byEmail(email).id,
      projectId: out.projects.find((p) => p.key === key)!.id,
    });
  }
  return out;

  function seedProject(def: ProjectDef) {
    const owner = byEmail(def.owner);
    const createdAt = iso(now, Math.min(def.start, -14) - 7);
    const project: ProjectRecord = {
      id: rng.uuid(),
      key: def.key,
      name: def.name,
      description: def.description,
      color: def.color,
      icon: def.icon,
      status: def.status,
      health: def.health,
      priority: def.priority,
      startDate: dateOnly(now, def.start),
      dueDate: dateOnly(now, def.due),
      budget: def.budget,
      currency: def.budget ? 'USD' : null,
      ownerId: owner.id,
      taskSeq: def.tasks.length,
      createdAt,
      updatedAt: createdAt,
      deletedAt: null,
    };
    out.projects.push(project);
    log({
      projectId: project.id,
      actorId: owner.id,
      action: 'CREATED',
      entityType: 'PROJECT',
      entityId: project.id,
      entityName: project.name,
      createdAt,
    });

    const members: MemberRecord[] = [[def.owner, 'OWNER'] as const, ...def.members].map(
      ([email, role]) => ({
        id: rng.uuid(),
        projectId: project.id,
        userId: byEmail(email).id,
        role,
        joinedAt: createdAt,
        deletedAt: null,
      }),
    );
    out.members.push(...members);

    const stages: StageRecord[] = (def.stages ?? DEFAULT_STAGES).map(
      ([name, category, color, wip], order) => ({
        id: rng.uuid(),
        projectId: project.id,
        name,
        color,
        category,
        order,
        wipLimit: wip ?? null,
        createdAt,
        updatedAt: createdAt,
        deletedAt: null,
      }),
    );
    out.stages.push(...stages);

    const labels: LabelRecord[] = def.labels.map(([name, color]) => ({
      id: rng.uuid(),
      projectId: project.id,
      name,
      color,
      deletedAt: null,
    }));
    out.labels.push(...labels);

    out.channels.push({
      id: rng.uuid(),
      type: 'PROJECT',
      name: project.name,
      projectId: project.id,
      memberIds: members.map((m) => m.userId),
      createdAt,
    } satisfies ChannelRecord);

    const workers = members.filter((m) => m.role !== 'VIEWER').map((m) => m.userId);
    const reporters = members
      .filter((m) => m.role === 'OWNER' || m.role === 'MANAGER')
      .map((m) => m.userId);
    const mix = MIX[def.status] ?? MIX.ACTIVE!;
    const orderInStage = new Map<string, number>();
    const projectAgeDays = Math.round((now.getTime() - Date.parse(createdAt)) / DAY);

    def.tasks.forEach((title, i) => {
      const category = pickCategory(rng, mix);
      const stage = rng.pick(
        stages.filter((s) => s.category === category).length
          ? stages.filter((s) => s.category === category)
          : stages,
      );
      const order = orderInStage.get(stage.id) ?? 0;
      orderInStage.set(stage.id, order + 1);
      const created = -rng.int(2, Math.max(3, projectAgeDays - 1));
      const done = stage.category === 'DONE';
      // spread completions over the last ~8 weeks so velocity/burndown have history
      const completedDay = done ? Math.min(-1, created + rng.int(1, 20), -rng.int(1, 56)) : null;
      const overdue = !done && def.status === 'ACTIVE' && rng.chance(0.22);
      const dueDay = done
        ? completedDay! + rng.int(-3, 5)
        : overdue
          ? -rng.int(1, 10)
          : rng.int(2, Math.max(5, def.due));
      const previous = out.tasks.filter((t) => t.projectId === project.id);
      const reporterId = rng.pick(reporters);
      const task: TaskRecord = {
        id: rng.uuid(),
        projectId: project.id,
        stageId: stage.id,
        parentTaskId: null,
        key: `${def.key}-${i + 1}`,
        title,
        description: `**Goal:** ${title}.\n\n- Agree on scope with the team\n- Ship behind a feature flag if risky\n- Update the docs when done`,
        type: taskType(rng, title),
        priority: rng.pick(PRIORITY_WEIGHTS),
        order,
        assigneeIds: rng.chance(0.1) ? [] : rng.sample(workers, rng.chance(0.2) ? 2 : 1),
        reporterId,
        labelIds: rng.sample(labels, rng.int(0, 2)).map((l) => l.id),
        startDate: rng.chance(0.6) ? dateOnly(now, created) : null,
        dueDate: rng.chance(0.12) && !overdue ? null : dateOnly(now, dueDay),
        estimateMinutes: rng.chance(0.75) ? rng.pick([60, 120, 240, 480, 960]) : null,
        storyPoints: rng.chance(0.7) ? rng.pick([1, 2, 3, 5, 8]) : null,
        dependsOnTaskIds: previous.length && rng.chance(0.15) ? [rng.pick(previous).id] : [],
        completedAt: completedDay === null ? null : iso(now, completedDay),
        createdAt: iso(now, created),
        updatedAt: iso(now, completedDay ?? created),
        deletedAt: null,
      };
      out.tasks.push(task);
      log({
        projectId: project.id,
        actorId: reporterId,
        action: 'CREATED',
        entityType: 'TASK',
        entityId: task.id,
        entityName: `${task.key} ${title}`,
        createdAt: task.createdAt,
      });
      if (task.completedAt) {
        log({
          projectId: project.id,
          actorId: task.assigneeIds[0] ?? reporterId,
          action: 'MOVED',
          entityType: 'TASK',
          entityId: task.id,
          entityName: `${task.key} ${title}`,
          changes: [
            {
              field: 'stage',
              from: stages.find((s) => s.category === 'REVIEW')?.name ?? 'In Progress',
              to: stage.name,
            },
          ],
          createdAt: task.completedAt,
        });
      }
    });
  }
}
