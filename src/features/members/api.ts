import { api } from '@/lib/apiClient';
import type { AddMemberBody, ProjectMember, Success, UpdateMemberBody } from '@/types/api';

const base = (projectId: string) => `/projects/${projectId}/members`;

export const membersApi = {
  list: (projectId: string) => api.get<ProjectMember[]>(base(projectId)),
  add: (projectId: string, body: AddMemberBody) => api.post<ProjectMember>(base(projectId), body),
  update: (projectId: string, memberId: string, body: UpdateMemberBody) =>
    api.patch<ProjectMember>(`${base(projectId)}/${memberId}`, body),
  remove: (projectId: string, memberId: string) =>
    api.delete<Success>(`${base(projectId)}/${memberId}`),
};
