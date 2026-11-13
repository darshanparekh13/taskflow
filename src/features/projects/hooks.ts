import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type { Page } from '@/lib/apiClient';
import type { DuplicateProjectBody, Project, ProjectsQuery, UpdateProjectBody } from '@/types/api';
import { projectsApi } from './api';

export const projectKeys = {
  all: ['projects'] as const,
  list: (q: ProjectsQuery) => ['projects', 'list', q] as const,
  detail: (id: string) => ['projects', 'detail', id] as const,
};

export const useProjects = (query: ProjectsQuery) =>
  useQuery({
    queryKey: projectKeys.list(query),
    queryFn: () => projectsApi.list(query),
    placeholderData: keepPreviousData,
  });

export const useFavoriteProjects = () =>
  useQuery({
    queryKey: projectKeys.list({ favorite: true, pageSize: 20, sort: 'name:asc' }),
    queryFn: () => projectsApi.list({ favorite: true, pageSize: 20, sort: 'name:asc' }),
    select: (p) => p.data,
  });

export const useProject = (id: string) =>
  useQuery({ queryKey: projectKeys.detail(id), queryFn: () => projectsApi.get(id) });

/** Put a fresh project into its detail cache and refetch lists (counts/sorting may change). */
function storeProject(qc: QueryClient, project: Project) {
  qc.setQueryData(projectKeys.detail(project.id), project);
  void qc.invalidateQueries({ queryKey: ['projects', 'list'] });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: projectsApi.create,
    onSuccess: (p) => storeProject(qc, p),
    meta: { success: 'Project created', silent: true },
  });
}

export function useUpdateProject(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateProjectBody) => projectsApi.update(id, body),
    onSuccess: (p) => storeProject(qc, p),
    meta: { success: 'Project saved', silent: true },
  });
}

export function useArchiveProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: projectsApi.archive,
    onSuccess: (p) => storeProject(qc, p),
    meta: { success: 'Project archived' },
  });
}

export function useDuplicateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: DuplicateProjectBody }) =>
      projectsApi.duplicate(id, body),
    onSuccess: (p) => storeProject(qc, p),
    meta: { success: 'Project duplicated' },
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: projectsApi.remove,
    onSuccess: (_r, id) => {
      qc.removeQueries({ queryKey: projectKeys.detail(id) });
      void qc.invalidateQueries({ queryKey: ['projects', 'list'] });
    },
    meta: { success: 'Project deleted' },
  });
}

/** Optimistic star toggle across the detail and every cached list; rolls back on error. */
export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => projectsApi.favorite(id, on),
    onMutate: async ({ id, on }) => {
      await qc.cancelQueries({ queryKey: projectKeys.all });
      const snapshot = qc.getQueriesData({ queryKey: projectKeys.all });
      const patch = (p: Project) => (p.id === id ? { ...p, isFavorite: on } : p);
      qc.setQueryData<Project>(projectKeys.detail(id), (p) => p && patch(p));
      qc.setQueriesData<Page<Project>>(
        { queryKey: ['projects', 'list'] },
        (page) => page && { ...page, data: page.data.map(patch) },
      );
      return { snapshot };
    },
    onError: (_e, _v, ctx) =>
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData<unknown>(key, () => data)),
    onSettled: () => qc.invalidateQueries({ queryKey: ['projects', 'list'] }),
  });
}
