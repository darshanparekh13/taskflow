import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { ColorSwatches } from '@/components/ColorSwatches';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/misc';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { Label } from '@/types/api';
import { useCreateLabel, useDeleteLabel, useLabels, useUpdateLabel } from '../hooks';

interface EditorProps {
  initial?: Label;
  pending: boolean;
  onSave: (v: { name: string; color: string }) => void;
  onCancel: () => void;
}

function LabelEditor({ initial, pending, onSave, onCancel }: EditorProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [color, setColor] = useState(initial?.color ?? '#6366f1');
  const valid = name.trim().length > 0 && name.trim().length <= 30;
  return (
    <form
      className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave({ name: name.trim(), color });
      }}
    >
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="size-6 shrink-0 rounded-full ring-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ backgroundColor: color }}
            aria-label="Pick label colour"
          />
        </PopoverTrigger>
        <PopoverContent className="w-auto">
          <ColorSwatches label="Label colour" value={color} onChange={setColor} />
        </PopoverContent>
      </Popover>
      <Input
        className="h-8 flex-1"
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label="Label name"
        placeholder="Label name"
        maxLength={30}
        autoFocus
      />
      <Button
        type="submit"
        size="icon"
        className="size-8"
        disabled={!valid || pending}
        aria-label="Save label"
      >
        <Check />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8"
        onClick={onCancel}
        aria-label="Cancel"
      >
        <X />
      </Button>
    </form>
  );
}

export function LabelManager({
  projectId,
  canWrite,
  canDelete,
}: {
  projectId: string;
  canWrite: boolean;
  canDelete: boolean;
}) {
  const { data: labels, isLoading, error, refetch } = useLabels(projectId);
  const create = useCreateLabel(projectId);
  const update = useUpdateLabel(projectId);
  const remove = useDeleteLabel(projectId);
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Label | null>(null);

  if (error) return <ErrorState message="Could not load labels." onRetry={() => void refetch()} />;
  if (isLoading || !labels) return <Skeleton className="h-32" />;

  return (
    <div className="space-y-2">
      {labels.length === 0 && editingId !== 'new' && (
        <EmptyState icon={Tag} title="No labels yet" className="py-6" />
      )}
      <ul className="space-y-2">
        {labels.map((l) =>
          editingId === l.id ? (
            <li key={l.id}>
              <LabelEditor
                initial={l}
                pending={update.isPending}
                onCancel={() => setEditingId(null)}
                onSave={(body) =>
                  update.mutate({ id: l.id, body }, { onSuccess: () => setEditingId(null) })
                }
              />
            </li>
          ) : (
            <li key={l.id} className="flex items-center gap-3 rounded-md border px-3 py-1.5">
              <span
                className="rounded px-2 py-0.5 text-xs font-medium text-white"
                style={{ backgroundColor: l.color }}
              >
                {l.name}
              </span>
              <span className="flex-1" />
              {canWrite && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={`Edit ${l.name}`}
                  onClick={() => setEditingId(l.id)}
                >
                  <Pencil />
                </Button>
              )}
              {canDelete && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-destructive"
                  aria-label={`Delete ${l.name}`}
                  onClick={() => setDeleting(l)}
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          ),
        )}
      </ul>
      {editingId === 'new' ? (
        <LabelEditor
          pending={create.isPending}
          onCancel={() => setEditingId(null)}
          onSave={(body) => create.mutate(body, { onSuccess: () => setEditingId(null) })}
        />
      ) : (
        canWrite && (
          <Button variant="outline" size="sm" onClick={() => setEditingId('new')}>
            <Plus /> Add label
          </Button>
        )
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete label “${deleting?.name}”?`}
        description="It will be removed from every task that uses it."
        confirmLabel="Delete label"
        pending={remove.isPending}
        onConfirm={() =>
          deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }
      />
    </div>
  );
}
