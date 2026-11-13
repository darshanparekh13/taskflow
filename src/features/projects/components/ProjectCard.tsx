import { CalendarDays, CheckSquare, Users } from 'lucide-react';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import { HealthBadge, ProgressBar, StatusBadge } from '@/components/Badges';
import { UserAvatar } from '@/components/UserAvatar';
import { Card } from '@/components/ui/card';
import { formatDate } from '@/lib/formatters';
import type { Project } from '@/types/api';
import { FavoriteButton } from './FavoriteButton';

export const ProjectCard = memo(function ProjectCard({ project: p }: { project: Project }) {
  return (
    <Card className="group relative flex h-full flex-col gap-3 p-4 transition-shadow hover:shadow-raised">
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white"
          style={{ backgroundColor: p.color }}
          aria-hidden
        >
          {p.key.slice(0, 3)}
        </span>
        <div className="min-w-0 flex-1">
          {/* stretched link: whole card is clickable, the star stays its own button */}
          <Link
            to={`/projects/${p.id}`}
            className="font-medium after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {p.name}
          </Link>
          <p className="text-xs text-muted-foreground">{p.key}</p>
        </div>
        <FavoriteButton project={p} className="relative z-10 -mr-2 -mt-1" />
      </div>
      <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
        {p.description ?? 'No description'}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <StatusBadge status={p.status} />
        <HealthBadge health={p.health} />
      </div>
      <div className="mt-auto space-y-1.5">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Progress</span>
          <span className="tabular-nums">{p.progress}%</span>
        </div>
        <ProgressBar value={p.progress} label={`${p.name} progress`} />
      </div>
      <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1" title="Tasks">
            <CheckSquare className="size-3.5" aria-hidden /> {p.completedTaskCount}/{p.taskCount}
          </span>
          <span className="flex items-center gap-1" title="Members">
            <Users className="size-3.5" aria-hidden /> {p.memberCount}
          </span>
          <span className="flex items-center gap-1" title="Due date">
            <CalendarDays className="size-3.5" aria-hidden /> {formatDate(p.dueDate, 'MMM d')}
          </span>
        </span>
        <UserAvatar user={p.owner} size="sm" />
      </div>
    </Card>
  );
});
