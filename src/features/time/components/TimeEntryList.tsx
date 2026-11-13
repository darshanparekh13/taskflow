import { Clock, MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/PageHeader';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCan } from '@/features/auth/hooks';
import { formatDate, formatMinutes } from '@/lib/formatters';
import type { ProjectRole, TimeEntry } from '@/types/api';
import { useTimeEntryMutations } from '../hooks';
import { TimeEntryDialog } from './TimeEntryDialog';

interface Props {
  entries: TimeEntry[];
  /** Project role per entry's project (for MANAGER+ edits); null = owner-only. */
  roleOf: (projectId: string) => ProjectRole | null;
  /** Optional label per entry (e.g. task key on the timesheet). */
  label?: (e: TimeEntry) => React.ReactNode;
}

export function TimeEntryList({ entries, roleOf, label }: Props) {
  const can = useCan();
  const { update, remove } = useTimeEntryMutations();
  const [editing, setEditing] = useState<TimeEntry | null>(null);
  const [deleting, setDeleting] = useState<TimeEntry | null>(null);
  if (!entries.length) return <EmptyState icon={Clock} title="No time logged" className="py-8" />;

  return (
    <>
      <ul className="divide-y" aria-label="Time entries">
        {entries.map((e) => {
          const editable = can('time.manage', {
            projectRole: roleOf(e.projectId),
            authorId: e.user.id,
          });
          return (
            <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
              <UserAvatar user={e.user} size="sm" />
              <div className="min-w-0 flex-1">
                {label && <div className="truncate font-medium">{label(e)}</div>}
                <div className="truncate text-muted-foreground">
                  {formatDate(e.startedAt, 'EEE, MMM d · HH:mm')}
                  {e.description && ` · ${e.description}`}
                </div>
              </div>
              <span className="w-16 text-right font-medium tabular-nums">
                {e.endedAt ? formatMinutes(e.durationMinutes) : 'running'}
              </span>
              <label
                className="flex items-center gap-1.5 text-xs text-muted-foreground"
                title="Billable"
              >
                <Switch
                  checked={e.isBillable}
                  disabled={!editable}
                  aria-label={`Billable: ${formatDate(e.startedAt, 'MMM d HH:mm')}`}
                  onCheckedChange={(isBillable) =>
                    update.mutate({ id: e.id, body: { isBillable } })
                  }
                />
                <span className="hidden sm:inline">Billable</span>
              </label>
              {editable && e.endedAt ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="Time entry actions"
                    >
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setEditing(e)}>Edit</DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onSelect={() => setDeleting(e)}
                    >
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <span className="w-8" />
              )}
            </li>
          );
        })}
      </ul>
      <TimeEntryDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        entry={editing}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this time entry?"
        confirmLabel="Delete"
        pending={remove.isPending}
        onConfirm={() =>
          deleting && remove.mutate(deleting, { onSuccess: () => setDeleting(null) })
        }
      />
    </>
  );
}
