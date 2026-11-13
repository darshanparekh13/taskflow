import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksApi } from '@/features/tasks/api';
import { invalidateTaskViews, unwrapWarning } from '@/features/tasks/hooks';
import type { Board, Task } from '@/types/api';

export interface MoveInput {
  task: Task;
  stageId: string;
  order: number;
}

/** Pure: board after moving a task (used for the optimistic update and unit-tested). */
export function applyMove(board: Board, { task, stageId, order }: MoveInput): Board {
  return {
    stages: board.stages.map((s) => {
      const tasks = s.tasks.filter((t) => t.id !== task.id);
      if (s.id === stageId) tasks.splice(Math.min(order, tasks.length), 0, { ...task, stageId });
      // renumber like the server does for both source and target columns
      return { ...s, tasks: tasks.map((t, i) => ({ ...t, order: i })), taskCount: tasks.length };
    }),
  };
}

/** PATCH /tasks/:id/move with optimistic update of every cached board view; rollback on error. */
export function useMoveTask(projectId: string) {
  const qc = useQueryClient();
  const boards = { queryKey: ['projects', projectId, 'board'] };
  return useMutation({
    mutationFn: async ({ task, stageId, order }: MoveInput) =>
      unwrapWarning(await tasksApi.move(task.id, { stageId, order })),
    onMutate: async (input) => {
      await qc.cancelQueries(boards);
      const snapshot = qc.getQueriesData<Board>(boards);
      qc.setQueriesData<Board>(boards, (b) => b && applyMove(b, input));
      return { snapshot };
    },
    onError: (_e, _v, ctx) =>
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData<Board>(key, data)),
    onSettled: (_t, _e, { task }) => invalidateTaskViews(qc, projectId, task.id),
  });
}
