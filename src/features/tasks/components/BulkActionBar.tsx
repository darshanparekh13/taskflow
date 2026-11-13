import { Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useProjectMembers } from '@/features/members/hooks';
import { useStages } from '@/features/stages/hooks';
import { enumLabel } from '@/lib/formatters';
import { PRIORITIES, type Priority } from '@/types/api';
import { useBulkTasks } from '../hooks';

interface Props {
  projectId: string;
  selected: string[];
  canDelete: boolean;
  onDone: () => void;
}

function ActionSelect({
  label,
  options,
  onPick,
}: {
  label: string;
  options: [string, string][];
  onPick: (v: string) => void;
}) {
  // value stays empty so the same option can be picked twice in a row
  return (
    <Select value="" onValueChange={onPick}>
      <SelectTrigger className="h-8 w-auto gap-2" aria-label={label}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => (
          <SelectItem key={v} value={v}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Uses POST /tasks/bulk (MOVE / ASSIGN / SET_PRIORITY / DELETE). */
export function BulkActionBar({ projectId, selected, canDelete, onDone }: Props) {
  const stages = useStages(projectId);
  const members = useProjectMembers(projectId);
  const bulk = useBulkTasks(projectId);
  const [confirm, setConfirm] = useState(false);
  const taskIds = selected;
  const done = { onSuccess: onDone };

  return (
    <div
      role="toolbar"
      aria-label="Bulk actions"
      className="sticky bottom-4 z-20 mx-auto mt-4 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-lg border bg-popover px-3 py-2 shadow-raised"
    >
      <span className="text-sm font-medium">{selected.length} selected</span>
      <ActionSelect
        label="Move to…"
        options={(stages.data ?? []).map((s) => [s.id, s.name])}
        onPick={(stageId) => bulk.mutate({ taskIds, action: 'MOVE', payload: { stageId } }, done)}
      />
      <ActionSelect
        label="Assign…"
        options={(members.data ?? [])
          .filter((m) => m.role !== 'VIEWER')
          .map((m) => [m.user.id, m.user.name])}
        onPick={(userId) => bulk.mutate({ taskIds, action: 'ASSIGN', payload: { userId } }, done)}
      />
      <ActionSelect
        label="Priority…"
        options={PRIORITIES.map((p) => [p, enumLabel(p)])}
        onPick={(p) =>
          bulk.mutate(
            { taskIds, action: 'SET_PRIORITY', payload: { priority: p as Priority } },
            done,
          )
        }
      />
      {canDelete && (
        <Button
          variant="outline"
          size="sm"
          className="text-destructive"
          onClick={() => setConfirm(true)}
        >
          <Trash2 /> Delete
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        className="size-8"
        aria-label="Clear selection"
        onClick={onDone}
      >
        <X />
      </Button>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete ${selected.length} task${selected.length === 1 ? '' : 's'}?`}
        confirmLabel="Delete"
        pending={bulk.isPending}
        onConfirm={() =>
          bulk.mutate(
            { taskIds, action: 'DELETE', payload: {} },
            {
              onSuccess: () => {
                setConfirm(false);
                onDone();
              },
            },
          )
        }
      />
    </div>
  );
}
