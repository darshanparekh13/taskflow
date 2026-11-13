import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import type { CreateChannelBody, CreateMessageBody, UpdateChannelBody } from '@/types/api';
import { MESSAGE_PAGE, messagingApi } from './api';
import { markDeleted, messagesKey, upsertMessage } from './cache';

const channelsKey = ['channels'] as const;

export const useChannels = () =>
  useQuery({ queryKey: [...channelsKey, 'list'], queryFn: () => messagingApi.channels() });

export const useChannel = (id: string | undefined) =>
  useQuery({
    queryKey: [...channelsKey, id, 'detail'],
    queryFn: () => messagingApi.channel(id!),
    enabled: !!id,
  });

/** Cursor paging backwards in time: each fetch loads the 30 messages before the oldest one. */
export const useMessages = (channelId: string) =>
  useInfiniteQuery({
    queryKey: messagesKey(channelId),
    queryFn: ({ pageParam }) => messagingApi.messages(channelId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.length === MESSAGE_PAGE ? last[0]!.id : undefined),
    staleTime: Infinity, // realtime keeps it fresh
  });

function useRefreshChannels() {
  const qc = useQueryClient();
  return () =>
    qc.invalidateQueries({
      queryKey: channelsKey,
      exact: false,
      predicate: (q) => q.queryKey[2] !== 'messages',
    });
}

export function useMessageMutations(channelId: string) {
  const qc = useQueryClient();
  const refresh = useRefreshChannels();
  return {
    send: useMutation({
      mutationFn: (body: CreateMessageBody) => messagingApi.send(channelId, body),
      onSuccess: (m) => {
        upsertMessage(qc, m);
        void refresh();
      },
    }),
    edit: useMutation({
      mutationFn: ({ id, body }: { id: string; body: string }) => messagingApi.edit(id, body),
      onSuccess: (m) => upsertMessage(qc, m),
    }),
    remove: useMutation({
      mutationFn: messagingApi.remove,
      onSuccess: (_r, id) => markDeleted(qc, channelId, id),
      meta: { success: 'Message deleted' },
    }),
    react: useMutation({
      mutationFn: ({ id, emoji }: { id: string; emoji: string }) => messagingApi.react(id, emoji),
      onSuccess: (m) => upsertMessage(qc, m),
    }),
  };
}

/** Marks read up to a message; skips repeats so scrolling does not spam the API. */
export function useMarkRead(channelId: string) {
  const last = useRef<string | null>(null);
  const refresh = useRefreshChannels();
  const read = useMutation({
    mutationFn: (id: string) => messagingApi.read(channelId, id),
    onSuccess: () => void refresh(),
    meta: { silent: true },
  });
  return (messageId: string) => {
    if (last.current === messageId) return;
    last.current = messageId;
    read.mutate(messageId);
  };
}

/** Throttled typing ping (at most every 3s). */
export function useTypingPing(channelId: string) {
  const at = useRef(0);
  return () => {
    if (Date.now() - at.current < 3000) return;
    at.current = Date.now();
    void messagingApi.typing(channelId).catch(() => undefined);
  };
}

export function useChannelMutations() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: channelsKey });
  return {
    create: useMutation({
      mutationFn: (b: CreateChannelBody) => messagingApi.createChannel(b),
      onSuccess: refresh,
      meta: { silent: true },
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: UpdateChannelBody }) =>
        messagingApi.updateChannel(id, body),
      onSuccess: refresh,
    }),
    addMember: useMutation({
      mutationFn: ({ id, userId }: { id: string; userId: string }) =>
        messagingApi.addMember(id, userId),
      onSuccess: refresh,
      meta: { success: 'Member added' },
    }),
    removeMember: useMutation({
      mutationFn: ({ id, userId }: { id: string; userId: string }) =>
        messagingApi.removeMember(id, userId),
      onSuccess: refresh,
      meta: { success: 'Member removed' },
    }),
  };
}
