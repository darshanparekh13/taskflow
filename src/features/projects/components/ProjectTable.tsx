import { FolderKanban } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HealthBadge, PriorityBadge, ProgressBar, StatusBadge } from '@/components/Badges';
import { DataTable, type Column } from '@/components/DataTable';
import { EmptyState } from '@/components/PageHeader';
import { UserAvatar } from '@/components/UserAvatar';
import { formatDate } from '@/lib/formatters';
import type { Project } from '@/types/api';
import { FavoriteButton } from './FavoriteButton';

const columns: Column<Project>[] = [
  {
    key: 'fav',
    header: <span className="sr-only">Favorite</span>,
    className: 'w-10',
    cell: (p) => <FavoriteButton project={p} />,
  },
  {
    key: 'name',
    header: 'Project',
    sortField: 'name',
    cell: (p) => (
      <Link
        to={`/projects/${p.id}`}
        className="flex items-center gap-2 font-medium hover:underline"
      >
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: p.color }}
          aria-hidden
        />
        {p.name}
        <span className="text-xs font-normal text-muted-foreground">{p.key}</span>
      </Link>
    ),
  },
  { key: 'status', header: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
  {
    key: 'health',
    header: 'Health',
    className: 'hidden md:table-cell',
    cell: (p) => <HealthBadge health={p.health} />,
  },
  {
    key: 'priority',
    header: 'Priority',
    sortField: 'priority',
    className: 'hidden lg:table-cell',
    cell: (p) => <PriorityBadge priority={p.priority} />,
  },
  {
    key: 'progress',
    header: 'Progress',
    sortField: 'progress',
    className: 'hidden sm:table-cell w-40',
    cell: (p) => (
      <div className="flex items-center gap-2">
        <ProgressBar value={p.progress} label={`${p.name} progress`} />
        <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">
          {p.progress}%
        </span>
      </div>
    ),
  },
  {
    key: 'due',
    header: 'Due',
    sortField: 'dueDate',
    className: 'hidden md:table-cell text-muted-foreground',
    cell: (p) => formatDate(p.dueDate),
  },
  {
    key: 'owner',
    header: 'Owner',
    className: 'hidden xl:table-cell',
    cell: (p) => (
      <span className="flex items-center gap-2">
        <UserAvatar user={p.owner} size="sm" decorative /> {p.owner.name}
      </span>
    ),
  },
];

interface Props {
  rows?: Project[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  sort: string;
  onSortChange: (s: string) => void;
}

export function ProjectTable(props: Props) {
  return (
    <DataTable
      caption="Projects"
      columns={columns}
      rowKey={(p) => p.id}
      empty={<EmptyState icon={FolderKanban} title="No projects match" />}
      {...props}
    />
  );
}
