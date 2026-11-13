import {
  NOTIFICATION_TYPES,
  type EntityType,
  type NotificationPreferences,
  type NotificationType,
} from '@/types/api';
import { getDb, nowIso, type Db, type UserRecord } from './db';
import { emit } from './realtime';
import { newId } from './seed/rng';
import { toNotification } from './serialize';

const EMAIL_BY_DEFAULT: NotificationType[] = [
  'TASK_ASSIGNED',
  'COMMENT_MENTION',
  'DUE_SOON',
  'PROJECT_INVITE',
];

export const defaultPrefs = (): NotificationPreferences =>
  Object.fromEntries(
    NOTIFICATION_TYPES.map((t) => [t, { inApp: true, email: EMAIL_BY_DEFAULT.includes(t) }]),
  ) as NotificationPreferences;

export const prefsOf = (db: Db, userId: string): NotificationPreferences => ({
  ...defaultPrefs(),
  ...db.notificationPrefs[userId],
});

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

/** One notification per recipient (never the actor), skipped when the user turned in-app off. */
export function notify({ userIds, actor, ...n }: NotifyInput) {
  const db = getDb();
  for (const userId of new Set(userIds)) {
    if (userId === actor?.id || !prefsOf(db, userId)[n.type].inApp) continue;
    const record = {
      id: newId(),
      userId,
      actorId: actor?.id ?? null,
      isRead: false,
      createdAt: nowIso(),
      deletedAt: null,
      ...n,
    };
    db.notifications.push(record);
    emit([userId], { type: 'notification.created', data: toNotification(db, record) });
  }
}
