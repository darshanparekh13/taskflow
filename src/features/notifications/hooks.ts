import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import type {
  Notification,
  NotificationPreferences,
  NotificationsQuery,
  Success,
  UnreadCount,
  UpdatedCount,
} from '@/types/api';

export const notificationsApi = {
  list: (query: NotificationsQuery) => api.getPage<Notification>('/notifications', query),
  unreadCount: () => api.get<UnreadCount>('/notifications/unread-count'),
  markRead: (id: string) => api.patch<Notification>(`/notifications/${id}/read`),
  readAll: () => api.post<UpdatedCount>('/notifications/read-all'),
  remove: (id: string) => api.delete<Success>(`/notifications/${id}`),
  prefs: () => api.get<NotificationPreferences>('/notifications/preferences'),
  savePrefs: (body: NotificationPreferences) =>
    api.put<NotificationPreferences>('/notifications/preferences', body),
};

const all = ['notifications'] as const;

export const useNotifications = (query: NotificationsQuery) =>
  useQuery({
    queryKey: [...all, 'list', query],
    queryFn: () => notificationsApi.list(query),
    placeholderData: keepPreviousData,
  });

// realtime notification.created invalidates this; the slow poll is only a safety net
export const useUnreadCount = () =>
  useQuery({
    queryKey: [...all, 'unread'],
    queryFn: notificationsApi.unreadCount,
    refetchInterval: 120_000,
    select: (r) => r.count,
  });

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: all });
}

export function useNotificationActions() {
  const invalidate = useInvalidate();
  return {
    markRead: useMutation({
      mutationFn: notificationsApi.markRead,
      onSuccess: invalidate,
      meta: { silent: true },
    }),
    readAll: useMutation({
      mutationFn: notificationsApi.readAll,
      onSuccess: invalidate,
      meta: { success: 'All caught up' },
    }),
    remove: useMutation({
      mutationFn: notificationsApi.remove,
      onSuccess: invalidate,
      meta: { success: 'Notification removed' },
    }),
  };
}

export const useNotificationPrefs = () =>
  useQuery({ queryKey: [...all, 'prefs'], queryFn: notificationsApi.prefs });

export function useSaveNotificationPrefs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.savePrefs,
    onSuccess: (prefs) => qc.setQueryData([...all, 'prefs'], prefs),
    meta: { success: 'Preferences saved' },
  });
}
