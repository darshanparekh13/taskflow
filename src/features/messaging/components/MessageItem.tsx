import { Pencil, Reply, Trash2 } from 'lucide-react';
import { memo, useState } from 'react';
import { Markdown } from '@/components/Markdown';
import { ReactionBar } from '@/components/ReactionBar';
import { UserAvatar } from '@/components/UserAvatar';
import { Attachments } from '@/features/files/components/Attachments';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { formatDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { Message } from '@/types/api';

const QUICK = ['👍', '🎉', '👀'];

interface Props {
  message: Message;
  /** Show avatar + name (first of a run from the same sender). */
  showHeader: boolean;
  replyTo?: Message;
  meId?: string;
  canDelete: boolean;
  canReact: boolean;
  onReply: (m: Message) => void;
  onReact: (id: string, emoji: string) => void;
  onEdit: (id: string, body: string) => void;
  onDelete: (m: Message) => void;
}

const time = (iso: string) => {
  const today = new Date().toDateString() === new Date(iso).toDateString();
  return formatDate(iso, today ? 'HH:mm' : 'MMM d, HH:mm');
};

export const MessageItem = memo(function MessageItem({
  message: m,
  showHeader,
  replyTo,
  meId,
  canDelete,
  canReact,
  onReply,
  onReact,
  onEdit,
  onDelete,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.body);
  const mine = m.sender.id === meId;
  const deleted = !!m.deletedAt;

  return (
    <article
      aria-label={`Message from ${m.sender.name}`}
      className={cn(
        'group relative flex gap-3 px-4 hover:bg-muted/40',
        showHeader ? 'pt-3' : 'pt-0.5',
      )}
    >
      <div className="w-8 shrink-0">{showHeader && <UserAvatar user={m.sender} decorative />}</div>
      <div className="min-w-0 flex-1 pb-1">
        {showHeader && (
          <p className="text-sm">
            <span className="font-semibold">{m.sender.name}</span>{' '}
            <time className="text-xs text-muted-foreground" dateTime={m.createdAt}>
              {time(m.createdAt)}
            </time>
          </p>
        )}
        {replyTo && (
          <p className="mb-0.5 flex items-center gap-1 truncate border-l-2 pl-2 text-xs text-muted-foreground">
            <Reply className="size-3 shrink-0" aria-label="Reply to" />
            <span className="font-medium">{replyTo.sender.name}</span>
            <span className="truncate">{replyTo.deletedAt ? 'deleted message' : replyTo.body}</span>
          </p>
        )}
        {deleted ? (
          <p className="text-sm italic text-muted-foreground">This message was deleted.</p>
        ) : editing ? (
          <div className="space-y-1">
            <Textarea
              autoFocus
              aria-label="Edit message"
              value={draft}
              rows={2}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (draft.trim()) onEdit(m.id, draft.trim());
                  setEditing(false);
                }
              }}
            />
            <p className="text-xs text-muted-foreground">Enter to save · Esc to cancel</p>
          </div>
        ) : (
          <Markdown className="[&_p]:leading-snug">{m.body}</Markdown>
        )}
        {!deleted && !editing && <Attachments files={m.attachments} />}
        {!deleted && m.editedAt && !editing && (
          <span className="text-xs text-muted-foreground">(edited)</span>
        )}
        {!deleted && m.reactions.length > 0 && (
          <div className="mt-1">
            <ReactionBar
              reactions={m.reactions}
              meId={meId}
              disabled={!canReact}
              onToggle={(e) => onReact(m.id, e)}
            />
          </div>
        )}
      </div>
      {!deleted && !editing && (canReact || mine || canDelete) && (
        <div
          role="toolbar"
          aria-label="Message actions"
          className="absolute -top-3 right-4 hidden items-center rounded-md border bg-popover p-0.5 shadow-card focus-within:flex group-hover:flex"
        >
          {canReact &&
            QUICK.map((e) => (
              <Button
                key={e}
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={`React with ${e}`}
                onClick={() => onReact(m.id, e)}
              >
                {e}
              </Button>
            ))}
          {canReact && (
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="Reply"
              onClick={() => onReply(m)}
            >
              <Reply />
            </Button>
          )}
          {mine && (
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="Edit message"
              onClick={() => {
                setDraft(m.body);
                setEditing(true);
              }}
            >
              <Pencil />
            </Button>
          )}
          {canDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-destructive"
              aria-label="Delete message"
              onClick={() => onDelete(m)}
            >
              <Trash2 />
            </Button>
          )}
        </div>
      )}
    </article>
  );
});
