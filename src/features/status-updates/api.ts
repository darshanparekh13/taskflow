import { api } from '@/lib/apiClient';
import type {
  CreateStatusUpdateBody,
  StatusUpdate,
  StatusUpdateComment,
  Success,
  UpdateStatusUpdateBody,
} from '@/types/api';

export const statusUpdatesApi = {
  list: (projectId: string, page: number) =>
    api.getPage<StatusUpdate>(`/projects/${projectId}/status-updates`, { page, pageSize: 10 }),
  get: (id: string) => api.get<StatusUpdate>(`/status-updates/${id}`),
  create: (projectId: string, body: CreateStatusUpdateBody) =>
    api.post<StatusUpdate>(`/projects/${projectId}/status-updates`, body),
  update: (id: string, body: UpdateStatusUpdateBody) =>
    api.patch<StatusUpdate>(`/status-updates/${id}`, body),
  remove: (id: string) => api.delete<Success>(`/status-updates/${id}`),
  react: (id: string, emoji: string) =>
    api.post<StatusUpdate>(`/status-updates/${id}/reactions`, { emoji }),
  comments: (id: string) => api.get<StatusUpdateComment[]>(`/status-updates/${id}/comments`),
  addComment: (id: string, body: string) =>
    api.post<StatusUpdateComment>(`/status-updates/${id}/comments`, { body }),
  removeComment: (id: string) => api.delete<Success>(`/status-update-comments/${id}`),
};
