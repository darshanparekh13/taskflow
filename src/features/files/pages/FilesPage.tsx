import { FolderOpen } from 'lucide-react';
import { EmptyState, PageHeader } from '@/components/PageHeader';
import { Skeleton } from '@/components/ui/misc';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useMyProjectRole } from '@/features/members/hooks';
import { useProjects } from '@/features/projects/hooks';
import { useListParams } from '@/lib/url-state';
import { ProjectFileManager } from '../components/FileManager';

const KEYS = ['project'] as const;

/** The spec has no global file list, so this page browses one project at a time (API_SPEC_CHANGES #8). */
export function Component() {
  const { params, set } = useListParams(KEYS);
  const { data, isLoading } = useProjects({ pageSize: 100, sort: 'name:asc' });
  const projectId = params.project ?? data?.data[0]?.id;
  const { role } = useMyProjectRole(projectId ?? '');

  return (
    <>
      <PageHeader
        title="Files"
        description="Documents, designs and exports across your projects."
        actions={
          data?.data.length ? (
            <Select value={projectId} onValueChange={(project) => set({ project })}>
              <SelectTrigger className="w-56" aria-label="Project">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {data.data.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null
        }
      />
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : projectId ? (
        <ProjectFileManager key={projectId} projectId={projectId} role={role} />
      ) : (
        <EmptyState icon={FolderOpen} title="No projects yet" />
      )}
    </>
  );
}
