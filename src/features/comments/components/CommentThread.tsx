import { MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Markdown } from '@/components/Markdown';
import { MentionInput } from '@/components/MentionInput';
import { EmptyState } from '@/components/PageHeader';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useCan, useCurrentUser } from '@/features/auth/hooks';
import { useProjectMembers } from '@/features/members/hooks';
import { extractMentions } from '@/features/tasks/utils';
import { formatRelative } from '@/lib/formatters';
import type { Comment, ProjectRole, Task, UserSummary } from '@/types/api';
import { useCommentMutations, useComments } from '../hooks';

interface ComposerProps {
  people: UserSummary[];
  pending: boolean;
  label: string;
  initial?: string;
  onSubmit: (body: string, mentions: string[]) => void;
  onCancel?: () => void;
}

function Composer({ people, pending, label, initial = '', onSubmit, onCancel }: ComposerProps) {
  const [body, setBody] = useState(initial);
  const send = () => body.trim() && onSubmit(body.trim(), extractMentions(body, people));
  return (
    <div className="space-y-2">
      <MentionInput
        value={body}
        onChange={setBody}
        people={people}
        label={label}
        placeholder="Write a comment… use @ to mention"
        rows={2}
      />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button
          size="sm"
          disabled={!body.trim() || pending}
          onClick={() => {
            send();
            if (!initial) setBody('');
          }}
        >
          {initial ? 'Save' : 'Comment'}
        </Button>
      </div>
    </div>
  );
}

interface ItemProps {
  comment: Comment;
  replies: Comment[];
  people: UserSummary[];
  task: Task;
  role: ProjectRole | null;
}

function CommentItem({ comment, replies, people, task, role }: ItemProps) {
  const me = useCurrentUser();
  const can = useCan();
  const { create, update, remove } = useCommentMutations(task);
  const [mode, setMode] = useState<'view' | 'edit' | 'reply'>('view');
  const [deleting, setDeleting] = useState(false);
  const ctx = { projectRole: role, authorId: comment.author.id };
  const isReply = !!comment.parentCommentId;

  return (
    <li className="flex gap-3">
      <UserAvatar user={comment.author} size="sm" className="mt-0.5" decorative />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-medium">{comment.author.name}</span>{' '}
          <span className="text-xs text-muted-foreground">
            {formatRelative(comment.createdAt)}
            {comment.editedAt && ' · edited'}
          </span>
        </p>
        {mode === 'edit' ? (
          <Composer
            people={people}
            pending={update.isPending}
            label="Edit comment"
            initial={comment.body}
            onCancel={() => setMode('view')}
            onSubmit={(body) =>
              update.mutate({ id: comment.id, body }, { onSuccess: () => setMode('view') })
            }
          />
        ) : (
          <Markdown className="mt-0.5">{comment.body}</Markdown>
        )}
        {mode === 'view' && me && (
          <div className="mt-1 flex gap-3 text-xs text-muted-foreground">
            {!isReply && can('comment.create', { projectRole: role }) && (
              <button
                type="button"
                className="hover:text-foreground"
                onClick={() => setMode('reply')}
              >
                Reply
              </button>
            )}
            {can('comment.edit', ctx) && (
              <button
                type="button"
                className="hover:text-foreground"
                onClick={() => setMode('edit')}
              >
                Edit
              </button>
            )}
            {can('comment.delete', ctx) && (
              <button
                type="button"
                className="hover:text-destructive"
                onClick={() => setDeleting(true)}
              >
                Delete
              </button>
            )}
          </div>
        )}
        {replies.length > 0 && (
          <ul className="mt-3 space-y-3 border-l pl-4">
            {replies.map((r) => (
              <CommentItem
                key={r.id}
                comment={r}
                replies={[]}
                people={people}
                task={task}
                role={role}
              />
            ))}
          </ul>
        )}
        {mode === 'reply' && (
          <div className="mt-3">
            <Composer
              people={people}
              pending={create.isPending}
              label={`Reply to ${comment.author.name}`}
              onCancel={() => setMode('view')}
              onSubmit={(body, mentions) =>
                create.mutate(
                  { body, mentions, parentCommentId: comment.id },
                  { onSuccess: () => setMode('view') },
                )
              }
            />
          </div>
        )}
      </div>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete this comment?"
        confirmLabel="Delete"
        pending={remove.isPending}
        onConfirm={() => remove.mutate(comment.id, { onSuccess: () => setDeleting(false) })}
      />
    </li>
  );
}

export function CommentThread({ task, role }: { task: Task; role: ProjectRole | null }) {
  const can = useCan();
  const { data, isLoading } = useComments(task.id);
  const members = useProjectMembers(task.projectId);
  const { create } = useCommentMutations(task);
  const people = (members.data ?? []).map((m) => m.user);
  if (isLoading || !data) return <Skeleton className="h-32" />;

  const byId = new Set(data.map((c) => c.id));
  // replies whose parent was deleted are shown at top level
  const roots = data.filter((c) => !c.parentCommentId || !byId.has(c.parentCommentId));
  const repliesOf = (id: string) => data.filter((c) => c.parentCommentId === id);

  return (
    <div className="space-y-5">
      {roots.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No comments yet" className="py-6" />
      ) : (
        <ul className="space-y-5" aria-label="Comments">
          {roots.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              replies={repliesOf(c.id)}
              people={people}
              task={task}
              role={role}
            />
          ))}
        </ul>
      )}
      {can('comment.create', { projectRole: role }) ? (
        <Composer
          people={people}
          pending={create.isPending}
          label="New comment"
          onSubmit={(body, mentions) => create.mutate({ body, mentions })}
        />
      ) : (
        <p className="text-sm text-muted-foreground">You have view-only access to this project.</p>
      )}
    </div>
  );
}
