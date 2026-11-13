import { Plus, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState, PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useCan } from '@/features/auth/hooks';
import { cn } from '@/lib/utils';
import { PermissionEditor } from '../components/PermissionEditor';
import { RoleFormDialog } from '../components/RoleFormDialog';
import { useDeleteRole, usePermissions, useRoles } from '../hooks';

export function Component() {
  const can = useCan();
  const roles = useRoles();
  const permissions = usePermissions();
  const remove = useDeleteRole();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const manage = can('role.manage');

  const list = roles.data ?? [];
  const selected = list.find((r) => r.id === selectedId) ?? list[0];

  return (
    <>
      <PageHeader
        title="Roles & permissions"
        description="Control what each system role can do across the workspace."
        actions={
          manage && (
            <Button onClick={() => setCreating(true)}>
              <Plus /> New role
            </Button>
          )
        }
      />
      {roles.error || permissions.error ? (
        <ErrorState
          message="Could not load roles."
          onRetry={() => {
            void roles.refetch();
            void permissions.refetch();
          }}
        />
      ) : roles.isLoading || permissions.isLoading ? (
        <div className="grid gap-4 md:grid-cols-[240px_1fr]">
          <Skeleton className="h-64" />
          <Skeleton className="h-96" />
        </div>
      ) : !selected ? (
        <EmptyState icon={ShieldCheck} title="No roles" />
      ) : (
        <div className="grid gap-4 md:grid-cols-[240px_1fr]">
          <nav aria-label="Roles" className="flex gap-1 overflow-x-auto md:flex-col">
            {list.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-current={r.id === selected.id ? 'true' : undefined}
                onClick={() => setSelectedId(r.id)}
                className={cn(
                  'shrink-0 rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  r.id === selected.id && 'bg-muted font-medium',
                )}
              >
                {r.name}
                <span className="ml-2 text-xs text-muted-foreground">{r.permissions.length}</span>
              </button>
            ))}
          </nav>
          <PermissionEditor
            role={selected}
            permissions={permissions.data ?? []}
            readOnly={!manage}
            onDelete={() => setConfirmDelete(true)}
          />
        </div>
      )}

      <RoleFormDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(r) => setSelectedId(r.id)}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete role “${selected?.name}”?`}
        confirmLabel="Delete role"
        pending={remove.isPending}
        onConfirm={() =>
          selected &&
          remove.mutate(selected.id, {
            onSuccess: () => {
              setConfirmDelete(false);
              setSelectedId(null);
            },
          })
        }
      />
    </>
  );
}
