import { LayoutGrid, List, Star } from 'lucide-react';
import { SearchInput } from '@/components/SearchInput';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAllUsers } from '@/features/users/hooks';
import { enumLabel } from '@/lib/formatters';
import { HEALTH_STATUSES, PROJECT_STATUSES } from '@/types/api';
import { PROJECT_SORTS } from '../schemas';

const ALL = 'all';

export interface ProjectFilterValues {
  q?: string;
  status?: string;
  health?: string;
  ownerId?: string;
  favorite?: string;
  sort?: string;
  view?: string;
}

interface Props {
  values: ProjectFilterValues;
  onChange: (patch: Partial<Record<keyof ProjectFilterValues, string | undefined>>) => void;
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value?: string;
  options: [string, string][];
  onChange: (v?: string) => void;
}) {
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
      <SelectTrigger className="w-full sm:w-36" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{`All ${label.toLowerCase()}`}</SelectItem>
        {options.map(([v, l]) => (
          <SelectItem key={v} value={v}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function ProjectFilters({ values, onChange }: Props) {
  const users = useAllUsers();
  const fav = values.favorite === 'true';
  return (
    <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
      <SearchInput label="Search projects" value={values.q} onChange={(q) => onChange({ q })} />
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <FilterSelect
          label="Statuses"
          value={values.status}
          options={PROJECT_STATUSES.map((s) => [s, enumLabel(s)])}
          onChange={(status) => onChange({ status })}
        />
        <FilterSelect
          label="Health"
          value={values.health}
          options={HEALTH_STATUSES.map((s) => [s, enumLabel(s)])}
          onChange={(health) => onChange({ health })}
        />
        <FilterSelect
          label="Owners"
          value={values.ownerId}
          options={(users.data ?? []).map((u) => [u.id, u.name])}
          onChange={(ownerId) => onChange({ ownerId })}
        />
        <Button
          variant={fav ? 'secondary' : 'outline'}
          aria-pressed={fav}
          onClick={() => onChange({ favorite: fav ? undefined : 'true' })}
        >
          <Star className={fav ? 'fill-amber-400 text-amber-400' : ''} /> Favorites
        </Button>
      </div>
      <div className="flex gap-2 lg:ml-auto">
        <Select
          value={values.sort ?? PROJECT_SORTS[0][0]}
          onValueChange={(sort) => onChange({ sort })}
        >
          <SelectTrigger className="w-full sm:w-44" aria-label="Sort projects">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PROJECT_SORTS.map(([v, l]) => (
              <SelectItem key={v} value={v}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex rounded-md border" role="group" aria-label="View">
          <Button
            variant={values.view === 'table' ? 'ghost' : 'secondary'}
            size="icon"
            aria-label="Grid view"
            aria-pressed={values.view !== 'table'}
            onClick={() => onChange({ view: undefined })}
          >
            <LayoutGrid />
          </Button>
          <Button
            variant={values.view === 'table' ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="Table view"
            aria-pressed={values.view === 'table'}
            onClick={() => onChange({ view: 'table' })}
          >
            <List />
          </Button>
        </div>
      </div>
    </div>
  );
}
