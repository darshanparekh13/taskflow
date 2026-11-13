/** Status/health/priority badges – one source of truth for these colours app-wide. */
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronsUp,
  Minus,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/misc';
import { enumLabel } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { HealthStatus, Priority, ProjectStatus } from '@/types/api';

const HEALTH = {
  ON_TRACK: {
    cls: 'text-health-on-track bg-health-on-track/10',
    icon: CheckCircle2,
    label: 'On track',
  },
  AT_RISK: {
    cls: 'text-health-at-risk bg-health-at-risk/10',
    icon: AlertTriangle,
    label: 'At risk',
  },
  OFF_TRACK: {
    cls: 'text-health-off-track bg-health-off-track/10',
    icon: XCircle,
    label: 'Off track',
  },
} satisfies Record<HealthStatus, unknown>;

export function HealthBadge({ health, className }: { health: HealthStatus; className?: string }) {
  const h = HEALTH[health];
  return (
    <Badge variant="outline" className={cn('border-transparent', h.cls, className)}>
      <h.icon className="size-3" aria-hidden /> {h.label}
    </Badge>
  );
}

const STATUS: Record<ProjectStatus, string> = {
  PLANNING: 'bg-secondary text-secondary-foreground',
  ACTIVE: 'bg-primary/10 text-primary',
  ON_HOLD: 'bg-health-at-risk/10 text-health-at-risk',
  COMPLETED: 'bg-health-on-track/10 text-health-on-track',
  ARCHIVED: 'bg-muted text-muted-foreground',
};

export function StatusBadge({ status, className }: { status: ProjectStatus; className?: string }) {
  return (
    <Badge variant="outline" className={cn('border-transparent', STATUS[status], className)}>
      {enumLabel(status)}
    </Badge>
  );
}

const PRIORITY = {
  LOW: { cls: 'text-priority-low', icon: ArrowDown },
  MEDIUM: { cls: 'text-priority-medium', icon: Minus },
  HIGH: { cls: 'text-priority-high', icon: ArrowUp },
  URGENT: { cls: 'text-priority-urgent', icon: ChevronsUp },
} satisfies Record<Priority, unknown>;

export function PriorityBadge({
  priority,
  compact,
  className,
}: {
  priority: Priority;
  compact?: boolean;
  className?: string;
}) {
  const p = PRIORITY[priority];
  return (
    <span
      className={cn('inline-flex items-center gap-1 text-xs font-medium', p.cls, className)}
      title={`${enumLabel(priority)} priority`}
    >
      <p.icon className="size-3.5" aria-hidden />
      {compact ? (
        <span className="sr-only">{enumLabel(priority)} priority</span>
      ) : (
        enumLabel(priority)
      )}
    </span>
  );
}

export function ProgressBar({
  value,
  className,
  label,
}: {
  value: number;
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? 'Progress'}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width]"
        style={{ width: `${value}%` }}
      />
    </div>
  );
}
