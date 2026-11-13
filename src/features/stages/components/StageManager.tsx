import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Badge, Skeleton } from '@/components/ui/misc';
import { enumLabel } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { Stage } from '@/types/api';
import { moveStage, useReorderStages, useStages } from '../hooks';
import { DeleteStageDialog } from './DeleteStageDialog';
import { StageFormDialog } from './StageFormDialog';

interface RowProps {
  stage: Stage;
  editable: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

function StageRow({ stage, editable, onEdit, onDelete }: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stage.id,
    disabled: !editable,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-center gap-3 rounded-md border bg-card px-3 py-2',
        isDragging && 'relative z-10 shadow-raised',
      )}
    >
      {editable && (
        <button
          type="button"
          className="cursor-grab touch-none rounded text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Reorder ${stage.name}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>
      )}
      <span
        className="size-3 shrink-0 rounded-full"
        style={{ backgroundColor: stage.color }}
        aria-hidden
      />
      <span className="flex-1 truncate font-medium">{stage.name}</span>
      <Badge variant="secondary" className="hidden sm:inline-flex">
        {enumLabel(stage.category)}
      </Badge>
      <span className="whitespace-nowrap text-right text-xs text-muted-foreground">
        {stage.taskCount} tasks{stage.wipLimit ? ` · WIP ${stage.wipLimit}` : ''}
      </span>
      {editable && (
        <span className="flex">
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={`Edit ${stage.name}`}
            onClick={onEdit}
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-destructive"
            aria-label={`Delete ${stage.name}`}
            onClick={onDelete}
          >
            <Trash2 />
          </Button>
        </span>
      )}
    </li>
  );
}

export function StageManager({ projectId, editable }: { projectId: string; editable: boolean }) {
  const { data: stages, isLoading, error, refetch } = useStages(projectId);
  const reorder = useReorderStages(projectId);
  const [editing, setEditing] = useState<Stage | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Stage | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (error) return <ErrorState message="Could not load stages." onRetry={() => void refetch()} />;
  if (isLoading || !stages) return <Skeleton className="h-48" />;

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id)
      reorder.mutate(moveStage(stages, String(active.id), String(over.id)));
  };

  // Screen-reader announcements by stage name (dnd-kit's default reads raw ids).
  const nameOf = (id: UniqueIdentifier) => stages.find((s) => s.id === id)?.name ?? 'stage';
  const position = (id: UniqueIdentifier) =>
    `position ${stages.findIndex((s) => s.id === id) + 1} of ${stages.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}, ${position(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} moved to ${position(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} dropped at ${position(over.id)}.`
        : `${nameOf(active.id)} dropped.`,
    onDragCancel: ({ active }) =>
      `Reordering cancelled. ${nameOf(active.id)} returned to its place.`,
  };

  return (
    <div className="space-y-3">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{ announcements }}
      >
        <SortableContext items={stages.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ol className="space-y-2" aria-label="Stages in board order">
            {stages.map((s) => (
              <StageRow
                key={s.id}
                stage={s}
                editable={editable}
                onEdit={() => {
                  setEditing(s);
                  setFormOpen(true);
                }}
                onDelete={() => setDeleting(s)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      {editable && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <Plus /> Add stage
        </Button>
      )}
      <StageFormDialog
        projectId={projectId}
        open={formOpen}
        onOpenChange={setFormOpen}
        stage={editing}
      />
      <DeleteStageDialog
        projectId={projectId}
        stage={deleting}
        stages={stages}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
