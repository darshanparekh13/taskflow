import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import type {
  BulkTaskBody,
  CreateTaskBody,
  MyTasksQuery,
  SuccessEnvelope,
  Task,
  TaskFilters,
  TasksQuery,
  UpdateTaskBody,
} from '@/types/api';
import { tasksApi } from './api';

export const taskKeys = {
  detail: (id: string) => ['tasks', id] as const,
  subtasks: (id: string) => ['tasks', id, 'subtasks'] as const,
  comments: (id: string) => ['tasks', id, 'comments'] as const,
  mine: (q: MyTasksQuery) => ['tasks', 'mine', q] as const,
  list: (projectId: string, q: TasksQuery) => ['projects', projectId, 'tasks', q] as const,
  board: (projectId: string, f: TaskFilters) => ['projects', projectId, 'board', f] as const,
};

/** Everything a task change can affect: lists, board, stage counts, project progress, My Tasks. */
export function invalidateTaskViews(qc: QueryClient, projectId: string, taskId?: string) {
  void qc.invalidateQueries({ queryKey: ['projects', projectId] });
  void qc.invalidateQueries({ queryKey: ['projects', 'detail', projectId] });
  void qc.invalidateQueries({ queryKey: ['tasks', 'mine'] });
  if (taskId) void qc.invalidateQueries({ queryKey: taskKeys.detail(taskId) });
}

/** Rule 4: the server's advisory WIP warning surfaces as a toast. */
export function unwrapWarning<T>(env: SuccessEnvelope<T>): T {
  if (env.meta?.warning) toast.warning(env.meta.warning);
  return env.data;
}

export const useProjectTasks = (projectId: string, query: TasksQuery) =>
  useQuery({
    queryKey: taskKeys.list(projectId, query),
    queryFn: () => tasksApi.list(projectId, query),
    placeholderData: keepPreviousData,
  });

export const useBoard = (projectId: string, filters: TaskFilters) =>
  useQuery({
    queryKey: taskKeys.board(projectId, filters),
    queryFn: () => tasksApi.board(projectId, filters),
    placeholderData: keepPreviousData,
  });

export const useTask = (id: string | null) =>
  useQuery({
    queryKey: taskKeys.detail(id ?? ''),
    queryFn: () => tasksApi.get(id!),
    enabled: !!id,
  });

export const useMyTasks = (query: MyTasksQuery) =>
  useQuery({
    queryKey: taskKeys.mine(query),
    queryFn: () => tasksApi.mine(query),
    placeholderData: keepPreviousData,
  });

export function useCreateTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateTaskBody) =>
      unwrapWarning(await tasksApi.create(projectId, body)),
    onSuccess: () => invalidateTaskViews(qc, projectId),
    meta: { success: 'Task created', silent: true },
  });
}

export function useUpdateTask(task: Pick<Task, 'id' | 'projectId'>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: UpdateTaskBody) => unwrapWarning(await tasksApi.update(task.id, body)),
    onSuccess: (t) => {
      qc.setQueryData(taskKeys.detail(t.id), t);
      invalidateTaskViews(qc, t.projectId);
    },
  });
}

export function useAssignee(task: Pick<Task, 'id' | 'projectId'>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, on }: { userId: string; on: boolean }) =>
      on ? tasksApi.addAssignee(task.id, userId) : tasksApi.removeAssignee(task.id, userId),
    onSuccess: (t) => {
      qc.setQueryData(taskKeys.detail(t.id), t);
      invalidateTaskViews(qc, t.projectId);
    },
  });
}

export function useDuplicateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: tasksApi.duplicate,
    onSuccess: (t) => invalidateTaskViews(qc, t.projectId),
    meta: { success: 'Task duplicated' },
  });
}

export function useDeleteTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: tasksApi.remove,
    onSuccess: (_r, id) => {
      qc.removeQueries({ queryKey: taskKeys.detail(id) });
      invalidateTaskViews(qc, projectId);
    },
    meta: { success: 'Task deleted' },
  });
}

export function useBulkTasks(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: BulkTaskBody) => tasksApi.bulk(body),
    onSuccess: (r) => {
      toast.success(`${r.updated} task${r.updated === 1 ? '' : 's'} updated`);
      invalidateTaskViews(qc, projectId);
      void qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}
