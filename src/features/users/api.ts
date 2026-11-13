import { api } from '@/lib/apiClient';
import type { CreateUserBody, Success, UpdateUserBody, User, UsersQuery } from '@/types/api';

export const usersApi = {
  list: (query: UsersQuery) => api.getPage<User>('/users', query),
  get: (id: string) => api.get<User>(`/users/${id}`),
  create: (body: CreateUserBody) => api.post<User>('/users', body),
  update: (id: string, body: UpdateUserBody) => api.patch<User>(`/users/${id}`, body),
  remove: (id: string) => api.delete<Success>(`/users/${id}`),
};
