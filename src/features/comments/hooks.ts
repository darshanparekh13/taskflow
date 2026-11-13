import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tasksApi } from '@/features/tasks/api';
import { invalidateTaskViews, taskKeys } from '@/features/tasks/hooks';
import type { CreateCommentBody, CreateSubtaskBody, Task, UpdateSubtaskBody } from '@/types/api';

type TaskRef = Pick<Task, 'id' | 'projectId'>;

export const useComments = (taskId: string) =>
  useQuery({
    queryKey: taskKeys.comments(taskId),
    queryFn: () => tasksApi.comments(taskId),
    select: (p) => p.data,
  });

function useInvalidate(task: TaskRef, key: readonly unknown[]) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: key });
    // commentCount / subtask progress on cards and detail
    invalidateTaskViews(qc, task.projectId, task.id);
  };
}

export function useCommentMutations(task: TaskRef) {
  const invalidate = useInvalidate(task, taskKeys.comments(task.id));
  return {
    create: useMutation({
      mutationFn: (body: CreateCommentBody) => tasksApi.createComment(task.id, body),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: string }) => tasksApi.updateComment(id, body),
      onSuccess: invalidate,
      meta: { success: 'Comment updated' },
    }),
    remove: useMutation({
      mutationFn: tasksApi.removeComment,
      onSuccess: invalidate,
      meta: { success: 'Comment deleted' },
    }),
  };
}

export const useSubtasks = (taskId: string) =>
  useQuery({ queryKey: taskKeys.subtasks(taskId), queryFn: () => tasksApi.subtasks(taskId) });

export function useSubtaskMutations(task: TaskRef) {
  const invalidate = useInvalidate(task, taskKeys.subtasks(task.id));
  return {
    create: useMutation({
      mutationFn: (body: CreateSubtaskBody) => tasksApi.createSubtask(task.id, body),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: UpdateSubtaskBody }) =>
        tasksApi.updateSubtask(id, body),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: tasksApi.removeSubtask, onSuccess: invalidate }),
  };
}
