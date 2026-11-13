import { UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { ACCEPT_ATTR, checkFile } from '@/lib/files';
import { cn } from '@/lib/utils';

interface Props {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  compact?: boolean;
  label?: string;
}

/** Drag & drop or click to pick. Rejects >25 MB / disallowed types before uploading (rule 11). */
export function FileDropzone({
  onFiles,
  disabled,
  compact,
  label = 'Drop files here or click to upload',
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const accept = (list: FileList | null) => {
    const files = [...(list ?? [])];
    const ok = files.filter((f) => {
      const problem = checkFile(f);
      if (problem) toast.error(`${f.name}: ${problem}`);
      return !problem;
    });
    if (ok.length) onFiles(ok);
  };
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      aria-label={label}
      onClick={() => !disabled && input.current?.click()}
      onKeyDown={(e) =>
        !disabled &&
        (e.key === 'Enter' || e.key === ' ') &&
        (e.preventDefault(), input.current?.click())
      }
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) accept(e.dataTransfer.files);
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-center text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        compact ? 'p-3' : 'p-6',
        over && 'border-primary bg-primary/5',
        disabled && 'pointer-events-none opacity-50',
      )}
    >
      <UploadCloud className={compact ? 'size-4' : 'size-6'} aria-hidden />
      <span>{label}</span>
      {!compact && (
        <span className="text-xs">Images, PDF, Office, ZIP, TXT, CSV · up to 25 MB</span>
      )}
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => {
          accept(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}
