import { FolderKanban, Plus } from 'lucide-react';
import { useState } from 'react';
import { Pagination } from '@/components/DataTable';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState, PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { useCan } from '@/features/auth/hooks';
import { useListParams } from '@/lib/url-state';
import type { HealthStatus, ProjectStatus } from '@/types/api';
import { ProjectCard } from '../components/ProjectCard';
import { ProjectFilters } from '../components/ProjectFilters';
import { ProjectFormDialog } from '../components/ProjectFormDialog';
import { ProjectTable } from '../components/ProjectTable';
import { useProjects } from '../hooks';
import { PROJECT_SORTS } from '../schemas';

const KEYS = ['status', 'health', 'ownerId', 'favorite', 'view'] as const;

export function Component() {
  const can = useCan();
  const { params, page, set } = useListParams(KEYS);
  const [creating, setCreating] = useState(false);
  const sort = params.sort ?? PROJECT_SORTS[0][0];
  const filtered = !!(
    params.q ||
    params.status ||
    params.health ||
    params.ownerId ||
    params.favorite
  );
  const { data, isLoading, error, refetch } = useProjects({
    q: params.q,
    status: params.status as ProjectStatus | undefined,
    health: params.health as HealthStatus | undefined,
    ownerId: params.ownerId,
    favorite: params.favorite === 'true' || undefined,
    sort,
    page,
    pageSize: 12,
  });

  const empty = filtered ? (
    <EmptyState
      icon={FolderKanban}
      title="No projects match"
      description="Try other filters or clear the search."
    />
  ) : (
    <EmptyState
      icon={FolderKanban}
      title="No projects yet"
      description="Create a project to start planning work with your team."
      action={
        can('project.create') && <Button onClick={() => setCreating(true)}>New project</Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Projects"
        description="Everything your team is working on."
        actions={
          can('project.create') && (
            <Button onClick={() => setCreating(true)}>
              <Plus /> New project
            </Button>
          )
        }
      />
      <ProjectFilters values={{ ...params, sort }} onChange={set} />

      {params.view === 'table' ? (
        <Card>
          <ProjectTable
            rows={data?.data}
            isLoading={isLoading}
            error={error}
            onRetry={() => void refetch()}
            sort={sort}
            onSortChange={(s) => set({ sort: s })}
          />
        </Card>
      ) : error ? (
        <ErrorState message="Could not load projects." onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-60" />
          ))}
        </div>
      ) : data?.data.length === 0 ? (
        empty
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data?.data.map((p) => (
            <li key={p.id}>
              <ProjectCard project={p} />
            </li>
          ))}
        </ul>
      )}
      <Pagination meta={data?.meta} onPageChange={(p) => set({ page: p })} />
      <ProjectFormDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}
