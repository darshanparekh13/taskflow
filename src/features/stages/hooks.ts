import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { arrayMove } from '@dnd-kit/sortable';
import type {
  CreateLabelBody,
  CreateStageBody,
  Stage,
  UpdateLabelBody,
  UpdateStageBody,
} from '@/types/api';
import { labelsApi, stagesApi } from './api';

export const stagesKey = (projectId: string) => ['projects', projectId, 'stages'] as const;
export const labelsKey = (projectId: string) => ['projects', projectId, 'labels'] as const;

export const useStages = (projectId: string) =>
  useQuery({ queryKey: stagesKey(projectId), queryFn: () => stagesApi.list(projectId) });

export const useLabels = (projectId: string) =>
  useQuery({ queryKey: labelsKey(projectId), queryFn: () => labelsApi.list(projectId) });

/** Stage/label changes also affect the project (counts) and, later, board/task caches. */
function useInvalidateProject(projectId: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['projects', projectId] });
}

export function useCreateStage(projectId: string) {
  const invalidate = useInvalidateProject(projectId);
  return useMutation({
    mutationFn: (body: CreateStageBody) => stagesApi.create(projectId, body),
    onSuccess: invalidate,
    meta: { success: 'Stage added', silent: true },
  });
}

export function useUpdateStage(projectId: string) {
  const invalidate = useInvalidateProject(projectId);
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateStageBody }) => stagesApi.update(id, body),
    onSuccess: invalidate,
    meta: { success: 'Stage saved', silent: true },
  });
}

export function useDeleteStage(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, moveTasksTo }: { id: string; moveTasksTo?: string }) =>
      stagesApi.remove(id, moveTasksTo),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['projects', projectId] });
      void qc.invalidateQueries({ queryKey: ['projects', 'detail', projectId] });
    },
    meta: { success: 'Stage deleted' },
  });
}

/** Drag-to-reorder: optimistic, rolls back if the server rejects it. */
export function useReorderStages(projectId: string) {
  const qc = useQueryClient();
  const key = stagesKey(projectId);
  return useMutation({
    mutationFn: (stageIds: string[]) => stagesApi.reorder(projectId, stageIds),
    onMutate: async (stageIds) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Stage[]>(key);
      qc.setQueryData<Stage[]>(
        key,
        (stages) =>
          stages && stageIds.map((id, order) => ({ ...stages.find((s) => s.id === id)!, order })),
      );
      return { previous };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key, ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: ['projects', projectId] }),
  });
}

export const moveStage = (stages: Stage[], activeId: string, overId: string) =>
  arrayMove(
    stages.map((s) => s.id),
    stages.findIndex((s) => s.id === activeId),
    stages.findIndex((s) => s.id === overId),
  );

export function useCreateLabel(projectId: string) {
  const invalidate = useInvalidateProject(projectId);
  return useMutation({
    mutationFn: (body: CreateLabelBody) => labelsApi.create(projectId, body),
    onSuccess: invalidate,
    meta: { success: 'Label created', silent: true },
  });
}

export function useUpdateLabel(projectId: string) {
  const invalidate = useInvalidateProject(projectId);
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateLabelBody }) => labelsApi.update(id, body),
    onSuccess: invalidate,
    meta: { success: 'Label saved' },
  });
}

export function useDeleteLabel(projectId: string) {
  const invalidate = useInvalidateProject(projectId);
  return useMutation({
    mutationFn: labelsApi.remove,
    onSuccess: invalidate,
    meta: { success: 'Label deleted' },
  });
}
