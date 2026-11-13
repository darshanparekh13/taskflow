import { UserPlus, Users, X } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DataTable, type Column } from '@/components/DataTable';
import { EmptyState } from '@/components/PageHeader';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/misc';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCan, useCurrentUser } from '@/features/auth/hooks';
import { useProjectContext } from '@/features/projects/context';
import { enumLabel, formatDate } from '@/lib/formatters';
import { PROJECT_ROLES, type ProjectMember, type ProjectRole } from '@/types/api';
import { AddMemberDialog } from '../components/AddMemberDialog';
import { useProjectMembers, useRemoveMember, useUpdateMember } from '../hooks';

export function Component() {
  const { project, role } = useProjectContext();
  const can = useCan();
  const me = useCurrentUser();
  const { data, isLoading, error, refetch } = useProjectMembers(project.id);
  const update = useUpdateMember(project.id);
  const remove = useRemoveMember(project.id);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ProjectMember | null>(null);

  const manage = can('member.manage', { projectRole: role });
  // only owners (and admins acting as owner) touch OWNER rows or grant OWNER
  const ownerLevel = can('project.delete', { projectRole: role });
  const grantable = PROJECT_ROLES.filter((r) => r !== 'OWNER' || ownerLevel);
  const editableRow = (m: ProjectMember) => manage && (m.role !== 'OWNER' || ownerLevel);

  const columns: Column<ProjectMember>[] = [
    {
      key: 'user',
      header: 'Member',
      cell: (m) => (
        <div className="flex items-center gap-3">
          <UserAvatar user={m.user} decorative />
          <div className="min-w-0">
            <p className="truncate font-medium">
              {m.user.name}{' '}
              {m.user.id === me?.id && <span className="text-xs text-muted-foreground">(you)</span>}
            </p>
            <p className="truncate text-xs text-muted-foreground">{m.user.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      cell: (m) =>
        editableRow(m) ? (
          <Select
            value={m.role}
            onValueChange={(r) => update.mutate({ memberId: m.id, role: r as ProjectRole })}
          >
            <SelectTrigger className="h-8 w-36" aria-label={`Role for ${m.user.name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {grantable.map((r) => (
                <SelectItem key={r} value={r}>
                  {enumLabel(r)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Badge variant="secondary">{enumLabel(m.role)}</Badge>
        ),
    },
    {
      key: 'joined',
      header: 'Joined',
      className: 'hidden sm:table-cell text-muted-foreground',
      cell: (m) => formatDate(m.joinedAt),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'w-12',
      cell: (m) =>
        editableRow(m) && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remove ${m.user.name}`}
            onClick={() => setRemoving(m)}
          >
            <X />
          </Button>
        ),
    },
  ];

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{data ? `${data.length} people` : ' '}</p>
        {manage && (
          <Button onClick={() => setAdding(true)}>
            <UserPlus /> Add member
          </Button>
        )}
      </div>
      <Card>
        <DataTable
          caption="Project members"
          columns={columns}
          rows={data}
          rowKey={(m) => m.id}
          isLoading={isLoading}
          error={error}
          onRetry={() => void refetch()}
          empty={<EmptyState icon={Users} title="No members" />}
        />
      </Card>
      <AddMemberDialog
        projectId={project.id}
        members={data ?? []}
        grantable={grantable}
        open={adding}
        onOpenChange={setAdding}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.user.name}?`}
        description="They lose access to this project and its chat."
        confirmLabel="Remove"
        pending={remove.isPending}
        onConfirm={() =>
          removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })
        }
      />
    </>
  );
}
