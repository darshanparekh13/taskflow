import { AlarmClock, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { FilterSelect } from '@/components/FilterSelect';
import { SearchInput } from '@/components/SearchInput';
import { Button } from '@/components/ui/button';
import { useProjectMembers } from '@/features/members/hooks';
import { useLabels } from '@/features/stages/hooks';
import { enumLabel } from '@/lib/formatters';
import { PRIORITIES } from '@/types/api';
import type { TaskFilterValues as Values } from '../utils';

interface Props {
  projectId: string;
  values: Values;
  onChange: (patch: Partial<Record<keyof Values, string | undefined>>) => void;
  /** Extra controls on the right (view toggles, "New task"). */
  children?: ReactNode;
}

export function TaskFilters({ projectId, values, onChange, children }: Props) {
  const members = useProjectMembers(projectId);
  const labels = useLabels(projectId);
  const overdue = values.overdue === 'true';
  const active = !!(values.q || values.assigneeId || values.labelId || values.priority || overdue);
  return (
    <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
      <SearchInput label="Search tasks" value={values.q} onChange={(q) => onChange({ q })} />
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <FilterSelect
          label="Assignees"
          value={values.assigneeId}
          options={(members.data ?? []).map((m) => [m.user.id, m.user.name])}
          onChange={(assigneeId) => onChange({ assigneeId })}
        />
        <FilterSelect
          label="Labels"
          value={values.labelId}
          options={(labels.data ?? []).map((l) => [l.id, l.name])}
          onChange={(labelId) => onChange({ labelId })}
        />
        <FilterSelect
          label="Priorities"
          value={values.priority}
          options={PRIORITIES.map((p) => [p, enumLabel(p)])}
          onChange={(priority) => onChange({ priority })}
        />
        <Button
          variant={overdue ? 'secondary' : 'outline'}
          aria-pressed={overdue}
          onClick={() => onChange({ overdue: overdue ? undefined : 'true' })}
        >
          <AlarmClock /> Overdue
        </Button>
        {active && (
          <Button
            variant="ghost"
            onClick={() =>
              onChange({
                q: undefined,
                assigneeId: undefined,
                labelId: undefined,
                priority: undefined,
                overdue: undefined,
              })
            }
          >
            <X /> Clear
          </Button>
        )}
      </div>
      {children && <div className="flex gap-2 lg:ml-auto">{children}</div>}
    </div>
  );
}
