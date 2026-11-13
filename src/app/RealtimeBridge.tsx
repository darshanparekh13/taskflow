import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { markDeleted, upsertMessage } from '@/features/messaging/cache';
import { connectRealtime, dispatchRealtime, useRealtime } from '@/lib/realtime';
import { useSession } from '@/stores/session';
import type { NotificationType } from '@/types/api';

const TOAST_TYPES: NotificationType[] = ['TASK_ASSIGNED', 'COMMENT_MENTION', 'MESSAGE', 'DUE_SOON'];

/**
 * One realtime connection per signed-in tab. Keeps server-state caches in sync with events from
 * other users; components can also subscribe directly with `useRealtime()` (e.g. typing).
 */
export function RealtimeBridge() {
  const token = useSession((s) => s.tokens?.accessToken);
  const qc = useQueryClient();

  useEffect(() => {
    if (!token) return;
    let disconnect: (() => void) | undefined;
    let cancelled = false;
    connectRealtime(token, dispatchRealtime)
      .then((off) => (cancelled ? off() : (disconnect = off)))
      .catch(() => undefined); // expired token: the next API call refreshes it and we reconnect
    return () => {
      cancelled = true;
      disconnect?.();
    };
  }, [token]);

  const refreshChannels = () =>
    qc.invalidateQueries({
      queryKey: ['channels'],
      predicate: (q) => q.queryKey[2] !== 'messages',
    });

  useRealtime('message.created', (m) => {
    upsertMessage(qc, m);
    void refreshChannels();
  });
  useRealtime('message.updated', (m) => upsertMessage(qc, m));
  useRealtime('message.deleted', ({ channelId, id }) => markDeleted(qc, channelId, id));
  useRealtime('notification.created', (n) => {
    void qc.invalidateQueries({ queryKey: ['notifications'] });
    // toast only what needs attention; the bell shows the rest
    if (TOAST_TYPES.includes(n.type)) toast(n.title, { description: n.body });
  });
  const onTask = (t: { id: string; projectId: string }) => {
    void qc.invalidateQueries({ queryKey: ['projects', t.projectId] });
    void qc.invalidateQueries({ queryKey: ['tasks', t.id] });
    void qc.invalidateQueries({ queryKey: ['tasks', 'mine'] });
  };
  useRealtime('task.updated', onTask);
  useRealtime('task.moved', onTask);
  return null;
}
