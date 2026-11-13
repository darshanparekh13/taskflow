import { z } from 'zod';
import type { FavoriteResult } from '@/types/api';
import {
  addProjectMember,
  alive,
  diff,
  logActivity,
  projectAccess,
  visibleProjects,
} from '../access';
import { authorize, requireUser } from '../auth';
import { getDb, nowIso } from '../db';
import { created, fail, ok, success } from '../http';
import { boolParam, list } from '../paging';
import type { MockRouter } from '../router';
import { newId } from '../seed/rng';
import { toProject } from '../serialize';
import { parseBody } from '../validate';
import { insertProject, keyTaken, nextKey } from './project-helpers';
import { createProjectSchema, updateProjectSchema } from './project-schemas';

const TRACKED = [
  'name',
  'description',
  'color',
  'icon',
  'status',
  'health',
  'priority',
  'startDate',
  'dueDate',
  'budget',
  'currency',
] as const;

export function registerProjects(router: MockRouter) {
  router.add('GET /projects', (ctx) => {
    const user = requireUser(ctx);
    const db = getDb();
    const q = ctx.query;
    const favorite = boolParam(q, 'favorite');
    const rows = visibleProjects(user)
      .filter((p) => !q.get('status') || p.status === q.get('status'))
      .filter((p) => !q.get('health') || p.health === q.get('health'))
      .filter((p) => !q.get('ownerId') || p.ownerId === q.get('ownerId'))
      .map((p) => toProject(db, p, user.id))
      .filter((p) => favorite === undefined || p.isFavorite === favorite);
    const { data, meta } = list(rows, q, {
      search: (p) => [p.name, p.key, p.description],
      sortBy: {
        name: (p) => p.name,
        createdAt: (p) => p.createdAt,
        updatedAt: (p) => p.updatedAt,
        dueDate: (p) => p.dueDate,
        progress: (p) => p.progress,
        priority: (p) => ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].indexOf(p.priority),
      },
      defaultSort: 'updatedAt:desc',
    });
    return ok(data, meta);
  });

  router.add('POST /projects', (ctx) => {
    const user = requireUser(ctx);
    authorize(user, 'project.create');
    const { memberIds = [], templateId: _t, ...input } = parseBody(createProjectSchema, ctx.body);
    const db = getDb();
    if (keyTaken(db, input.key))
      fail('CONFLICT', 'Project key already in use', [
        { field: 'key', message: 'Key already in use' },
      ]);
    const invalid = memberIds.filter(
      (id) => !db.users.some((u) => u.id === id && u.isActive && !u.deletedAt),
    );
    if (invalid.length)
      fail('VALIDATION_ERROR', 'Unknown or inactive members', [
        { field: 'memberIds', message: 'Unknown or inactive user' },
      ]);
    // templateId: no template endpoint in the spec → ignored (docs/API_SPEC_CHANGES.md #6)
    const project = insertProject(db, user, input, true);
    for (const id of memberIds)
      if (id !== user.id) addProjectMember(db, project.id, id, 'CONTRIBUTOR');
    return created(toProject(db, project, user.id));
  });

  router.add('GET /projects/:projectId', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!);
    return ok(toProject(getDb(), project, user.id));
  });

  router.add('PATCH /projects/:projectId', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!, 'project.update');
    const input = parseBody(updateProjectSchema, ctx.body);
    const before = { ...project };
    Object.assign(project, input, { updatedAt: nowIso() });
    const changes = diff(before, project, [...TRACKED]);
    if (changes.length) {
      const statusChanged = changes.some((c) => c.field === 'status');
      logActivity({
        projectId: project.id,
        actor: user,
        action: statusChanged ? 'STATUS_CHANGED' : 'UPDATED',
        entityType: 'PROJECT',
        entityId: project.id,
        entityName: project.name,
        changes,
      });
    }
    if (input.name) {
      const channel = getDb().channels.find((c) => c.projectId === project.id);
      if (channel) channel.name = project.name;
    }
    return ok(toProject(getDb(), project, user.id));
  });

  router.add('DELETE /projects/:projectId', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!, 'project.delete');
    project.deletedAt = nowIso();
    logActivity({
      projectId: project.id,
      actor: user,
      action: 'DELETED',
      entityType: 'PROJECT',
      entityId: project.id,
      entityName: project.name,
    });
    return success();
  });

  router.add('POST /projects/:projectId/favorite', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!);
    const db = getDb();
    if (!db.favorites.some((f) => f.projectId === project.id && f.userId === user.id)) {
      db.favorites.push({ userId: user.id, projectId: project.id });
    }
    return ok<FavoriteResult>({ isFavorite: true });
  });

  router.add('DELETE /projects/:projectId/favorite', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!);
    const db = getDb();
    db.favorites = db.favorites.filter(
      (f) => !(f.projectId === project.id && f.userId === user.id),
    );
    return ok<FavoriteResult>({ isFavorite: false });
  });

  router.add('POST /projects/:projectId/archive', (ctx) => {
    const user = requireUser(ctx);
    const { project } = projectAccess(user, ctx.params.projectId!, 'project.update');
    if (project.status !== 'ARCHIVED') {
      const changes = [{ field: 'status', from: project.status, to: 'ARCHIVED' }];
      Object.assign(project, { status: 'ARCHIVED', updatedAt: nowIso() });
      logActivity({
        projectId: project.id,
        actor: user,
        action: 'STATUS_CHANGED',
        entityType: 'PROJECT',
        entityId: project.id,
        entityName: project.name,
        changes,
      });
    }
    return ok(toProject(getDb(), project, user.id));
  });

  router.add('POST /projects/:projectId/duplicate', (ctx) => {
    const user = requireUser(ctx);
    authorize(user, 'project.create');
    const { project: src } = projectAccess(user, ctx.params.projectId!);
    const { name, includeTasks } = parseBody(
      z.object({
        name: z.string().trim().min(1, 'Name is required').max(80),
        includeTasks: z.boolean(),
      }),
      ctx.body,
    );
    const db = getDb();
    const {
      id: _i,
      key,
      ownerId: _o,
      taskSeq: _s,
      createdAt: _c,
      updatedAt: _u,
      deletedAt: _d,
      health: _h,
      ...copy
    } = src;
    const project = insertProject(db, user, { ...copy, name, key: nextKey(db, key) }, false);

    const stageMap = new Map<string, string>();
    for (const s of alive(db.stages).filter((s) => s.projectId === src.id)) {
      const id = newId();
      stageMap.set(s.id, id);
      db.stages.push({
        ...s,
        id,
        projectId: project.id,
        createdAt: project.createdAt,
        updatedAt: project.createdAt,
      });
    }
    const labelMap = new Map<string, string>();
    for (const l of alive(db.labels).filter((l) => l.projectId === src.id)) {
      const id = newId();
      labelMap.set(l.id, id);
      db.labels.push({ ...l, id, projectId: project.id });
    }
    for (const m of alive(db.members).filter((m) => m.projectId === src.id && m.role !== 'OWNER')) {
      addProjectMember(db, project.id, m.userId, m.role);
    }
    if (includeTasks) {
      for (const t of alive(db.tasks).filter((t) => t.projectId === src.id && !t.parentTaskId)) {
        project.taskSeq += 1;
        db.tasks.push({
          ...t,
          id: newId(),
          projectId: project.id,
          key: `${project.key}-${project.taskSeq}`,
          stageId: stageMap.get(t.stageId)!,
          labelIds: t.labelIds.map((id) => labelMap.get(id)).filter((id): id is string => !!id),
          dependsOnTaskIds: [],
          createdAt: project.createdAt,
          updatedAt: project.createdAt,
        });
      }
    }
    return created(toProject(db, project, user.id));
  });
}
