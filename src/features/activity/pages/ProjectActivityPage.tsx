import { FilterSelect } from '@/components/FilterSelect';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useProjectMembers } from '@/features/members/hooks';
import { useProjectContext } from '@/features/projects/context';
import { enumLabel } from '@/lib/formatters';
import { useListParams } from '@/lib/url-state';
import { ACTIVITY_ACTIONS, ENTITY_TYPES, type ActivityAction, type EntityType } from '@/types/api';
import { ActivityTimeline } from '../components/ActivityTimeline';
import { useProjectActivity } from '../hooks';

const KEYS = ['actorId', 'entityType', 'action', 'from', 'to'] as const;

export function Component() {
  const { project } = useProjectContext();
  const members = useProjectMembers(project.id);
  const { params, set } = useListParams(KEYS);
  const feed = useProjectActivity(project.id, {
    actorId: params.actorId,
    entityType: params.entityType as EntityType | undefined,
    action: params.action as ActivityAction | undefined,
    from: params.from,
    to: params.to,
  });

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end">
        <FilterSelect
          label="People"
          value={params.actorId}
          options={(members.data ?? []).map((m) => [m.user.id, m.user.name])}
          onChange={(actorId) => set({ actorId })}
        />
        <FilterSelect
          label="Items"
          value={params.entityType}
          options={ENTITY_TYPES.map((t) => [t, enumLabel(t)])}
          onChange={(entityType) => set({ entityType })}
        />
        <FilterSelect
          label="Actions"
          value={params.action}
          options={ACTIVITY_ACTIONS.map((a) => [a, enumLabel(a)])}
          onChange={(action) => set({ action })}
        />
        <div className="grid gap-1">
          <Label htmlFor="act-from" className="text-xs text-muted-foreground">
            From
          </Label>
          <Input
            id="act-from"
            type="date"
            className="h-9"
            value={params.from ?? ''}
            onChange={(e) => set({ from: e.target.value })}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="act-to" className="text-xs text-muted-foreground">
            To
          </Label>
          <Input
            id="act-to"
            type="date"
            className="h-9"
            value={params.to ?? ''}
            onChange={(e) => set({ to: e.target.value })}
          />
        </div>
      </div>
      <Card>
        <CardContent className="pt-3">
          <ActivityTimeline
            {...feed}
            refetch={() => void feed.refetch()}
            fetchNextPage={() => void feed.fetchNextPage()}
          />
        </CardContent>
      </Card>
    </div>
  );
}
