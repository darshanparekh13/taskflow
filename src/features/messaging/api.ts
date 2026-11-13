import { api } from '@/lib/apiClient';
import type {
  Channel,
  ChannelType,
  CreateChannelBody,
  CreateMessageBody,
  Message,
  Success,
  UnreadResult,
  UpdateChannelBody,
} from '@/types/api';

export const MESSAGE_PAGE = 30;

export const messagingApi = {
  channels: (type?: ChannelType) => api.get<Channel[]>('/channels', { type }),
  channel: (id: string) => api.get<Channel>(`/channels/${id}`),
  createChannel: (body: CreateChannelBody) => api.post<Channel>('/channels', body),
  updateChannel: (id: string, body: UpdateChannelBody) =>
    api.patch<Channel>(`/channels/${id}`, body),
  addMember: (id: string, userId: string) =>
    api.post<Channel>(`/channels/${id}/members`, { userId }),
  removeMember: (id: string, userId: string) =>
    api.delete<Channel>(`/channels/${id}/members/${userId}`),
  messages: (id: string, before?: string) =>
    api.get<Message[]>(`/channels/${id}/messages`, { before, limit: MESSAGE_PAGE }),
  send: (id: string, body: CreateMessageBody) =>
    api.post<Message>(`/channels/${id}/messages`, body),
  edit: (messageId: string, body: string) => api.patch<Message>(`/messages/${messageId}`, { body }),
  remove: (messageId: string) => api.delete<Success>(`/messages/${messageId}`),
  react: (messageId: string, emoji: string) =>
    api.post<Message>(`/messages/${messageId}/reactions`, { emoji }),
  read: (id: string, lastReadMessageId: string) =>
    api.post<UnreadResult>(`/channels/${id}/read`, { lastReadMessageId }),
  typing: (id: string) => api.post<Success>(`/channels/${id}/typing`),
};
