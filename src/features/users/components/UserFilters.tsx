import { SearchInput } from '@/components/SearchInput';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { enumLabel } from '@/lib/formatters';
import { SYSTEM_ROLES } from '@/types/api';

const ALL = 'all';

interface UserFiltersProps {
  q?: string;
  role?: string;
  onChange: (patch: { q?: string; role?: string }) => void;
}

export function UserFilters({ q, role, onChange }: UserFiltersProps) {
  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row">
      <SearchInput label="Search people" value={q} onChange={(v) => onChange({ q: v })} />
      <Select
        value={role ?? ALL}
        onValueChange={(v) => onChange({ role: v === ALL ? undefined : v })}
      >
        <SelectTrigger className="sm:w-40" aria-label="Filter by role">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All roles</SelectItem>
          {SYSTEM_ROLES.map((r) => (
            <SelectItem key={r} value={r}>
              {enumLabel(r)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
