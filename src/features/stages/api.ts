import { api } from '@/lib/apiClient';
import type {
  CreateLabelBody,
  CreateStageBody,
  Label,
  Stage,
  Success,
  UpdateLabelBody,
  UpdateStageBody,
} from '@/types/api';

export const stagesApi = {
  list: (projectId: string) => api.get<Stage[]>(`/projects/${projectId}/stages`),
  create: (projectId: string, body: CreateStageBody) =>
    api.post<Stage>(`/projects/${projectId}/stages`, body),
  update: (stageId: string, body: UpdateStageBody) => api.patch<Stage>(`/stages/${stageId}`, body),
  reorder: (projectId: string, stageIds: string[]) =>
    api.put<Stage[]>(`/projects/${projectId}/stages/reorder`, { stageIds }),
  remove: (stageId: string, moveTasksTo?: string) =>
    api.delete<Success>(`/stages/${stageId}`, { moveTasksTo }),
};

export const labelsApi = {
  list: (projectId: string) => api.get<Label[]>(`/projects/${projectId}/labels`),
  create: (projectId: string, body: CreateLabelBody) =>
    api.post<Label>(`/projects/${projectId}/labels`, body),
  update: (labelId: string, body: UpdateLabelBody) => api.patch<Label>(`/labels/${labelId}`, body),
  remove: (labelId: string) => api.delete<Success>(`/labels/${labelId}`),
};
