import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Fragment, useMemo, useState } from 'react';
import { UserAvatar } from '@/components/UserAvatar';
import type { Board as BoardData, Task, UserSummary } from '@/types/api';
import { useMoveTask } from '../hooks';
import { BoardColumn } from './BoardColumn';
import { TaskCardBody } from './TaskCard';

interface Props {
  projectId: string;
  board: BoardData;
  editable: boolean;
  swimlanes: boolean;
  onOpen: (id: string) => void;
}

interface Lane {
  id: string;
  user: UserSummary | null;
}

export function Board({ projectId, board, editable, swimlanes, onOpen }: Props) {
  const move = useMoveTask(projectId);
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const tasksById = useMemo(
    () => new Map(board.stages.flatMap((s) => s.tasks).map((t) => [t.id, t])),
    [board],
  );
  const lanes = useMemo<Lane[]>(() => {
    if (!swimlanes) return [{ id: 'all', user: null }];
    const users = new Map<string, UserSummary>();
    for (const t of tasksById.values())
      if (t.assignees[0]) users.set(t.assignees[0].id, t.assignees[0]);
    return [
      ...[...users.values()]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((u) => ({ id: u.id, user: u })),
      { id: 'none', user: null },
    ];
  }, [swimlanes, tasksById]);
  const inLane = (t: Task, lane: Lane) => !swimlanes || (t.assignees[0]?.id ?? 'none') === lane.id;

  const title = (id: UniqueIdentifier) => tasksById.get(String(id))?.title ?? 'task';
  const target = (overId: UniqueIdentifier, overStage?: string) => {
    const overTask = tasksById.get(String(overId));
    const stageId = overTask?.stageId ?? overStage;
    const stage = board.stages.find((s) => s.id === stageId);
    return (
      stage && {
        stage,
        order: overTask ? stage.tasks.findIndex((t) => t.id === overTask.id) : stage.tasks.length,
      }
    );
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${title(active.id)}.`,
    onDragOver: ({ active, over }) => {
      const t = over && target(over.id, over.data.current?.stageId as string | undefined);
      return t
        ? `${title(active.id)} is over ${t.stage.name}, position ${t.order + 1}.`
        : undefined;
    },
    onDragEnd: ({ active, over }) => {
      const t = over && target(over.id, over.data.current?.stageId as string | undefined);
      return t ? `${title(active.id)} dropped in ${t.stage.name}.` : `${title(active.id)} dropped.`;
    },
    onDragCancel: ({ active }) => `Move cancelled. ${title(active.id)} returned.`,
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    const task = tasksById.get(String(active.id));
    const t = over && target(over.id, over.data.current?.stageId as string | undefined);
    if (!task || !t) return;
    const sameStage = t.stage.id === task.stageId;
    // dropped on the column itself (not a card) = move to the end
    const order =
      sameStage && !tasksById.has(String(over!.id)) ? t.stage.tasks.length - 1 : t.order;
    if (sameStage && order === t.stage.tasks.findIndex((x) => x.id === task.id)) return;
    move.mutate({ task, stageId: t.stage.id, order });
  };

  const active = activeId ? tasksById.get(activeId) : undefined;
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      accessibility={{ announcements }}
      onDragStart={({ active: a }: DragStartEvent) => setActiveId(String(a.id))}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={onDragEnd}
    >
      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="inline-flex min-w-full flex-col gap-4">
          {lanes.map((lane, i) => (
            <Fragment key={lane.id}>
              {swimlanes && (
                <h3 className="sticky left-0 flex items-center gap-2 text-sm font-semibold">
                  {lane.user ? <UserAvatar user={lane.user} size="sm" decorative /> : null}
                  {lane.user?.name ?? 'Unassigned'}
                  <span className="text-xs font-normal text-muted-foreground">
                    {[...tasksById.values()].filter((t) => inLane(t, lane)).length} tasks
                  </span>
                </h3>
              )}
              <div className="flex gap-3">
                {board.stages.map((stage) => (
                  <BoardColumn
                    key={stage.id}
                    projectId={projectId}
                    stage={stage}
                    tasks={stage.tasks.filter((t) => inLane(t, lane))}
                    droppableId={swimlanes ? `${lane.id}:${stage.id}` : stage.id}
                    editable={editable}
                    showHeader={!swimlanes || i === 0}
                    stageTotal={stage.tasks.length}
                    onOpen={onOpen}
                  />
                ))}
              </div>
            </Fragment>
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {active && <TaskCardBody task={active} dragging />}
      </DragOverlay>
    </DndContext>
  );
}
