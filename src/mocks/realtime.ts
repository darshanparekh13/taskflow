import type { RealtimeEvent } from '@/types/api';

type Listener = (event: RealtimeEvent) => void;

/** userId → open "sockets" (one per tab/connection). */
const sockets = new Map<string, Set<Listener>>();

/** Server → clients. Async and JSON-cloned, like a real socket frame. */
export function emit(userIds: Iterable<string>, event: RealtimeEvent) {
  const frame = JSON.stringify(event);
  for (const userId of new Set(userIds)) {
    for (const listener of sockets.get(userId) ?? []) {
      setTimeout(() => listener(JSON.parse(frame) as RealtimeEvent), 0);
    }
  }
}

export function addSocket(userId: string, listener: Listener) {
  const set = sockets.get(userId) ?? new Set<Listener>();
  set.add(listener);
  sockets.set(userId, set);
  return () => {
    set.delete(listener);
    if (!set.size) sockets.delete(userId);
  };
}

export const isConnected = (userId: string) => (sockets.get(userId)?.size ?? 0) > 0;
