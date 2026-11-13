import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type { Message } from '@/types/api';

/** Pages are fetched newest-first (cursor goes back in time); each page is oldest → newest. */
export type MessagePages = InfiniteData<Message[], unknown>;

export const messagesKey = (channelId: string) => ['channels', channelId, 'messages'] as const;

/** Flatten pages into one oldest → newest list. */
export const flattenMessages = (data?: MessagePages) =>
  data ? [...data.pages].reverse().flat() : [];

/** Insert or replace a message (realtime + own sends; ids dedupe both paths). */
export function upsertMessage(qc: QueryClient, message: Message) {
  qc.setQueryData<MessagePages>(messagesKey(message.channelId), (data) => {
    if (!data) return data;
    const exists = data.pages.some((p) => p.some((m) => m.id === message.id));
    if (exists)
      return {
        ...data,
        pages: data.pages.map((p) => p.map((m) => (m.id === message.id ? message : m))),
      };
    const [newest = [], ...rest] = data.pages;
    return { ...data, pages: [[...newest, message], ...rest] };
  });
}

export function markDeleted(qc: QueryClient, channelId: string, id: string) {
  qc.setQueryData<MessagePages>(
    messagesKey(channelId),
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((p) =>
          p.map((m) =>
            m.id === id
              ? {
                  ...m,
                  body: '',
                  attachments: [],
                  reactions: [],
                  deletedAt: m.deletedAt ?? new Date().toISOString(),
                }
              : m,
          ),
        ),
      },
  );
}
