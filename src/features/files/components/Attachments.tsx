import { useState } from 'react';
import { formatBytes, fileKind } from '@/lib/files';
import type { FileItem } from '@/types/api';
import { useFileObjectUrl } from '../hooks';
import { FilePreviewDialog } from './FilePreviewDialog';
import { FileIcon } from './FileRow';

function ImageThumb({ file, onOpen }: { file: FileItem; onOpen: () => void }) {
  const { url } = useFileObjectUrl(file);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="overflow-hidden rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`Open ${file.name}`}
    >
      {url ? (
        <img src={url} alt={file.name} className="h-32 max-w-64 object-cover" />
      ) : (
        <span className="flex h-32 w-48 animate-pulse bg-muted" />
      )}
    </button>
  );
}

/** Message/task attachments: image thumbnails and file chips, opening the preview dialog. */
export function Attachments({ files }: { files: FileItem[] }) {
  const [preview, setPreview] = useState<FileItem | null>(null);
  if (!files.length) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-2">
      {files.map((f) =>
        fileKind(f.mimeType) === 'image' ? (
          <ImageThumb key={f.id} file={f} onOpen={() => setPreview(f)} />
        ) : (
          <button
            key={f.id}
            type="button"
            onClick={() => setPreview(f)}
            className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FileIcon mime={f.mimeType} />
            <span>
              <span className="block max-w-48 truncate font-medium">{f.name}</span>
              <span className="text-xs text-muted-foreground">{formatBytes(f.sizeBytes)}</span>
            </span>
          </button>
        ),
      )}
      <FilePreviewDialog file={preview} onOpenChange={(o) => !o && setPreview(null)} />
    </div>
  );
}
