import { useInfiniteQuery } from '@tanstack/react-query';
import { api, type Page } from '@/lib/apiClient';
import type { ActivityLog, ProjectActivityQuery } from '@/types/api';

const PAGE_SIZE = 30;

export const activityApi = {
  project: (projectId: string, query: ProjectActivityQuery) =>
    api.getPage<ActivityLog>(`/projects/${projectId}/activity`, query),
  task: (taskId: string, page: number) =>
    api.getPage<ActivityLog>(`/tasks/${taskId}/activity`, { page, pageSize: PAGE_SIZE }),
  mine: (page: number, pageSize = PAGE_SIZE) =>
    api.getPage<ActivityLog>('/activity', { page, pageSize }),
};

const next = (last: Page<ActivityLog>) =>
  last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined;

export const useProjectActivity = (
  projectId: string,
  filters: Omit<ProjectActivityQuery, 'page' | 'pageSize'>,
) =>
  useInfiniteQuery({
    queryKey: ['projects', projectId, 'activity', filters],
    queryFn: ({ pageParam }) =>
      activityApi.project(projectId, { ...filters, page: pageParam, pageSize: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: next,
  });

export const useTaskActivity = (taskId: string) =>
  useInfiniteQuery({
    queryKey: ['tasks', taskId, 'activity'],
    queryFn: ({ pageParam }) => activityApi.task(taskId, pageParam),
    initialPageParam: 1,
    getNextPageParam: next,
  });
