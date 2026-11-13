import { useEffect, useRef } from 'react';
import type { RealtimeEvent, RealtimeEventType } from '@/types/api';
import { API_BASE_URL, API_MODE } from './apiClient';

type Handler<T extends RealtimeEventType> = (
  data: Extract<RealtimeEvent, { type: T }>['data'],
) => void;

/** In-app bus: one socket per tab, any number of subscribers. */
const listeners = new Map<RealtimeEventType, Set<(data: unknown) => void>>();

export function dispatchRealtime(event: RealtimeEvent) {
  for (const fn of listeners.get(event.type) ?? []) fn(event.data);
}

/**
 * Same shape as a WebSocket client: `connect(token, onEvent)` → disconnect function.
 * Mock mode talks to the in-browser mock server; real mode opens `${base}/ws?token=…`.
 */
export async function connectRealtime(
  token: string,
  onEvent: (e: RealtimeEvent) => void,
): Promise<() => void> {
  if (API_MODE === 'mock') {
    const { connect } = await import('@/mocks/socket');
    return connect(token, onEvent);
  }
  const url = `${API_BASE_URL.replace(/^http/, 'ws')}/ws?token=${encodeURIComponent(token)}`;
  let ws: WebSocket | null = null;
  let closed = false;
  let retry = 0;
  const open = () => {
    ws = new WebSocket(url);
    ws.onmessage = (m) => onEvent(JSON.parse(String(m.data)) as RealtimeEvent);
    ws.onopen = () => (retry = 0);
    // reconnect with backoff (max 30s) unless we closed it
    ws.onclose = () => !closed && setTimeout(open, Math.min(30_000, 1000 * 2 ** retry++));
  };
  open();
  return () => {
    closed = true;
    ws?.close();
  };
}

/** Subscribe a component to one realtime event type (latest handler is always used). */
export function useRealtime<T extends RealtimeEventType>(type: T, handler: Handler<T>) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const fn = (data: unknown) => ref.current(data as Parameters<Handler<T>>[0]);
    const set = listeners.get(type) ?? new Set();
    set.add(fn);
    listeners.set(type, set);
    return () => void set.delete(fn);
  }, [type]);
}

/** Mock-only hint so simulated activity favours the open conversation; no-op for real sockets. */
export function useFocusedChannel(channelId: string) {
  useEffect(() => {
    if (API_MODE !== 'mock') return;
    let cancelled = false;
    void import('@/mocks/socket').then((m) => !cancelled && m.setFocusedChannel(channelId));
    return () => {
      cancelled = true;
      void import('@/mocks/socket').then((m) => m.setFocusedChannel(null));
    };
  }, [channelId]);
}
