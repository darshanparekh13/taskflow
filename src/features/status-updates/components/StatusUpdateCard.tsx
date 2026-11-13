import { MessageSquare, MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { HealthBadge, ProgressBar } from '@/components/Badges';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Markdown } from '@/components/Markdown';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCan, useCurrentUser } from '@/features/auth/hooks';
import { formatDate, formatRelative } from '@/lib/formatters';
import type { ProjectRole, StatusUpdate } from '@/types/api';
import { useDeleteStatusUpdate, useReact } from '../hooks';
import { ReactionBar } from '@/components/ReactionBar';
import { UpdateComments } from './UpdateComments';

const LISTS = [
  ['accomplishments', 'Accomplishments', 'text-health-on-track'],
  ['blockers', 'Blockers', 'text-health-off-track'],
  ['nextSteps', 'Next steps', 'text-primary'],
] as const;

interface Props {
  update: StatusUpdate;
  role: ProjectRole | null;
  onEdit: () => void;
}

export function StatusUpdateCard({ update: u, role, onEdit }: Props) {
  const me = useCurrentUser();
  const can = useCan();
  const react = useReact(u.projectId);
  const remove = useDeleteStatusUpdate(u.projectId);
  const [showComments, setShowComments] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const manage = can('statusUpdate.manage', { projectRole: role, authorId: u.author.id });

  return (
    <Card className="space-y-4 p-5">
      <header className="flex items-start gap-3">
        <UserAvatar user={u.author} decorative />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{u.title}</h3>
          <p className="text-xs text-muted-foreground">
            {u.author.name} ·{' '}
            <time dateTime={u.createdAt} title={formatDate(u.createdAt, 'PPpp')}>
              {formatRelative(u.createdAt)}
            </time>
          </p>
        </div>
        <HealthBadge health={u.health} />
        {manage && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label={`Actions for ${u.title}`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => setDeleting(true)}
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </header>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <ProgressBar value={u.progress} label="Reported progress" className="max-w-56" />
        <span className="tabular-nums">{u.progress}%</span>
      </div>
      <Markdown>{u.summary}</Markdown>
      {LISTS.some(([k]) => u[k].length > 0) && (
        <div className="grid gap-4 sm:grid-cols-3">
          {LISTS.filter(([k]) => u[k].length).map(([k, label, cls]) => (
            <section key={k}>
              <h4 className={`mb-1 text-xs font-semibold uppercase tracking-wide ${cls}`}>
                {label}
              </h4>
              <ul className="list-disc space-y-0.5 pl-4 text-sm">
                {u[k].map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <footer className="flex flex-wrap items-center justify-between gap-2">
        <ReactionBar
          reactions={u.reactions}
          meId={me?.id}
          onToggle={(emoji) => react.mutate({ id: u.id, emoji })}
        />
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={showComments}
          onClick={() => setShowComments((s) => !s)}
        >
          <MessageSquare /> {u.commentCount} comment{u.commentCount === 1 ? '' : 's'}
        </Button>
      </footer>
      {showComments && <UpdateComments projectId={u.projectId} updateId={u.id} role={role} />}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete “${u.title}”?`}
        description="If it is the newest update, project health falls back to the previous one."
        confirmLabel="Delete"
        pending={remove.isPending}
        onConfirm={() => remove.mutate(u.id, { onSuccess: () => setDeleting(false) })}
      />
    </Card>
  );
}
