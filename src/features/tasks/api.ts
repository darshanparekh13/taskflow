import { api } from '@/lib/apiClient';
import type {
  Board,
  BulkTaskBody,
  Comment,
  CreateCommentBody,
  CreateSubtaskBody,
  CreateTaskBody,
  MoveTaskBody,
  MyTasksQuery,
  Subtask,
  Success,
  Task,
  TaskFilters,
  TasksQuery,
  UpdatedCount,
  UpdateSubtaskBody,
  UpdateTaskBody,
} from '@/types/api';

export const tasksApi = {
  list: (projectId: string, query: TasksQuery) =>
    api.getPage<Task>(`/projects/${projectId}/tasks`, query),
  board: (projectId: string, filters: TaskFilters) =>
    api.get<Board>(`/projects/${projectId}/board`, filters),
  /** Full envelope: `meta.warning` carries the WIP advisory. */
  create: (projectId: string, body: CreateTaskBody) =>
    api.request<Task>('POST', `/projects/${projectId}/tasks`, { body }),
  get: (id: string) => api.get<Task>(`/tasks/${id}`),
  update: (id: string, body: UpdateTaskBody) =>
    api.request<Task>('PATCH', `/tasks/${id}`, { body }),
  move: (id: string, body: MoveTaskBody) =>
    api.request<Task>('PATCH', `/tasks/${id}/move`, { body }),
  addAssignee: (id: string, userId: string) => api.post<Task>(`/tasks/${id}/assignees`, { userId }),
  removeAssignee: (id: string, userId: string) =>
    api.delete<Task>(`/tasks/${id}/assignees/${userId}`),
  duplicate: (id: string) => api.post<Task>(`/tasks/${id}/duplicate`),
  remove: (id: string) => api.delete<Success>(`/tasks/${id}`),
  bulk: (body: BulkTaskBody) => api.post<UpdatedCount>('/tasks/bulk', body),
  mine: (query: MyTasksQuery) => api.getPage<Task>('/me/tasks', query),

  subtasks: (taskId: string) => api.get<Subtask[]>(`/tasks/${taskId}/subtasks`),
  createSubtask: (taskId: string, body: CreateSubtaskBody) =>
    api.post<Subtask>(`/tasks/${taskId}/subtasks`, body),
  updateSubtask: (id: string, body: UpdateSubtaskBody) =>
    api.patch<Subtask>(`/subtasks/${id}`, body),
  removeSubtask: (id: string) => api.delete<Success>(`/subtasks/${id}`),

  // shortcut: loads the first 100 comments; add "load older" paging if threads get longer
  comments: (taskId: string) =>
    api.getPage<Comment>(`/tasks/${taskId}/comments`, { pageSize: 100 }),
  createComment: (taskId: string, body: CreateCommentBody) =>
    api.post<Comment>(`/tasks/${taskId}/comments`, body),
  updateComment: (id: string, body: string) => api.patch<Comment>(`/comments/${id}`, { body }),
  removeComment: (id: string) => api.delete<Success>(`/comments/${id}`),
};
