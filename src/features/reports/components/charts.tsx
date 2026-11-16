import type { LucideIcon } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';
import { ResponsiveContainer } from 'recharts';
import { ErrorState } from '@/components/ErrorState';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { cn } from '@/lib/utils';

interface ChartCardProps {
  title: string;
  /** Screen-reader summary of what the chart shows; the table next to it carries the numbers. */
  label: string;
  actions?: ReactNode;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  isEmpty?: boolean;
  height?: number;
  className?: string;
  children: ReactElement;
  footer?: ReactNode;
}

export function ChartCard({
  title,
  label,
  actions,
  isLoading,
  error,
  onRetry,
  isEmpty,
  height = 260,
  className,
  children,
  footer,
}: ChartCardProps) {
  return (
    <Card className={cn('min-w-0', className)}>
      <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">{title}</CardTitle>
        {actions}
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState message={`Could not load ${title.toLowerCase()}.`} onRetry={onRetry} />
        ) : isLoading ? (
          <Skeleton style={{ height }} />
        ) : isEmpty ? (
          <p className="grid place-items-center text-sm text-muted-foreground" style={{ height }}>
            No data for this selection.
          </p>
        ) : (
          <div role="img" aria-label={label} style={{ height }}>
            <ResponsiveContainer width="100%" height="100%">
              {children}
            </ResponsiveContainer>
          </div>
        )}
        {!error && !isLoading && !isEmpty && footer}
      </CardContent>
    </Card>
  );
}

export function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  tone?: 'danger' | 'warning';
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p
            className={cn(
              'mt-1 text-2xl font-semibold tabular-nums',
              tone === 'danger' && 'text-destructive',
              tone === 'warning' && 'text-[hsl(var(--health-at-risk))]',
            )}
          >
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </CardContent>
    </Card>
  );
}
