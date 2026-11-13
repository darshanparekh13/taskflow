import type { Board, BoardStage, Task } from '@/types/api';
import { applyMove } from './hooks';

const task = (id: string, stageId: string, order: number) => ({ id, stageId, order }) as Task;
const stage = (id: string, tasks: Task[]) => ({ id, tasks, taskCount: tasks.length }) as BoardStage;

const board: Board = {
  stages: [
    stage('a', [task('1', 'a', 0), task('2', 'a', 1), task('3', 'a', 2)]),
    stage('b', [task('4', 'b', 0)]),
  ],
};

describe('board applyMove', () => {
  it('moves across columns and renumbers', () => {
    const next = applyMove(board, { task: board.stages[0]!.tasks[0]!, stageId: 'b', order: 1 });
    expect(next.stages[0]!.tasks.map((t) => [t.id, t.order])).toEqual([
      ['2', 0],
      ['3', 1],
    ]);
    expect(next.stages[1]!.tasks.map((t) => [t.id, t.stageId, t.order])).toEqual([
      ['4', 'b', 0],
      ['1', 'b', 1],
    ]);
    expect(next.stages.map((s) => s.taskCount)).toEqual([2, 2]);
  });

  it('reorders within a column', () => {
    const next = applyMove(board, { task: board.stages[0]!.tasks[2]!, stageId: 'a', order: 0 });
    expect(next.stages[0]!.tasks.map((t) => t.id)).toEqual(['3', '1', '2']);
    expect(next.stages[0]!.tasks.map((t) => t.order)).toEqual([0, 1, 2]);
  });

  it('clamps out-of-range positions and does not mutate the input', () => {
    const next = applyMove(board, { task: board.stages[1]!.tasks[0]!, stageId: 'a', order: 99 });
    expect(next.stages[0]!.tasks.at(-1)!.id).toBe('4');
    expect(board.stages[1]!.tasks).toHaveLength(1);
  });
});
