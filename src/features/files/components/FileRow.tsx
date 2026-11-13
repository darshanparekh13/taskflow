import { Archive, File, FileImage, FileSpreadsheet, FileText, MoreHorizontal } from 'lucide-react';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { useCan } from '@/features/auth/hooks';
import { ACCEPT_ATTR, checkFile, fileKind, formatBytes, type FileKind } from '@/lib/files';
import { formatDate } from '@/lib/formatters';
import { errorMessage } from '@/lib/queryClient';
import { cn } from '@/lib/utils';
import type { FileItem, ProjectRole } from '@/types/api';
import { toast } from 'sonner';
import { downloadFile, filesApi, useFileMutations, useFileObjectUrl } from '../hooks';

const ICONS: Record<FileKind, typeof File> = {
  image: FileImage,
  pdf: FileText,
  text: FileText,
  sheet: FileSpreadsheet,
  doc: FileText,
  archive: Archive,
  other: File,
};

export function FileIcon({ mime, className }: { mime: string; className?: string }) {
  const Icon = ICONS[fileKind(mime)];
  return <Icon className={cn('size-5 text-muted-foreground', className)} aria-hidden />;
}

/** Image thumbnail (authenticated fetch) or a type icon. */
function Thumb({ file }: { file: FileItem }) {
  const isImage = fileKind(file.mimeType) === 'image';
  const { url } = useFileObjectUrl(isImage ? file : null);
  return (
    <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-md bg-muted">
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <FileIcon mime={file.mimeType} className="size-8" />
      )}
    </div>
  );
}

interface Props {
  file: FileItem;
  role: ProjectRole | null;
  view: 'grid' | 'list';
  onPreview: (f: FileItem) => void;
}

export function FileRow({ file, role, view, onPreview }: Props) {
  const can = useCan();
  const { rename, remove, invalidate } = useFileMutations();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(file.name);
  const [deleting, setDeleting] = useState(false);
  const versionInput = useRef<HTMLInputElement>(null);
  const manage = can('file.manage', { projectRole: role, authorId: file.uploadedBy.id });
  const upload = can('file.upload', { projectRole: role });

  const newVersion = async (f: File | undefined) => {
    if (!f) return;
    const problem = checkFile(f);
    if (problem) return void toast.error(problem);
    const id = toast.loading(`Uploading ${f.name}…`);
    try {
      const updated = await filesApi.newVersion(file.id, f);
      toast.success(`Version ${updated.version} uploaded`, { id });
      invalidate(updated);
    } catch (e) {
      toast.error(errorMessage(e), { id });
    }
  };

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 shrink-0"
          aria-label={`Actions for ${file.name}`}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onPreview(file)}>Preview</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void downloadFile(file)}>Download</DropdownMenuItem>
        {manage && (
          <DropdownMenuItem
            onSelect={() => {
              setName(file.name);
              setRenaming(true);
            }}
          >
            Rename
          </DropdownMenuItem>
        )}
        {upload && (
          <DropdownMenuItem onSelect={() => versionInput.current?.click()}>
            Upload new version
          </DropdownMenuItem>
        )}
        {manage && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => setDeleting(true)}
            >
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const meta = `${formatBytes(file.sizeBytes)} · ${file.uploadedBy.name} · ${formatDate(file.createdAt, 'MMM d')}`;
  const title = (
    <button
      type="button"
      onClick={() => onPreview(file)}
      className="block w-full truncate text-left text-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {file.name}
      {file.version > 1 && (
        <span className="ml-1.5 rounded bg-muted px-1 text-[10px] font-normal text-muted-foreground">
          v{file.version}
        </span>
      )}
    </button>
  );

  return (
    <li
      className={cn(
        view === 'grid'
          ? 'rounded-lg border bg-card p-2 shadow-card'
          : 'flex items-center gap-3 px-3 py-2',
      )}
    >
      {view === 'grid' ? (
        <>
          <button
            type="button"
            className="w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => onPreview(file)}
            aria-label={`Preview ${file.name}`}
            tabIndex={-1}
          >
            <Thumb file={file} />
          </button>
          <div className="mt-2 flex items-start gap-1">
            <div className="min-w-0 flex-1">
              {title}
              <p className="truncate text-xs text-muted-foreground">{meta}</p>
            </div>
            {menu}
          </div>
        </>
      ) : (
        <>
          <FileIcon mime={file.mimeType} />
          <div className="min-w-0 flex-1">{title}</div>
          <span className="hidden text-xs text-muted-foreground sm:block">{meta}</span>
          {menu}
        </>
      )}
      <input
        ref={versionInput}
        type="file"
        accept={ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => {
          void newVersion(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename file</DialogTitle>
          </DialogHeader>
          <form
            id={`rename-${file.id}`}
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim())
                rename.mutate(
                  { id: file.id, name: name.trim() },
                  { onSuccess: () => setRenaming(false) },
                );
            }}
          >
            <Input
              aria-label="File name"
              value={name}
              maxLength={200}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenaming(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form={`rename-${file.id}`}
              disabled={!name.trim() || rename.isPending}
            >
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete ${file.name}?`}
        description="All versions are removed."
        confirmLabel="Delete"
        pending={remove.isPending}
        onConfirm={() => remove.mutate(file, { onSuccess: () => setDeleting(false) })}
      />
    </li>
  );
}
