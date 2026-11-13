import { MoreHorizontal, Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DataTable, Pagination, type Column } from '@/components/DataTable';
import { EmptyState, PageHeader } from '@/components/PageHeader';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/misc';
import { useCan, useCurrentUser } from '@/features/auth/hooks';
import { enumLabel, formatRelative } from '@/lib/formatters';
import { useListParams } from '@/lib/url-state';
import type { SystemRole, User } from '@/types/api';
import { UserFilters } from '../components/UserFilters';
import { UserFormDialog } from '../components/UserFormDialog';
import { useDeleteUser, useUpdateUser, useUsers } from '../hooks';

const KEYS = ['role'] as const;

export function Component() {
  const { params, page, set } = useListParams(KEYS);
  const can = useCan();
  const me = useCurrentUser();
  const [editing, setEditing] = useState<User | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<User | null>(null);
  const update = useUpdateUser();
  const remove = useDeleteUser();
  const sort = params.sort ?? 'name:asc';
  const { data, isLoading, error, refetch } = useUsers({
    q: params.q,
    role: params.role as SystemRole | undefined,
    page,
    sort,
  });

  const openForm = (u: User | null) => {
    setEditing(u);
    setFormOpen(true);
  };

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'User',
      sortField: 'name',
      cell: (u) => (
        <div className="flex items-center gap-3">
          <UserAvatar user={u} decorative />
          <div className="min-w-0">
            <p className="truncate font-medium">{u.name}</p>
            <p className="truncate text-xs text-muted-foreground">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'title',
      header: 'Title',
      className: 'hidden md:table-cell',
      cell: (u) => u.jobTitle ?? '—',
    },
    {
      key: 'role',
      header: 'Role',
      sortField: 'role',
      cell: (u) => <Badge variant="secondary">{enumLabel(u.role)}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (u) =>
        u.isActive ? (
          <Badge variant="outline" className="border-health-on-track/40 text-health-on-track">
            Active
          </Badge>
        ) : (
          <Badge variant="outline" className="text-muted-foreground">
            Deactivated
          </Badge>
        ),
    },
    {
      key: 'seen',
      header: 'Last seen',
      className: 'hidden lg:table-cell text-muted-foreground',
      cell: (u) => formatRelative(u.lastSeenAt),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'w-10',
      cell: (u) =>
        u.id !== me?.id && (can('user.update') || can('user.delete')) ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`Actions for ${u.name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {can('user.update') && (
                <>
                  <DropdownMenuItem onSelect={() => openForm(u)}>Edit</DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => update.mutate({ id: u.id, body: { isActive: !u.isActive } })}
                  >
                    {u.isActive ? 'Deactivate' : 'Reactivate'}
                  </DropdownMenuItem>
                </>
              )}
              {can('user.delete') && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => setDeleting(u)}
                  >
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        description="Manage who can access TaskFlow and their system role."
        actions={
          can('user.create') && (
            <Button onClick={() => openForm(null)}>
              <Plus /> Add user
            </Button>
          )
        }
      />
      <UserFilters q={params.q} role={params.role} onChange={set} />
      <Card>
        <DataTable
          caption="Users"
          columns={columns}
          rows={data?.data}
          rowKey={(u) => u.id}
          isLoading={isLoading}
          error={error}
          onRetry={() => void refetch()}
          sort={sort}
          onSortChange={(s) => set({ sort: s })}
          empty={
            <EmptyState
              icon={Users}
              title="No users found"
              description="Adjust the search or filters."
            />
          }
        />
      </Card>
      <Pagination meta={data?.meta} onPageChange={(p) => set({ page: p })} />

      <UserFormDialog open={formOpen} onOpenChange={setFormOpen} user={editing} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'user'}?`}
        description="They lose access immediately. Their past work stays in projects."
        confirmLabel="Delete user"
        pending={remove.isPending}
        onConfirm={() =>
          deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }
      />
    </>
  );
}
