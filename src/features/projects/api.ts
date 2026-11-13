import { api } from '@/lib/apiClient';
import type {
  CreateProjectBody,
  DuplicateProjectBody,
  FavoriteResult,
  Project,
  ProjectsQuery,
  Success,
  UpdateProjectBody,
} from '@/types/api';

const base = (id: string) => `/projects/${id}`;

export const projectsApi = {
  list: (query: ProjectsQuery) => api.getPage<Project>('/projects', query),
  get: (id: string) => api.get<Project>(base(id)),
  create: (body: CreateProjectBody) => api.post<Project>('/projects', body),
  update: (id: string, body: UpdateProjectBody) => api.patch<Project>(base(id), body),
  remove: (id: string) => api.delete<Success>(base(id)),
  favorite: (id: string, on: boolean) =>
    on
      ? api.post<FavoriteResult>(`${base(id)}/favorite`)
      : api.delete<FavoriteResult>(`${base(id)}/favorite`),
  archive: (id: string) => api.post<Project>(`${base(id)}/archive`),
  duplicate: (id: string, body: DuplicateProjectBody) =>
    api.post<Project>(`${base(id)}/duplicate`, body),
};
