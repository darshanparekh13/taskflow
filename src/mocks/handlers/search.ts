import { z } from 'zod';
import { SEARCH_TYPES, type SearchResult } from '@/types/api';
import { alive, visibleProjects } from '../access';
import { requireUser } from '../auth';
import { getDb } from '../db';
import { ok } from '../http';
import type { MockRouter } from '../router';
import { channelsOf } from '../chat-ops';
import { toFile, toMessage, toProject, toTask, toUserSummary } from '../serialize';
import { parseBody } from '../validate';

const MAX = 5;

/** 4.17 – max 5 hits per type, only from projects the caller can see. */
export function registerSearch(router: MockRouter) {
  router.add('GET /search', (ctx) => {
    const user = requireUser(ctx);
    const { q, types } = parseBody(
      z.object({
        q: z.string().trim().min(1, 'Search text is required').max(100),
        types: z.string().optional(),
      }),
      { q: ctx.query.get('q') ?? '', types: ctx.query.get('types') ?? undefined },
    );
    const wanted = new Set(
      types
        ? types.split(',').filter((t) => (SEARCH_TYPES as readonly string[]).includes(t))
        : SEARCH_TYPES,
    );
    const term = q.toLowerCase();
    const has = (...v: (string | null | undefined)[]) =>
      v.some((s) => s?.toLowerCase().includes(term));
    const db = getDb();
    const projects = visibleProjects(user);
    const ids = new Set(projects.map((p) => p.id));
    const myChannels = new Set(channelsOf(user.id).map((c) => c.id));

    const result: SearchResult = {
      projects: wanted.has('project')
        ? projects
            .filter((p) => has(p.name, p.key, p.description))
            .slice(0, MAX)
            .map((p) => toProject(db, p, user.id))
        : [],
      tasks: wanted.has('task')
        ? alive(db.tasks)
            .filter((t) => ids.has(t.projectId) && has(t.key, t.title))
            .slice(0, MAX)
            .map((t) => toTask(db, t))
        : [],
      users: wanted.has('user')
        ? db.users
            .filter((u) => !u.deletedAt && has(u.name, u.email))
            .slice(0, MAX)
            .map(toUserSummary)
        : [],
      files: wanted.has('file')
        ? alive(db.files)
            .filter(
              (f) =>
                has(f.name) &&
                (f.projectId
                  ? ids.has(f.projectId)
                  : db.messages.some((m) => m.id === f.messageId && myChannels.has(m.channelId))),
            )
            .slice(0, MAX)
            .map((f) => toFile(db, f))
        : [],
      messages: wanted.has('message')
        ? db.messages
            .filter((m) => myChannels.has(m.channelId) && !m.deletedAt && has(m.body))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, MAX)
            .map((m) => toMessage(db, m))
        : [],
    };
    return ok(result);
  });
}
