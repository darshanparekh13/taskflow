import { FolderX } from 'lucide-react';
import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { HealthBadge, ProgressBar, StatusBadge } from '@/components/Badges';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { Forbidden } from '@/app/guards';
import { TaskDrawer } from '@/features/tasks/components/TaskDrawer';
import { useMyProjectRole } from '@/features/members/hooks';
import { isApiError } from '@/lib/apiClient';
import { cn } from '@/lib/utils';
import { FavoriteButton } from '../components/FavoriteButton';
import { ProjectActions } from '../components/ProjectActions';
import type { ProjectContext } from '../context';
import { useProject } from '../hooks';

const TABS = [
  ['', 'Overview'],
  ['board', 'Board'],
  ['list', 'List'],
  ['timeline', 'Timeline'],
  ['updates', 'Status updates'],
  ['chat', 'Chat'],
  ['files', 'Files'],
  ['time', 'Time'],
  ['activity', 'Activity'],
  ['members', 'Members'],
  ['settings', 'Settings'],
] as const;

export function Component() {
  const { projectId = '' } = useParams();
  const { data: project, error, isLoading, refetch } = useProject(projectId);
  const { role } = useMyProjectRole(projectId);

  if (isApiError(error) && error.code === 'FORBIDDEN') return <Forbidden />;
  if (isApiError(error) && error.code === 'NOT_FOUND') {
    return (
      <EmptyState
        icon={FolderX}
        title="Project not found"
        description="It may have been deleted."
        action={
          <Button asChild variant="outline">
            <Link to="/projects">All projects</Link>
          </Button>
        }
      />
    );
  }
  if (error)
    return <ErrorState message="Could not load the project." onRetry={() => void refetch()} />;
  if (isLoading || !project) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const context: ProjectContext = { project, role };
  return (
    <>
      <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="mt-1 flex size-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
            style={{ backgroundColor: project.color }}
            aria-hidden
          >
            {project.key.slice(0, 3)}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <h1 className="truncate text-2xl font-semibold tracking-tight">{project.name}</h1>
              <FavoriteButton project={project} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{project.key}</span>
              <StatusBadge status={project.status} />
              <HealthBadge health={project.health} />
              <span className="flex w-36 items-center gap-2">
                <ProgressBar value={project.progress} label="Project progress" />
                <span className="text-xs tabular-nums">{project.progress}%</span>
              </span>
            </div>
          </div>
        </div>
        <ProjectActions project={project} role={role} />
      </header>
      <nav aria-label="Project sections" className="mb-6 flex gap-1 overflow-x-auto border-b">
        {TABS.map(([to, label]) => (
          <NavLink
            key={label}
            to={to}
            end={to === ''}
            className={({ isActive }) =>
              cn(
                '-mb-px shrink-0 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isActive && 'border-primary text-foreground',
              )
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet context={context} />
      <TaskDrawer />
    </>
  );
}
