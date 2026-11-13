import type { EntityType, NotificationType } from '@/types/api';
import { getDb, nowIso, type UserRecord } from './db';
import { newId } from './seed/rng';

interface NotifyInput {
  userIds: string[];
  type: NotificationType;
  title: string;
  body: string;
  entityType: EntityType;
  entityId: string;
  projectId: string | null;
  actor: UserRecord | null;
}

/** Creates one notification per recipient, never for the actor themself (rule 9). */
export function notify({ userIds, actor, ...n }: NotifyInput) {
  const db = getDb();
  for (const userId of new Set(userIds)) {
    if (userId === actor?.id) continue;
    db.notifications.push({
      id: newId(),
      userId,
      actorId: actor?.id ?? null,
      isRead: false,
      createdAt: nowIso(),
      deletedAt: null,
      ...n,
    });
  }
}
