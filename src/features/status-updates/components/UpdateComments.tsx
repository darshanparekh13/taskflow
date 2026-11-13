import { X } from 'lucide-react';
import { useState } from 'react';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/misc';
import { useCan } from '@/features/auth/hooks';
import { formatRelative } from '@/lib/formatters';
import type { ProjectRole } from '@/types/api';
import { useUpdateCommentMutations, useUpdateComments } from '../hooks';

export function UpdateComments({
  projectId,
  updateId,
  role,
}: {
  projectId: string;
  updateId: string;
  role: ProjectRole | null;
}) {
  const can = useCan();
  const { data, isLoading } = useUpdateComments(updateId, true);
  const { add, remove } = useUpdateCommentMutations(projectId, updateId);
  const [body, setBody] = useState('');
  if (isLoading || !data) return <Skeleton className="h-16" />;

  return (
    <div className="space-y-3 border-t pt-3">
      <ul className="space-y-3" aria-label="Update comments">
        {data.map((c) => (
          <li key={c.id} className="group flex gap-2 text-sm">
            <UserAvatar user={c.author} size="xs" className="mt-0.5" decorative />
            <div className="min-w-0 flex-1">
              <span className="font-medium">{c.author.name}</span>{' '}
              <span className="text-xs text-muted-foreground">{formatRelative(c.createdAt)}</span>
              <p className="break-words">{c.body}</p>
            </div>
            {can('statusUpdateComment.delete', { projectRole: role, authorId: c.author.id }) && (
              <Button
                variant="ghost"
                size="icon"
                className="size-6 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
                aria-label="Delete comment"
                onClick={() => remove.mutate(c.id)}
              >
                <X />
              </Button>
            )}
          </li>
        ))}
      </ul>
      {can('statusUpdate.comment', { projectRole: role }) && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim()) add.mutate(body.trim(), { onSuccess: () => setBody('') });
          }}
        >
          <Input
            className="h-8"
            value={body}
            maxLength={5000}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write a comment…"
            aria-label="Comment on this update"
          />
          <Button size="sm" type="submit" disabled={!body.trim() || add.isPending}>
            Send
          </Button>
        </form>
      )}
    </div>
  );
}
