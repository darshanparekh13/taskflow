import { z } from 'zod';
import { STAGE_CATEGORIES } from '@/types/api';
import { alive, diff, logActivity, projectAccess } from '../access';
import { requireUser } from '../auth';
import { getDb, nowIso, type StageRecord } from '../db';
import { created, fail, notFound, ok, success } from '../http';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { toLabel, toStage } from '../serialize';
import { parseBody } from '../validate';
import { hexColor } from './project-schemas';

const stageFields = {
  name: z.string().trim().min(1, 'Name is required').max(40),
  color: hexColor,
  category: z.enum(STAGE_CATEGORIES),
  wipLimit: z.number().int().positive('WIP limit must be at least 1').nullable(),
};
const labelFields = { name: z.string().trim().min(1, 'Name is required').max(30), color: hexColor };

const projectStages = (projectId: string) =>
  alive(getDb().stages)
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => a.order - b.order);

function loadStage(id: string) {
  return getDb().stages.find((s) => s.id === id && !s.deletedAt) ?? notFound('Stage');
}
function loadLabel(id: string) {
  return getDb().labels.find((l) => l.id === id && !l.deletedAt) ?? notFound('Label');
}

export function registerStages(router: MockRouter) {
  // ── 4.5 Stages ──
  router.add('GET /projects/:projectId/stages', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!);
    return ok(projectStages(project.id).map((s) => toStage(getDb(), s)));
  });

  router.add('POST /projects/:projectId/stages', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!, 'stage.manage');
    const input = parseBody(
      z.object({
        ...stageFields,
        color: stageFields.color.optional(),
        wipLimit: stageFields.wipLimit.optional(),
      }),
      ctx.body,
    );
    const now = nowIso();
    const existing = projectStages(project.id);
    const stage: StageRecord = {
      id: newId(),
      projectId: project.id,
      name: input.name,
      color: input.color ?? '#64748b',
      category: input.category,
      order: existing.length ? existing.at(-1)!.order + 1 : 0,
      wipLimit: input.wipLimit ?? null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    getDb().stages.push(stage);
    logActivity({
      projectId: project.id,
      actor: user,
      action: 'CREATED',
      entityType: 'STAGE',
      entityId: stage.id,
      entityName: stage.name,
    });
    return created(toStage(getDb(), stage));
  });

  router.add('PATCH /stages/:stageId', (ctx) => {
    const user = requireUser(ctx);
    const stage = loadStage(ctx.params.stageId!);
    projectAccess(user, stage.projectId, 'stage.manage');
    const input = parseBody(z.object(stageFields).partial(), ctx.body);
    const before = { ...stage };
    Object.assign(stage, input, { updatedAt: nowIso() });
    const changes = diff(before, stage, ['name', 'color', 'category', 'wipLimit']);
    if (changes.length) {
      logActivity({
        projectId: stage.projectId,
        actor: user,
        action: 'UPDATED',
        entityType: 'STAGE',
        entityId: stage.id,
        entityName: stage.name,
        changes,
      });
    }
    return ok(toStage(getDb(), stage));
  });

  router.add('PUT /projects/:projectId/stages/reorder', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!, 'stage.manage');
    const { stageIds } = parseBody(z.object({ stageIds: z.array(z.string()) }), ctx.body);
    const stages = projectStages(project.id);
    const same =
      stageIds.length === stages.length &&
      new Set(stageIds).size === stageIds.length &&
      stages.every((s) => stageIds.includes(s.id));
    if (!same)
      fail('VALIDATION_ERROR', 'stageIds must list every stage of the project exactly once', [
        { field: 'stageIds', message: 'Invalid stage list' },
      ]);
    const now = nowIso();
    stageIds.forEach((id, order) =>
      Object.assign(stages.find((s) => s.id === id)!, { order, updatedAt: now }),
    );
    logActivity({
      projectId: project.id,
      actor: user,
      action: 'UPDATED',
      entityType: 'STAGE',
      entityId: project.id,
      entityName: 'Stage order',
      changes: [
        {
          field: 'order',
          from: stages.map((s) => s.name),
          to: projectStages(project.id).map((s) => s.name),
        },
      ],
    });
    return ok(projectStages(project.id).map((s) => toStage(getDb(), s)));
  });

  router.add('DELETE /stages/:stageId', (ctx) => {
    const user = requireUser(ctx);
    const stage = loadStage(ctx.params.stageId!);
    projectAccess(user, stage.projectId, 'stage.manage');
    const db = getDb();
    const siblings = projectStages(stage.projectId);
    if (siblings.length === 1) fail('CONFLICT', 'A project needs at least one stage');
    const tasks = alive(db.tasks).filter((t) => t.stageId === stage.id);
    const moveTo = ctx.query.get('moveTasksTo');
    if (tasks.length) {
      // rule 5
      const target = siblings.find((s) => s.id === moveTo && s.id !== stage.id);
      if (!target)
        fail('VALIDATION_ERROR', 'This stage has tasks: choose a stage to move them to', [
          { field: 'moveTasksTo', message: 'Required' },
        ]);
      let order = alive(db.tasks).filter((t) => t.stageId === target!.id).length;
      const now = nowIso();
      for (const t of tasks) {
        // rule 3: entering/leaving a DONE stage sets/clears completedAt
        const completedAt = target!.category === 'DONE' ? (t.completedAt ?? now) : null;
        Object.assign(t, { stageId: target!.id, order: order++, completedAt, updatedAt: now });
      }
    }
    stage.deletedAt = nowIso();
    logActivity({
      projectId: stage.projectId,
      actor: user,
      action: 'DELETED',
      entityType: 'STAGE',
      entityId: stage.id,
      entityName: stage.name,
      changes: tasks.length
        ? [
            {
              field: 'tasksMovedTo',
              from: stage.name,
              to: siblings.find((s) => s.id === moveTo)?.name ?? null,
            },
          ]
        : null,
    });
    return success();
  });

  // ── 4.6 Labels ──
  router.add('GET /projects/:projectId/labels', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!);
    const rows = alive(getDb().labels).filter((l) => l.projectId === project.id);
    return ok(rows.sort((a, b) => a.name.localeCompare(b.name)).map(toLabel));
  });

  router.add('POST /projects/:projectId/labels', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!, 'label.write');
    const input = parseBody(z.object(labelFields), ctx.body);
    const db = getDb();
    if (
      alive(db.labels).some(
        (l) => l.projectId === project.id && l.name.toLowerCase() === input.name.toLowerCase(),
      )
    ) {
      fail('CONFLICT', 'A label with this name already exists', [
        { field: 'name', message: 'Name taken' },
      ]);
    }
    const label = { id: newId(), projectId: project.id, ...input, deletedAt: null };
    db.labels.push(label);
    return created(toLabel(label));
  });

  router.add('PATCH /labels/:labelId', (ctx) => {
    const user = requireUser(ctx);
    const label = loadLabel(ctx.params.labelId!);
    projectAccess(user, label.projectId, 'label.write');
    Object.assign(label, parseBody(z.object(labelFields).partial(), ctx.body));
    return ok(toLabel(label));
  });

  router.add('DELETE /labels/:labelId', (ctx) => {
    const user = requireUser(ctx);
    const label = loadLabel(ctx.params.labelId!);
    projectAccess(user, label.projectId, 'label.delete');
    label.deletedAt = nowIso();
    for (const t of getDb().tasks) t.labelIds = t.labelIds.filter((id) => id !== label.id);
    return success();
  });
}
