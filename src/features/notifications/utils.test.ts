import type { Notification } from '@/types/api';
import { notificationHref } from './utils';

const n = (p: Partial<Notification>) =>
  ({
    projectId: 'p1',
    entityId: 'e1',
    type: 'TASK_ASSIGNED',
    entityType: 'TASK',
    ...p,
  }) as Notification;

describe('notificationHref', () => {
  it('routes each entity to its screen', () => {
    expect(notificationHref(n({}))).toBe('/projects/p1/board?task=e1');
    expect(notificationHref(n({ entityType: 'STATUS_UPDATE' }))).toBe('/projects/p1/updates');
    expect(notificationHref(n({ entityType: 'FILE' }))).toBe('/projects/p1/files');
    expect(notificationHref(n({ entityType: 'PROJECT' }))).toBe('/projects/p1');
    expect(notificationHref(n({ entityType: 'TASK', projectId: null }))).toBe('/tasks/e1');
  });
});
