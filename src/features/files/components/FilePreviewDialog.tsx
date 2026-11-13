import { Download, FileQuestion, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { fileKind, formatBytes } from '@/lib/files';
import { formatDate } from '@/lib/formatters';
import type { FileItem } from '@/types/api';
import { downloadFile, useFileObjectUrl } from '../hooks';

function TextPreview({ url }: { url: string }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    void fetch(url)
      .then((r) => r.text())
      .then(setText);
  }, [url]);
  return (
    <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-xs">
      {text ?? 'Loading…'}
    </pre>
  );
}

/** Images, PDFs and text/CSV preview inline; anything else offers a download. */
export function FilePreviewDialog({
  file,
  onOpenChange,
}: {
  file: FileItem | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { url, error } = useFileObjectUrl(file);
  const kind = file ? fileKind(file.mimeType) : 'other';
  const previewable = kind === 'image' || kind === 'pdf' || kind === 'text';

  return (
    <Dialog open={!!file} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="truncate">{file?.name}</DialogTitle>
          <DialogDescription>
            {file &&
              `${formatBytes(file.sizeBytes)} · v${file.version} · ${file.uploadedBy.name} · ${formatDate(file.createdAt)}`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-48 items-center justify-center">
          {!previewable || error ? (
            <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
              <FileQuestion className="size-8" aria-hidden />
              {error ? 'Could not load this file.' : 'No preview for this file type.'}
            </div>
          ) : !url ? (
            <Loader2
              className="size-6 animate-spin text-muted-foreground"
              aria-label="Loading preview"
            />
          ) : kind === 'image' ? (
            <img
              src={url}
              alt={file?.name}
              className="max-h-[65vh] max-w-full rounded-md object-contain"
            />
          ) : kind === 'pdf' ? (
            <iframe
              src={url}
              title={`Preview of ${file?.name}`}
              className="h-[65vh] w-full rounded-md border"
            />
          ) : (
            <div className="w-full">
              <TextPreview url={url} />
            </div>
          )}
        </div>
        {file && (
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => void downloadFile(file)}>
              <Download /> Download
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
