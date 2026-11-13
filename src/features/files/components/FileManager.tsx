import { FolderOpen, LayoutGrid, List } from 'lucide-react';
import { useState } from 'react';
import { Pagination } from '@/components/DataTable';
import { ErrorState } from '@/components/ErrorState';
import { FileDropzone } from '@/components/FileDropzone';
import { FilterSelect } from '@/components/FilterSelect';
import { EmptyState } from '@/components/PageHeader';
import { SearchInput } from '@/components/SearchInput';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useCan } from '@/features/auth/hooks';
import { useListParams } from '@/lib/url-state';
import { cn } from '@/lib/utils';
import type { FileItem, ProjectRole } from '@/types/api';
import { useProjectFiles, useTaskFiles } from '../hooks';
import { useUploads } from '../useUploads';
import { FilePreviewDialog } from './FilePreviewDialog';
import { FileRow } from './FileRow';
import { UploadQueue } from './UploadQueue';

const TYPES: [string, string][] = [
  ['image/', 'Images'],
  ['application/pdf', 'PDF'],
  ['text/csv', 'CSV'],
  ['text/plain', 'Text'],
  ['application/zip', 'ZIP'],
];
const KEYS = ['type', 'view'] as const;

function Listing({
  files,
  role,
  view,
  onPreview,
}: {
  files: FileItem[];
  role: ProjectRole | null;
  view: 'grid' | 'list';
  onPreview: (f: FileItem) => void;
}) {
  return (
    <ul
      className={cn(
        view === 'grid'
          ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'
          : 'divide-y rounded-lg border',
      )}
      aria-label="Files"
    >
      {files.map((f) => (
        <FileRow key={f.id} file={f} role={role} view={view} onPreview={onPreview} />
      ))}
    </ul>
  );
}

/** Project file manager: search, type filter, grid/list, drag-drop upload with progress. */
export function ProjectFileManager({
  projectId,
  role,
}: {
  projectId: string;
  role: ProjectRole | null;
}) {
  const can = useCan();
  const { params, page, set } = useListParams(KEYS);
  const view = params.view === 'list' ? 'list' : 'grid';
  const [preview, setPreview] = useState<FileItem | null>(null);
  const { data, isLoading, error, refetch } = useProjectFiles(projectId, {
    q: params.q,
    mimeType: params.type,
    page,
    pageSize: 24,
  });
  const uploads = useUploads({ projectId });
  const canUpload = can('file.upload', { projectRole: role });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput label="Search files" value={params.q} onChange={(q) => set({ q })} />
        <FilterSelect
          label="Types"
          value={params.type}
          options={TYPES}
          onChange={(type) => set({ type })}
        />
        <div className="flex rounded-md border sm:ml-auto" role="group" aria-label="View">
          <Button
            variant={view === 'grid' ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="Grid view"
            aria-pressed={view === 'grid'}
            onClick={() => set({ view: undefined })}
          >
            <LayoutGrid />
          </Button>
          <Button
            variant={view === 'list' ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="List view"
            aria-pressed={view === 'list'}
            onClick={() => set({ view: 'list' })}
          >
            <List />
          </Button>
        </div>
      </div>
      {canUpload && <FileDropzone onFiles={(f) => void uploads.add(f)} compact />}
      <UploadQueue items={uploads.items} />
      {error ? (
        <ErrorState message="Could not load files." onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton className="h-48" />
      ) : !data?.data.length ? (
        <EmptyState
          icon={FolderOpen}
          title={params.q || params.type ? 'No files match' : 'No files yet'}
          description={canUpload ? 'Drop files above to share them with the project.' : undefined}
        />
      ) : (
        <Listing files={data.data} role={role} view={view} onPreview={setPreview} />
      )}
      <Pagination meta={data?.meta} onPageChange={(p) => set({ page: p })} />
      <FilePreviewDialog file={preview} onOpenChange={(o) => !o && setPreview(null)} />
    </div>
  );
}

/** Attachments tab on a task. */
export function TaskFiles({
  task,
  role,
}: {
  task: { id: string; projectId: string };
  role: ProjectRole | null;
}) {
  const can = useCan();
  const { data, isLoading } = useTaskFiles(task.id);
  const uploads = useUploads({ taskId: task.id });
  const [preview, setPreview] = useState<FileItem | null>(null);
  return (
    <div className="space-y-3">
      {can('file.upload', { projectRole: role }) && (
        <FileDropzone onFiles={(f) => void uploads.add(f)} compact label="Attach files" />
      )}
      <UploadQueue items={uploads.items} />
      {isLoading ? (
        <Skeleton className="h-16" />
      ) : data?.length ? (
        <Listing files={data} role={role} view="list" onPreview={setPreview} />
      ) : (
        <p className="text-sm text-muted-foreground">No attachments.</p>
      )}
      <FilePreviewDialog file={preview} onOpenChange={(o) => !o && setPreview(null)} />
    </div>
  );
}
