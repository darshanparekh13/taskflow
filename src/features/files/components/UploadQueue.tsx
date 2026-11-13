import { CheckCircle2, XCircle } from 'lucide-react';
import { ProgressBar } from '@/components/Badges';
import { formatBytes } from '@/lib/files';
import type { UploadItem } from '../useUploads';

export function UploadQueue({ items }: { items: UploadItem[] }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-2" aria-label="Uploads" aria-live="polite">
      {items.map((i) => (
        <li key={i.key} className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm">
          <span className="min-w-0 flex-1">
            <span className="block truncate">{i.name}</span>
            {i.error ? (
              <span className="text-xs text-destructive">{i.error}</span>
            ) : (
              <ProgressBar value={i.pct} label={`Uploading ${i.name}`} className="mt-1" />
            )}
          </span>
          <span className="text-xs text-muted-foreground">{formatBytes(i.size)}</span>
          {i.done && <CheckCircle2 className="size-4 text-health-on-track" aria-label="Uploaded" />}
          {i.error && <XCircle className="size-4 text-destructive" aria-label="Failed" />}
        </li>
      ))}
    </ul>
  );
}
