import { api } from '@/lib/apiClient';
import type { CreateRoleBody, Permission, Role, Success, UpdateRoleBody } from '@/types/api';

export const rolesApi = {
  list: () => api.get<Role[]>('/roles'),
  create: (body: CreateRoleBody) => api.post<Role>('/roles', body),
  update: (id: string, body: UpdateRoleBody) => api.patch<Role>(`/roles/${id}`, body),
  remove: (id: string) => api.delete<Success>(`/roles/${id}`),
  permissions: () => api.get<Permission[]>('/permissions'),
};
