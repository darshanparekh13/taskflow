import { cn } from '@/lib/utils';

const SWATCHES = [
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#22c55e',
  '#f59e0b',
  '#f97316',
  '#f43f5e',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
  '#64748b',
  '#94a3b8',
];

interface Props {
  value: string;
  onChange: (color: string) => void;
  label: string;
  colors?: string[];
}

/** Accessible colour radio group (arrow keys move via native button focus order). */
export function ColorSwatches({ value, onChange, label, colors = SWATCHES }: Props) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cn(
            'size-6 rounded-full ring-offset-2 ring-offset-background transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === c && 'ring-2 ring-foreground',
          )}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  );
}
