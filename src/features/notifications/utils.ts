import type { Notification } from '@/types/api';

/** Where clicking a notification takes you. */
export function notificationHref(n: Notification): string {
  const p = n.projectId ? `/projects/${n.projectId}` : '';
  switch (n.entityType) {
    case 'TASK':
    case 'COMMENT':
      return p ? `${p}/board?task=${n.entityId}` : `/tasks/${n.entityId}`;
    case 'STATUS_UPDATE':
      return `${p}/updates`;
    case 'FILE':
      return `${p}/files`;
    default:
      return n.type === 'MESSAGE' ? '/messages' : p || '/notifications';
  }
}
