import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Stage } from '@/types/api';
import { useDeleteStage } from '../hooks';

interface Props {
  projectId: string;
  stage: Stage | null;
  stages: Stage[];
  onClose: () => void;
}

/** Rule 5: a stage with tasks needs a destination for them. */
export function DeleteStageDialog({ projectId, stage, stages, onClose }: Props) {
  const remove = useDeleteStage(projectId);
  const others = stages.filter((s) => s.id !== stage?.id);
  const [picked, setPicked] = useState<string>();
  // default to the first other stage until the user picks one
  const target = others.some((s) => s.id === picked) ? picked! : (others[0]?.id ?? '');
  const needsTarget = (stage?.taskCount ?? 0) > 0;

  return (
    <ConfirmDialog
      open={!!stage}
      onOpenChange={(o) => !o && onClose()}
      title={`Delete stage “${stage?.name}”?`}
      description={
        needsTarget
          ? `It has ${stage?.taskCount} task(s). Choose where to move them.`
          : 'This stage has no tasks.'
      }
      confirmLabel="Delete stage"
      pending={remove.isPending}
      onConfirm={() =>
        stage &&
        remove.mutate(
          { id: stage.id, moveTasksTo: needsTarget ? target : undefined },
          { onSuccess: onClose },
        )
      }
    >
      {needsTarget && (
        <div className="grid gap-1.5">
          <Label htmlFor="move-to">Move tasks to</Label>
          <Select value={target} onValueChange={setPicked}>
            <SelectTrigger id="move-to">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {others.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </ConfirmDialog>
  );
}
