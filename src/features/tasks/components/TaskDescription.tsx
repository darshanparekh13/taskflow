import { useState } from 'react';
import { Markdown } from '@/components/Markdown';
import { RichTextEditor } from '@/components/RichTextEditor';
import { Button } from '@/components/ui/button';
import type { Task } from '@/types/api';
import { useUpdateTask } from '../hooks';

export function TaskDescription({ task, editable }: { task: Task; editable: boolean }) {
  const update = useUpdateTask(task);
  const [draft, setDraft] = useState<string | null>(null);

  if (draft !== null) {
    return (
      <div className="space-y-2">
        <RichTextEditor label="Description" value={draft} onChange={setDraft} rows={8} autoFocus />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={update.isPending}
            onClick={() =>
              update.mutate(
                { description: draft.trim() || null },
                { onSuccess: () => setDraft(null) },
              )
            }
          >
            Save
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="group relative">
      {task.description ? (
        <Markdown>{task.description}</Markdown>
      ) : (
        <p className="text-sm text-muted-foreground">No description.</p>
      )}
      {editable && (
        <Button
          variant="outline"
          size="sm"
          className="mt-2"
          onClick={() => setDraft(task.description ?? '')}
        >
          {task.description ? 'Edit description' : 'Add description'}
        </Button>
      )}
    </div>
  );
}
