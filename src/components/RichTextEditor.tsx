import { useId, useState } from 'react';
import { Markdown } from '@/components/Markdown';
import { Textarea } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface Props {
  value: string;
  onChange: (value: string) => void;
  label: string;
  rows?: number;
  placeholder?: string;
  autoFocus?: boolean;
}

/** Markdown editor: write/preview tabs over a textarea (the spec stores markdown). */
export function RichTextEditor({
  value,
  onChange,
  label,
  rows = 6,
  placeholder,
  autoFocus,
}: Props) {
  const [preview, setPreview] = useState(false);
  const id = useId();
  const tab = (on: boolean, text: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={preview === on}
      aria-controls={`${id}-panel`}
      onClick={() => setPreview(on)}
      className={cn(
        'rounded px-2 py-1 text-xs font-medium',
        preview === on ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      {text}
    </button>
  );
  return (
    <div className="rounded-md border">
      <div
        role="tablist"
        aria-label={`${label} editor`}
        className="flex gap-1 border-b bg-muted/50 p-1"
      >
        {tab(false, 'Write')}
        {tab(true, 'Preview')}
        <span className="ml-auto self-center pr-1 text-[11px] text-muted-foreground">
          Markdown supported
        </span>
      </div>
      <div id={`${id}-panel`} role="tabpanel">
        {preview ? (
          <div className="min-h-24 p-3">
            {value.trim() ? (
              <Markdown>{value}</Markdown>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing to preview</p>
            )}
          </div>
        ) : (
          <Textarea
            aria-label={label}
            rows={rows}
            value={value}
            placeholder={placeholder}
            autoFocus={autoFocus}
            onChange={(e) => onChange(e.target.value)}
            className="rounded-none border-0 shadow-none focus-visible:ring-0"
          />
        )}
      </div>
    </div>
  );
}
