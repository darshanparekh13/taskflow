import { Megaphone, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useCan } from '@/features/auth/hooks';
import { useProjectContext } from '@/features/projects/context';
import type { StatusUpdate } from '@/types/api';
import { StatusUpdateCard } from '../components/StatusUpdateCard';
import { UpdateFormDialog } from '../components/UpdateFormDialog';
import { useStatusFeed } from '../hooks';

export function Component() {
  const { project, role } = useProjectContext();
  const can = useCan();
  const feed = useStatusFeed(project.id);
  const [editing, setEditing] = useState<StatusUpdate | null>(null);
  const [open, setOpen] = useState(false);
  const defaults = useMemo(
    () => ({ health: project.health, progress: project.progress }),
    [project.health, project.progress],
  );
  const canPost = can('statusUpdate.create', { projectRole: role });
  const updates = feed.data?.pages.flatMap((p) => p.data) ?? [];
  const openForm = (u: StatusUpdate | null) => {
    setEditing(u);
    setOpen(true);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {canPost && (
        <div className="flex justify-end">
          <Button onClick={() => openForm(null)}>
            <Plus /> New update
          </Button>
        </div>
      )}
      {feed.error ? (
        <ErrorState message="Could not load status updates." onRetry={() => void feed.refetch()} />
      ) : feed.isLoading ? (
        <Skeleton className="h-64" />
      ) : updates.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No status updates yet"
          description="Share progress, risks and next steps with everyone on the project."
          action={canPost && <Button onClick={() => openForm(null)}>Post the first update</Button>}
        />
      ) : (
        <ol className="space-y-4" aria-label="Status updates">
          {updates.map((u) => (
            <li key={u.id}>
              <StatusUpdateCard update={u} role={role} onEdit={() => openForm(u)} />
            </li>
          ))}
        </ol>
      )}
      {feed.hasNextPage && (
        <Button
          variant="outline"
          className="w-full"
          disabled={feed.isFetchingNextPage}
          onClick={() => void feed.fetchNextPage()}
        >
          {feed.isFetchingNextPage ? 'Loading…' : 'Load older updates'}
        </Button>
      )}
      <UpdateFormDialog
        projectId={project.id}
        defaults={defaults}
        open={open}
        onOpenChange={setOpen}
        update={editing}
      />
    </div>
  );
}
